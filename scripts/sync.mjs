import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  renameSync,
  openSync,
  closeSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { identify } from "../src/domain/story.ts";
import { createHash } from "node:crypto";
import { catalog } from "../src/application/player.ts";

export async function sync(root, template, assets = join(root, "assets")) {
  const path = join(root, "parallel-lives.json"),
    html = join(root, "parallel-lives.html");
  const raw = existsSync(path) ? readFileSync(path, "utf8") : "";
  const old = existsSync(path) ? JSON.parse(raw.replace(/^\uFEFF/, "")) : {};
  if (!old || Array.isArray(old) || typeof old !== "object")
    throw Error("Expected an object in " + path);
  const dirs = readdirSync(assets, { withFileTypes: true })
    .filter((e) => e.isDirectory() && identify(e.name))
    .map((e) => e.name)
    .sort(
      (a, b) => a.localeCompare(b, "zh", { numeric: true }) || (a < b ? -1 : 1),
    );
  const captions = {},
    names = [];
  for (const id of dirs) {
    const rows = Object.hasOwn(old, id)
      ? old[id]
      : [
          { text: "", x: 0.5, y: 0.12 },
          { text: "", x: 0.5, y: 0.2 },
        ];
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
    const fd = openSync(temp, "wx");
    try {
      const [start, end] = template.split("/*STORY*/");
      writeFileSync(fd, start + '{"data":{');
      const refs = {},
        seen = new Set();
      for (const name of names) {
        const bytes = readFileSync(join(assets, name));
        const key = createHash("sha256").update(bytes).digest("hex");
        refs[name] = key;
        if (!seen.has(key)) {
          writeFileSync(
            fd,
            (seen.size ? "," : "") +
              JSON.stringify(key) +
              ':"' +
              bytes.toString("base64") +
              '"',
          );
          seen.add(key);
        }
      }
      writeFileSync(
        fd,
        '},"refs":' +
          escape(refs) +
          ',"captions":' +
          escape(captions) +
          "}" +
          end,
      );
    } finally {
      closeSync(fd);
    }
    if (raw !== json) {
      if (Object.keys(old).some((k) => !Object.hasOwn(captions, k)))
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
