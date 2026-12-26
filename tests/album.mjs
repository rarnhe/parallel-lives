import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  albumDuration,
  albumFrame,
  placement,
  pop,
} from "../src/domain/album.ts";

const count = 500;
export function motion() {
  const duration = albumDuration(count, 38);
  const sample = (ms) => albumFrame(ms, count, duration);
  const { interval } = sample(0);
  assert.equal(sample(-1).index, -1);
  assert.equal(sample(duration).index, count - 1);
  assert.equal(sample(duration).scroll, sample(duration - 500).scroll);
  assert.equal(sample(0).scroll, 0);
  const angles = [];
  for (let i = 0; i < count; i++) {
    const frame = sample(i * interval + 92);
    assert.equal(frame.index, i);
    assert(frame.index - frame.first < 9);
    const path = "501/" + i + ".png";
    const pose = placement(path, i);
    assert.deepEqual(placement(path, i), pose);
    assert(Math.abs(pose.angle) <= (7 * Math.PI) / 180);
    angles.push(pose.angle);
    if (i > 0) {
      const t = i * interval;
      const before = sample(t).scroll - sample(t - 1).scroll;
      const after = sample(t + 1).scroll - sample(t).scroll;
      assert(before > 0 && Math.abs(before - after) < 1e-8);
    }
  }
  assert(Math.min(...angles) < -0.1 && Math.max(...angles) > 0.1);
  for (const gap of [interval, albumDuration(1, 38) - 1800]) {
    assert.equal(pop(0, gap).opacity, 0);
    assert(pop(92, gap).scale > 1.6);
    assert(pop(gap - 96, gap).scale < 1);
    assert(pop(gap - 48, gap).scale > 1.05);
    assert(Math.abs(pop(gap, gap).scale - 1) < 1e-8);
  }
}

// Use distinct URLs so browser caching cannot hide an O(n) catch-up loop.
// The fixture replaces only the manifest in memory, never the user's assets.
export async function stressAlbum(page, html) {
  const inputs = Array.from(
    { length: count },
    (_, i) => "501/test-" + i + ".png",
  );
  const fixture = readFileSync(html, "utf8").replace(
    /(<script type="application\/json" id="story">)(.*?)(<\/script>)/s,
    (_, a, json, b) =>
      a + JSON.stringify({ ...JSON.parse(json), photos: inputs }) + b,
  );
  const images = Array.from({ length: 8 }, (_, i) =>
    readFileSync("assets/501/00" + (i + 1) + ".png"),
  );
  const requested = [];
  await page.route("**/index.html*", (route) =>
    route.fulfill({ contentType: "text/html", body: fixture }),
  );
  await page.route("**/501/test-*.png", (route) => {
    const i = Number(/test-(\d+)/.exec(route.request().url())[1]);
    requested.push(i);
    return route.fulfill({
      contentType: "image/png",
      body: images[i % images.length],
    });
  });
  await page.reload();
  await page.waitForFunction(() => window.movie);
  const end = await page.evaluate(async () => {
    await movie.seek(movie.length);
    return document.querySelector("canvas").toDataURL();
  });
  assert(requested.includes(count - 1));
  assert(
    requested.length <= 11 && requested.every((i) => i < 2 || i >= count - 9),
  );
  const cold = requested.length;
  requested.length = 0;
  const result = await page.evaluate(async (count) => {
    const canvas = document.querySelector("canvas");
    const c = canvas.getContext("2d");
    const draw = c.drawImage.bind(c);
    let draws = 0,
      maxDraws = 0;
    c.drawImage = (...args) => {
      draws++;
      draw(...args);
    };
    const start = movie.beats.at(-1).start;
    const total = count + movie.beats.flatMap((b) => b.memories).length;
    const gap = (movie.length - start - 1800) / total;
    const right = document.createElement("canvas");
    right.width = canvas.width * 0.44;
    right.height = canvas.height;
    function letter() {
      right.getContext("2d").drawImage(canvas, right.width - canvas.width, 0);
      return right.toDataURL();
    }
    await movie.seek(start);
    const blank = letter();
    await movie.seek(start + 92);
    const clear = letter() === blank;
    const left = canvas.toDataURL();
    await movie.seek(start + gap - 1);
    const changed = left !== canvas.toDataURL();
    for (let i = 0; i < total; i++) {
      draws = 0;
      await movie.seek(start + gap * i + 92);
      maxDraws = Math.max(draws, maxDraws);
    }
    await movie.seek(movie.length);
    const last = canvas.toDataURL();
    const written = letter() !== blank;
    await movie.seek(start + 92);
    const replay = canvas.toDataURL() === left;
    delete c.drawImage;
    return { maxDraws, clear, changed, written, replay, last };
  }, count);
  assert(result.clear, "First enlarged photo must stay clear of the letter");
  assert(result.written, "Writing must change pixels on the right");
  assert(result.changed, "Enlargement and landing must differ");
  assert(result.replay, "Seeking back must restore the enlarged first photo");
  assert.equal(
    result.last === end,
    true,
    "Direct seek and sequential playback must agree",
  );
  assert(result.maxDraws >= 4 && result.maxDraws <= 11);
  assert.equal(new Set(requested).size, count);
  assert(requested.length <= count + 3);
  return (
    "500 photos / cold End " +
    cold +
    " loads / max " +
    result.maxDraws +
    " output draws per sampled frame / letter isolation & replay"
  );
}
