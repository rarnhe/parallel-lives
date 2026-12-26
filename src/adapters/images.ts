export const url = (path: string) =>
  "assets/" + path.split("/").map(encodeURIComponent).join("/");
async function readImage(path: string, mode: "sync" | "async") {
  const img = new Image();
  img.decoding = mode;
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(Error("无法读取 " + path));
    img.src = url(path);
  });
  if (!img.naturalWidth || !img.naturalHeight) throw Error("无效图片 " + path);
  return img;
}
export async function loadImage(path: string) {
  const img = await readImage(path, "async");
  try {
    await img.decode();
    return img;
  } catch {
    // Chromium may reject an explicit decode after a successful file: load.
    // Retry using the native onload + synchronous canvas drawing path.
    img.removeAttribute("src");
    return readImage(path, "sync");
  }
}
async function picture(path: string, max: number) {
  const img = await readImage(path, "sync");
  const scale = Math.min(
    1,
    max / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.removeAttribute("src");
  return c;
}
export class Pictures {
  items = new Map<string, Promise<HTMLCanvasElement>>();
  constructor(private limit = 1536) {}
  get(path: string) {
    let item = this.items.get(path);
    if (!item) {
      item = picture(path, this.limit);
      this.items.set(path, item);
    }
    return item;
  }
  keep(keys: Set<string>) {
    for (const k of this.items.keys()) if (!keys.has(k)) this.items.delete(k);
  }
}
