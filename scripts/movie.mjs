import { chromium } from "playwright";
import { resolve, dirname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
export async function open(
  dev = false,
  width = 1920,
  html = "dist/index.html",
  assets = resolve(dirname(html), "assets"),
  local = false,
) {
  const browser = await chromium.launch({
    headless: !dev,
    executablePath: process.env.CHROME,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    page.on("pageerror", console.error);
    page.on("requestfailed", (r) => console.error(r.url(), r.failure()));
    // Intercept only the production page and project assets. No listening socket.
    if (!local)
      await page.route("**/*", async (route) => {
        const u = new URL(route.request().url());
        if (u.origin !== "http://localhost") return route.abort();
        if (u.pathname === "/index.html")
          return route.fulfill({ path: resolve(html) });
        if (!u.pathname.startsWith("/assets/")) return route.abort();
        const path = resolve(assets, decodeURIComponent(u.pathname.slice(8)));
        if (!path.startsWith(resolve(assets) + sep) || !existsSync(path))
          return route.abort();
        return route.fulfill({ path });
      });
    await page.goto(
      (local
        ? pathToFileURL(resolve(html)).href
        : "http://localhost/index.html") +
        "?width=" +
        width,
    );

    await page.waitForFunction(
      () => window.movie || document.querySelector("output").textContent,
    );
    const error = await page.textContent("output");
    if (error) throw Error(error);
    return { browser, page };
  } catch (e) {
    await browser.close();
    throw e;
  }
}
export async function encode(page, file, fps, times, music) {
  const proc = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-i",
      "-",
      ...(music
        ? [
            "-i",
            music,
            "-af",
            "apad",
            "-shortest",
            "-c:a",
            "aac",
            "-ar",
            "48000",
          ]
        : []),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      file,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = once(proc, "close");
  try {
    for (const t of times) {
      const frame = await page.evaluate(async (t) => {
        await window.movie.seek(t);
        return document.querySelector("canvas").toDataURL().split(",")[1];
      }, t);
      if (!proc.stdin.write(Buffer.from(frame, "base64")))
        await once(proc.stdin, "drain");
    }
  } finally {
    proc.stdin.end();
  }
  if ((await done)[0]) throw Error("FFmpeg failed");
}
if (process.argv[1] === resolve("scripts/movie.mjs")) {
  const [
    ,
    ,
    file = "dist/story.mp4",
    assets = "dist/assets",
    width = "1920",
    rate = "30",
  ] = process.argv;
  const dev = file === "dev",
    fps = +rate;
  if (![1920, 3840].includes(+width) || ![30, 60].includes(fps))
    throw Error("1920/3840 · 30/60");
  execFileSync(process.execPath, ["dist/sync.cjs", resolve(assets)], {
    stdio: "inherit",
  });
  const { browser, page } = await open(dev, +width, undefined, assets);
  try {
    if (dev) await page.waitForEvent("close", { timeout: 0 });
    else {
      const length = await page.evaluate(() => window.movie.length);
      const music = resolve(assets, "music.mp3");
      await encode(
        page,
        file,
        fps,
        Array.from(
          { length: Math.ceil((length * fps) / 1000) },
          (_, i) => (i * 1000) / fps,
        ),
        existsSync(music) ? music : null,
      );
    }
  } finally {
    await browser.close();
  }
}
