import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { Button } from "@/components/ui/button";
import { NAWAWI, JuzPicker, rangeOf, REEL_PACKS, answerText, guideUrl, markReelUsed, resetReelUsed, reelPrompt, reelQuestions, trIn, type AnsLen, type FlowStop, surahWordList, type ReelQ, type ReelPack } from "@/components/adult-quiz";
import { wordTimings } from "@/lib/word-timing";
import { surahList } from "@/components/quran-data";
import { Field, inputCls, Page, Panel } from "./ui";
import { auth } from "@/lib/firebase";
import { getDownloadURL, getStorage, ref as sref, uploadBytesResumable } from "firebase/storage";

/* Reel maker: 4 quiz questions (Qur'an, Hadith or Qira'ah) as a 1080×1920 MP4 (reciter with words lighting up, countdown with
   ticks, answer reveal, score call-out) to post on @ilmstation_hq.
   The video is built frame by frame and the sound is placed at exact times (WebCodecs + mp4-muxer), so
   picture and sound always stay together — recording the screen live let them drift apart. */

const W = 1080, H = 1920;
/* Safe area: TikTok, Instagram and Facebook put their search bar on top, the like/comment/share buttons on the right
   and the caption at the bottom. Everything important stays inside: below TOP, above H - BOTTOM, and away from the sides. */
const TOP = 250, BOTTOM = 420, SIDE = 150;
let PAD = 72; // side margin (SIDE while drawing the question)
const SECS = 5;
const LANGS: [string, string][] = [["en", "English"], ["ar", "العربية"], ["fr", "Français"], ["ur", "اردو"], ["ha", "Hausa"], ["yo", "Yorùbá"], ["ig", "Igbo"], ["id", "Indonesia"], ["tl", "Filipino"], ["bn", "বাংলা"], ["ms", "Melayu"]];
// reciters with one-verse files and word times (Quran.com), so the words light up and a hidden word is never heard
/** Reciters a reel can use: those with word timings on Quran.com (so the reel can stop before a hidden word). */
const RECITERS: [string, string][] = [["ar.alafasy", "Mishary Alafasy"], ["ar.husary", "Mahmoud Al-Husary"], ["ar.minshawi", "Al-Minshawi"], ["ar.abdulbasitmurattal", "Abdul Basit"], ["ar.abdurrahmaansudais", "Abdur-Rahman As-Sudais"], ["ar.shaatree", "Abu Bakr Ash-Shatri"], ["ar.hanirifai", "Hani Ar-Rifai"],
  // the app's other reciters (through /api/recite). Dosari and Shuraim have word times; the rest only when Admin → Quiz reciters has made them,
  // otherwise they read whole verses (Guess the surah, next verse…) and a reciter with word times steps in for "hidden word" questions.
  // Their audio is one file per surah, so only surahs up to about 8 MB (most short surahs) can be used; longer ones fall back to another reciter.
  ["app:dosari", "Yasser Al-Dosari"], ["app:shuraim", "Saud Ash-Shuraim"], ["app:maher", "Maher Al-Muaiqly"], ["app:ayyub", "Muhammad Ayyub"], ["app:raad", "Raad Al-Kurdi"],
  ["app:juhani", "Abdullah Al-Juhani"], ["app:alijaber", "Ali Jaber"], ["app:hudhaify", "Ali Al-Hudhaify"], ["app:jalil", "Khalid Al-Jalil"], ["app:ghamdi", "Saad Al-Ghamdi"], ["app:baleela", "Bandar Baleela"], ["app:qarafi", "Abdullah Al-Qarafi"], ["app:dibirov", "Muhammad Dibirov"]];
/** Reciters with no Quran.com word times (unless made in Admin → Quiz reciters). */
const WHOLE_VERSE = ["app:maher", "app:ayyub", "app:raad", "app:juhani", "app:alijaber", "app:hudhaify", "app:jalil", "app:ghamdi", "app:baleela", "app:qarafi", "app:dibirov"];
type Src = { url: string; base: number; end?: number; segs: number[][] }; // base/end: where the verse is in the file (ms)
const appCache = new Map<string, Promise<{ url: string; verses: Record<number, { from: number; to: number; url?: string; words?: number[][] }> } | null>>();
/** Where one verse is, for any reciter: its file, where the verse starts and ends in it, and the word times (if any). */
/** The admin's own recording (uploaded in the reel maker): one file for a surah from verse a to b, with word times we made. */
type Upload = { url: string; name: string; reciter?: string; aw?: number; bw?: number; // aw/bw: first word of verse a / last word of verse b when it starts/stops inside a verse // reciter: shown on the reel (optional)
  s: number; a: number; b: number; verses: Record<number, number[][]> };
let UPLOAD: Upload | null = null;
const bigBufs = new Map<string, Promise<AudioBuffer | null>>();
const UPLOADS_KEY = "iq_reel_uploads";
const savedUploads = (): Upload[] => { try { return JSON.parse(localStorage.getItem(UPLOADS_KEY) ?? "[]") as Upload[]; } catch { return []; } };
function uploadVerse(surah: number, ayah: number): Src | null {
  const u = UPLOAD; if (!u || u.s !== surah) return null;
  const segs = u.verses[ayah]; if (!segs?.length) return null;
  const next = u.verses[ayah + 1]?.[0]?.[1];
  return { url: u.url, base: Math.max(0, segs[0]![1]! - 150), end: next !== undefined ? Math.min(segs.at(-1)![2]! + 400, next - 50) : segs.at(-1)![2]! + 700, segs };
}
async function verseSource(id: string, surah: number, ayah: number): Promise<Src | null> {
  if (id === "upload") return uploadVerse(surah, ayah);
  if (!id.startsWith("app:")) { const t = await wordTimings(id, surah, ayah).catch(() => null); return t?.segs.length ? { url: t.url, base: 0, segs: t.segs.map((x) => [x.word, x.start, x.end]) } : null; }
  const key = `${id}:${surah}`;
  if (!appCache.has(key)) appCache.set(key, fetch(`/api/recite?r=${id.slice(4)}&s=${surah}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const j = await appCache.get(key)!; const v = j?.verses[ayah]; if (!j || !v) return null;
  if (v.url) return { url: v.url, base: 0, segs: v.words ?? [] }; // one file per verse
  return { url: j.url, base: v.from, end: v.to, segs: v.words ?? [] };
}
/** Light and dark looks for the reel. */
const LIGHT = { bg: "#f7f2e7", ink: "#1c1a17", cream: "#fdf8ec", gold: "#e6b84a", green: "#2f7352", muted: "#6b6559", line: "#1c1a17", shadow: "#1c1a17", soft: "#d8d1c2", chip: "#e9e3d6", faded: "#a59f92", ok: "#c9f2dc", pairs: ["#d7ecd9", "#cfe3f7", "#f7d9c4", "#efd9f7"] };
const DARK: typeof LIGHT = { bg: "#14130f", ink: "#f4eee2", cream: "#24221c", gold: "#e6b84a", green: "#3f9a6c", muted: "#a59f92", line: "#f4eee2", shadow: "#000000", soft: "#3a372f", chip: "#2e2b25", faded: "#6f6a5e", ok: "#2e5a43", pairs: ["#2e5a43", "#26476a", "#6a4128", "#553063"] };
const GREEN: typeof LIGHT = { bg: "#0f3b2c", ink: "#f6efdc", cream: "#174a38", gold: "#e6b84a", green: "#2f9e6a", muted: "#b9c9bd", line: "#e6b84a", shadow: "#06241a", soft: "#2c5c49", chip: "#1d5240", faded: "#7f9a8b", ok: "#2f6e52", pairs: ["#2f6e52", "#2b5f73", "#7a5a22", "#5e3f66"] };
const LOOKS = { light: LIGHT, dark: DARK, green: GREEN };
let C = LIGHT;
const RTL = new Set(["ar", "ur"]);

type Clip = { buf: AudioBuffer; from: number; to?: number; words?: number[][]; ctx?: boolean }; // ctx: the words are the verse before (Keep reading) // seconds; words = light up the verse on screen
type Prepared = { q: ReelQ; reciter: string; guide?: AudioBuffer; pre?: Clip; ans?: Clip; secs: number };
type View = { scene: "intro" | "q" | "outro"; i: number; phase: "listen" | "count" | "reveal"; left: number; active: number };
/** One stretch of the reel: what is on screen, and the sound that plays (all times in seconds). */
type Ev = { start: number; end: number; view: Omit<View, "active">; audio?: { buf: AudioBuffer; from: number }; words?: number[][]; ctx?: boolean; tick?: boolean };
const FPS = 30, RATE = 48000;
const MAX_READ = Infinity, MAX_ANSWER = Infinity; // no time limit: the reciter always finishes the verse

const proxied = (u: string) => `/api/audio?u=${encodeURIComponent(u)}`;
/** Recordings uploaded in this visit: read from the file itself (no download needed). */
const localFiles = new Map<string, Blob>();
async function loadBuf(ac: BaseAudioContext, url: string) {
  const own = url.startsWith("/api/audio?u=") ? decodeURIComponent(url.slice(13)) : "";
  if (own && localFiles.has(own)) return ac.decodeAudioData(await localFiles.get(own)!.arrayBuffer());
  if (own.startsWith("https://firebasestorage.googleapis.com/")) { // our own recording: straight from Storage if it allows, else through the proxy
    const d = await fetch(own).catch(() => null); if (d?.ok) return ac.decodeAudioData(await d.arrayBuffer());
  }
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
  ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.roundRect(x + 8, y + 10, w, h, r); ctx.fill(); // shadow
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = C.line; ctx.stroke();
}
function brand(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = C.ink; ctx.fillRect(PAD, TOP - 10, 96, 96);
  ctx.fillStyle = C.cream; ctx.font = "64px 'Instrument Serif'"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("I", PAD + 48, TOP + 36);
  ctx.fillStyle = C.gold; ctx.fillRect(PAD + 30, TOP + 66, 36, 6);
  ctx.textAlign = "left"; ctx.fillStyle = C.ink; ctx.font = "60px 'Instrument Serif'"; ctx.fillText("IlmStation", PAD + 120, TOP + 26);
  ctx.font = "600 26px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.fillText("SEEK · LEARN · GROW", PAD + 122, TOP + 68);
  ctx.textAlign = "right"; ctx.font = "600 34px 'Work Sans'"; ctx.fillStyle = C.ink; ctx.fillText("@ilmstation_hq", W - SIDE, TOP + 36);
}
/** The verse, right to left, wrapped, with the hidden words as a gold gap and the word being recited highlighted. */
function drawVerse(ctx: CanvasRenderingContext2D, q: ReelQ, v: View, y: number, revealed: boolean) {
  const all = ("verse" in q ? q.verse : undefined) ?? [];
  const blank = q.kind === "choice" || q.kind === "reveal" ? q.blank : undefined, len = q.kind === "choice" ? q.blankLen ?? 1 : 1;
  let from = q.vFrom ?? 0, to = revealed && q.vToAfter !== undefined ? q.vToAfter : q.vTo ?? all.length;
  // a very long verse would push the answers off the screen: show the part around the gap (14 words before, 8 after)
  if (blank !== undefined && q.kind === "choice" && !q.big && to - from > 26) { from = Math.max(from, blank - 14); to = Math.min(to, blank + len + 8); }
  const big = !!q.big;
  const tap = q.kind === "tap" ? q : null;
  ctx.font = big ? "170px Amiri" : "72px Amiri"; ctx.direction = "rtl"; ctx.textBaseline = "middle";
  type Tok = { i: number; text: string; w: number; gap: boolean };
  const toks: Tok[] = [];
  // Keep reading: the end of the verse before comes first (its words light up as -100-index), then the verse mark
  const cx = q.context && q.flow ? q.context : undefined; const cxFrom = q.preRecFrom ?? 0;
  if (cx) { cx.forEach((t, j) => toks.push({ i: -100 - (cxFrom + j), text: t, w: ctx.measureText(t).width, gap: false })); toks.push({ i: -1, text: "۝", w: ctx.measureText("۝").width, gap: false }); }
  else if (from > 0) toks.push({ i: -1, text: "…", w: ctx.measureText("…").width, gap: false });
  for (let i = from; i < to; i++) {
    if (blank !== undefined && i > blank && i < blank + len) continue;
    if (i === blank && !revealed) { toks.push({ i, text: "", w: 240, gap: true }); continue; }
    if (i === blank) { for (let j = blank; j < blank + len && j < all.length; j++) toks.push({ i: j, text: all[j]!, w: ctx.measureText(all[j]!).width, gap: false }); continue; } // the answer, word by word, so it wraps inside the box
    toks.push({ i, text: all[i]!, w: ctx.measureText(all[i]!).width, gap: false });
  }
  if (to < all.length) toks.push({ i: -1, text: "…", w: ctx.measureText("…").width, gap: false });
  const max = W - PAD * 2 - 80, sp = 22, lh = big ? 250 : 118;
  const lines: Tok[][] = [[]]; let lw = 0;
  for (const t of toks) { if (lw + t.w > max && lines.at(-1)!.length) { lines.push([]); lw = 0; } lines.at(-1)!.push(t); lw += t.w + sp; }
  const h = lines.length * lh + 70;
  box(ctx, PAD, y, W - PAD * 2, h, C.cream);
  lines.forEach((line, li) => {
    const total = line.reduce((s, t) => s + t.w, 0) + sp * (line.length - 1);
    let x = W / 2 + total / 2; const cy = y + 35 + lh * li + lh / 2;
    for (const t of line) {
      const lit = v.scene === "q" && v.active === t.i && (t.i >= 0 || t.i <= -100);
      if (t.gap) { ctx.fillStyle = C.gold; ctx.fillRect(x - t.w, cy + 34, t.w, 10); }
      else {
        if (lit) { ctx.fillStyle = C.gold; ctx.beginPath(); ctx.roundRect(x - t.w - 8, cy - 52, t.w + 16, 104, 12); ctx.fill(); }
        const wrong = !!tap && revealed && t.i === tap.answer;
        ctx.fillStyle = wrong ? "#c94653" : revealed && blank !== undefined && t.i >= blank && t.i < blank + len ? C.green : C.ink;
        ctx.textAlign = "right"; ctx.fillText(t.text, x, cy);
        if (wrong) { ctx.strokeStyle = "#c94653"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - t.w, cy + 4); ctx.lineTo(x, cy + 4); ctx.stroke(); }
      }
      x -= t.w + sp;
    }
  });
  ctx.direction = "ltr";
  if (tap && revealed) { ctx.font = "64px Amiri"; ctx.fillStyle = C.green; ctx.textAlign = "center"; ctx.direction = "rtl"; ctx.fillText(`✓ ${tap.correctWord}`, W / 2, y + h + 60); ctx.direction = "ltr"; return y + h + 110; }
  return y + h;
}

function draw(ctx: CanvasRenderingContext2D, v: View, list: Prepared[], lang: string, pack: ReelPack, game: string, level: string) {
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
    center(pack.emoji, 560, "220px serif");
    let y = center(trIn(lang, pack.title), 820, "130px 'Instrument Serif'");
    y = center(trIn(lang, pack.games.find(([id]) => id === game)?.[1] ?? "Mixed"), y + 40, "600 64px 'Work Sans'");
    const lvl = pack.levels.find(([id]) => id === level)?.[1] ?? (pack.id === "hadith" ? "Forty Hadith of Imam an-Nawawi" : "");
    y = center(trIn(lang, lvl), y + 20, "48px 'Work Sans'", C.muted);
    center(`${trIn(lang, "{n} questions", { n: list.length })} · ${trIn(lang, "Can you get them all?")}`, y + 120, "600 50px 'Work Sans'", C.green);
    return;
  }
  if (v.scene === "outro") {
    center("🏆", 480, "180px serif");
    let y = center(trIn(lang, "What’s your score?"), 690, "104px 'Instrument Serif'", C.ink, W - SIDE * 2);
    y = center(`? / ${list.length}`, y + 60, "700 140px 'Work Sans'", C.green);
    y = center(trIn(lang, "Comment below 👇"), y + 70, "600 60px 'Work Sans'", C.ink, W - SIDE * 2);
    box(ctx, SIDE, y + 80, W - SIDE * 2, 140, C.gold, 70);
    center(trIn(lang, "Play more at ilmstation.com"), y + 150, "700 42px 'Work Sans'", C.ink, W - SIDE * 2 - 60);
    return;
  }

  const p = list[v.i]!; const q = p.q; const revealed = v.phase === "reveal";
  // progress dots + countdown
  list.forEach((_, k) => { ctx.fillStyle = k < v.i ? C.green : k === v.i ? C.gold : C.soft; ctx.beginPath(); ctx.arc(PAD + 20 + k * 52, TOP + 170, 16, 0, Math.PI * 2); ctx.fill(); });
  const cx = W - SIDE - 70;
  box(ctx, cx - 70, TOP + 110, 140, 120, v.phase === "count" && v.left <= 3 ? "#c94653" : v.phase === "count" ? C.cream : C.chip, 18);
  ctx.fillStyle = v.phase === "count" && v.left <= 3 ? "#fff" : C.ink; ctx.font = "800 72px 'Work Sans'"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(v.phase === "count" ? String(v.left) : v.phase === "reveal" ? "✓" : String(p.secs), cx, TOP + 172);
  // the question block sits in the middle of the free space (not stuck at the top with an empty bottom half)
  let h = heights.get(p);
  const keep = PAD; PAD = SIDE;
  if (h === undefined) { const m = scratch(); h = Math.max(body(m, p, v, lang, false), body(m, p, v, lang, true)); heights.set(p, h); } // the taller of before/after the answer, so nothing jumps
  const area = H - BOTTOM - 80 - BODY_TOP, used = h - 410; // room above the ilmstation.com line
  const dy = BODY_TOP - 410 + Math.max(0, (area - used) / 2);
  ctx.save(); ctx.translate(0, dy); const end = body(ctx, p, v, lang, revealed) + dy; ctx.restore();
  PAD = keep;
  // ilmstation.com just above the caption zone, only where it's free (never behind the answers)
  const linkY = Math.max(H - BOTTOM - 30, end + 45);
  if (linkY <= H - BOTTOM + 40) { ctx.font = "600 40px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ilmstation.com", W / 2, linkY); }
}
const heights = new WeakMap<Prepared, number>();
const BODY_TOP = TOP + 270; // under the countdown
let scratchCtx: CanvasRenderingContext2D | null = null;
const scratch = () => (scratchCtx ??= Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d")!);
type Center = (text: string, y: number, font: string, color?: string, max?: number, lh?: number) => number;
/** The question, verse and options, drawn from y = 410; returns where it ends. */
function body(ctx: CanvasRenderingContext2D, p: Prepared, v: View, lang: string, revealed: boolean): number {
  const q = p.q;
  const center: Center = (t, yy, font, color = C.ink, max = W - PAD * 2, lh = 0) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.direction = RTL.has(lang) ? "rtl" : "ltr"; ctx.textBaseline = "middle";
    const lines = wrap(ctx, t, max); const step = lh || Number(/(\d+)px/.exec(font)?.[1] ?? 40) * 1.15; lines.forEach((l, k) => ctx.fillText(l, W / 2, yy + k * step)); ctx.direction = "ltr"; return yy + lines.length * step; };
  // question
  let y = center(reelPrompt(q, lang), 410, "84px 'Instrument Serif'", C.ink, W - PAD * 2, 96);
  // verse / hadith / letter
  if (q.kind === "match") return drawMatch(ctx, q, lang, y + 60, revealed);
  if (q.kind === "arrange") return drawArrange(ctx, q, y + 40, revealed);
  if ("verse" in q && q.verse) y = drawVerse(ctx, q, v, y + 40, revealed) + 30;
  if (p.reciter) { ctx.font = "500 32px 'Work Sans'"; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.fillText(p.reciter, W / 2, y + 10); }
  y += 70;
  if (q.kind === "reveal") return revealed ? y : center(trIn(lang, "Say it from memory!"), y + 40, "600 56px 'Work Sans'", C.green);
  if (q.kind !== "choice") return y;
  // options: Arabic on the right; names, topics and readings in Latin letters on the left
  // two columns only when every answer fits whole in half the width (otherwise one column, so nothing is cut to "فَلَا …")
  const half = (W - PAD * 2 - 30) / 2 - 150;
  ctx.font = "60px Amiri"; const fitsArabic = (t: string) => ctx.measureText(t).width <= half;
  const two = q.options.every((o) => !o.sub && (o.arabic ? fitsArabic(o.label) : o.label.length <= 12));
  const long = q.options.some((o) => (o.arabic ? o.label.split(" ").length > 4 : o.label.length > 26));
  const bw = two ? (W - PAD * 2 - 30) / 2 : W - PAD * 2, bh = long && !q.options.every((o) => o.arabic) ? 180 : 150;
  // full verse meanings: smaller text, up to 5 lines, boxes as tall as the longest meaning (and all of it fitting on screen)
  if (q.options.some((o) => !o.arabic && !o.loc && o.label.length > 60)) return drawParagraphs(ctx, q, lang, y, revealed);
  q.options.forEach((o, k) => {
    const x = PAD + (two ? (k % 2) * (bw + 30) : 0); const yy = y + (two ? Math.floor(k / 2) : k) * (bh + 26);
    const right = k === q.answer;
    box(ctx, x, yy, bw, bh, revealed && right ? C.green : C.cream);
    const ink = revealed && right ? "#fff" : revealed ? C.faded : C.ink;
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 60, yy + bh / 2, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = "700 34px 'Work Sans'"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABCD"[k]!, x + 60, yy + bh / 2);
    const inner = bw - 150;
    const arText = o.arabic ? o.label : RTL.has(lang) ? (o.loc?.[lang] ?? o.ar) : undefined;
    if (arText) {
      const text = arText;
      ctx.direction = "rtl"; ctx.textAlign = "right";
      // a long answer gets smaller letters so it fits whole on one line (down to 40px) before anything is cut
      { let fs = long ? 54 : 60; ctx.font = `${fs}px Amiri`; while (fs > 40 && ctx.measureText(text).width > inner) { fs -= 2; ctx.font = `${fs}px Amiri`; } }
      // one line only: if the option is long, show the words that fit and "…" (two cramped lines look jam-packed)
      const wd = text.split(" "); let one = text; for (let m = wd.length; m > 1 && ctx.measureText(one).width > inner; m--) one = `${wd.slice(0, m - 1).join(" ")} …`;
      const lines = [one]; const lh2 = 0;
      lines.forEach((l, li) => ctx.fillText(l, x + bw - 36, yy + bh / 2 + (li - (lines.length - 1) / 2) * lh2));
      ctx.direction = "ltr";
      if (o.sub && !RTL.has(lang)) { ctx.font = "600 34px 'Work Sans'"; ctx.textAlign = "left"; ctx.fillText(o.sub, x + 116, yy + bh / 2); }
    } else {
      const text = o.loc ? (o.loc[lang] ?? o.label) : /^Ayah \d+$/.test(o.label) ? trIn(lang, "Ayah {n}", { n: o.label.slice(5) }) : trIn(lang, o.label);
      ctx.font = long ? "600 40px 'Work Sans'" : "600 46px 'Work Sans'"; ctx.direction = RTL.has(lang) ? "rtl" : "ltr"; ctx.textAlign = "left";
      const labelW = ctx.measureText(text).width;
      ctx.font = "44px Amiri"; const subW = o.sub ? ctx.measureText(o.sub).width : 0;
      const showSub = !!o.sub && labelW + subW + 40 <= inner; // both fit on one line, or only the name
      ctx.font = long ? "600 40px 'Work Sans'" : "600 46px 'Work Sans'";
      const lines = wrap(ctx, text, inner - (showSub ? subW + 40 : 0)).slice(0, 2); const lh2 = long ? 50 : 56;
      const tx = o.emoji ? x + 196 : x + 116;
      if (o.emoji) { ctx.font = "72px serif"; ctx.textAlign = "center"; ctx.fillText(o.emoji, x + 150, yy + bh / 2 + 4); ctx.textAlign = "left"; ctx.font = long ? "600 40px 'Work Sans'" : "600 46px 'Work Sans'"; }
      lines.forEach((l, li) => ctx.fillText(l, tx, yy + bh / 2 + (li - (lines.length - 1) / 2) * lh2));
      ctx.direction = "ltr";
      if (showSub && o.sub) { ctx.font = "44px Amiri"; ctx.direction = "rtl"; ctx.textAlign = "right"; ctx.fillText(o.sub, x + bw - 36, yy + bh / 2); ctx.direction = "ltr"; }
    }
  });
  return y + (two ? 2 : q.options.length) * (bh + 26);
}

function drawParagraphs(ctx: CanvasRenderingContext2D, q: Extract<ReelQ, { kind: "choice" }>, lang: string, y: number, revealed: boolean) {
  const rtl = RTL.has(lang); const bw = W - PAD * 2, inner = bw - 150, room = H - BOTTOM - 80 - (BODY_TOP - 410) - y;
  let size = rtl ? 44 : 38, lines: string[][] = [], lh = 0, bh = 0;
  for (; size >= 28; size -= 2) { // the biggest text where all 4 meanings fit on screen
    ctx.font = rtl ? `${size}px Amiri` : `500 ${size}px 'Work Sans'`; ctx.direction = rtl ? "rtl" : "ltr";
    lh = Math.round(size * (rtl ? 1.45 : 1.25)); lines = q.options.map((o) => wrap(ctx, o.label, inner).slice(0, 5));
    bh = Math.max(...lines.map((l) => l.length)) * lh + 44; if (4 * bh + 3 * 22 <= room) break;
  }
  q.options.forEach((_, k) => {
    const yy = y + k * (bh + 22); const right = k === q.answer;
    box(ctx, PAD, yy, bw, bh, revealed && right ? C.green : C.cream);
    const ink = revealed && right ? "#fff" : revealed ? C.faded : C.ink;
    ctx.direction = "ltr"; ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(PAD + 60, yy + bh / 2, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = "700 32px 'Work Sans'"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("ABCD"[k]!, PAD + 60, yy + bh / 2);
    ctx.font = rtl ? `${size}px Amiri` : `500 ${size}px 'Work Sans'`; ctx.direction = rtl ? "rtl" : "ltr"; ctx.textAlign = rtl ? "right" : "left";
    const ls = lines[k]!; ls.forEach((l, li) => ctx.fillText(l, rtl ? PAD + bw - 36 : PAD + 116, yy + bh / 2 + (li - (ls.length - 1) / 2) * lh));
  });
  ctx.direction = "ltr";
  return y + 4 * (bh + 22);
}

/** Arrange the verse: the words mixed up as tiles; at the reveal, the verse in the right order. */
function drawArrange(ctx: CanvasRenderingContext2D, q: Extract<ReelQ, { kind: "arrange" }>, y: number, revealed: boolean) {
  // the same mixed-up order every frame (no randomness while drawing)
  const hash = (t: string) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  let order = q.words.map((_, i) => i).sort((a, b) => hash(q.words[a]! + a) - hash(q.words[b]! + b));
  if (order.every((x, i) => x === i)) order = [...order].reverse();
  const list = revealed ? q.words.map((_, i) => i) : order;
  ctx.font = "68px Amiri"; ctx.direction = "rtl"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  const max = W - PAD * 2, sp = 26, th = 130; const rows: number[][] = [[]]; let lw = 0;
  for (const i of list) { const w = ctx.measureText(q.words[i]!).width + 60; if (lw + w > max && rows.at(-1)!.length) { rows.push([]); lw = 0; } rows.at(-1)!.push(i); lw += w + sp; }
  rows.forEach((row, ri) => {
    const widths = row.map((i) => ctx.measureText(q.words[i]!).width + 60); const total = widths.reduce((a, b) => a + b, 0) + sp * (row.length - 1);
    let x = W / 2 + total / 2; const yy = y + ri * (th + 30);
    row.forEach((i, k) => { const w = widths[k]!; box(ctx, x - w, yy, w, th, revealed ? C.ok : C.cream, 22); ctx.fillStyle = C.ink; ctx.font = "68px Amiri"; ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.fillText(q.words[i]!, x - w / 2, yy + th / 2 + 6); x -= w + sp; });
  });
  ctx.direction = "ltr";
  return y + rows.length * (th + 30);
}
/** A matching board: words on the left, partners on the right; at the reveal, pairs take one colour and a line joins them. */
function drawMatch(ctx: CanvasRenderingContext2D, q: Extract<ReelQ, { kind: "match" }>, lang: string, y: number, revealed: boolean) {
  const gap = 70, bw = (W - PAD * 2 - gap) / 2, bh = 170, step = bh + 26;
  const text = (o: (typeof q.left)[number]) => (o.loc ? (o.loc[lang] ?? o.label) : RTL.has(lang) && o.ar ? o.ar : trIn(lang, o.label));
  const cell = (o: (typeof q.left)[number], x: number, yy: number, fill: string) => {
    box(ctx, x, yy, bw, bh, fill, 28);
    ctx.fillStyle = C.ink; ctx.textBaseline = "middle"; ctx.textAlign = "center";
    if (o.arabic) { // shrink long Arabic (a duʿa) to fit; if still too long, two lines
      ctx.direction = "rtl"; let size = 64; for (; size > 40; size -= 4) { ctx.font = `${size}px Amiri`; if (ctx.measureText(o.label).width <= bw - 30) break; }
      if (ctx.measureText(o.label).width <= bw - 30) ctx.fillText(o.label, x + bw / 2, yy + bh / 2 + 6);
      else { ctx.font = "40px Amiri"; const ls = wrap(ctx, o.label, bw - 30).slice(0, 2); ls.forEach((l, k) => ctx.fillText(l, x + bw / 2, yy + bh / 2 + 6 + (k - (ls.length - 1) / 2) * 58)); }
      ctx.direction = "ltr"; return;
    }
    let ty = yy + bh / 2;
    if (o.emoji) { ctx.font = "80px serif"; ctx.fillText(o.emoji, x + bw / 2, yy + 66); ty = yy + 150; }
    ctx.font = o.emoji ? "600 32px 'Work Sans'" : "600 32px 'Work Sans'"; ctx.direction = RTL.has(lang) ? "rtl" : "ltr";
    const lines = wrap(ctx, text(o), bw - 34).slice(0, o.emoji ? 1 : 3); const lh = 38;
    lines.forEach((l, k) => ctx.fillText(l, x + bw / 2, ty + (k - (lines.length - 1) / 2) * lh)); ctx.direction = "ltr";
    if (o.sub && !o.emoji && !RTL.has(lang) && lines.length < 3) { ctx.font = "38px Amiri"; ctx.fillText(o.sub, x + bw / 2, yy + bh - 30); }
  };
  if (revealed) q.left.forEach((_, i) => { // the joining lines go under the boxes
    const j = q.pairs[i]!; ctx.strokeStyle = C.ink; ctx.lineWidth = 8; ctx.beginPath();
    ctx.moveTo(PAD + bw, y + i * step + bh / 2); ctx.lineTo(PAD + bw + gap, y + j * step + bh / 2); ctx.stroke();
  });
  q.left.forEach((o, i) => cell(o, PAD, y + i * step, revealed ? C.pairs[i % 4]! : C.cream));
  q.right.forEach((o, j) => { const i = q.pairs.indexOf(j); cell(o, PAD + bw + gap, y + j * step, revealed ? C.pairs[i % 4]! : C.cream); });
  return y + 4 * step - 34;
}

/** The reel's timeline: intro, then for each question listen → countdown → answer, then the outro. */
function timeline(list: Prepared[]): Ev[] {
  const ev: Ev[] = []; let t = 0;
  const add = (dur: number, view: Ev["view"], extra: Partial<Ev> = {}) => { ev.push({ start: t, end: t + dur, view, ...extra }); t += dur; };
  // no intro: the reel starts on question 1
  list.forEach((p, i) => {
    const v = (phase: View["phase"], left = p.secs) => ({ scene: "q" as const, i, phase, left });
    const clip = (c: Clip) => ({ dur: Math.max(0.3, (c.to ?? c.buf.duration) - c.from), audio: { buf: c.buf, from: c.from }, words: c.words, ctx: c.ctx });
    if (p.q.flow) { // Keep reading: no gaps — read, short pause, the answer, and straight on into the next question
      if (p.guide && i === 0) add(p.guide.duration, v("listen"), { audio: { buf: p.guide, from: 0 } });
      if (p.pre) { const c = clip(p.pre); add(c.dur, v("listen"), { audio: c.audio, words: c.words, ctx: c.ctx }); }
      for (let s = p.secs; s >= 1; s--) add(1, v("count", s), { tick: true });
      if (p.ans) { const c = clip(p.ans); add(c.dur, v("reveal"), { audio: c.audio, words: c.words }); } else add(1.5, v("reveal"));
      return;
    }
    add(0.4, v("listen"));
    if (p.guide) add(p.guide.duration, v("listen"), { audio: { buf: p.guide, from: 0 } });
    if (p.pre) { const c = clip(p.pre); add(c.dur, v("listen"), { audio: c.audio, words: c.words, ctx: c.ctx }); }
    for (let s = p.secs; s >= 1; s--) add(1, v("count", s), { tick: true });
    if (p.ans) { const c = clip(p.ans); add(c.dur, v("reveal"), { audio: c.audio, words: c.words }); }
    else add(p.q.kind === "match" ? 3.5 : 1.5, v("reveal")); // a matching board needs time to read the pairs
    add(0.9, v("reveal"));
  });
  add(4, { scene: "outro", i: 0, phase: "listen", left: SECS });
  return ev;
}
/** What is on screen at time t (with the word being recited). */
function viewAt(ev: Ev[], t: number): View {
  const e = ev.find((x) => t >= x.start && t < x.end) ?? ev[ev.length - 1]!;
  let active = -1;
  if (e.words && e.audio) { const ms = (t - e.start + e.audio.from) * 1000; for (const w of e.words) if (ms >= w[1]!) active = e.ctx ? -100 - (w[0]! - 1) : w[0]! - 1; } // word times are in ms
  return { ...e.view, active };
}
/** All the sound, placed at exact times, mixed into one track. */
async function mixAudio(ev: Ev[]) {
  const total = ev[ev.length - 1]!.end;
  const oac = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  for (const e of ev) {
    if (e.audio) {
      const src = oac.createBufferSource(); src.buffer = e.audio.buf;
      const g = oac.createGain(); src.connect(g); g.connect(oac.destination);
      const dur = e.end - e.start;
      if (e.audio.from + dur < e.audio.buf.duration - 0.05 && dur > 0.6) { g.gain.setValueAtTime(1, e.end - 0.08); g.gain.linearRampToValueAtTime(0, e.end); } // cut short: a quick fade (the last letter stays clear)
      src.start(e.start, e.audio.from, dur);
    }
    if (e.tick) {
      const last = e.view.left <= 3, o = oac.createOscillator(), g = oac.createGain();
      o.type = "square"; o.frequency.value = last ? 1320 : 880;
      g.gain.setValueAtTime(last ? 0.12 : 0.06, e.start); g.gain.exponentialRampToValueAtTime(0.0001, e.start + 0.06);
      o.connect(g); g.connect(oac.destination); o.start(e.start); o.stop(e.start + 0.07);
    }
  }
  return oac.startRendering();
}

/** Qur'an question: the reciter's verse (Quran.com one-verse file with word times), cut to what is heard before
    and after answering. A backup reciter is tried if one has no file or no word times. */
async function prepQuran(dec: BaseAudioContext, q: ReelQ, k: number, picked: string[]): Promise<Prepared | null> {
  const rec = q.rec!;
  // the chosen reciters take turns (question 1 → first, question 2 → second…); the others are backups if one has no timing
  const mine = RECITERS.filter(([id]) => picked.includes(id)); const list = mine.length ? mine : RECITERS;
  const firstBackups = ["app:dosari", "ar.alafasy", "ar.minshawi"]; // these step in first when a chosen reciter can't be used
  const rest = RECITERS.filter((r) => !list.includes(r)).sort((x, y) => (firstBackups.includes(y[0]) ? 1 : 0) - (firstBackups.includes(x[0]) ? 1 : 0));
  const order: [string, string][] = [...(UPLOAD && UPLOAD.s === rec.surah ? [["upload", UPLOAD.reciter?.trim() || UPLOAD.name.replace(/ \([^)]*\)$/, "")] as [string, string]] : []), ...list.slice(k % list.length), ...list.slice(0, k % list.length), ...rest];
  // this question needs word times if the reciter must stop before a hidden word or start in the middle of the verse
  const needWords = q.stopBefore !== undefined && q.stopBefore > 0 || !!q.ans?.from || q.ans?.to !== undefined;
  const bufs = UPLOAD && UPLOAD.s === rec.surah ? bigBufs : new Map<string, Promise<AudioBuffer | null>>(); // the admin's recording is read once per reel
  const load = (url: string) => { if (!bufs.has(url)) bufs.set(url, loadBuf(dec, proxied(url)).catch(() => null)); return bufs.get(url)!; };
  for (const [id, name] of order) {
    const src = await verseSource(id, rec.surah, rec.ayah);
    if (!src || (needWords && !src.segs.length)) continue;
    const segs = src.segs;
    const buf = await load(src.url);
    if (!buf) continue; // too big or not reachable: the next reciter
    const vEnd = (src.end ?? buf.duration * 1000) / 1000, base = src.base / 1000;
    const start = (w: number) => segs.find((x) => x[0] === w + 1)?.[1];
    // stop where the hidden word begins (the word before often keeps sounding after its mark ends)
    const cutBefore = (w: number) => start(w) ?? ((e) => (e !== undefined ? e + 150 : undefined))(segs.find((x) => x[0] === w)?.[2]);
    /** Another whole verse by the same reciter (the verse before, or the answer verse). */
    const other = async (ayah: number, fromWord = 0): Promise<Clip | null> => { const o = await verseSource(id, rec.surah, ayah); const b = o ? await load(o.url) : null; if (!o || !b) return null;
      let from = o.base; if (fromWord > 0) { const st = o.segs.find((x) => x[0] === fromWord + 1)?.[1]; if (st === undefined) return null; from = Math.max(o.base, st - (q.flow ? 0 : 80)); }
      return { buf: b, from: from / 1000, to: (o.end ?? b.duration * 1000) / 1000, words: o.segs, ctx: true }; };
    let pre: Clip | undefined, ans: Clip | undefined;
    if (q.preAudio && q.flowFrom) { // Keep reading with chosen stops: recite from where the last answer ended up to this gap (across verses when it's one recording)
      const ff = q.flowFrom; const gap = q.stopBefore ?? 0;
      const endMs = gap > 0 ? cutBefore(gap) : src.base; if (endMs === undefined) continue;
      let startMs: number | undefined = ff.ayah === rec.ayah ? (ff.word > 0 ? start(ff.word) : src.base) : undefined; let words = segs, cx = false;
      if (ff.ayah < rec.ayah) {
        const o = await verseSource(id, rec.surah, ff.ayah);
        if (o && o.url === src.url) startMs = ff.word > 0 ? o.segs.find((x) => x[0] === ff.word + 1)?.[1] : o.base;
        if (gap === 0) { // the gap opens the verse: what is heard is the verse before (its words are the ones shown above)
          const pv = ff.ayah === rec.ayah - 1 && o ? o : await verseSource(id, rec.surah, rec.ayah - 1);
          if (pv && pv.url === src.url) { words = pv.segs; cx = true; if (startMs === undefined) startMs = pv.base; }
          else { const c = await other(rec.ayah - 1, 0); if (!c) continue; pre = c; }
        } else if (startMs === undefined) startMs = src.base; // another recording per verse: only this verse
      }
      if (!pre && startMs !== undefined && endMs - startMs > 100) pre = { buf, from: startMs / 1000, to: (endMs - (gap > 0 ? 50 : 0)) / 1000, words, ctx: cx };
    }
    else if (q.preAudio) {
      if (q.stopBefore === 0) { if (q.preRec) { const c = await other(q.preRec.ayah, q.preRecFrom ?? 0); if (c) pre = c; else if (q.flow) continue; } }
      else if (q.stopBefore !== undefined) {
        const c = cutBefore(q.stopBefore); if (c === undefined) continue;
        // a part of a long verse: start where the part shown starts (just after the word before it ends)
        const st = q.preFrom ? start(q.preFrom) ?? segs.find((x) => x[0] === q.preFrom)?.[2] : undefined; const fromMs = q.preFrom ? (st !== undefined ? Math.max(src.base, st - (q.flow ? 0 : 80)) : undefined) : src.base; if (fromMs === undefined) continue;
        pre = { buf, from: fromMs / 1000, to: (c - 50) / 1000, words: segs };
      }
      else {
        // only the part of the verse that is on screen, and at most 8 seconds (it fades out)
        const vv = "verse" in q ? q.verse : undefined; const shownEnd = q.vTo !== undefined && vv && q.vTo < vv.length ? segs.find((x) => x[0] === q.vTo)?.[2] : undefined;
        pre = { buf, from: base, to: Math.min(vEnd, base + MAX_READ), words: segs }; void shownEnd; // the whole verse, even when the screen shows only part of a very long one
      }
    }
    if (q.ans) {
      if (q.ans.rec.ayah === rec.ayah) {
        const fromMs = q.ans.from ? start(q.ans.from) : src.base; if (fromMs === undefined) continue;
        const to = q.ans.to !== undefined ? cutBefore(q.ans.to) : undefined;
        ans = { buf, from: fromMs / 1000, to: Math.min(to !== undefined ? to / 1000 : vEnd, fromMs / 1000 + MAX_ANSWER), words: segs };
      } else { const c = await other(q.ans.rec.ayah); if (c) ans = { buf: c.buf, from: c.from, to: Math.min(c.to ?? c.buf.duration, c.from + MAX_ANSWER) }; } // another verse: its words aren't on screen
    }
    return { q, reciter: name, pre, ans, secs: SECS };
  }
  return null;
}
/** Hadith and Qira'ah questions: the app's readers (same site), made once and kept. */
async function prepSpoken(dec: BaseAudioContext, q: ReelQ, lang: string): Promise<Prepared> {
  const clip = async (url?: string) => (url ? await loadBuf(dec, url.startsWith("/") ? url : proxied(url)).then((buf) => ({ buf, from: 0 })).catch(() => undefined) : undefined);
  const textOptions = q.kind === "choice" && q.options.some((o) => !o.arabic);
  // time to read the board: long Fiqh meanings need more than pictures
  if (q.kind === "match") return { q, reciter: "", secs: q.pk === "fmatch" ? 25 : q.pk === "smatch" ? 18 : 12 };
  // nothing to recite after the answer (Seerah, Fiqh…): the guide says the right answer
  const said = !q.tts?.ans && answerText(q, lang) ? guideUrl(answerText(q, lang)!, lang) : undefined;
  return { q, reciter: "", pre: q.preAudio ? await clip(q.tts?.pre) : undefined, ans: await clip(q.tts?.ans ?? said), secs: textOptions ? 7 : SECS };
}

export function ReelsSection() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [packId, setPackId] = useState("quran");
  const pack = REEL_PACKS.find((x) => x.id === packId) ?? REEL_PACKS[0]!;
  const [games, setGames] = useState<string[]>([]); // none ticked = Mixed
  const mixedId = pack.games.at(-1)![0];
  const [uploads, setUploads] = useState<Upload[]>(() => (typeof window === "undefined" ? [] : savedUploads()));
  const [useUpload, setUseUpload] = useState(""); // url of the recording to use ("" = the reciters)
  const [bism, setBism] = useState(true);
  const [reciterName, setReciterName] = useState(""); // optional: who recites in the uploaded recording
  const saveUploads = (next: Upload[]) => { setUploads(next); try { localStorage.setItem(UPLOADS_KEY, JSON.stringify(next)); } catch { /* ignore */ } };
  /** Match every word of the chosen surah + verses to a recording (already in Storage). */
  async function matchRecording(url: string, label: string, replace?: string, at: { s: number; a: number; b: number; bism: boolean; aw?: number; bw?: number } = { s: sura, a: fromA, b: toA, bism }) {
    const u = auth.currentUser; if (!u) throw new Error("Sign in first.");
    const nm = surahList[at.s - 1]!.name;
    setStatus(`Matching every word of ${nm} ${at.a}–${at.b} to the recording (about a minute)…`);
    const r = await fetch("/api/recite-align-upload", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` },
      body: JSON.stringify({ url, s: at.s, from: at.a, to: at.b, fromWord: at.aw, toWord: at.bw, bismillah: at.bism && !at.aw && at.a === 1 && at.s !== 1 && at.s !== 9 }) });
    const j = (await r.json().catch(() => ({}))) as { verses?: Record<number, number[][]>; error?: string };
    if (!r.ok || !j.verses) throw new Error(j.error ?? "Couldn’t match the recording.");
    const old = uploads.find((x) => x.url === (replace ?? url));
    const up: Upload = { url, name: `${label} (${nm} ${at.a}–${at.b})`, aw: at.aw || undefined, bw: at.bw, reciter: old?.reciter || reciterName.trim() || undefined, s: at.s, a: at.a, b: at.b, verses: j.verses };
    saveUploads([up, ...uploads.filter((x) => x.url !== (replace ?? url))].slice(0, 20)); setUseUpload(url);
    pickSurah(at.s); setFromA(at.a); setToA(at.b); setLevel(lv(at.s, at.a, at.b));
    setStatus(`Recording ready: ${nm} ${at.a}–${at.b}.`);
  }
  /** Listen to the recording and find which surah and verses it holds; ask before using them. */
  let lastDetectError = "";
  async function detectVerses(url: string): Promise<{ s: number; a: number; b: number; bism: boolean; aw?: number; bw?: number } | null> {
    const u = auth.currentUser; if (!u) return null;
    setStatus("Listening to the recording to find the surah and verses…");
    const r = await fetch("/api/recite-detect", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify({ url }) });
    const j = (await r.json().catch(() => ({}))) as { s?: number; from?: number; to?: number; fromWord?: number; toWord?: number; bismillah?: boolean; startsMid?: boolean; endsMid?: boolean; error?: string };
    if (!r.ok || !j.s || !j.from || !j.to) { lastDetectError = j.error ?? `error ${r.status}`; return null; }
    const nm = surahList[j.s - 1]!.name;
    const words = await surahWordList(j.s).catch(() => [] as { n: number; words: string[] }[]);
    const wAt = (a: number, i?: number) => (i === undefined ? undefined : words.find((v) => v.n === a)?.words[i]);
    const note = [j.startsMid ? `• It starts inside verse ${j.from}, at “${wAt(j.from, j.fromWord) ?? `word ${(j.fromWord ?? 0) + 1}`}”.` : "", j.endsMid ? `• It stops inside verse ${j.to}, at “${wAt(j.to, j.toWord) ?? `word ${(j.toWord ?? 0) + 1}`}”.` : ""].filter(Boolean).join("\n");
    const ok = window.confirm(`I heard ${nm} (surah ${j.s}), verses ${j.from} to ${j.to}${j.bismillah ? ", starting with Bismillah" : ""}.${note ? `\n\n${note}\nThat's fine: the reel will start and stop there.` : ""}\n\nUse this? (Cancel = use the surah and verses chosen above: ${meta.name} ${fromA}–${toA})`);
    return ok ? { s: j.s, a: j.from, b: j.to, bism: !!j.bismillah, aw: j.startsMid ? j.fromWord : undefined, bw: j.endsMid ? j.toWord : undefined } : null;
  }
  async function uploadRecording(file: File) {
    if (!auth.currentUser) { setStatus("Sign in first."); return; }
    if (file.size > 60 * 1024 * 1024) { setStatus("That file is too big (60 MB max). Use an MP3."); return; }
    setBusy(true);
    try {
      const path = `library/reel-audio/${Date.now()}-${sura}-${fromA}-${toA}.${file.name.split(".").pop() || "mp3"}`;
      const task = uploadBytesResumable(sref(getStorage(), path), file, { contentType: file.type || "audio/mpeg" });
      task.on("state_changed", (x) => setStatus(`Uploading… ${Math.round((x.bytesTransferred / x.totalBytes) * 100)}%`));
      await task; const url = await getDownloadURL(task.snapshot.ref); localFiles.set(url, file);
      // find the surah and verses by listening; if that fails or is refused, the ones chosen above (after asking)
      lastDetectError = ""; const found = await detectVerses(url).catch((e) => { lastDetectError = e instanceof Error ? e.message : "failed"; return null; });
      if (!found && !window.confirm(`${lastDetectError ? `Couldn’t find its verses by listening (${lastDetectError}).\n\n` : ""}Use ${meta.name} (surah ${sura}), verses ${fromA} to ${toA} for this recording?\n\nIf that's wrong, press Cancel, choose the right surah and verses above, then use “match it” on the recording.`)) {
        saveUploads([{ url, name: `${file.name.replace(/\.[^.]+$/, "").slice(0, 40)} (not matched)`, reciter: reciterName.trim() || undefined, s: 0, a: 0, b: 0, verses: {} }, ...uploads].slice(0, 20)); setUseUpload(url); return;
      }
      await matchRecording(url, file.name.replace(/\.[^.]+$/, "").slice(0, 40), undefined, found ?? undefined);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Upload failed."); } finally { setBusy(false); }
  }
  /** A recording matched to the wrong surah/verses: match it again to the ones chosen above (no new upload). */
  async function rematch(up: Upload) {
    setBusy(true);
    try {
      lastDetectError = ""; const found = await detectVerses(up.url).catch((e) => { lastDetectError = e instanceof Error ? e.message : "failed"; return null; });
      if (!found && lastDetectError) { setStatus(`Couldn’t find its verses by listening: ${lastDetectError}`); window.alert(`Couldn’t find its verses by listening:\n${lastDetectError}\n\nNothing was changed.`); return; }
      if (!found && !window.confirm(`Match this recording to ${meta.name} (surah ${sura}), verses ${fromA} to ${toA}?`)) return;
      await matchRecording(up.url, up.name.replace(/ \([^)]*\)$/, ""), up.url, found ?? undefined); } catch (e) { setStatus(e instanceof Error ? e.message : "Couldn’t match it."); } finally { setBusy(false); }
  }
  // "Keep reading" is a game of its own (one continuous recitation with pauses, One surah only): ticking it unticks the others
  const flow = packId === "quran" && games.includes("flow");
  const game = flow ? "flow" : packId === "hadith" && games.includes("hflow") ? "hflow" : games.length === 0 ? mixedId : games.length === 1 ? games[0]! : games.join(",");
  const [reciters, setReciters] = useState<string[]>(RECITERS.map(([id]) => id));
  const [juzOpen, setJuzOpen] = useState(false);
  const [gameOrder, setGameOrder] = useState(false); // several games ticked: ask them in the order ticked
  const [ansLen, setAnsLen] = useState<AnsLen>("one"); // Finish/Fill: how long the hidden answer is
  const [readQ, setReadQ] = useState(true); // read the question aloud
  // "Verses from": some juz, or one surah from verse a to verse b
  const [bySurah, setBySurah] = useState(false);
  const [sura, setSura] = useState(67); const [fromA, setFromA] = useState(1); const [toA, setToA] = useState(10);
  // Keep reading: the admin's own stops (tap a word to put a question there)
  const [planOn, setPlanOn] = useState(false);
  const [plan, setPlanRaw] = useState<FlowStop[]>([]);
  const [planWords, setPlanWords] = useState<{ n: number; words: string[] }[]>([]);
  const planKey = `iq_reel_planlist_${sura}:${fromA}-${toA}`;
  useEffect(() => { try { setPlanRaw(JSON.parse(localStorage.getItem(planKey) ?? "[]") as FlowStop[]); } catch { setPlanRaw([]); } }, [planKey]);
  useEffect(() => { if (!planOn) return; let live = true; void surahWordList(sura).then((l) => { if (live) setPlanWords(l); }).catch(() => setPlanWords([])); return () => { live = false; }; }, [planOn, sura]);
  const setPlan = (p: FlowStop[]) => { setPlanRaw(p); try { localStorage.setItem(planKey, JSON.stringify(p)); } catch { /* ignore */ } };
  const meta = surahList[sura - 1]!;
  const [inOrder, setInOrder] = useState(true); // verse by verse, or mixed
  const lv = (n: number, a: number, b: number, ord = inOrder) => `sura:${n}:${a}-${b}${ord ? ":seq" : ""}`;
  const pickSurah = (n: number) => { setSura(n); setFromA(1); setToA(surahList[n - 1]!.ayahs); setLevel(lv(n, 1, surahList[n - 1]!.ayahs)); };
  const setRange = (a: number, b: number) => { const A = Math.max(1, Math.min(a, meta.ayahs)), B = Math.max(A, Math.min(b, meta.ayahs)); setFromA(A); setToA(B); setLevel(lv(sura, A, B)); };
  const [look, setLook] = useState<keyof typeof LOOKS>("light");
  const [level, setLevel] = useState("easy");
  const [lang, setLang] = useState("en");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<string | null>(null);
  const choosePack = (id: string) => { const P = REEL_PACKS.find((x) => x.id === id)!; setPackId(id); setGames([]); setLevel(P.levels[0]?.[0] ?? ""); };
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const chip = (on: boolean) => cn("rounded-full border-2 border-foreground px-3 py-1.5 text-sm font-semibold transition", on ? "bg-primary" : "bg-background opacity-70 hover:opacity-100");

  async function make() {
    setBusy(true); setVideo(null);
    try {
      C = LOOKS[look]; // the look for this reel
      UPLOAD = pack.id === "quran" ? uploads.find((x) => x.url === useUpload) ?? null : null;
      if (UPLOAD && bySurah && (sura !== UPLOAD.s || fromA < UPLOAD.a || toA > UPLOAD.b)) throw new Error(`Your recording covers ${surahList[UPLOAD.s - 1]!.name} ${UPLOAD.a}–${UPLOAD.b}. Pick verses inside that, or choose “Reciters” instead.`);
      if (game === "flow" && planOn && !plan.some((g) => g.ayah >= fromA && g.ayah <= toA)) throw new Error("Tap at least one word under “Where the questions come”, or choose “App chooses”.");
      if (UPLOAD && !bySurah) throw new Error("Your own recording works with “One surah”. Pick One surah, or choose “Reciters”.");
      if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") throw new Error("This browser can’t make videos. Use Chrome on a computer.");
      const vcfg: VideoEncoderConfig = { codec: "avc1.640032", width: W, height: H, bitrate: 6_000_000, framerate: FPS };
      if (!(await VideoEncoder.isConfigSupported(vcfg)).supported) throw new Error("This browser can’t make MP4 video. Use Chrome on a computer.");
      const aac = (await AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", numberOfChannels: 2, sampleRate: RATE, bitrate: 128000 })).supported;

      setStatus("Making questions…");
      await Promise.all(["130px 'Instrument Serif'", "72px Amiri", "600 40px 'Work Sans'", "800 40px 'Work Sans'"].map((f) => document.fonts.load(f)));
      const dec = new OfflineAudioContext(2, RATE, RATE); // only for reading the audio files
      const span = UPLOAD && UPLOAD.s === sura && (UPLOAD.aw || UPLOAD.bw !== undefined) ? { fromWord: UPLOAD.a === fromA ? UPLOAD.aw ?? 0 : 0, toWord: UPLOAD.b === toA ? UPLOAD.bw : undefined } : undefined; // a recording that starts/stops inside a verse
      const qs = await reelQuestions(pack.id, game, level, 4, lang, ansLen, gameOrder, game === "flow" && planOn ? plan : undefined, span);
      // a recording that starts inside its first verse: don't show (or read) the words before it
      if (UPLOAD?.aw) for (const q of qs) if (q.rec && q.rec.surah === UPLOAD.s && q.rec.ayah === UPLOAD.a && q.kind === "choice" && (q.blank ?? 0) > UPLOAD.aw) q.vFrom = Math.max(q.vFrom ?? 0, UPLOAD.aw);
      const list: Prepared[] = [];
      for (const [k, q] of qs.entries()) {
        setStatus(`Loading audio ${k + 1} of ${qs.length}…`);
        const prepared = pack.id === "quran" ? await prepQuran(dec, q, game === "flow" ? 0 : k, reciters) : await prepSpoken(dec, q, lang); // Keep reading: one reciter all the way
        if (!prepared) throw new Error("Couldn’t load a recitation. Try again.");
        if (readQ && !(q.flow && k > 0)) { // the voice reads the question (Keep reading: only the first) ("Finish the ayah"…) — can be turned off
          prepared.guide = await loadBuf(dec, guideUrl(reelPrompt(q, lang), lang)).catch(() => undefined);
          if (!prepared.guide) throw new Error(`Couldn’t load the voice for question ${k + 1}. Try again.`); // never a silent question
        }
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
        draw(ctx, viewAt(ev, f / FPS), list, lang, pack, game, level);
        const vf = new VideoFrame(canvas, { timestamp: Math.round((f / FPS) * 1e6), duration: Math.round(1e6 / FPS) });
        venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 }); vf.close();
        if (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
        if (f % 30 === 0) { setStatus(`Making the video… ${Math.round((f / frames) * 100)}%`); await new Promise((r) => setTimeout(r, 0)); }
      }
      await venc.flush(); await aenc.flush();
      if (failed) throw failed;
      muxer.finalize();
      setVideo(URL.createObjectURL(new Blob([muxer.target.buffer], { type: "video/mp4" })));
      markReelUsed(pack.id, qs); // next reels pick questions not used yet
      setStatus(aac ? "Done. Watch it below, then download." : "Done (this browser used a different sound format; if an app refuses it, make it in Chrome on a computer).");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  return <Page eyebrow="Social" title="Reels">
    <Panel title="Make a quiz reel" tag="1080×1920 MP4">
      <p className="text-sm text-muted-foreground">4 questions (Qur’an, Hadith or Qira’ah) with the reciter or reader, countdown and answers, ending with “What’s your score? Comment below”. The video is built frame by frame, so the sound always matches the picture. Use Chrome on a computer.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <Field label="Subject"><select className={inputCls} value={packId} onChange={(e) => choosePack(e.target.value)} disabled={busy}>{REEL_PACKS.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.title.replace(" quiz", "")}</option>)}</select></Field>
        {pack.levels.length > 0 && pack.id !== "quran" && <Field label="Level"><select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)} disabled={busy}>{pack.levels.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>}
        <Field label="Look"><select className={inputCls} value={look} onChange={(e) => setLook(e.target.value as keyof typeof LOOKS)} disabled={busy}><option value="light">☀️ Light</option><option value="dark">🌙 Dark</option><option value="green">🕌 Green & gold</option></select></Field>
        <Field label="Language"><select className={inputCls} value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>{LANGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
      </div>
      {pack.id === "hadith" && (() => { const sel = level.startsWith("h:") ? level.slice(2).split(",").map(Number).filter(Boolean) : [];
        const set = (list: number[]) => setLevel(list.length ? `h:${[...list].sort((a, b) => a - b).join(",")}` : "");
        return <div className="mt-4">
          <p className="text-xs font-bold uppercase">Hadith <span className="font-normal normal-case text-muted-foreground">(tick one or more; none = all of the Forty Hadith)</span></p>
          <div className="mt-2 flex max-h-56 flex-wrap gap-2 overflow-y-auto">
            <button type="button" disabled={busy} className={chip(!sel.length)} onClick={() => set([])}>📜 All</button>
            {NAWAWI.map((h) => <button type="button" key={h.n} disabled={busy} title={h.text} className={chip(sel.includes(h.n))} onClick={() => set(toggle(sel.map(String), String(h.n)).map(Number))}>{sel.includes(h.n) ? "✓ " : ""}{h.n}. {h.topic[0]}</button>)}
          </div>
          {sel.length > 0 && sel.length < 4 && <p className="mt-1 text-xs text-muted-foreground">With {sel.length === 1 ? "one hadith" : "few hadith"}, the 4 questions ask about {sel.length === 1 ? "it" : "them"} in different ways (finish it, fill the gap, narrator, book…).</p>}
        </div>; })()}
      <div className="mt-4">
        <p className="text-xs font-bold uppercase">Games <span className="font-normal normal-case text-muted-foreground">(tick one or more; none = Mixed)</span></p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={busy} className={chip(games.length === 0)} onClick={() => setGames([])}>🎲 Mixed</button>
          {pack.id === "quran" && <button type="button" disabled={busy} className={chip(flow)} onClick={() => { if (flow) { setGames([]); return; } setGames(["flow"]); setInOrder(true); if (!bySurah) { setBySurah(true); pickSurah(sura); } else setLevel(lv(sura, fromA, toA, true)); }}>{flow ? "✓ " : ""}🔁 Keep reading</button>}
          {pack.games.filter(([id]) => id !== mixedId).map(([id, label]) => <button type="button" key={id} disabled={busy} className={chip(games.includes(id))} onClick={() => setGames(id === "hflow" ? (games.includes("hflow") ? [] : ["hflow"]) : toggle(games.filter((g) => g !== "flow" && g !== "hflow"), id))}>{games.includes(id) ? (gameOrder && games.length > 1 ? `${games.indexOf(id) + 1}. ` : "✓ ") : ""}{label}</button>)}
        </div>
        {games.length > 1 && <label className="mt-3 flex items-center gap-2 text-sm font-semibold">Question order
          <select className="rounded-md border px-2 py-1 text-sm" value={gameOrder ? "ticked" : "random"} disabled={busy} onChange={(e) => setGameOrder(e.target.value === "ticked")}>
            <option value="random">Mixed up</option><option value="ticked">In the order I ticked (1, 2, 3…)</option>
          </select></label>}
        {game === "hflow" && <p className="mt-2 text-xs text-muted-foreground">🔁 Keep reading: one hadith read through — it stops 2–3 times for a missing gap (each answer flows on, nothing read twice), then asks who narrated it and/or which book reported it. A new hadith each reel (from the ones ticked above, or all).</p>}
        {flow && <p className="mt-2 text-xs text-muted-foreground">🔁 Keep reading: one reciter recites your verses straight through, stopping for questions — Fill in the missing words, Finish the ayah and Pick the next verse, mixed. Nothing is read twice. Works with One surah (below).</p>}
      </div>
      {pack.id === "quran" && <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div><p className="text-xs font-bold uppercase">Verses from</p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy} className={chip(!bySurah)} onClick={() => { setBySurah(false); setLevel("easy"); if (flow) setGames([]); }}>Juz</button>
            <button type="button" disabled={busy} className={chip(bySurah)} onClick={() => { setBySurah(true); pickSurah(sura); }}>One surah</button>
          </div>
          {!bySurah ? <JuzPicker value={level} onChange={setLevel} open={juzOpen} setOpen={setJuzOpen} />
            : <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <select className={inputCls} value={sura} disabled={busy} onChange={(e) => pickSurah(Number(e.target.value))}>{surahList.map((x) => <option key={x.n} value={x.n}>{x.n}. {x.name} · {x.arabic} ({x.ayahs})</option>)}</select>
              <label className="flex items-center gap-2 text-sm">From <input type="number" min={1} max={meta.ayahs} value={fromA} disabled={busy} onChange={(e) => setRange(Number(e.target.value), toA)} className={cn(inputCls, "w-20")} /></label>
              <label className="flex items-center gap-2 text-sm">to <input type="number" min={1} max={meta.ayahs} value={toA} disabled={busy} onChange={(e) => setRange(fromA, Number(e.target.value))} className={cn(inputCls, "w-20")} /></label>
              <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
                <span className="text-xs font-bold uppercase">Order</span>
                <button type="button" disabled={busy} className={chip(inOrder)} onClick={() => { setInOrder(true); setLevel(lv(sura, fromA, toA, true)); }}>↓ Verse by verse</button>
                <button type="button" disabled={busy || flow} className={chip(!inOrder)} onClick={() => { setInOrder(false); setLevel(lv(sura, fromA, toA, false)); }}>🎲 Mixed</button>
              </div>
              {rangeOf(level) && <p className="text-xs text-muted-foreground sm:col-span-3">{flow
                ? `One reciter reads ${meta.name} ${fromA}–${toA} straight through: he reads on, stops for a question (missing words, end of the ayah, or the next verse), recites the answer and carries straight on. The next reel carries on from where this one stopped.`
                : inOrder
                ? `Questions go in order through ${meta.name} ${fromA}–${toA}: verse ${fromA}, then ${fromA + 1}, and so on. The next reel carries on where this one stopped, and starts again at ${fromA} after ${toA}. (“Guess the surah” and “Makkah or Madinah” are left out here.)`
                : `Questions from ${meta.name}, verses ${fromA}–${toA}, in any order. Tip: pick at least 6 verses so the questions don’t repeat.`}</p>}
              {flow && <div className="rounded-xl border-2 p-3 sm:col-span-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase">Where the questions come</p>
                  <button type="button" disabled={busy} className={chip(!planOn)} onClick={() => setPlanOn(false)}>🎲 App chooses</button>
                  <button type="button" disabled={busy} className={chip(planOn)} onClick={() => setPlanOn(true)}>✋ I choose</button>
                  {planOn && plan.length > 0 && <button type="button" disabled={busy} className="text-xs underline" onClick={() => setPlan([])}>Clear all</button>}
                </div>
                {planOn && <>
                  <p className="mt-2 text-xs text-muted-foreground">Tap a word to hide it there (and the next words, by <b>Answer length</b>). Tap a marked word to remove it. The type comes from where you tap: <b>start of a verse</b> → Pick the next verse · <b>end of a verse</b> → Finish the ayah · <b>middle</b> → Fill in the missing words. Each reel takes the next 4, in order.</p>
                  <div className="mt-2 max-h-96 space-y-2 overflow-y-auto rounded-lg bg-background p-2" dir="rtl">
                    {planWords.filter((v) => v.n >= fromA && v.n <= toA).map((v) => <p key={v.n} className="font-arabic text-2xl leading-[2.4]">
                      {v.words.map((wd, j) => {
                        const stop = plan.find((g) => g.ayah === v.n && j >= g.at && j < g.at + g.len); const head = stop && stop.at === j;
                        const no = head ? [...plan].sort((x, y) => x.ayah - y.ayah || x.at - y.at).indexOf(stop) + 1 : 0;
                        const kind = stop ? (stop.at === 0 ? "next" : stop.at + stop.len >= v.words.length ? "finish" : "fill") : "";
                        return <button type="button" key={j} disabled={busy} title={stop ? "Tap to remove" : "Tap to put a question here"}
                          className={`mx-0.5 rounded-md px-1 ${stop ? (kind === "fill" ? "bg-amber-300 text-black" : kind === "finish" ? "bg-emerald-300 text-black" : "bg-sky-300 text-black") : "hover:bg-muted"}`}
                          onClick={() => {
                            if (stop) { setPlan(plan.filter((g) => g !== stop)); return; }
                            const len = Math.max(1, Math.min(ansLen === "long" ? 6 : ansLen === "short" ? 3 : 1, v.words.length - j));
                            setPlan([...plan.filter((g) => !(g.ayah === v.n && g.at < j + len && j < g.at + g.len)), { ayah: v.n, at: j, len }]);
                          }}>{head && <sup className="ml-1 font-sans text-xs font-bold">{no}</sup>}{wd}</button>;
                      })}
                      <span className="mx-1 text-base text-muted-foreground">﴿{v.n}﴾</span></p>)}
                    {!planWords.length && <p className="text-sm text-muted-foreground" dir="ltr">Loading the verses…</p>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground"><span className="rounded bg-amber-300 px-1 text-black">Fill</span> <span className="rounded bg-emerald-300 px-1 text-black">Finish</span> <span className="rounded bg-sky-300 px-1 text-black">Next verse</span> · {plan.length} question{plan.length === 1 ? "" : "s"} marked{plan.length > 4 ? ` = ${Math.ceil(plan.length / 4)} reels` : ""}</p>
                </>}
              </div>}
              <div className="rounded-xl border-2 border-dashed p-3 sm:col-span-3">
                <p className="text-xs font-bold uppercase">🎙️ Your own recording <span className="font-normal normal-case text-muted-foreground">(optional)</span></p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={busy} className={chip(!useUpload)} onClick={() => setUseUpload("")}>Reciters</button>
                  {uploads.map((u) => <span key={u.url} className="inline-flex items-center gap-1">
                    <button type="button" disabled={busy} className={chip(useUpload === u.url)} onClick={() => { setUseUpload(u.url); if (u.s > 0) { pickSurah(u.s); setFromA(u.a); setToA(u.b); setLevel(lv(u.s, u.a, u.b)); } }}>{useUpload === u.url ? "✓ " : ""}{u.reciter ? `${u.reciter} · ` : ""}{u.name}</button>
                    <button type="button" disabled={busy} title="Reciter's name (shown on the reel)" className="px-1 text-sm text-muted-foreground hover:text-foreground" onClick={() => { const n = window.prompt("Reciter's name (shown on the reel). Leave empty for none:", u.reciter ?? ""); if (n !== null) saveUploads(uploads.map((x) => (x.url === u.url ? { ...x, reciter: n.trim() || undefined } : x))); }}>✏️</button>
                    <button type="button" disabled={busy} title="Remove from this list" className="px-1 text-lg leading-none text-muted-foreground hover:text-red-600" onClick={() => { if (window.confirm(`Remove “${u.name}” from the list?`)) { saveUploads(uploads.filter((x) => x.url !== u.url)); if (useUpload === u.url) setUseUpload(""); } }}>×</button>
                  </span>)}
                </div>
                {(() => { const u = uploads.find((x) => x.url === useUpload); return u ? <div className="mt-2 rounded-lg bg-amber-100 p-2 text-xs text-black">
                  This recording is matched to <b>{u.name.match(/\(([^)]*)\)$/)?.[1]}</b>. Not right?
                  <button type="button" disabled={busy} className="ml-1 font-bold underline" onClick={() => void rematch(u)}>🔍 Find its verses and match it again</button> (no new upload — it listens to it, then asks you).</div> : null; })()}
                <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">Reciter’s name <span className="text-xs text-muted-foreground">(optional, shown on the reel)</span>
                  {(() => { const sel = uploads.find((x) => x.url === useUpload); // a recording is chosen: this names it; none: the name for the next upload
                    return <input className="rounded-md border px-2 py-1 text-sm" placeholder="e.g. Muhammad Ayyub" value={sel ? sel.reciter ?? "" : reciterName} disabled={busy}
                      onChange={(e) => { const v = e.target.value; if (sel) saveUploads(uploads.map((x) => (x.url === sel.url ? { ...x, reciter: v || undefined } : x))); else setReciterName(v); }} />; })()}</label>
                <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">Upload a recording (MP3, up to 60 MB) — it finds the surah and verses by itself:
                  <input type="file" accept="audio/*" disabled={busy} className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadRecording(f); }} /></label>
                {fromA === 1 && sura !== 1 && sura !== 9 && <label className="mt-1 flex items-center gap-2 text-xs"><input type="checkbox" checked={bism} disabled={busy} onChange={(e) => setBism(e.target.checked)} /> The recording starts with Bismillah</label>}
                <p className="mt-1 text-xs text-muted-foreground">It must be exactly these verses, start to end. Every word is matched to the recording once (uses ElevenLabs credit), then the reel reads from your audio — words light up and it stops before hidden words.</p>
              </div>
            </div>}
        </div>
        <div>{bySurah && uploads.some((u) => u.url === useUpload) ? <><p className="text-xs font-bold uppercase">Reciter</p>
          <div className="mt-2 rounded-xl border-2 border-primary bg-primary/10 p-3 text-sm">🎙️ <b>Your recording</b> reads this reel: {(() => { const u = uploads.find((x) => x.url === useUpload)!; return u.reciter ? `${u.reciter} — ${u.name}` : u.name; })()}.
            <button type="button" disabled={busy} className="ml-2 text-xs underline" onClick={() => setUseUpload("")}>Use reciters instead</button></div></> : <>
          <p className="text-xs font-bold uppercase">Reciters <span className="font-normal normal-case text-muted-foreground">(they take turns)</span></p>
          <div className="mt-2 flex flex-wrap gap-2">{RECITERS.map(([id, name]) => <button type="button" key={id} disabled={busy} className={chip(reciters.includes(id))} onClick={() => { const next = toggle(reciters, id); setReciters(next.length ? next : reciters); }}>{reciters.includes(id) ? "✓ " : ""}{name}</button>)}</div>
          {(() => { // say up front who will step in for the "hidden word" games
            const hidden = ["finish", "fill", "huffaz"]; const needs = games.length === 0 || games.some((g) => hidden.includes(g));
            const noWords = RECITERS.filter(([id]) => reciters.includes(id) && WHOLE_VERSE.includes(id)).map(([, n]) => n);
            return needs && noWords.length ? <p className="mt-2 text-xs text-muted-foreground">ℹ️ {noWords.join(", ")} only {noWords.length > 1 ? "have" : "has"} word times for the surahs done in Quiz reciters. For other surahs in Fill / Finish the ayah / Hifz check, {reciters.some((id) => !WHOLE_VERSE.includes(id)) ? "your other chosen reciters" : "Yasser Al-Dosari, Alafasy or Al-Minshawi"} will read instead.</p> : null;
          })()}</>}</div>
      </div>}
      {pack.id === "quran" && <label className="mt-4 flex items-center gap-2 text-sm font-semibold">Answer length (Finish / Fill)
        <select className="rounded-md border px-2 py-1 text-sm" value={ansLen} disabled={busy} onChange={(e) => setAnsLen(e.target.value as AnsLen)}>
          <option value="one">One word</option><option value="short">Short (2–3 words)</option><option value="long">Long (4–6 words)</option>
        </select></label>}
      <label className="mt-4 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4" checked={readQ} disabled={busy} onChange={(e) => setReadQ(e.target.checked)} /> Read the question aloud (“Finish the ayah”, “Guess the surah”…)</label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => void make()} disabled={busy}>{busy ? "Working…" : "🎬 Make reel"}</Button>
        {status && <span className="text-sm">{status}</span>}
        {!busy && <button type="button" className="text-sm underline" onClick={() => { resetReelUsed(pack.id); setStatus(`All ${pack.title.replace(" quiz", "")} questions can be used again.`); }}>↺ Reuse all questions</button>}
        {video && <a className="border-2 border-foreground bg-primary px-4 py-2 text-sm font-bold" href={video} download={`ilmstation-${pack.id}-quiz-${Date.now()}.mp4`}>⬇ Download video</a>}
      </div>
      <div className="mt-4 flex flex-wrap gap-4">
        <canvas ref={canvasRef} width={W} height={H} className={video ? "hidden" : "w-full max-w-[360px] border-2 border-foreground bg-[#f7f2e7]"} />
        {video && <video src={video} controls playsInline className="w-full max-w-[360px] border-2 border-foreground" />}
      </div>
    </Panel>
  </Page>;
}
