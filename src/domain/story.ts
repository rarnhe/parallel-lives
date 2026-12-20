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
      prev.end =
        prev.exit +
        duration(
          prev.merge
            ? (options.mergeMs ?? 4000)
            : Math.max(
                ...prev.slots.map(
                  (x) => x.s.transitionMs ?? options.transitionMs ?? 2400,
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
    beats.push({ slots, start, exit, end: exit, merge: false });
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
  if (desk) {
    const final = beats.at(-1)!;
    add([desk]);
    final.end = final.exit + 4000;
    const tail = beats.at(-1)!;
    tail.start += 1600;
    tail.exit += 1600;
    tail.end = tail.exit;
  }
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
    fold: number;
    shift: number;
  }[] = [];
  function card(scene: Scene, layer: string, opacity = 1, fold = 0, shift = 0) {
    if (opacity > 0 && fold < 1)
      cards.push({ scene, layer, opacity, fold, shift });
  }
  const progress = a.slots.map(({ s, p }, i) => {
    const dest = next?.slots[i]?.s;
    const t = dest === s ? 0 : u * (a.merge ? 4000 : 2400);
    const fade = (at: number, len: number) => ease((t - at) / len);
    card(s, "0", 1 - fade(650, 250));
    for (let k = 1; k <= 3; k++)
      card(s, String(k), 1, fade(400 - k * 100, 500));
    card(s, "4", 1 - fade(800, 150));
    card(
      s,
      "4-1",
      fade(800, 150) * (1 - fade(a.merge ? 2200 : 1250, a.merge ? 400 : 150)),
      0,
      (i ? -1 : 1) * fade(950, a.merge ? 1050 : 300) * (a.merge ? 0.36 : 0.045),
    );
    if (dest && (!a.merge || !i)) {
      const offset = a.merge ? 1250 : 0;
      card(dest, "0", fade(a.merge ? 2500 : 1400, a.merge ? 500 : 250));
      for (let k = 1; k <= 3; k++) {
        const v = (t - offset - 1450 - 100 * k) / (a.merge ? 800 : 500);
        card(
          dest,
          String(k),
          1,
          1 - ease(v) - 0.035 * Math.sin(Math.PI * ease((v - 1) * 4)),
        );
      }
      card(dest, "4", fade(a.merge ? 2200 : 1250, a.merge ? 400 : 150));
    }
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
    progress,
    merge: a.merge ? u : 0,
    joint: a.slots.length === 1,
    slots: a.slots,
  };
}
export type Frame = ReturnType<typeof evaluate>;
