import { build } from "esbuild";
import {
  readFileSync as read,
  mkdirSync,
  writeFileSync as write,
} from "node:fs";
const { outputFiles } = await build({
  entryPoints: ["src/hosts/browser.ts"],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
});
const html = read("resources/index.html", "utf8").replace("/*APP*/", () =>
  outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
);
mkdirSync("out", { recursive: true });
mkdirSync("dist", { recursive: true });
write("out/index.html", html);
const literals = html
  .match(/[\s\S]{1,4096}/g)
  .map((x) =>
    JSON.stringify(x).replace(
      /[^ -~]/g,
      (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
    ),
  );
write(
  "dist/ParallelLives_cscript.js",
  read("src/hosts/wsh.js", "utf8").replace(
    "/*HTML*/",
    () => "[" + literals.join(",\n") + '].join("")',
  ),
);
