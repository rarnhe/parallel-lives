import { build } from "esbuild";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  readdirSync,
  renameSync,
  existsSync,
} from "node:fs";
import { sync } from "./sync.mjs";
const app = await build({
  entryPoints: ["src/hosts/browser.ts"],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
});
const template = readFileSync("src/hosts/index.html", "utf8").replace(
  "/*APP*/",
  () => app.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
);
mkdirSync("dist", { recursive: true });
if (!existsSync("dist/assets"))
  cpSync("assets", "dist/assets", { recursive: true });
// Migrate only the editable output copy. Never replace personal media.
for (const d of readdirSync("dist/assets", { withFileTypes: true })) {
  if (!d.isDirectory() || !/^([123])([LR])(\d\d)/.test(d.name)) continue;
  const name = d.name.replace(/^([123])([LR])(\d\d)/, "$1$3$2");
  if (existsSync("dist/assets/" + name)) throw Error("目录冲突 " + name);
  renameSync("dist/assets/" + d.name, "dist/assets/" + name);
}
for (const name of [
  "1L.png",
  "1R.png",
  "2L.png",
  "2R.png",
  "3L.png",
  "3R.png",
  "4.png",
  "5.png",
  "501",
]) {
  if (!existsSync("dist/assets/" + name))
    cpSync("assets/" + name, "dist/assets/" + name, { recursive: true });
}
await build({
  stdin: {
    contents: `import {sync} from './scripts/sync.mjs'
sync(__dirname,${JSON.stringify(template)},process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})`,
    resolveDir: process.cwd(),
  },
  platform: "node",
  format: "cjs",
  bundle: true,
  outfile: "dist/sync.cjs",
});
writeFileSync(
  "dist/启动.cmd",
  [
    "@echo off",
    'cd /d "%~dp0"',
    "node sync.cjs",
    "if errorlevel 1 (pause & exit /b 1)",
    'start "" "index.html"',
    "",
  ].join("\r\n"),
);
await sync("dist", template);
