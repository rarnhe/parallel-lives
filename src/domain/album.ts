import { ease } from "./story.ts";

// All distances are in 1920×1080 stage units. Drive both preview and export
// from absolute time so even a backward seek needs no simulation or history.
const step = 142;
const tail = 1800;
const minInterval = 420;
export function albumDuration(count: number, letters: number) {
  return Math.max(count * minInterval + tail, 5000 + letters * 220);
}

export function albumFrame(ms: number, count: number, duration: number) {
  const interval = (duration - tail) / count;
  const end = interval * count;
  const index = ms < 0 ? -1 : Math.min(count - 1, Math.floor(ms / interval));
  // A short constant-acceleration ramp at either end. Neither the tree
  // nor its velocity resets when a new print is added.
  const ramp = Math.min(350, interval / 2);
  const t = Math.max(0, Math.min(ms, end + ramp));
  const travel =
    t < ramp
      ? (t * t) / (2 * ramp)
      : t < end
        ? t - ramp / 2
        : end - (end + ramp - t) ** 2 / (2 * ramp);
  // At nine steps back even a rotated portrait and its shadow are offscreen.
  return {
    first: Math.max(0, index - 8),
    index,
    interval,
    scroll: (travel / interval) * step,
  };
}

export function placement(path: string, index: number) {
  // Avalanche the filename hash so 001.jpg and 002.jpg have distinct poses.
  let seed = 2166136261;
  for (const c of path) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  return {
    x: 528 + (index % 2 ? 1 : -1) * (95 + 58 * random()),
    y: 732 + index * step + (random() - 0.5) * 32,
    angle: ((random() * 2 - 1) * 7 * Math.PI) / 180,
  };
}

export function pop(age: number, interval: number) {
  // Enlarge close to the lens, snap down onto the stack, rebound once.
  const hit = interval - 96;
  const lift = ease(age / 92);
  const drop = ease((age - hit + 134) / 134);
  const rebound = ease((age - hit) / 96);
  const focus = lift * (1 - drop);
  return {
    opacity: ease(age / 48),
    focus,
    scale:
      0.72 +
      0.94 * lift -
      0.095 * ease((age - 92) / 98) -
      0.625 * drop +
      0.06 * rebound +
      0.105 * Math.sin(Math.PI * rebound),
  };
}
