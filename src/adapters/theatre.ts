import * as T from "three";
import { ease, type Frame } from "../domain/story.ts";
import type { Assets, Renderer } from "../ports/index.ts";
export function theatre(
  canvas: HTMLCanvasElement,
  repo: Assets,
  config: any,
  width = 1920,
): Renderer {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  gl.setSize(width, (width * 9) / 16, false);
  gl.autoClear = false;
  gl.setClearColor(0xfff8e9);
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
  const hud = document.createElement("canvas");
  hud.width = width;
  hud.height = canvas.height;
  const ctx = hud.getContext("2d")!;
  ctx.scale(width / 1920, width / 1920);
  const overlay = new T.CanvasTexture(hud);
  overlay.colorSpace = T.SRGBColorSpace;
  overlay.generateMipmaps = false;
  overlay.minFilter = T.LinearFilter;
  const orth = new T.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  orth.position.z = 1;
  const panel = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map: overlay,
      transparent: true,
      depthTest: false,
    }),
  );
  panel.scale.set(2, 2, 1);
  function status(f: Frame) {
    const c = ctx,
      p = config.progress || {},
      ink = "#343c40",
      gold = p.jointColor || "#ad7735";
    c.clearRect(0, 0, 1920, 1080);
    const join = f.joint ? 1 : ease((f.merge - 0.3) / 0.2);
    function line(
      x: number,
      y: number,
      x2: number,
      y2: number,
      color: string,
      w = 3,
    ) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
    }
    function dot(x: number, y: number, r: number, color: string) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    function silhouette(x: number, female: boolean, age: number, hand = false) {
      c.save();
      c.translate(x, 1045);
      const s = hand ? 1 : 0.64 + 0.12 * age;
      c.scale(female ? -s : s, s);
      c.lineCap = "round";
      dot(0, -55, 9, ink);
      if (female) dot(-7, -62, 6, ink);
      line(0, -42, 0, -23, ink, 13);
      if (female) {
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(0, -46);
        c.lineTo(-13, -17);
        c.lineTo(12, -17);
        c.fill();
      }
      if (age === 2) line(-9, -39, -9, -27, ink, 8);
      for (const d of [-1, 1]) {
        line(0, -21, 9 * d, -3, ink, 6);
        line(0, -40, d > 0 && hand ? 22 : 13 * d, -28, ink, 5);
      }
      c.restore();
    }
    c.globalAlpha = 1 - join;
    line(960, 0, 960, 960, "#e4daca", 4);
    c.globalAlpha = 1;
    c.fillStyle = "#fff8e9";
    c.fillRect(0, 960, 1920, 120);
    if (p.visible !== false) {
      line(68, 1046, 1852, 1046, "#dfd5c5");
      const together = f.joint || f.merge >= 0.55;
      if (!f.joint)
        f.progress.forEach((v, i) => {
          const start = i ? 1852 : 68,
            x = start + (i ? -1 : 1) * 870 * v;
          line(
            start,
            1046,
            x,
            1046,
            i ? p.rightColor || "#d88974" : p.leftColor || "#537e91",
            5,
          );
          if (!together) silhouette(x, !!i, f.slots[i].s.chapter);
        });
      if (together) {
        const x = 960 + (f.joint ? f.progress[0] * 840 : 0);
        line(960, 1046, x, 1046, gold, 5);
        silhouette(x - 22, false, 3, true);
        silhouette(x + 22, true, 3, true);
      }
    }
    c.textAlign = "center";
    c.fillStyle = ink;
    c.font = "26px Georgia,serif";
    c.globalAlpha = f.joint ? 1 : 1 - join;
    f.slots.forEach(({ s }, i) =>
      c.fillText(
        "0" +
          s.chapter +
          "   /   " +
          [s.year, s.title, s.location].filter(Boolean).join("   ·   "),
        f.joint ? 470 : 480 + i * 960,
        f.joint ? 1010 : 1006,
        700,
      ),
    );
    c.globalAlpha = 1;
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
    overlay.needsUpdate = true;
  }
  const path = (v: Frame["cards"][number]) =>
    v.scene.id + "/" + v.layer + ".png";
  async function render(f: Frame, preload: string[]) {
    const names = new Set(f.cards.map(path));
    for (const id of preload)
      for (const k of ["0", "1", "2", "3", "4", "4-1"])
        names.add(id + "/" + k + ".png");
    for (const name of names) {
      let item = cache.get(name);
      if (!item) {
        try {
          item = texture(
            await createImageBitmap(repo.file(name), {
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
        const anchor =
          s.layers?.[k]?.hingeY ??
          (config.paper?.hinge === "canvas-bottom" ? 1 : data.bottom);
        const pivot = new T.Group();
        const side = s.lane === "R" ? 1 : -1;
        const align = k === "4-1" && config.character?.autoAlign !== false;
        const pos =
          (cross ? side * 480 : 0) +
          span *
            (v.shift +
              (align ? (s.character?.anchorX ?? 0.5) - data.center : 0));
        const y = align ? data.bottom - (s.character?.anchorY ?? 0.86) : 0;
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
        if (order && config.paper?.shadow !== false) add(true);
        add(false);
        stage.add(pivot);
      }
      if (stage.children.length) gl.render(stage, camera);
      stage.clear();
      materials.forEach((m) => m.dispose());
    }
    gl.setScissorTest(false);
    gl.setViewport(0, 0, width, canvas.height);
    status(f);
    gl.render(panel, orth);
  }
  return {
    render,
    dispose() {
      cache.forEach((t) => t.dispose());
      plane.dispose();
      overlay.dispose();
      panel.material.dispose();
      gl.dispose();
    },
  };
}
