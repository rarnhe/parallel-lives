import { timeline, identify, evaluate } from "../domain/story.ts";
import type { Assets, Renderer, Clock } from "../ports/index.ts";
export async function catalog(repo: Assets) {
  async function json(path: string) {
    return repo.names.includes(path)
      ? JSON.parse(await repo.file(path).text())
      : {};
  }
  const config = await json("story.json"),
    scenes = [];
  for (const id of new Set(repo.names.map((n) => n.split("/")[0]))) {
    const s = identify(id);
    if (!s || !repo.names.some((n) => n.startsWith(id + "/"))) continue;
    const meta = await json(id + "/scene.json");
    scenes.push({ ...meta, ...s, title: meta.title || s.title });
    let size = "";
    for (const k of ["0", "1", "2", "3", "4", "4-1"]) {
      const path = id + "/" + k + ".png",
        file = repo.file(path);
      const h = new DataView(await file.slice(0, 24).arrayBuffer());
      if (
        h.byteLength < 24 ||
        h.getUint32(0) !== 0x89504e47 ||
        h.getUint32(4) !== 0x0d0a1a0a
      )
        throw Error("PNG 无效 " + path);
      const w = h.getUint32(16),
        height = h.getUint32(20);
      if (
        !height ||
        w !== height * (s.chapter === 4 ? 2 : 1) ||
        (size && size !== String(w))
      )
        throw Error("尺寸错误 " + path);
      size = String(w);
    }
  }
  return { config, beats: timeline(scenes, config.playback) };
}
export function player(
  beats: ReturnType<typeof timeline>,
  renderer: Renderer,
  clock: Clock,
) {
  let time = 0,
    until = 0,
    last = 0;
  const length = beats.at(-1)!.end;
  const seek = async (t: number) => {
    time = Math.min(length, Math.max(0, t));
    const frame = evaluate(beats, time);
    const current = beats[frame.index];
    const preload = [
      ...current.slots,
      ...(beats[frame.index + 1]?.slots ?? []),
    ].map((slot) => slot.s.id);
    await renderer.render(frame, preload);
  };
  return {
    seek,
    length,
    get time() {
      return time;
    },
    get playing() {
      return until > time;
    },
    stop() {
      until = 0;
    },
    play(target = length) {
      until = target;
      last = clock.now();
    },
    async tick() {
      const now = clock.now();
      await seek(Math.min(until, time + Math.min(80, now - last)));
      last = now;
    },
  };
}
