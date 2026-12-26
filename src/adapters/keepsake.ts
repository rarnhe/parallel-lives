import { ease, type Scene } from "../domain/story.ts";
import { loadImage } from "./images.ts";

export type Photo = string | Scene;
export const city = (s: Scene) =>
  s.chapter + (s.lane === "J" ? "" : s.lane) + ".png";

// A memory is a recipe, not a retained framebuffer. Rebuild the same print
// when seeking straight to the album, even if the transition was skipped.
export async function snapshot(scene: Scene, width: number) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = width),
    h = (canvas.height = scene.lane === "J" ? width / 2 : width);
  const d = canvas.getContext("2d")!;
  d.fillStyle = "#fff8e9";
  d.fillRect(0, 0, w, h);
  const bg = await loadImage(city(scene));
  const crop = (bg.naturalHeight * w) / h;
  d.drawImage(
    bg,
    (bg.naturalWidth - crop) / 2,
    0,
    crop,
    bg.naturalHeight,
    0,
    0,
    w,
    h,
  );
  bg.removeAttribute("src");
  d.fillStyle = "#fff6df55";
  d.fillRect(0, 0, w, h);
  for (let k = 0; k <= 4; k++) {
    const img = await loadImage(scene.id + "/" + k + ".png");
    d.drawImage(img, 0, 0, w, h);
    img.removeAttribute("src");
  }
  return canvas;
}

export function collect(
  c: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  scene: Scene,
  u: number,
) {
  const w = scene.lane === "J" ? 1920 : 960;
  const right = scene.lane === "R";
  const dir = right ? 1 : -1;
  const shrink = ease((u - 0.16) / 0.39);
  const travel = 0.22 * shrink + 0.64 * ease((u - 0.48) / 0.39);
  const scale = 1 + 0.022 * Math.sin(Math.PI * ease(u / 0.16)) - 0.51 * shrink;
  const edge = 22 * ease((u - 0.08) / 0.12);
  c.save();
  c.translate(right ? 960 : 0, 0);
  c.beginPath();
  c.rect(0, 0, w, 960);
  c.clip();
  c.translate(w * (0.5 + dir * travel), 480 - 90 * shrink);
  c.rotate(dir * 0.075 * shrink);
  c.scale(scale, scale);
  c.fillStyle = "#fffbf1";
  c.shadowColor = "#583a2844";
  c.shadowOffsetY = 10;
  c.shadowBlur = 20;
  c.fillRect(-w / 2 - edge, -480 - edge, w + edge * 2, 960 + edge * 3);
  c.shadowColor = "transparent";
  c.drawImage(image, -w / 2, -480, w, 960);
  c.restore();
}
