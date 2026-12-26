import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

// Put the existing portrait in the companion plane for one browser-only
// fixture. Keep the hero and background independent, leave assets untouched.
export async function companions(page) {
  const match = (url) =>
    decodeURIComponent(url.pathname) === "/assets/101L_风筝/3.png";
  let served = 0;
  const replace = (route) => {
    served++;
    return route.fulfill({
      path: "assets/101R_花园/4.png",
      contentType: "image/png",
    });
  };
  await page.route(match, replace);
  try {
    await page.reload();
    await page.waitForFunction(() => window.movie);
    const data = await page.evaluate(async () => {
      const start = movie.beats[0].exit;
      const canvas = document.querySelector("canvas");
      const sample = async (t) => {
        await movie.seek(start + t);
        return canvas.toDataURL();
      };
      const first = await sample(485);
      const second = await sample(560);
      return {
        first,
        changed: second !== first,
        repeat: first === (await sample(485)),
      };
    });
    assert(served > 0 && data.changed && data.repeat);
    writeFileSync(
      "dist/visual/companion.png",
      Buffer.from(data.first.split(",")[1], "base64"),
    );
  } finally {
    await page.unroute(match, replace);
  }
}
