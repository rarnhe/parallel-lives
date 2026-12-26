import { motion, stressAlbum } from "./album.mjs";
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
  motion();
  pass("Photo tree continuous travel, bounded tilt, pop and rebound");
  const dirs = readdirSync("assets").filter((x) => identify(x));
  const beats = timeline(dirs.map(identify));
  assert.equal(dirs.length, 47);
  assert.equal(beats.length, 30);
  assert.equal(evaluate([beats[0]], 0).jointTime, 0);
  assert.equal(beats.at(-1).start, 217800);
  assert.equal(identify("401").lane, "J");
  assert.equal(identify("101L").lane, "L");
  assert.equal(identify("101R").lane, "R");
  const sparse = timeline(
    ["101L", "101R", "102L", "103L", "103R", "401"].map(identify),
  );
  assert.equal(sparse[1].slots[1].s.id, "101R");
  assert.equal(sparse[2].slots[1].s.id, "103R");
  assert.deepEqual(readFileSync("assets/3R.png"), readFileSync("assets/4.png"));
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
  pass("47 scenes / 30 beats / hold, hinge, hero, merge, final sync");
  const html = "dist/index.html";
  assert(!existsSync("dist/ParallelLives_cscript.js"));
  assert(!readFileSync(html, "utf8").includes("webkitdirectory"));
  const tmp = mkdtempSync("dist/test project ");
  try {
    copyFileSync("dist/sync.cjs", tmp + "/sync.cjs");
    for (const id of ["101R_花园", "101L_风筝", "401_相遇"])
      cpSync("assets/" + id, tmp + "/assets/" + id, { recursive: true });
    for (const file of ["1L.png", "1R.png", "4.png"])
      copyFileSync("assets/" + file, tmp + "/assets/" + file);
    const refresh = () =>
      execFileSync(process.execPath, [tmp + "/sync.cjs"], { stdio: "pipe" });
    const file = tmp + "/index.json";
    refresh();
    const original = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(Object.keys(original).length, 3);
    const notes = [
      { text: "测试</script>", x: 0.4, y: 0.3 },
      { text: "第二行", x: 0.5, y: 0.4 },
    ];
    writeFileSync(
      file,
      JSON.stringify({ "101R_花园": [], "101L_风筝": notes }),
    );
    for (const id of ["110L", "102L"])
      cpSync("assets/101L_风筝", tmp + "/assets/" + id, { recursive: true });
    refresh();
    const data = readFileSync(file, "utf8");
    assert.deepEqual(Object.keys(JSON.parse(data)), [
      "101L_风筝",
      "101R_花园",
      "102L",
      "110L",
      "401_相遇",
    ]);
    assert.deepEqual(JSON.parse(data)["101L_风筝"], notes);
    refresh();
    assert.equal(readFileSync(file, "utf8"), data);
    const demo = await open(false, 960, tmp + "/index.html");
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
  assert(!readFileSync(html, "utf8").includes("data:image/png;base64"));
  const offline = await open(false, 960, html, undefined, true);
  try {
    await offline.page.evaluate(() => window.movie.seek(window.movie.length));
    assert.equal(await offline.page.textContent("output"), "");
    await offline.page.reload();
    await offline.page.waitForFunction(() => window.movie);
    const fallback = await offline.page.evaluate(async () => {
      let rejected = 0,
        recovered = 0;
      const original = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () {
        if (this.src.includes("/501/")) {
          rejected++;
          return Promise.reject(new DOMException("Decode", "EncodingError"));
        }
        return original.call(this);
      };
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (image.src?.includes("/501/") && image.decoding === "sync")
          recovered++;
        return draw.call(this, image, ...args);
      };
      await movie.seek(movie.length);
      return { rejected, recovered };
    });
    assert(fallback.rejected > 0 && fallback.rejected === fallback.recovered);
    pass("Offline synchronous fallback after rejected photo decode");
  } finally {
    await offline.browser.close();
  }
  pass("file URL with external assets and 501");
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
    202300,
    215800,
    219000,
    229000,
    230900,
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
  assert.equal(new Set(images).size, times.length);
  assert.equal(await frame(219000), images[9]);
  assert.equal(await frame(0), images[0]);
  await page.keyboard.press("d");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.waitForFunction(() =>
    document.querySelector("output").textContent.includes("102L"),
  );
  assert.equal(
    await page.evaluate(() => window.movie.beats[0].slots[0].s.id),
    "101L_风筝",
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

  pass(await stressAlbum(page, html));
  if (process.platform === "linux") {
    const start = await page.evaluate(() => movie.beats.at(-1).start);
    await encode(
      page,
      "dist/visual/photo-tree.mp4",
      30,
      Array.from({ length: 150 }, (_, i) => start + (i * 1000) / 30),
    );
    const frames = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=nb_frames",
        "-of",
        "csv=p=0",
        "dist/visual/photo-tree.mp4",
      ],
      { encoding: "utf8" },
    );
    assert.equal(frames.trim(), "150");
    pass("Photo tree stress preview / H.264 / 150 frames at 30 fps");
  }
  await page.route("**/501/test-499.png", (route) =>
    route.fulfill({ contentType: "image/png", body: "broken" }),
  );
  await page.reload();
  await page.waitForFunction(() => window.movie);
  await assert.rejects(
    page.evaluate(() => movie.seek(movie.length)),
    /501\/test-499\.png/,
  );
  pass("Broken photo reports the offending path");
  report += "\n**PASS**\n";
} catch (e) {
  report += "\n**FAIL**\n\n" + e.stack;
  throw e;
} finally {
  writeFileSync("test_report.md", report);
  await browser?.close();
}
