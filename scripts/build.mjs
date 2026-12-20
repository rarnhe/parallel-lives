import { build } from "esbuild";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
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
    'start "" "parallel-lives.html"',
    "",
  ].join("\r\n"),
);
await sync("dist", template);
