import { timeline, identify, evaluate } from "../domain/story.ts";
import type { Assets, Renderer, Clock } from "../ports/index.ts";
export async function catalog(
  repo: Assets,
  captions: Record<string, import("../domain/story.ts").Caption[]>,
) {
  const scenes = [];
  for (const id of new Set(repo.names.map((n) => n.split("/")[0]))) {
    const s = identify(id);
    if (
      !s ||
      s.chapter === 5 ||
      !repo.names.some((n) => n.startsWith(id + "/"))
    )
      continue;
    scenes.push({ ...s, captions: captions[id] || [] });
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
  return { beats: timeline(scenes) };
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
  let coverReady = false;
  const seek = async (t: number) => {
    time = Math.min(length, Math.max(0, t));
    const frame = evaluate(beats, time);
    const current = beats[frame.index];
    const preload = [...current.slots, ...(beats[frame.index + 1]?.slots ?? [])]
      .filter((slot) => slot.s.chapter !== 5)
      .map((slot) => slot.s.id);
    if (frame.desk && !coverReady) {
      await renderer.render(evaluate(beats, current.start - 1), []);
      coverReady = true;
    }
    await renderer.render(frame, preload);
    if (frame.landing) coverReady = true;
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
