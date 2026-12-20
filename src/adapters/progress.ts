import { ease, type Frame } from "../domain/story.ts";
type C = CanvasRenderingContext2D;
const rail = ["", "#dec391", "#96bbd0", "#a9bfa4", "#dfa7b5"];
function figure(
  c: C,
  x: number,
  dir: number,
  color: string,
  age: number,
  phase: number,
  action: number,
) {
  const pair = age === 4,
    girl = dir < 0;
  const jump = Math.max(0, 1 - (action - 1.48) ** 2 * 9);
  const hug = ease((action - 2) * 2),
    kiss = ease((action - 3) * 2);
  const stride = Math.sin(phase),
    lift = Math.abs(stride);
  c.save();
  c.translate(x, 1042 - 13 * jump);
  c.scale(dir * (0.69 + 0.08 * age), 0.69 + 0.08 * age);
  c.fillStyle = c.strokeStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  function line(w: number, ...points: number[]) {
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }
  function dot(x: number, y: number, r: number) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  const y = -24 - 2 * lift;
  for (const k of [-1, 1]) {
    const foot = k * (pair ? 6 : 4 + 13 * stride),
      fy = -3 - Math.max(0, k * Math.cos(phase)) * lift * 10;
    line(5, k * 3, y, foot * 0.55 + lift * 4, -14, foot, fy, foot + 3, fy);
  }
  line(12, 0, y, 2 + kiss * 3, y - 19);
  if (girl) {
    c.beginPath();
    c.moveTo(1, y - 18);
    c.lineTo(-10, y + 6);
    c.lineTo(11, y + 6);
    c.fill();
    dot(-6, y - 33, 5);
  }
  if (age === 2) line(7, -8, y - 16, -9, y - 5);
  dot(3 + kiss * 5, y - 32 + (girl ? 1 : -1), 8);
  line(
    5,
    2,
    y - 16,
    -8,
    y - 10 - 9 * jump,
    -12 - 4 * stride,
    y - 3 - 29 * jump,
  );
  if (pair)
    line(5, 2, y - 15, 12, y - 6 - 10 * hug, 24 - 6 * hug, y - 7 - 11 * hug);
  else
    line(
      5,
      2,
      y - 16,
      4 - 7 * stride,
      y - 7,
      7 - 14 * stride,
      y - 2 - 6 * lift,
    );
  c.restore();
}
export function progress(c: C, f: Frame) {
  c.save();
  c.fillStyle = "#fff9ee";
  c.fillRect(0, 960, 1920, 120);
  const chapter = f.slots[0].s.chapter;
  const bar = (x: number, w: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, 1042, w, 4);
  };
  bar(42, 1836, "#ede5da");
  function label(x: number, title: string, color: string, w: number) {
    c.fillStyle = color;
    c.textAlign = "center";
    c.font = '600 18px "Microsoft YaHei",sans-serif';
    c.fillText(title, x, 1070, w);
  }
  if (f.joint || f.merge >= 0.55) {
    const a = f.jointTime * 4,
      gap = 24 - 11 * ease((a - 2) * 2);
    const p = f.joint ? f.jointTime : 0;
    bar(960 - p * 918, 1836 * p, rail[4]);
    for (const k of [-1, 1]) figure(c, 960 - k * gap, k, "#d4738d", 4, 0, a);
    if (f.joint) label(960, f.slots[0].s.title, "#c35d7d", 640);
  } else {
    const { merge } = f;
    c.fillStyle = "#fff8ee";
    c.globalAlpha = 1 - ease(merge * 2);
    c.fillRect(958, 0, 4, 960);
    c.globalAlpha = 1;
    f.progress.forEach((p, i) => {
      const k = i ? -1 : 1,
        x = 960 - k * (906 - 882 * p),
        s = f.slots[i].s;
      const color = i ? "#438d70" : "#da802f";
      for (let j = 0; j < 3; j++)
        bar(
          960 - k * (906 - 294 * j),
          k * 294 * Math.max(0, Math.min(1, p * 3 - j)),
          rail[j + 1],
        );
      const moving =
        f.nextSlots[i]?.s !== s && f.u > 0 && (!merge || merge < 0.55);
      figure(
        c,
        x,
        k,
        color,
        s.chapter,
        moving ? (p * 882 * Math.PI) / 27 : 0,
        0,
      );
      c.globalAlpha = 1 - ease(merge * 2);
      label(
        Math.max(i ? 1080 : 120, Math.min(i ? 1800 : 840, x)),
        s.title,
        color,
        222,
      );
      c.globalAlpha = 1;
    });
  }
  c.restore();
}
