import { snapshot, type Photo } from "./keepsake.ts";
import { albumFrame, placement, pop } from "../domain/album.ts";
import { ease, type Caption, type Frame } from "../domain/story.ts";
import { loadImage } from "./images.ts";
type C = CanvasRenderingContext2D;
function sheet(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}

// Perspective of the original 18° tabletop. Static scenery is projected once.
const tilt = Math.PI / 10;
function project(x: number, y: number) {
  const k = 1662 / (1662 + (540 - y) * Math.sin(tilt));
  return {
    x: 960 + (x - 960) * k,
    y: 540 + (y - 540) * Math.cos(tilt) * k,
    k,
  };
}

async function tabletop() {
  const surface = sheet(1920, 1080);
  const d = surface.getContext("2d")!;
  d.fillStyle = "#cca880";
  d.fillRect(0, 0, 1920, 1080);
  for (let y = 0; y < 1080; y += 8) {
    d.fillStyle = "rgba(92,48,21," + (0.035 + 0.025 * Math.sin(y)) + ")";
    d.fillRect(0, y, 1920, 3);
  }
  d.globalAlpha = 0.33;
  const bg = await loadImage("5.png");
  d.drawImage(bg, 0, 0, 1920, 1080);
  bg.removeAttribute("src");
  d.globalAlpha = 1;
  d.translate(1100, 106);
  d.rotate(0.025);
  d.shadowColor = "#41240866";
  d.shadowBlur = 24;
  d.shadowOffsetY = 14;
  d.fillStyle = "#fff8e7";
  d.fillRect(0, 0, 722, 875);
  const base = sheet(1920, 1080);
  const b = base.getContext("2d")!;
  b.fillStyle = "#ad825b";
  b.fillRect(0, 0, 1920, 1080);
  for (let y = 0; y < 1080; y += 2) {
    const p = project(0, y);
    b.drawImage(
      surface,
      0,
      y,
      1920,
      2,
      p.x,
      p.y,
      1920 * p.k,
      project(0, y + 2).y - p.y + 0.6,
    );
  }
  return base;
}

function letter(notes: Caption[], base: HTMLCanvasElement) {
  const layer = sheet(1920, 1080);
  const d = layer.getContext("2d")!;
  d.drawImage(base, 0, 0);
  d.fillStyle = "#43352c";
  d.font = '36px KaiTi, STKaiti, "Noto Serif CJK SC", serif';
  function point(x: number, y: number) {
    const cos = Math.cos(0.025),
      sin = Math.sin(0.025);
    return project(1100 + x * cos - y * sin, 106 + x * sin + y * cos);
  }
  function clipPaper() {
    d.save();
    d.beginPath();
    for (const [x, y] of [
      [0, 0],
      [722, 0],
      [722, 875],
      [0, 875],
    ]) {
      const p = point(x, y);
      d.lineTo(p.x, p.y);
    }
    d.clip();
  }
  clipPaper();
  const glyphs: { ch: string; x: number; y: number }[] = [];
  for (const row of notes) {
    let x = row.x * 722,
      y = row.y * 875;
    for (const ch of row.text) {
      const w = d.measureText(ch).width;
      if (ch === "\n" || x + w > 703) {
        x = row.x * 722;
        y += 48;
      }
      glyphs.push({ ch, x, y });
      if (ch !== "\n") x += w;
    }
  }
  let written = 0;
  return (progress: number) => {
    const count = Math.floor(progress * glyphs.length);
    if (written > count) {
      written = 0;
      d.restore();
      d.drawImage(base, 0, 0);
      clipPaper();
    }
    while (written < count) {
      const { ch, x, y } = glyphs[written++];
      if (ch === "\n") continue;
      const p = point(x, y);
      d.save();
      d.translate(p.x, p.y);
      d.rotate(0.025);
      d.scale(p.k, Math.cos(tilt) * p.k * p.k);
      d.fillText(ch, 0, 0);
      d.restore();
    }
    return layer;
  };
}

// Bake the mat and soft shadow when decoding, never in the animation loop.
async function print(source: Photo, index: number, density: number) {
  const path = typeof source === "string" ? source : source.id;
  const img =
    typeof source === "string"
      ? await loadImage(source)
      : await snapshot(source, Math.ceil(528 * density));
  const fit = Math.min(528 / img.width, 448 / img.height);
  const w = img.width * fit,
    h = img.height * fit;
  const paper = sheet(
    Math.ceil((w + 72) * density),
    Math.ceil((h + 90) * density),
  );
  const d = paper.getContext("2d")!;
  d.scale(density, density);
  d.shadowColor = "#321d1488";
  d.shadowBlur = 12 * density;
  d.shadowOffsetY = 6 * density;
  d.fillStyle = "#fffaf0";
  d.fillRect(26, 22, w + 20, h + 34);
  d.shadowColor = "transparent";
  d.imageSmoothingQuality = "high";
  d.drawImage(img, 36, 32, w, h);
  if (img instanceof HTMLImageElement) img.removeAttribute("src");
  return { paper, w: w + 72, h: h + 90, ...placement(path, index) };
}

function prints(photos: Photo[], density: number) {
  const cache = new Map<number, ReturnType<typeof print>>();
  function get(i: number) {
    let item = cache.get(i);
    if (!item) {
      item = print(photos[i], i, density);
      cache.set(i, item);
    }
    return item;
  }
  let previous = -2;
  let visible: Awaited<ReturnType<typeof print>>[] = [];
  return async (first: number, index: number) => {
    if (index === previous) return visible;
    previous = -2;
    for (const [i, item] of cache) {
      if (i < first || i > index + 2) {
        cache.delete(i);
        void item.then(
          ({ paper }) => {
            paper.width = 0;
          },
          () => {},
        );
      }
    }
    // A jump to the end only decodes the current window, two at a time.
    visible = [];
    for (let i = first; i <= index; i += 2)
      visible.push(
        ...(await Promise.all(i < index ? [get(i), get(i + 1)] : [get(i)])),
      );
    for (let i = index + 1; i <= Math.min(index + 2, photos.length - 1); i++)
      void get(i).catch(() => {});
    previous = index;
    return visible;
  };
}

export function desk(photos: Photo[], width: number) {
  const load = prints(photos, Math.min(3, Math.max(1, width / 1120)));
  let base: HTMLCanvasElement | undefined;
  let write: ReturnType<typeof letter> | undefined;
  return async function draw(c: C, f: Frame, cover?: HTMLCanvasElement) {
    const s = f.slots[0].s;
    const ms = f.deskMs;
    const duration = (f.desk ? s : f.nextSlots[0].s).holdMs!;
    const frame = albumFrame(ms, photos.length, duration);
    base ??= await tabletop();
    const cards = await load(frame.first, frame.index);
    if (f.desk) write ??= letter(s.captions ?? [], base);
    c.save();
    c.globalAlpha = ease((ms + 4000) / 2600);
    c.drawImage(f.desk ? write!(ease(ms / (duration - 1400))) : base, 0, 0);
    c.restore();
    if (!f.desk) return;

    c.save();
    c.beginPath();
    c.rect(0, 0, 1056, 1080);
    c.clip();
    if (cover && frame.scroll < 1000) {
      c.save();
      c.translate(560, 540 - frame.scroll);
      c.rotate(-0.09);
      c.fillStyle = "ivory";
      c.fillRect(-394, -227.75, 788, 472.5);
      c.drawImage(cover, -380, -213.75, 760, 427.5);
      c.restore();
    }
    for (const [offset, card] of cards.entries()) {
      const age = ms - (frame.first + offset) * frame.interval;
      const { scale, focus, opacity } = pop(age, frame.interval);
      const p = project(card.x, card.y - frame.scroll);
      const zoom = scale * (p.k + (1 - p.k) * focus);
      c.save();
      c.globalAlpha = opacity;
      c.translate(
        p.x + (528 - p.x) * focus * 0.92,
        p.y + (545 - p.y) * focus * 0.85,
      );
      c.rotate(card.angle);
      c.scale(zoom, zoom);
      c.drawImage(card.paper, -card.w / 2, -card.h / 2, card.w, card.h);
      c.restore();
    }
    c.restore();
  };
}
