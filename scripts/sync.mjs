import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  renameSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { identify } from "../src/domain/story.ts";

import { catalog } from "../src/application/player.ts";

export async function sync(root, template, assets = join(root, "assets")) {
  const path = join(root, "index.json"),
    html = join(root, "index.html");
  const input = existsSync(path) ? path : join(root, "parallel-lives.json");
  const raw = existsSync(input) ? readFileSync(input, "utf8") : "";
  const old = existsSync(input) ? JSON.parse(raw.replace(/^\uFEFF/, "")) : {};
  if (!old || Array.isArray(old) || typeof old !== "object")
    throw Error("Expected an object in " + path);
  const dirs = readdirSync(assets, { withFileTypes: true })
    .filter((e) => e.isDirectory() && identify(e.name))
    .map((e) => e.name)
    .sort(
      (a, b) => a.localeCompare(b, "zh", { numeric: true }) || (a < b ? -1 : 1),
    );
  const photos = [],
    seen = new Set();
  const captions = {},
    names = [];
  for (const id of dirs) {
    const scene = identify(id);
    const key = id.slice(0, 3) + scene.lane;
    if (seen.has(key)) throw Error("重复编号 " + id);
    seen.add(key);
    const prior = id.replace(/^([123])(\d\d)([LR])/, "$1$3$2");
    const rows =
      old[id] ??
      old[prior] ??
      (scene.chapter === 5
        ? [
            { text: "在遇见你之前，", x: 0.09, y: 0.18 },
            { text: "我们走过不同的路。", x: 0.09, y: 0.32 },
            { text: "后来，相册里多了一个人，", x: 0.09, y: 0.49 },
            { text: "每张照片都有了我们。", x: 0.09, y: 0.63 },
          ]
        : [
            { text: "", x: 0.5, y: 0.12 },
            { text: "", x: 0.5, y: 0.2 },
          ]);
    if (
      !Array.isArray(rows) ||
      rows.some(
        (r) =>
          typeof r?.text !== "string" ||
          ![r.x, r.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
      )
    )
      throw Error("Invalid captions: " + id);
    captions[id] = rows;
    if (scene.chapter === 5) {
      if (!id.startsWith("501") || scene.lane !== "J" || photos.length)
        throw Error("照片目录应为 501");
      for (const file of readdirSync(join(assets, id), { withFileTypes: true })
        .filter((d) => d.isFile() && /\.(jpe?g|png|webp)$/i.test(d.name))
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b, "zh", { numeric: true })))
        photos.push(id + "/" + file);
      if (!photos.length) throw Error("501 目录没有照片");
      continue;
    }
    for (const k of ["0", "1", "2", "3", "4", "4-1"])
      names.push(id + "/" + k + ".png");
  }
  await catalog(
    { names, file: (n) => new File([readFileSync(join(assets, n))], n) },
    captions,
  );
  if (existsSync(join(assets, "music.mp3"))) names.push("music.mp3");
  // Serialize keys explicitly so integer-like joint folders stay after the split chapters.
  const json =
    "{\n" +
    dirs
      .map(
        (id) =>
          "  " +
          JSON.stringify(id) +
          ": " +
          JSON.stringify(captions[id], null, 2).replaceAll("\n", "\n  "),
      )
      .join(",\n") +
    "\n}\n";
  const escape = (v) => JSON.stringify(v).replaceAll("<", "\\u003c");
  const temp = html + "." + process.pid + ".tmp",
    tmpJson = path + "." + process.pid + ".tmp";
  try {
    for (const id of dirs) {
      const s = identify(id);
      const bg = (s.lane === "J" ? s.chapter : s.chapter + s.lane) + ".png";
      if (!existsSync(join(assets, bg))) throw Error("缺少背景 " + bg);
    }
    writeFileSync(
      temp,
      template.replace("/*STORY*/", () =>
        escape({ photos, captions, music: names.includes("music.mp3") }),
      ),
    );
    if (raw !== json || input !== path) {
      if (
        path === input &&
        Object.keys(old).some((k) => !Object.hasOwn(captions, k))
      )
        copyFileSync(path, path + "." + Date.now() + ".bak");
      writeFileSync(tmpJson, json);
      renameSync(tmpJson, path);
    }
    renameSync(temp, html);
  } finally {
    rmSync(temp, { force: true });
    rmSync(tmpJson, { force: true });
  }
  return html;
}
