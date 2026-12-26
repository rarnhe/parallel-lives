export type Caption = { text: string; x: number; y: number };
export type Scene = {
  id: string;
  captions?: Caption[];
  chapter: number;
  lane: string;
  order: number;
  title: string;
  holdMs?: number;
  transitionMs?: number;
};
export function identify(id: string): Scene | undefined {
  const m = /^([1-5])(\d{2})(.*)$/.exec(id);
  if (!m) return;
  const tag = m[3][0]?.toUpperCase();
  const lane = tag === "L" || tag === "R" ? tag : "J";
  return {
    id,
    chapter: +m[1],
    order: +m[2],
    lane,
    title: m[3].replace(/^[LRJ]?[_ -]*/i, "") || "",
  };
}
type Slot = { s: Scene; p: number; end: number };
export type Beat = {
  slots: Slot[];
  start: number;
  exit: number;
  end: number;
  merge: boolean;
  memories: Scene[];
};
function duration(v: number) {
  if (!Number.isFinite(v) || v <= 0) throw Error("时长必须为正数");
  return v;
}
export function timeline(list: Scene[], options: any = {}) {
  const beats: Beat[] = [];
  const sorted = list
    .slice()
    .sort(
      (a, b) =>
        a.chapter - b.chapter ||
        a.order - b.order ||
        a.id.localeCompare(b.id, "zh", { numeric: true }),
    );
  function lane(l: string, chapter = 0) {
    const all = sorted.filter(
      (s) => s.lane === l && (!chapter || s.chapter === chapter),
    );
    return all.map((s, i) => ({
      s,
      p: chapter ? (chapter - 1 + i / all.length) / 3 : i / all.length,
      end: chapter
        ? (chapter - 1 + (i + 1) / all.length) / 3
        : (i + 1) / all.length,
    }));
  }
  let last: Slot[] = [];
  function add(slots: Slot[]) {
    const prev = beats.at(-1);
    if (prev) {
      prev.merge = slots.length === 1 && prev.slots.length === 2;
      const landing = slots[0].s.chapter === 5;
      if (!prev.merge && !landing) {
        prev.memories = prev.slots.flatMap(({ s }, i) => {
          const dest = slots[i].s;
          if (dest === s) return [];
          return dest.chapter !== s.chapter ||
            /父母|家人|全家|长辈|爷爷|奶奶|外公|外婆|合影|生日|毕业|求婚|领证|婚礼|收藏/.test(
              s.title,
            )
            ? [s]
            : [];
        });
      }
      const ordinary = prev.slots.length === 1 ? 2400 : 1600;
      const transition = prev.memories.length ? 3200 : ordinary;
      prev.end =
        prev.exit +
        duration(
          landing
            ? 4000
            : prev.merge
              ? (options.mergeMs ?? 4000)
              : Math.max(
                  ...prev.slots.map(
                    ({ s }) =>
                      s.transitionMs ?? options.transitionMs ?? transition,
                  ),
                ),
        );
    }
    const start = prev?.end ?? 0,
      exit =
        start +
        duration(
          Math.max(...slots.map((x) => x.s.holdMs ?? options.holdMs ?? 5000)),
        );
    beats.push({ slots, start, exit, end: exit, merge: false, memories: [] });
  }
  for (const l of ["L", "R", "J"])
    if (!lane(l).length) throw Error("缺少轨道 " + l);
  for (const c of [1, 2, 3]) {
    const tracks = ["L", "R"].map((l) => lane(l, c));
    const orders = [...new Set(tracks.flat().map((t) => t.s.order))].sort(
      (a, b) => a - b,
    );
    for (const n of orders) {
      last = tracks.map(
        (track, k) =>
          track.find((t) => t.s.order === n) ??
          last[k] ??
          lane(k ? "R" : "L")[0],
      );
      add(last);
    }
  }
  const joint = lane("J").filter((x) => x.s.chapter !== 5);
  if (!joint.length) throw Error("缺少合屏场景");
  joint.forEach((v, i) => add([{ ...v, p: i / joint.length }]));
  const desk = lane("J").find((x) => x.s.chapter === 5);
  if (desk) add([desk]);
  return beats;
}
export const ease = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
export function evaluate(b: Beat[], time: number) {
  const index = Math.max(
      0,
      b.findLastIndex((x) => x.start <= time),
    ),
    a = b[index],
    next = b[index + 1];
  const desk = a.slots[0].s.chapter === 5;
  const landing = next?.slots[0].s.chapter === 5 && time >= a.exit;
  const jointStart = b.find((x) => x.slots.length === 1)?.start ?? a.end;
  const jointEnd =
    b.find((x) => x.slots[0].s.chapter === 5)?.start ?? b.at(-1)!.end;
  const jointTime = Math.max(
    0,
    Math.min(
      1,
      (time - jointStart) / Math.max(1, jointEnd - jointStart - 4000),
    ),
  );
  const u =
    next && !landing ? Math.max(0, (time - a.exit) / (a.end - a.exit)) : 0;
  const cards: {
    scene: Scene;
    layer: string;
    opacity: number;
    shift: number;
  }[] = [];
  function card(scene: Scene, layer: string, opacity = 1, shift = 0) {
    if (opacity > 0 && Math.abs(shift) < 1)
      cards.push({ scene, layer, opacity, shift });
  }
  const memories = u > 0 ? a.memories : [];
  const progress = a.slots.map(({ s, p }, i) => {
    const dest = next?.slots[i]?.s;
    const v = dest === s ? 0 : u;
    const dir = i ? -1 : 1;
    const collecting = memories.includes(s);
    // Each plane travels intact. The opposite lane mirrors the camera.
    for (let k = 0; k < 4; k++) {
      const delay = (3 - k) * 0.035;
      const drift = ease((v - delay) / (a.merge ? 0.48 : 0.76));
      if (!collecting) card(s, String(k), 1, -dir * drift);
      if (dest && v > 0) {
        const enter = a.merge
          ? ease((v - 0.45 - delay) / 0.44)
          : collecting
            ? ease((v - 0.28 - delay) / 0.53)
            : drift;
        card(dest, String(k), 1, dir * (1 - enter));
      }
    }
    // Give the framed portrait room to clear the centre before the walking pose appears.
    const walk = ease((v - (collecting ? 0.63 : 0.12)) / 0.1);
    const arrive = ease(
      (v - (a.merge ? 0.58 : collecting ? 0.82 : 0.75)) / 0.13,
    );
    if (!collecting) card(s, "4", 1 - walk);
    card(
      s,
      "4-1",
      walk * (1 - arrive),
      dir *
        (a.merge
          ? 0.36 * ease((v - 0.2) / 0.35)
          : 0.055 * ease(collecting ? (v - 0.63) / 0.19 : (v - 0.2) / 0.47)),
    );
    if (dest) card(dest, "4", arrive);
    return (
      p +
      ((a.merge ? 1 : (next?.slots[i]?.p ?? p)) - p) *
        ease(u / (a.merge ? 0.55 : 1))
    );
  });
  return {
    index,
    jointTime,
    time,
    desk,
    landing,
    deskMs: desk ? time - a.start : time - a.end,
    nextSlots: next?.slots ?? [],
    u,
    cards,
    memories,
    pendingMemories: a.memories,
    progress,
    merge: a.merge ? u : 0,
    joint: a.slots.length === 1,
    slots: a.slots,
  };
}
export type Frame = ReturnType<typeof evaluate>;
