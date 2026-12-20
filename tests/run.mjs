import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  mkdtempSync,
  cpSync,
  rmSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import assert from "node:assert/strict";
import { timeline, evaluate, identify } from "../src/domain/story.ts";
import { open, encode } from "../scripts/movie.mjs";
let report =
  "# Parallel Lives · " +
  process.platform +
  " · " +
  (process.env.GITHUB_SHA || "local") +
  "\n\n";
function pass(text) {
  console.log(text);
  report += "- PASS " + text + "\n";
}
let browser;
try {
  const dirs = readdirSync("assets").filter((x) => identify(x));
  const beats = timeline(dirs.map(identify));
  assert.equal(dirs.length, 46);
  assert.equal(beats.length, 29);
  assert.equal(beats.at(-1).end, 213800);
  assert.equal(
    timeline(dirs.map(identify), { synchronization: "final" }).length,
    28,
  );
  assert.equal(identify("L110").order, 10);
  assert.equal(beats[5].slots[0].s.id, beats[6].slots[0].s.id);
  const left = (t) =>
    evaluate(beats, t).cards.filter((x) => x.scene.lane === "L");
  assert.deepEqual(left(beats[5].exit + 1200), left(beats[5].start));
  assert(left(6100).some((x) => x.layer === "4-1"));
  assert(!left(6100).some((x) => x.layer === "4"));
  assert(
    left(5450).find((v) => v.layer === "3").fold >
      left(5450).find((v) => v.layer === "1").fold,
  );
  assert.deepEqual(evaluate(beats, beats[18].exit + 2200).progress, [1, 1]);
  assert(evaluate(beats, 213800).joint);
  pass("46 scenes / 29 beats / hold, hinge, hero, merge, final sync");
  const html = "dist/parallel-lives.html";
  assert(!existsSync("dist/ParallelLives_cscript.js"));
  assert(!readFileSync(html, "utf8").includes("webkitdirectory"));
  const tmp = mkdtempSync("dist/test project ");
  try {
    copyFileSync("dist/sync.cjs", tmp + "/sync.cjs");
    for (const id of ["1R01_花园", "1L01_风筝", "401_相遇"])
      cpSync("assets/" + id, tmp + "/assets/" + id, { recursive: true });
    const refresh = () =>
      execFileSync(process.execPath, [tmp + "/sync.cjs"], { stdio: "pipe" });
    const file = tmp + "/parallel-lives.json";
    refresh();
    const original = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(Object.keys(original).length, 3);
    const notes = [
      { text: "测试</script>", x: 0.4, y: 0.3 },
      { text: "第二行", x: 0.5, y: 0.4 },
    ];
    writeFileSync(
      file,
      JSON.stringify({ "1R01_花园": [], "1L01_风筝": notes }),
    );
    for (const id of ["1L10", "1L2"])
      cpSync("assets/1L01_风筝", tmp + "/assets/" + id, { recursive: true });
    refresh();
    const data = readFileSync(file, "utf8");
    assert.deepEqual(Object.keys(JSON.parse(data)), [
      "1L01_风筝",
      "1L2",
      "1L10",
      "1R01_花园",
      "401_相遇",
    ]);
    assert.deepEqual(JSON.parse(data)["1L01_风筝"], notes);
    refresh();
    assert.equal(readFileSync(file, "utf8"), data);
    const demo = await open(false, 960, tmp + "/parallel-lives.html");
    try {
      assert.deepEqual(
        await demo.page.evaluate(
          () => window.movie.beats[0].slots[0].s.captions,
        ),
        notes,
      );
      assert(
        await demo.page.evaluate(async () => {
          const canvas = document.querySelector("canvas");
          const frame = () => canvas.toDataURL();
          const original = frame();
          const rows = window.movie.beats[0].slots[0].s.captions;
          rows[0].y = 0.75;
          await window.movie.seek(0);
          const moved = frame();
          rows.length = 0;
          await window.movie.seek(0);
          return original !== moved && moved !== frame();
        }),
      );
    } finally {
      await demo.browser.close();
    }
    writeFileSync(file, "{");
    assert.throws(refresh);
    assert.equal(readFileSync(file, "utf8"), "{");
    pass(
      "Standalone HTML, missing JSON, natural order, caption retention and malformed JSON protection",
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const session = await open(false, 960, html);
  browser = session.browser;
  const page = session.page;
  mkdirSync("dist/visual", { recursive: true });
  const times = [
    0,
    5450,
    6100,
    7400,
    beats[5].exit + 1200,
    beats[18].exit + 1900,
    beats[19].start,
    213800,
  ];
  async function frame(t) {
    return page.evaluate(async (t) => {
      await window.movie.seek(t);
      return document.querySelector("canvas").toDataURL();
    }, t);
  }
  const images = [];
  for (const [i, t] of times.entries()) {
    const png = await frame(t);
    images.push(png);
    writeFileSync(
      "dist/visual/" + i + ".png",
      Buffer.from(png.split(",")[1], "base64"),
    );
  }
  assert.equal(new Set(images).size, 8);
  assert.equal(await frame(0), images[0]);
  await page.keyboard.press("d");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.waitForFunction(() =>
    document.querySelector("output").textContent.includes("1L02"),
  );
  assert.equal(
    await page.evaluate(() => window.movie.beats[0].slots[0].s.id),
    "1L01_风筝",
  );
  await page.keyboard.press("d");
  await page.waitForFunction(
    () => !document.querySelector("output").textContent,
  );
  pass("Debug left preview leaves timeline intact");
  pass("WebGL split / fold / swap / waiting / merge / joint / seek");
  if (process.platform === "linux") {
    await encode(
      page,
      "dist/visual/preview.mp4",
      30,
      Array.from({ length: 30 }, (_, i) => 5000 + i * 80),
    );
    const stream = JSON.parse(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-show_streams",
        "-of",
        "json",
        "dist/visual/preview.mp4",
      ]),
    ).streams[0];
    assert.equal(stream.nb_frames, "30");
    assert.equal(stream.width, 960);
    assert.equal(stream.codec_name, "h264");
    pass("FFmpeg H.264 30 frames 960px");
  }

  report += "\n**PASS**\n";
} catch (e) {
  report += "\n**FAIL**\n\n" + e.stack;
  throw e;
} finally {
  writeFileSync("test_report.md", report);
  await browser?.close();
}
