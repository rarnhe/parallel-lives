import { desk } from "./desk.ts";
import { progress } from "./progress.ts";
import { Pictures, url } from "./images.ts";
import * as T from "three";
import { ease, type Frame } from "../domain/story.ts";
import type { Assets, Renderer } from "../ports/index.ts";
export function theatre(
  canvas: HTMLCanvasElement,
  photos: string[],
  width = 1920,
): Renderer {
  const local = location.protocol === "file:";
  canvas.width = width;
  canvas.height = (width * 9) / 16;
  const output = canvas.getContext("2d")!;
  output.scale(width / 1920, width / 1920);
  const pictures = new Pictures(width),
    drawDesk = desk(photos, width);
  const gl = local
    ? null
    : new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
  gl?.setSize(width, (width * 9) / 16, false);
  if (gl) gl.autoClear = false;
  gl?.setClearColor(0xfff8e9, 0);
  const camera = new T.PerspectiveCamera(25, 1, 1, 8000);
  const distance = 480 / Math.tan((25 * Math.PI) / 360);
  camera.position.z = distance;
  const stage = new T.Scene(),
    plane = new T.PlaneGeometry(1, 1);
  const cache = new Map<string, ReturnType<typeof texture>>();
  function texture(bitmap: ImageBitmap) {
    const map = new T.Texture(bitmap);
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    const sample = document.createElement("canvas");
    sample.width = (bitmap.width / bitmap.height) * 256;
    sample.height = 256;
    const ctx = sample.getContext("2d")!;
    ctx.translate(0, 256);
    ctx.scale(1, -1);
    ctx.drawImage(bitmap, 0, 0, sample.width, 256);
    const pixels = ctx.getImageData(0, 0, sample.width, 256).data;
    let bottom = 1,
      center = 0.5;
    for (let y = 255; y >= 0; y--) {
      let count = 0,
        sum = 0;
      for (let x = 0; x < sample.width; x++)
        if (pixels[(y * sample.width + x) * 4 + 3] > 64) {
          count++;
          sum += x;
        }
      if (count >= 3) {
        bottom = (y + 1) / 256;
        center = sum / count / sample.width;
        break;
      }
    }
    return {
      map,
      bottom,
      center,
      dispose() {
        bitmap.close();
        map.dispose();
      },
    };
  }
  function status(f: Frame) {
    const c = output;
    progress(c, f);
    c.fillStyle = "#343c40";
    c.textAlign = "center";
    // Local coordinates stay relative to each stage, including in exported frames.
    for (const [i, { s }] of f.slots.entries()) {
      const w = f.joint ? 1920 : 960;
      c.save();
      c.translate(i * w, 0);
      c.beginPath();
      c.rect(0, 0, w, 960);
      c.clip();
      c.globalAlpha =
        f.cards.find((v) => v.scene === s && v.layer === "0")?.opacity ?? 0;
      c.font = 'bold 36px "Microsoft YaHei",sans-serif';
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.strokeStyle = "#fff8e9";
      c.lineWidth = 6;
      for (const { text, x, y } of s.captions ?? []) {
        if (!text) continue;
        c.strokeText(text, x * w, y * 960, w - 24);
        c.fillText(text, x * w, y * 960, w - 24);
      }
      c.restore();
    }
  }
  const path = (v: Frame["cards"][number]) =>
    v.scene.id + "/" + v.layer + ".png";
  let cover: HTMLCanvasElement | undefined;
  async function render(f: Frame, preload: string[]) {
    if (f.desk) {
      pictures.keep(new Set());
      cache.forEach((t) => t.dispose());
      cache.clear();
      await drawDesk(output, f, cover);
      return;
    }
    const names = new Set(f.cards.map(path));
    for (const id of preload)
      for (const k of ["0", "1", "2", "3", "4", "4-1"])
        names.add(id + "/" + k + ".png");
    const bg = (s: Frame["slots"][number]["s"]) =>
      s.chapter + (s.lane === "J" ? "" : s.lane) + ".png";
    const keys = new Set(
      [...f.slots, ...f.nextSlots]
        .filter((x) => x.s.chapter !== 5)
        .map((x) => bg(x.s)),
    );
    if (local) f.cards.forEach((v) => keys.add(path(v)));
    pictures.keep(keys);
    const ready = new Map<string, HTMLCanvasElement>();
    for (const n of keys) ready.set(n, await pictures.get(n));
    function cities(slots: Frame["slots"], opacity: number) {
      for (const [i, { s }] of slots.entries()) {
        const img = ready.get(bg(s));
        if (!img) continue;
        output.save();
        output.globalAlpha = opacity;
        const w = slots.length === 1 ? 1920 : 960;
        output.drawImage(
          img,
          (img.width - (img.height * w) / 960) / 2,
          0,
          (img.height * w) / 960,
          img.height,
          i * w,
          0,
          w,
          960,
        );
        output.restore();
      }
    }
    output.fillStyle = "#fff8e9";
    output.fillRect(0, 0, 1920, 1080);
    cities(f.slots, 1);
    if (f.u > 0) cities(f.nextSlots, ease((f.u - 0.32) / 0.29));
    output.fillStyle = "#fff6df55";
    output.fillRect(0, 0, 1920, 960);
    // file: images can be drawn, but cannot be read back as WebGL textures.
    if (!gl) {
      for (const v of f.cards
        .slice()
        .sort((a, b) => parseInt(a.layer) - parseInt(b.layer))) {
        const w = v.scene.lane === "J" ? 1920 : 960,
          x = v.scene.lane === "R" ? 960 : 0;
        const img = ready.get(path(v))!;
        output.save();
        output.globalAlpha = v.opacity;
        if (!f.merge) {
          output.beginPath();
          output.rect(x, 0, w, 960);
          output.clip();
        }
        const theta = (v.fold * Math.PI) / 2;
        const strips = v.fold ? 48 : 1;
        function point(j: number) {
          const h = 960 * (1 - j / strips),
            k = distance / (distance + h * Math.sin(theta));
          return { y: 480 + (480 - h * Math.cos(theta)) * k, w: w * k };
        }
        for (let j = 0; j < strips; j++) {
          const a = point(j),
            b = point(j + 1);
          output.drawImage(
            img,
            0,
            (img.height * j) / strips,
            img.width,
            img.height / strips,
            x + w * v.shift + (w - a.w) / 2,
            a.y,
            a.w,
            b.y - a.y + (strips > 1 ? 0.35 : 0),
          );
        }
        output.restore();
      }
    } else {
      for (const name of names) {
        let item = cache.get(name);
        if (!item) {
          try {
            item = texture(
              await createImageBitmap(await (await fetch(url(name))).blob(), {
                imageOrientation: "flipY",
                resizeHeight: width / 2,
                resizeQuality: "high",
              }),
            );
          } catch {
            throw Error("解码失败 " + name);
          }
        }
        cache.delete(name);
        cache.set(name, item);
      }
      for (const [key, item] of cache)
        if (cache.size > names.size && !names.has(key)) {
          item.dispose();
          cache.delete(key);
        }
      gl.setScissorTest(false);
      gl.clear();
      gl.setScissorTest(true);
      const scale = width / 1920;
      for (const lane of ["L", "R", "J", "cross"]) {
        const full = lane === "J" || lane === "cross",
          w = full ? 1920 : 960,
          x = lane === "R" ? 960 : 0;
        gl.setViewport(x * scale, 120 * scale, w * scale, 960 * scale);
        gl.setScissor(x * scale, 120 * scale, w * scale, 960 * scale);
        camera.aspect = w / 960;
        camera.updateProjectionMatrix();
        const materials: T.MeshBasicMaterial[] = [];
        for (const v of f.cards) {
          const { scene: s, layer: k } = v,
            hero = k.startsWith("4"),
            cross = hero && s.lane !== "J" && f.merge > 0;
          if ((cross ? "cross" : s.lane) !== lane) continue;
          const data = cache.get(path(v))!,
            order = hero ? 4 : +k,
            z = order * 4,
            ratio = (distance - z) / distance;
          const span = s.lane === "J" ? 1920 : 960;
          const anchor = data.bottom;
          const pivot = new T.Group();
          const side = s.lane === "R" ? 1 : -1;
          const align = k === "4-1";
          const pos =
            (cross ? side * 480 : 0) +
            span * (v.shift + (align ? 0.5 - data.center : 0));
          const y = align ? data.bottom - 0.86 : 0;
          pivot.position.set(pos * ratio, (0.5 - anchor + y) * 960 * ratio, z);
          pivot.rotation.x = (-v.fold * Math.PI) / 2;
          function add(shadow: boolean) {
            const mat = new T.MeshBasicMaterial({
              map: data.map,
              transparent: true,
              depthWrite: false,
              depthTest: false,
              opacity:
                v.opacity *
                (shadow ? 0.13 : 1) *
                (1 - ease((v.fold - 0.84) / 0.16)),
              color: shadow ? 0x392615 : 0xffffff,
              side: T.DoubleSide,
              forceSinglePass: true,
            });
            materials.push(mat);
            const mesh = new T.Mesh(plane, mat);
            mesh.scale.set(span * ratio, 960 * ratio, 1);
            mesh.position.set(
              shadow ? 5 : 0,
              (anchor - 0.5) * 960 * ratio - (shadow ? 9 : 0),
              0,
            );
            mesh.renderOrder = order * 2 + (shadow ? 0 : 1);
            pivot.add(mesh);
          }
          if (order) add(true);
          add(false);
          stage.add(pivot);
        }
        if (stage.children.length) gl.render(stage, camera);
        stage.clear();
        materials.forEach((m) => m.dispose());
      }
      gl.setScissorTest(false);
      gl.setViewport(0, 0, width, canvas.height);
      output.drawImage(gl.domElement, 0, 0, 1920, 1080);
    }
    status(f);
    if (f.landing) {
      if (!cover) {
        cover = document.createElement("canvas");
        cover.width = width;
        cover.height = canvas.height;
      }
      const photo = cover;
      photo.getContext("2d")!.drawImage(canvas, 0, 0);
      await drawDesk(output, f);
      const v = ease((4000 + f.deskMs) / 3800);
      output.save();
      output.translate(960 - 400 * v, 540);
      output.rotate(-0.09 * v);
      const w = 1920 - 1160 * v,
        h = (w * 9) / 16;
      output.fillStyle = "ivory";
      output.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 45);
      output.drawImage(photo, -w / 2, -h / 2, w, h);
      output.restore();
    }
  }
  return {
    render,
    dispose() {
      cache.forEach((t) => t.dispose());
      plane.dispose();
      gl?.dispose();
    },
  };
}
