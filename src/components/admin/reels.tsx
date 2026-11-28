import { useRef, useState } from "react";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { Button } from "@/components/ui/button";
import { REEL_GAMES, REEL_LEVELS, reelPrompt, reelQuestions, trIn, type ReelQ } from "@/components/adult-quiz";
import { wordTimings } from "@/lib/word-timing";
import { Field, inputCls, Page, Panel } from "./ui";

/* Reel maker: 4 Qur'an quiz questions as a 1080×1920 MP4 (reciter with words lighting up, countdown with
   ticks, answer reveal, score call-out) to post on @ilmstation_hq.
   The video is built frame by frame and the sound is placed at exact times (WebCodecs + mp4-muxer), so
   picture and sound always stay together — recording the screen live let them drift apart. */

const W = 1080, H = 1920, PAD = 72;
const SECS = 5;
const LANGS: [string, string][] = [["en", "English"], ["ar", "العربية"], ["fr", "Français"], ["ur", "اردو"], ["ha", "Hausa"], ["yo", "Yorùbá"], ["ig", "Igbo"], ["id", "Indonesia"], ["tl", "Filipino"], ["bn", "বাংলা"], ["ms", "Melayu"]];
// reciters with one-verse files and word times (Quran.com), so the words light up and a hidden word is never heard
const RECITERS: [string, string][] = [["ar.alafasy", "Mishary Alafasy"], ["ar.husary", "Mahmoud Al-Husary"], ["ar.minshawi", "Al-Minshawi"], ["ar.abdulbasitmurattal", "Abdul Basit"], ["ar.abdurrahmaansudais", "Abdur-Rahman As-Sudais"]];
const C = { bg: "#f7f2e7", ink: "#1c1a17", cream: "#fdf8ec", gold: "#e6b84a", green: "#2f7352", muted: "#6b6559", line: "#1c1a17" };
const RTL = new Set(["ar", "ur"]);

type Prepared = { q: ReelQ; reciter: string; words: number[][]; verse: AudioBuffer; guide?: AudioBuffer; preEnd?: number; ansFrom?: number };
type View = { scene: "intro" | "q" | "outro"; i: number; phase: "listen" | "count" | "reveal"; left: number; active: number };
/** One stretch of the reel: what is on screen, and the sound that plays (all times in seconds). */
type Ev = { start: number; end: number; view: Omit<View, "active">; audio?: { buf: AudioBuffer; from: number }; words?: number[][]; tick?: boolean };
const FPS = 30, RATE = 48000;

const proxied = (u: string) => `/api/audio?u=${encodeURIComponent(u)}`;
async function loadBuf(ac: BaseAudioContext, url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`audio ${r.status}`);
  return ac.decodeAudioData(await r.arrayBuffer());
}

/* ---------- drawing helpers ---------- */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = "";
  for (const w of text.split(" ")) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 28) {
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(x + 8, y + 10, w, h, r); ctx.fill(); // shadow
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = C.line; ctx.stroke();
}
function brand(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = C.ink; ctx.fillRect(PAD, 70, 96, 96);
  ctx.fillStyle = C.cream; ctx.font = "64px 'Instrument Serif'"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("I", PAD + 48, 116);
  ctx.fillStyle = C.gold; ctx.fillRect(PAD + 30, 146, 36, 6);
  ctx.textAlign = "left"; ctx.fillStyle = C.ink; ctx.font = "60px 'Instrument Serif'"; ctx.fillText("IlmStation", PAD + 120, 106);
  ctx.font = "600 26px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.fillText("SEEK · LEARN · GROW", PAD + 122, 148);
  ctx.textAlign = "right"; ctx.font = "600 34px 'Work Sans'"; ctx.fillStyle = C.ink; ctx.fillText("@ilmstation_hq", W - PAD, 116);
}
/** The verse, right to left, wrapped, with the hidden words as a gold gap and the word being recited highlighted. */
function drawVerse(ctx: CanvasRenderingContext2D, q: ReelQ, v: View, y: number, revealed: boolean) {
  const all = q.verse ?? [];
  const from = q.vFrom ?? 0, to = q.vTo ?? all.length;
  const blank = q.blank, len = q.blankLen ?? 1;
  ctx.font = "72px Amiri"; ctx.direction = "rtl"; ctx.textBaseline = "middle";
  type Tok = { i: number; text: string; w: number; gap: boolean };
  const toks: Tok[] = [];
  if (from > 0) toks.push({ i: -1, text: "…", w: ctx.measureText("…").width, gap: false });
  for (let i = from; i < to; i++) {
    if (blank !== undefined && i > blank && i < blank + len) continue;
    if (i === blank && !revealed) { toks.push({ i, text: "", w: 240, gap: true }); continue; }
    const text = i === blank ? all.slice(blank, blank + len).join(" ") : all[i]!;
    toks.push({ i, text, w: ctx.measureText(text).width, gap: false });
  }
  if (to < all.length) toks.push({ i: -1, text: "…", w: ctx.measureText("…").width, gap: false });
  const max = W - PAD * 2 - 80, sp = 22, lh = 118;
  const lines: Tok[][] = [[]]; let lw = 0;
  for (const t of toks) { if (lw + t.w > max && lines.at(-1)!.length) { lines.push([]); lw = 0; } lines.at(-1)!.push(t); lw += t.w + sp; }
  const h = lines.length * lh + 70;
  box(ctx, PAD, y, W - PAD * 2, h, C.cream);
  lines.forEach((line, li) => {
    const total = line.reduce((s, t) => s + t.w, 0) + sp * (line.length - 1);
    let x = W / 2 + total / 2; const cy = y + 35 + lh * li + lh / 2;
    for (const t of line) {
      const lit = v.scene === "q" && v.active === t.i && t.i >= 0;
      if (t.gap) { ctx.fillStyle = C.gold; ctx.fillRect(x - t.w, cy + 34, t.w, 10); }
      else {
        if (lit) { ctx.fillStyle = C.gold; ctx.beginPath(); ctx.roundRect(x - t.w - 8, cy - 52, t.w + 16, 104, 12); ctx.fill(); }
        ctx.fillStyle = revealed && t.i === blank ? C.green : C.ink;
        ctx.textAlign = "right"; ctx.fillText(t.text, x, cy);
      }
      x -= t.w + sp;
    }
  });
  ctx.direction = "ltr";
  return y + h;
}

function draw(ctx: CanvasRenderingContext2D, v: View, list: Prepared[], lang: string, game: string, level: string) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  brand(ctx);
  const dir: CanvasDirection = RTL.has(lang) ? "rtl" : "ltr";
  const center = (text: string, y: number, font: string, color = C.ink, max = W - PAD * 2, lh = 0) => {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.direction = dir; ctx.textBaseline = "middle";
    const lines = wrap(ctx, text, max); const step = lh || Number(/(\d+)px/.exec(font)?.[1] ?? 40) * 1.15;
    lines.forEach((l, k) => ctx.fillText(l, W / 2, y + k * step)); ctx.direction = "ltr";
    return y + lines.length * step;
  };

  if (v.scene === "intro") {
    center("📖", 560, "220px serif");
    let y = center(trIn(lang, "Qur’an quiz"), 820, "130px 'Instrument Serif'");
    y = center(trIn(lang, REEL_GAMES.find(([id]) => id === game)?.[1] ?? "Mixed"), y + 40, "600 64px 'Work Sans'");
    y = center(trIn(lang, REEL_LEVELS.find(([id]) => id === level)?.[1] ?? ""), y + 20, "48px 'Work Sans'", C.muted);
    center(`${trIn(lang, "{n} questions", { n: list.length })} · ${trIn(lang, "Can you get them all?")}`, y + 120, "600 50px 'Work Sans'", C.green);
    return;
  }
  if (v.scene === "outro") {
    center("🏆", 600, "220px serif");
    let y = center(trIn(lang, "What’s your score?"), 860, "120px 'Instrument Serif'");
    y = center(`? / ${list.length}`, y + 80, "700 150px 'Work Sans'", C.green);
    y = center(trIn(lang, "Comment below 👇"), y + 90, "600 64px 'Work Sans'");
    box(ctx, PAD + 40, y + 120, W - PAD * 2 - 80, 150, C.gold, 75);
    center(trIn(lang, "Play more at ilmstation.com"), y + 195, "700 46px 'Work Sans'", C.ink, W - PAD * 2 - 140);
    return;
  }

  const p = list[v.i]!; const q = p.q; const revealed = v.phase === "reveal";
  ctx.font = "600 40px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ilmstation.com", W / 2, H - 110);
  // progress dots + countdown
  list.forEach((_, k) => { ctx.fillStyle = k < v.i ? C.green : k === v.i ? C.gold : "#d8d1c2"; ctx.beginPath(); ctx.arc(PAD + 20 + k * 52, 250, 16, 0, Math.PI * 2); ctx.fill(); });
  const cx = W - PAD - 70;
  box(ctx, cx - 70, 196, 140, 120, v.phase === "count" && v.left <= 3 ? "#c94653" : v.phase === "count" ? C.cream : "#e9e3d6", 18);
  ctx.fillStyle = v.phase === "count" && v.left <= 3 ? "#fff" : C.ink; ctx.font = "800 72px 'Work Sans'"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(v.phase === "count" ? String(v.left) : v.phase === "reveal" ? "✓" : String(SECS), cx, 258);
  // question
  let y = center(reelPrompt(q, lang), 410, "84px 'Instrument Serif'", C.ink, W - PAD * 2, 96);
  // verse
  y = drawVerse(ctx, q, v, y + 40, revealed) + 30;
  ctx.font = "500 32px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.fillText(p.reciter, W / 2, y + 10);
  y += 70;
  // options
  const two = q.options.every((o) => o.label.split(" ").length <= 2 && !o.sub);
  const bw = two ? (W - PAD * 2 - 30) / 2 : W - PAD * 2, bh = 150;
  q.options.forEach((o, k) => {
    const x = PAD + (two ? (k % 2) * (bw + 30) : 0); const yy = y + (two ? Math.floor(k / 2) : k) * (bh + 30);
    const right = k === q.answer;
    box(ctx, x, yy, bw, bh, revealed && right ? C.green : C.cream);
    const ink = revealed && right ? "#fff" : revealed ? "#a59f92" : C.ink;
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 60, yy + bh / 2, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = "700 34px 'Work Sans'"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABCD"[k]!, x + 60, yy + bh / 2);
    ctx.font = "60px Amiri"; ctx.direction = "rtl"; ctx.textAlign = "right"; ctx.fillText(o.label, x + bw - 36, yy + bh / 2); ctx.direction = "ltr";
    if (o.sub && !RTL.has(lang)) { ctx.font = "600 34px 'Work Sans'"; ctx.textAlign = "left"; ctx.fillText(o.sub, x + 116, yy + bh / 2); }
  });
}

/** The reel's timeline: intro, then for each question listen → countdown → answer, then the outro. */
function timeline(list: Prepared[]): Ev[] {
  const ev: Ev[] = []; let t = 0;
  const add = (dur: number, view: Ev["view"], extra: Partial<Ev> = {}) => { ev.push({ start: t, end: t + dur, view, ...extra }); t += dur; };
  add(2.5, { scene: "intro", i: 0, phase: "listen", left: SECS });
  list.forEach((p, i) => {
    const v = (phase: View["phase"], left = SECS) => ({ scene: "q" as const, i, phase, left });
    add(0.4, v("listen"));
    if (p.guide) add(p.guide.duration, v("listen"), { audio: { buf: p.guide, from: 0 } });
    if (p.preEnd === undefined) add(p.verse.duration, v("listen"), { audio: { buf: p.verse, from: 0 }, words: p.words });
    else if (p.preEnd > 0) add(p.preEnd / 1000, v("listen"), { audio: { buf: p.verse, from: 0 }, words: p.words });
    for (let s = SECS; s >= 1; s--) add(1, v("count", s), { tick: true });
    if (p.ansFrom !== undefined) add(Math.max(0.3, p.verse.duration - p.ansFrom / 1000), v("reveal"), { audio: { buf: p.verse, from: p.ansFrom / 1000 }, words: p.words });
    else add(1.5, v("reveal"));
    add(0.9, v("reveal"));
  });
  add(4, { scene: "outro", i: 0, phase: "listen", left: SECS });
  return ev;
}
/** What is on screen at time t (with the word being recited). */
function viewAt(ev: Ev[], t: number): View {
  const e = ev.find((x) => t >= x.start && t < x.end) ?? ev[ev.length - 1]!;
  let active = -1;
  if (e.words && e.audio) { const ms = (t - e.start + e.audio.from) * 1000; for (const w of e.words) if (ms >= w[1]!) active = w[0]! - 1; }
  return { ...e.view, active };
}
/** All the sound, placed at exact times, mixed into one track. */
async function mixAudio(ev: Ev[]) {
  const total = ev[ev.length - 1]!.end;
  const oac = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  for (const e of ev) {
    if (e.audio) { const src = oac.createBufferSource(); src.buffer = e.audio.buf; src.connect(oac.destination); src.start(e.start, e.audio.from, e.end - e.start); }
    if (e.tick) {
      const last = e.view.left <= 3, o = oac.createOscillator(), g = oac.createGain();
      o.type = "square"; o.frequency.value = last ? 1320 : 880;
      g.gain.setValueAtTime(last ? 0.12 : 0.06, e.start); g.gain.exponentialRampToValueAtTime(0.0001, e.start + 0.06);
      o.connect(g); g.connect(oac.destination); o.start(e.start); o.stop(e.start + 0.07);
    }
  }
  return oac.startRendering();
}

export function ReelsSection() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState("mixed");
  const [level, setLevel] = useState("easy");
  const [lang, setLang] = useState("en");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<string | null>(null);

  async function make() {
    setBusy(true); setVideo(null);
    try {
      if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") throw new Error("This browser can’t make videos. Use Chrome on a computer.");
      const vcfg: VideoEncoderConfig = { codec: "avc1.640032", width: W, height: H, bitrate: 6_000_000, framerate: FPS };
      if (!(await VideoEncoder.isConfigSupported(vcfg)).supported) throw new Error("This browser can’t make MP4 video. Use Chrome on a computer.");
      const aac = (await AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", numberOfChannels: 2, sampleRate: RATE, bitrate: 128000 })).supported;

      setStatus("Making questions…");
      await Promise.all(["130px 'Instrument Serif'", "72px Amiri", "600 40px 'Work Sans'", "800 40px 'Work Sans'"].map((f) => document.fonts.load(f)));
      const dec = new OfflineAudioContext(2, RATE, RATE); // only for reading the audio files
      const qs = await reelQuestions(game, level, 4);
      const list: Prepared[] = [];
      for (const [k, q] of qs.entries()) {
        setStatus(`Loading recitation ${k + 1} of ${qs.length}…`);
        const rec = q.rec!;
        let prepared: Prepared | null = null;
        for (const [id, name] of [...RECITERS.slice(k % RECITERS.length), ...RECITERS.slice(0, k % RECITERS.length)]) {
          const t = await wordTimings(id, rec.surah, rec.ayah).catch(() => null);
          if (!t?.segs.length) continue;
          const segs = t.segs.map((x) => [x.word, x.start, x.end]);
          const stop = q.stopBefore;
          let preEnd: number | undefined, ansFrom: number | undefined;
          if (stop !== undefined && stop > 0) {
            const prevEnd = segs.find((x) => x[0] === stop)?.[2], nextStart = segs.find((x) => x[0] === stop + 1)?.[1];
            const cut = Math.min(prevEnd ?? Infinity, nextStart ?? Infinity);
            if (!Number.isFinite(cut)) continue;
            preEnd = cut - 350; ansFrom = nextStart ?? cut; // stop before the hidden word; the answer starts at it
          }
          if (stop === 0) { ansFrom = 0; preEnd = 0; }
          const verse = await loadBuf(dec, proxied(t.url)).catch(() => null);
          if (!verse) continue;
          prepared = { q, reciter: name, words: segs, verse, preEnd, ansFrom };
          break;
        }
        if (!prepared) throw new Error("Couldn’t load a recitation. Try again.");
        prepared.guide = await loadBuf(dec, `/api/tts?text=${encodeURIComponent(reelPrompt(q, lang))}&lang=${lang}&who=adult`).catch(() => undefined);
        list.push(prepared);
      }

      const ev = timeline(list);
      const total = ev[ev.length - 1]!.end;
      setStatus("Mixing the sound…");
      const sound = await mixAudio(ev);

      const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: W, height: H, frameRate: FPS },
        audio: { codec: aac ? "aac" : "opus", numberOfChannels: 2, sampleRate: RATE }, fastStart: "in-memory" });
      let failed: unknown = null;
      const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { failed = e; } });
      venc.configure(vcfg);
      const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { failed = e; } });
      aenc.configure({ codec: aac ? "mp4a.40.2" : "opus", numberOfChannels: 2, sampleRate: RATE, bitrate: 128000 });

      // sound
      const L = sound.getChannelData(0), R = sound.getChannelData(1), N = sound.length, STEP = 1024;
      for (let i = 0; i < N; i += STEP) {
        const n = Math.min(STEP, N - i); const data = new Float32Array(n * 2);
        data.set(L.subarray(i, i + n), 0); data.set(R.subarray(i, i + n), n);
        const ad = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / RATE) * 1e6), data });
        aenc.encode(ad); ad.close();
      }
      // picture, one frame at a time
      const canvas = canvasRef.current!; const ctx = canvas.getContext("2d")!;
      const frames = Math.ceil(total * FPS);
      for (let f = 0; f < frames; f++) {
        if (failed) throw failed;
        draw(ctx, viewAt(ev, f / FPS), list, lang, game, level);
        const vf = new VideoFrame(canvas, { timestamp: Math.round((f / FPS) * 1e6), duration: Math.round(1e6 / FPS) });
        venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 }); vf.close();
        if (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
        if (f % 30 === 0) { setStatus(`Making the video… ${Math.round((f / frames) * 100)}%`); await new Promise((r) => setTimeout(r, 0)); }
      }
      await venc.flush(); await aenc.flush();
      if (failed) throw failed;
      muxer.finalize();
      setVideo(URL.createObjectURL(new Blob([muxer.target.buffer], { type: "video/mp4" })));
      setStatus(aac ? "Done. Watch it below, then download." : "Done (this browser used a different sound format; if an app refuses it, make it in Chrome on a computer).");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  return <Page eyebrow="Social" title="Reels">
    <Panel title="Make a Qur’an quiz reel" tag="1080×1920 MP4">
      <p className="text-sm text-muted-foreground">4 questions with a reciter, countdown and answers, ending with “What’s your score? Comment below”. The video is built frame by frame, so the sound always matches the picture. Use Chrome on a computer.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Field label="Game"><select className={inputCls} value={game} onChange={(e) => setGame(e.target.value)} disabled={busy}>{REEL_GAMES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
        <Field label="Verses from"><select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)} disabled={busy}>{REEL_LEVELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
        <Field label="Language"><select className={inputCls} value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>{LANGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => void make()} disabled={busy}>{busy ? "Working…" : "🎬 Make reel"}</Button>
        {status && <span className="text-sm">{status}</span>}
        {video && <a className="border-2 border-foreground bg-primary px-4 py-2 text-sm font-bold" href={video} download={`ilmstation-quran-quiz-${Date.now()}.mp4`}>⬇ Download video</a>}
      </div>
      <div className="mt-4 flex flex-wrap gap-4">
        <canvas ref={canvasRef} width={W} height={H} className={video ? "hidden" : "w-full max-w-[360px] border-2 border-foreground bg-[#f7f2e7]"} />
        {video && <video src={video} controls playsInline className="w-full max-w-[360px] border-2 border-foreground" />}
      </div>
    </Panel>
  </Page>;
}
