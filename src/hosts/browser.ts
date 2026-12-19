import { catalog, player } from "../application/player.ts";
import { theatre } from "../adapters/theatre.ts";
import { evaluate } from "../domain/story.ts";
const $ = (s: string) => document.querySelector(s) as any;
const canvas = $("canvas"),
  nav = $("nav"),
  slider = $("[type=range]"),
  out = $("output");
function error(e: any) {
  out.textContent = String(e);
}
window.onunhandledrejection = (e) => error(e.reason);
$("#files").onchange = async (e: any) => {
  try {
    const files = new Map<string, File>();
    for (const file of e.target.files)
      files.set(file.webkitRelativePath.split("/").slice(1).join("/"), file);
    if ($("#draft").checked) {
      for (const [path, hero] of files) {
        if (!path.endsWith("/4.png")) continue;
        const prefix = path.slice(0, -5);
        if (!files.has(prefix + "4-1.png")) files.set(prefix + "4-1.png", hero);
        const missing = ["1", "2", "3"]
          .map((k) => prefix + k + ".png")
          .filter((k) => !files.has(k));
        if (!missing.length) continue;
        const bitmap = await createImageBitmap(hero);
        const blank = document.createElement("canvas");
        blank.width = bitmap.width;
        blank.height = bitmap.height;
        bitmap.close();
        const png = await new Promise<Blob>((resolve, reject) =>
          blank.toBlob((b) => (b ? resolve(b) : reject(Error(path)))),
        );
        for (const name of missing)
          files.set(name, new File([png], name, { type: "image/png" }));
      }
    }
    const repo = {
      names: [...files.keys()],
      file(path: string) {
        const f = files.get(path);
        if (!f) throw Error("缺少 " + path);
        return f;
      },
    };
    const { beats, config } = await catalog(repo);
    const renderer = theatre(
      canvas,
      repo,
      config,
      Number(new URLSearchParams(location.search).get("width")) ||
        config.canvas?.width ||
        1920,
    );
    const p = player(beats, renderer, performance);
    let busy = false,
      debug = false,
      timer = 0,
      rec: MediaRecorder | undefined;
    const music = files.get("music.mp3"),
      audio = music ? new Audio(URL.createObjectURL(music)) : null;
    function update() {
      slider.value = p.time;
      out.textContent = debug
        ? Math.round(p.time) + " / " + p.length + " ms"
        : "";
      if (audio) {
        if (Math.abs(audio.currentTime - p.time / 1000) > 0.25)
          audio.currentTime = p.time / 1000;
        if (!p.playing) audio.pause();
      }
      if (p.time >= p.length && rec?.state === "recording") rec.stop();
    }
    async function seek(t: number) {
      if (busy) return;
      busy = true;
      p.stop();
      try {
        await p.seek(t);
        update();
      } finally {
        busy = false;
      }
    }
    async function loop() {
      if (!busy && p.playing) {
        busy = true;
        try {
          await p.tick();
          update();
        } catch (e) {
          p.stop();
          error(e);
        } finally {
          busy = false;
        }
      }
      requestAnimationFrame(loop);
    }
    function run(to?: number) {
      p.play(to);
      audio?.play().catch(error);
    }
    function show() {
      nav.hidden = false;
      clearTimeout(timer);
      timer = window.setTimeout(() => (nav.hidden = true), 2600);
    }

    function command(key: string) {
      if (busy && !["a", " ", "f", "h", "m", "d"].includes(key)) return;
      const i = evaluate(beats, p.time).index,
        b = beats[i],
        chapter = b.slots[0].s.chapter;
      switch (key) {
        case " ":
          if (p.playing) {
            p.stop();
            update();
            return;
          }
        case "arrowright":
          if (!p.playing && beats[i + 1]) {
            if (p.time < b.exit) seek(b.exit).then(() => run(b.end));
            else run(b.end);
          }
          break;
        case "arrowleft":
          seek(beats[Math.max(0, i - 1)].start);
          break;
        case "arrowup":
        case "arrowdown":
          seek(
            beats.find(
              (v) =>
                v.slots[0].s.chapter === chapter + (key === "arrowup" ? -1 : 1),
            )?.start ?? p.time,
          );
          break;
        case "home":
        case "r":
          seek(0);
          break;
        case "end":
          seek(p.length);
          break;
        case "a":
          if (p.playing) {
            p.stop();
            update();
          } else if (p.time >= p.length) seek(0).then(() => run());
          else run();
          break;
        case "f":
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen();
          nav.hidden = true;
          break;
        case "m":
          if (audio) audio.muted = !audio.muted;
          break;
        case "h":
          nav.hidden = !nav.hidden;
          break;
        case "d":
          debug = !debug;
          if (!debug && !busy) {
            offsets.fill(0);
            void seek(p.time);
          }
          update();
      }
    }
    await seek(0);
    $("main").hidden = true;
    canvas.hidden = false;
    slider.max = p.length;
    Object.assign(window, { movie: { seek, beats, length: p.length } });
    canvas.onclick = (e: any) => {
      if (e.detail <= 1) command("arrowright");
    };
    for (const [id, key] of Object.entries({
      back: "arrowleft",
      next: "arrowright",
      auto: "a",
      full: "f",
    }))
      $("#" + id).onclick = () => command(key);
    slider.oninput = () => seek(+slider.value);
    // Preview isolated changes on a copy. The export timeline remains immutable.
    const offsets = [0, 0];
    window.onkeydown = async (e) => {
      if (
        debug &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft") &&
        (e.ctrlKey || e.shiftKey)
      ) {
        e.preventDefault();
        if (e.repeat || busy) return;
        p.stop();
        update();
        const right = e.key === "ArrowRight";
        if (e.ctrlKey) {
          const keys = beats.flatMap((b) => [
            b.start,
            b.exit,
            b.exit + (b.end - b.exit) * 0.45,
            b.end,
          ]);
          await seek(
            (right
              ? keys.find((v) => v > p.time)
              : keys.findLast((v) => v < p.time)) ?? p.time,
          );
        } else {
          const index = evaluate(beats, p.time).index,
            beat = beats[index];
          if (beat.slots.length !== 2) return;
          const side = right ? 1 : 0;
          const candidates = beats
            .slice(index)
            .filter((b) => b.slots.length === 2);
          const scenes = Array.from(
            new Map(
              candidates.map((b) => [b.slots[side].s.id, b.slots[side]]),
            ).values(),
          );
          offsets[side] = (offsets[side] + 1) % scenes.length;
          const slots = beat.slots.map(
            (slot, i) =>
              Array.from(
                new Map(
                  candidates.map((b) => [b.slots[i].s.id, b.slots[i]]),
                ).values(),
              )[offsets[i]] ?? slot,
          );
          busy = true;
          try {
            await renderer.render(
              evaluate([{ ...beat, slots }], beat.start),
              slots.map((x) => x.s.id),
            );
            out.textContent = slots.map((x) => x.s.id).join(" / ");
          } finally {
            busy = false;
          }
        }
        return;
      }
      if (!e.repeat) {
        if (e.key === " ") e.preventDefault();
        command(e.key.toLowerCase());
      }
    };
    window.onmousemove = show;
    show();
    loop();
    $("#record").onclick = async () => {
      if (rec?.state === "recording") {
        rec.stop();
        return;
      }
      if (busy) return;
      await seek(0);
      const data: Blob[] = [];
      rec = new MediaRecorder(canvas.captureStream(30));
      rec.ondataavailable = (e) => data.push(e.data);
      rec.onstop = () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(data, { type: rec!.mimeType }));
        a.download =
          "preview." + (rec!.mimeType.includes("mp4") ? "mp4" : "webm");
        a.click();
        $("#record").textContent = "录制预览";
      };
      rec.start();
      $("#record").textContent = "结束录制";
      run();
    };
  } catch (e) {
    error(e);
  }
};
