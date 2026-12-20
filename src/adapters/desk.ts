import { ease, type Frame } from "../domain/story.ts";
import { Pictures } from "./images.ts";
import { PerspectiveCamera, Vector3 } from "three";
type C = CanvasRenderingContext2D;
function sheet(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}
function pose(name: string) {
  let seed = 17;
  for (const ch of name) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const unit = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  return [unit() * 105, unit() * 76, (unit() * Math.PI) / 10];
}
export function desk(photos: string[]) {
  const images = new Pictures(),
    history = sheet(1024, 1024),
    surface = sheet(1920, 1080);
  const checkpoints = new Map<number, HTMLCanvasElement>();
  let baked = 0;
  const camera = new PerspectiveCamera(36, 16 / 9, 1, 6000);
  camera.position.z = 1662;
  camera.updateMatrixWorld();
  const tilt = (18 * Math.PI) / 180;
  // Project the tabletop in narrow horizontal bands, including its letter and shadows.
  const rows = Array.from({ length: 541 }, (_, i) => {
    const y = 540 - i * 2;
    const p = new Vector3(960, y * Math.cos(tilt), -y * Math.sin(tilt)).project(
      camera,
    );
    return [p.x * 960, (1 - p.y) * 540];
  });
  async function photo(c: C, i: number, u = 1) {
    const img = await images.get(photos[i]),
      [dx, dy, angle] = pose(photos[i]);
    const a = ease(u / 0.72),
      bounce = Math.sin(Math.PI * ease((u - 0.72) / 0.28));
    const size =
      Math.min(710 / img.width, 726 / img.height) *
      (0.9 + 0.1 * a + 0.055 * bounce);
    const w = img.width * size,
      h = img.height * size;
    c.save();
    c.translate(512 + dx, 500 + dy - 340 * (1 - a));
    c.rotate(angle * (2 - a));
    c.scale(1, 0.82 + 0.18 * a);
    c.globalAlpha = ease(u * 5);
    c.shadowColor = "#321d1477";
    c.shadowBlur = 9 + 32 * (1 - a);
    c.shadowOffsetY = 7 + 34 * (1 - a);
    c.fillStyle = "#fffaf0";
    c.fillRect(-w / 2 - 15, -h / 2 - 15, w + 30, h + 56);
    c.shadowColor = "transparent";
    c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
  }
  return async function draw(c: C, f: Frame, cover?: HTMLCanvasElement) {
    const t = Math.max(0, f.deskMs),
      i = Math.min(photos.length - 1, Math.floor(t / 2800)),
      count = Math.max(0, i - 2);
    const h = history.getContext("2d")!;
    if (count < baked || count > baked + 10) {
      const key = Math.max(
        0,
        ...[...checkpoints.keys()].filter((x) => x <= count),
      );
      if (key > baked || count < baked) {
        h.clearRect(0, 0, 1024, 1024);
        baked = key;
        if (key) h.drawImage(checkpoints.get(key)!, 0, 0);
      }
    }
    while (baked < count) {
      await photo(h, baked++);
      if (baked % 10 === 0) {
        const save = sheet(1024, 1024);
        save.getContext("2d")!.drawImage(history, 0, 0);
        checkpoints.set(baked, save);
        if (checkpoints.size > 3)
          checkpoints.delete(checkpoints.keys().next().value!);
      }
      images.keep(new Set(["5.png", ...photos.slice(baked, i + 3)]));
    }
    const keep = new Set(["5.png", ...photos.slice(count, i + 3)]);
    images.keep(keep);
    for (const p of photos.slice(i + 1, i + 3))
      void images.get(p).catch(() => {});
    const d = surface.getContext("2d")!;
    d.fillStyle = "#cca880";
    d.fillRect(0, 0, 1920, 1080);
    for (let y = 0; y < 1080; y += 8) {
      d.fillStyle = "rgba(92,48,21," + (0.035 + 0.025 * Math.sin(y)) + ")";
      d.fillRect(0, y, 1920, 3);
    }
    d.globalAlpha = 0.33;
    d.drawImage(await images.get("5.png"), 0, 0, 1920, 1080);
    d.globalAlpha = 1;
    d.save();
    d.translate(25, 40);
    d.beginPath();
    d.rect(0, -40, 1024, 1080);
    d.clip();
    if (cover) {
      d.save();
      d.translate(512, 500);
      d.rotate(-0.09);
      d.fillStyle = "ivory";
      d.fillRect(-394, -228, 788, 472);
      d.drawImage(cover, -380, -214, 760, 428);
      d.restore();
    }
    d.drawImage(history, 0, 0);
    for (let j = count; j <= i; j++)
      await photo(d, j, Math.min(1, (t - j * 2800) / 1200));
    d.restore();
    d.save();
    d.translate(1100, 106);
    d.rotate(0.025);
    d.shadowColor = "#41240866";
    d.shadowBlur = 24;
    d.shadowOffsetY = 14;
    d.fillStyle = "#fff8e7";
    d.fillRect(0, 0, 722, 875);
    d.shadowColor = "transparent";
    d.beginPath();
    d.rect(0, 0, 722, 875);
    d.clip();
    d.fillStyle = "#43352c";
    d.font = "36px KaiTi, STKaiti, cursive";
    const s = f.slots[0].s,
      notes = s.captions ?? [];
    let remaining = Math.floor(
      Array.from(notes.map((r) => r.text).join("")).length *
        ease(t / (s.holdMs! - 1400)),
    );
    for (const row of notes) {
      let x = row.x * 722,
        y = row.y * 875;
      for (const ch of row.text) {
        if (remaining-- <= 0) break;
        const w = d.measureText(ch).width;
        if (ch === "\n" || x + w > 703) {
          x = row.x * 722;
          y += 48;
          if (ch === "\n") continue;
        }
        d.fillText(ch, x, y);
        x += w;
      }
    }
    d.restore();
    c.save();
    c.globalAlpha = ease((f.deskMs + 4000) / 2600);
    c.fillStyle = "#ad825b";
    c.fillRect(0, 0, 1920, 1080);
    rows
      .slice(0, -1)
      .forEach(([w, y], r) =>
        c.drawImage(
          surface,
          0,
          r * 2,
          1920,
          2,
          960 - w,
          y,
          w * 2,
          rows[r + 1][1] - y + 0.6,
        ),
      );
    c.restore();
  };
}
