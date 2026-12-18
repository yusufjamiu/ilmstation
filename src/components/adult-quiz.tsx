import { useCallback, useEffect, useRef, useState } from "react";
import { AlarmClock, AudioLines, Blocks, BookOpen, BookOpenText, Brain, CalendarDays, CaseSensitive, ChevronRight, ChevronsDown, ChevronsUp, CircleCheck, Ear, HandHeart, Hash, Headphones, Hourglass, Image, Images, Landmark, Languages, Library, Lightbulb, Link, Loader2, MapPin, MessageCircle, MoonStar, PenLine, PenTool, PersonStanding, Puzzle, RotateCcw, Scale, ScanSearch, ScrollText, Search, Shuffle, Sprout, SunMoon, Sunrise, Sunset, Tag, TextCursorInput, TriangleAlert, Trophy, UserRound, Users, Volume2, Play as PlayIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuizNext, QuizProgress } from "@/components/quiz-ui";
import { surahList, type SurahMeta } from "@/components/quran-data";
import { NAWAWI, type Hadith } from "@/components/hadith-data";
import { excerpt, tidy, key as rkey, riyadBook, riyadBooks, type RItem, type RiyadBook } from "@/components/riyad-quiz";
export { NAWAWI };
import { BREAKS, FNUMS, HUKM, TERMS } from "@/components/fiqh-data";
import { DUAS } from "@/components/dua-data";
import { ANGELS, BEFORE, EVENTS, INYEAR, NUMS, PEOPLE, PLACES, SL, TITLES, WHERE, WHO, WOMEN, loc, type SQ } from "@/components/seerah-data";
import { AWORDS, PERSONS, PICTURE, conjugate, type AWord } from "@/components/arabiyyah-data";
import { hasQuranTranslation, quranEdition, useLanguage } from "@/components/language";
import { usePlaytime, TimeUp, KidGames, useAdminGames } from "@/components/kids";
import { auth, db } from "@/lib/firebase";
import { doc as fDoc, getDoc as fGet, setDoc as fSet } from "firebase/firestore";
import { awardXp } from "@/lib/xp";
import { cn } from "@/lib/utils";
import { noteQuestion } from "@/lib/now-question";

/* ============================================================
   One quiz engine, many packs.
   A pack has modes; a mode starts a session that makes one question at a time.
   Packs: Qur'an (live) → Hadith, Qira'ah, Arabiyyah, Seerah, Fiqh (next, one at a time).
   ============================================================ */

type Rng = () => number;
type Reciter = { key: string; name: string; words: boolean; cdn?: string; bitrate?: number };
/** Quiz reciters. `words`: words light up as they recite. `cdn`: verse-by-verse files on islamic.network (also the backup). */
const RECITERS: Reciter[] = [
  { key: "alafasy", name: "Mishary Alafasy", words: true, cdn: "ar.alafasy", bitrate: 128 },
  { key: "dosari", name: "Yasser Al-Dosari", words: true },
  { key: "sudais", name: "Abdur-Rahman As-Sudais", words: true, cdn: "ar.abdurrahmaansudais", bitrate: 192 },
  { key: "shuraim", name: "Saud Ash-Shuraim", words: true, cdn: "ar.saoodshuraym", bitrate: 64 },
  { key: "husary", name: "Mahmoud Al-Husary", words: true, cdn: "ar.husary", bitrate: 128 },
  { key: "minshawi", name: "Al-Minshawi", words: true, cdn: "ar.minshawi", bitrate: 128 },
  { key: "abdulbasit", name: "Abdul Basit (Murattal)", words: true, cdn: "ar.abdulbasitmurattal", bitrate: 192 },
  { key: "shatri", name: "Abu Bakr Ash-Shatri", words: true },
  { key: "raad", name: "Raad Al-Kurdi", words: false },
  { key: "juhani", name: "Abdullah Al-Juhani", words: false },
  { key: "ghamdi", name: "Saad Al-Ghamdi", words: false },
  { key: "alijaber", name: "Ali Jaber", words: false },
  { key: "jalil", name: "Khalid Al-Jalil", words: false },
  { key: "hudhaify", name: "Ali Al-Hudhaify", words: false },
  { key: "baleela", name: "Bandar Baleela", words: false },
  { key: "qarafi", name: "Abdullah Al-Qarafi", words: false },
  { key: "dibirov", name: "Muhammad Dibirov", words: false },
  { key: "maher", name: "Maher Al-Muaiqly", words: false, cdn: "ar.mahermuaiqly", bitrate: 128 },
  { key: "ayyub", name: "Muhammad Ayyub", words: false, cdn: "ar.muhammadayyoub", bitrate: 128 },
];
type Rec = { reciter: Reciter; surah: number; ayah: number; global: number };
type Opt = { label: string; sub?: string; arabic?: boolean; ar?: string; loc?: Partial<Record<string, string>>; emoji?: string };
type Span = { from?: number; to?: number; hide?: boolean };
type Base = { flowFrom?: { ayah: number; word: number }; flow?: boolean; preRecFrom?: number; vToAfter?: number; preFrom?: number; pt?: Partial<Record<string, string>>; pm?: Partial<Record<string, string>>; big?: boolean; tts?: { pre?: string; ans?: string; hint?: string }; ans?: { rec: Rec } & Span; preRec?: Rec; context?: string[]; prompt: string; pk: string; ps?: SurahMeta; vFrom?: number; vTo?: number; tag: string; ref: string; secs: number; meaning?: string; fullArabic?: string; note?: string; passage?: string; rec?: Rec; preAudio?: boolean; stopBefore?: number };
type ChoiceQ = Base & { kind: "choice"; verse?: string[]; blank?: number; blankLen?: number; blankWord?: string; options: Opt[]; answer: number; optRecs?: Rec[] };
type ArrangeQ = Base & { kind: "arrange"; words: string[] };
type RevealQ = Base & { kind: "reveal"; verse: string[]; blank: number; blankWord: string };
type TapQ = Base & { kind: "tap"; verse: string[]; answer: number; correctWord: string };
/** Matching: tap a left item, then its partner on the right. pairs[i] = the right item that goes with left item i. */
type MatchQ = Base & { kind: "match"; left: Opt[]; right: Opt[]; pairs: number[] };
type Q = ChoiceQ | ArrangeQ | RevealQ | TapQ | MatchQ;
type Session = { total: number; next: () => Promise<Q> };
/** maxWords: skip verses longer than this (reels keep to short verses so the reciter can read them whole). */
type Settings = { level: string; reciter: string; surah?: number; maxWords?: number };
/** pin: ask about verses in order (reels, "One surah · in order"): the next verse to use, and the one that was used. */
type Ctx = { r: Rng; s: Settings; pin?: { next: number; used?: number }; relax?: boolean };
type Mode = { id: string; title: string; emoji: string; blurb: string };

const ROUNDS = 10;
const DAILY_N = 5;

/* ---------------- helpers ---------------- */
const pick = <T,>(r: Rng, a: T[]): T => a[Math.floor(r() * a.length)]!;
const shuffle = <T,>(r: Rng, a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
/** Same numbers for everyone on the same day (daily challenge). */
const seeded = (seed: string): Rng => { let h = 1779033703; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 3432918353); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hasLetter = /[ء-يٱ-ۓ]/;
const words = (t: string) => t.split(/\s+/).filter((w) => hasLetter.test(w));
/** Letters only, to compare words without marks. */
const plain = (t: string) => t.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, "").replace(/[ٱأإآ]/g, "ا");
const short = (t: string, n = 12) => { const w = words(t); return w.length > n ? `${w.slice(0, n).join(" ")} …` : w.join(" "); };
/** Long verses: show only part (the start, or the end when the hidden word is at the end). */
const win = (len: number, keepEnd = false, n = 12) => (len <= n ? { vFrom: 0, vTo: len } : keepEnd ? { vFrom: len - n, vTo: len } : { vFrom: 0, vTo: n });
const shortEnd = (t: string, n = 9) => { const w = words(t); return w.length > n ? `… ${w.slice(-n).join(" ")}` : w.join(" "); };
const trimText = (t: string, n = 170) => (t.length > n ? `${t.slice(0, n).trim()}…` : t);
const utcDay = () => new Date().toISOString().slice(0, 10);

/* ---------------- Qur'an data ---------------- */
type Verse = { surah: SurahMeta; n: number; global: number; text: string; meaning: string };
const surahCache = new Map<string, Promise<Verse[]>>();
/** While making a reel: the reel's language, so verse meanings come in that language (not the app's). */
let reelLang: string | undefined;
/** Reels only: how long the hidden answer is in Finish/Fill (one word, a few words, or a long part). */
export type AnsLen = "one" | "short" | "long";
let reelAns: AnsLen | undefined;
/** Reels only: several games ticked — ask them in the order they were ticked (1st, 2nd, 3rd, then again) instead of mixed up. */
let reelInOrder = false;
/** Reels only: Keep reading with the admin's own choice of stops — each is a verse, the word where the gap starts, and how many words. */
export type FlowStop = { ayah: number; at: number; len: number };
let reelPlan: FlowStop[] | undefined;
/** Reels only: a recording that starts / stops inside a verse — the first word of the first verse and the last word of the last (0-based). */
let reelSpan: { fromWord: number; toWord?: number } | undefined;
/** For the reel maker's stop picker: the words of each verse of a surah (as the questions count them). */
export async function surahWordList(n: number): Promise<{ n: number; words: string[] }[]> { return (await loadSurah(n)).map((v) => ({ n: v.n, words: words(v.text) })); }
function loadSurah(n: number): Promise<Verse[]> {
  const ed = quranEdition(reelLang);
  const key = `${n}:${ed}`;
  if (!surahCache.has(key)) {
    const meta = surahList.find((s) => s.n === n)!;
    const p = fetch(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,${ed}`).then((r) => r.json()).then((j: { data: { ayahs: { number: number; numberInSurah: number; text: string }[] }[] }) => {
      const [ar, tr] = j.data;
      return ar!.ayahs.map((a, i) => {
        let text = a.text.replace(/^\uFEFF/, "").trim();
        // the API puts the Basmalah in front of verse 1 (not part of the verse, except Al-Fatiha)
        if (a.numberInSurah === 1 && n !== 1 && n !== 9 && text.startsWith("بِسْمِ")) text = text.split(/\s+/).slice(4).join(" ");
        return { surah: meta, n: a.numberInSurah, global: a.number, text, meaning: tr?.ayahs[i]?.text ?? "" };
      });
    });
    p.catch(() => surahCache.delete(key));
    surahCache.set(key, p);
  }
  return surahCache.get(key)!;
}

const LEVELS: [string, string, number, string][] = [["easy", "Short surahs (Juz ʿAmma)", 78, "Beginner"], ["medium", "Last 3 juz (28–30)", 58, "Intermediate"], ["hard", "Whole Qur’an", 1, "Advanced"]];
/** Where each juz starts (surah, ayah), Hafs / Madani muṣḥaf. */
const JUZ_START: [number, number][] = [[1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
  [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]];
const gAyah = (s: number, a: number) => surahList.find((x) => x.n === s)!.start + a - 1;
/** Juz n as a range of verse numbers (1–6236). */
const juzRange = (n: number): [number, number] => [gAyah(...JUZ_START[n - 1]!), n === 30 ? 6236 : gAyah(...JUZ_START[n]!) - 1];
/** "Questions from": a preset (easy / medium / hard) or the juz the user picked ("juz:1,2,30"). */
function juzOf(l: string): number[] {
  if (l.startsWith("juz:")) { const j = l.slice(4).split(",").map(Number).filter((n) => n >= 1 && n <= 30); if (j.length) return [...new Set(j)].sort((a, b) => a - b); }
  return l === "hard" ? Array.from({ length: 30 }, (_, i) => i + 1) : l === "medium" ? [28, 29, 30] : [30];
}
/** One surah, from verse a to verse b: "sura:67:1-15" (used by the reel maker). */
export function rangeOf(l: string): { s: SurahMeta; a: number; b: number } | null {
  const m = /^sura:(\d+):(\d+)-(\d+)(?::seq)?$/.exec(l); const s = m ? surahList[Number(m[1]) - 1] : undefined; if (!m || !s) return null;
  const a = Math.max(1, Math.min(Number(m[2]), s.ayahs)), b = Math.max(a, Math.min(Number(m[3]), s.ayahs)); return { s, a, b };
}
const inScope = (l: string, global: number) => { const r = rangeOf(l); if (r) return global >= r.s.start + r.a - 1 && global <= r.s.start + r.b - 1; return juzOf(l).some((j) => { const [a, b] = juzRange(j); return global >= a && global <= b; }); };
/** Surahs with at least one verse in the chosen juz (or the one chosen surah). */
const levelSurahs = (l: string) => { const r = rangeOf(l); if (r) return [r.s]; return surahList.filter((s) => juzOf(l).some((j) => { const [a, b] = juzRange(j); return s.start <= b && s.start + s.ayahs - 1 >= a; })); };
/** Other surahs for wrong choices: from the chosen juz first, then the nearest ones. */
const otherSurahs = (r: Rng, l: string, not: number, n = 3) => {
  const own = shuffle(r, levelSurahs(l).filter((x) => x.n !== not));
  const near = surahList.filter((x) => x.n !== not && !own.includes(x)).sort((a, b) => Math.abs(a.n - not) - Math.abs(b.n - not));
  return [...own, ...near].slice(0, n);
};
/** How hard, from how much of the Qur'an is in play (for XP). */
const xpLevelOf = (l: string) => { const n = juzOf(l).length; return n <= 3 ? "Beginner" : n <= 10 ? "Intermediate" : "Advanced"; };
const tagOf = (s: SurahMeta) => (s.n >= 78 ? "Easy" : s.n >= 58 ? "Medium" : "Hard");
/** Bigger surahs come up more often (so the whole Qur'an is fair), but every surah can appear. */
const pickSurah = (r: Rng, list: SurahMeta[]) => { const total = list.reduce((s, x) => s + Math.sqrt(x.ayahs), 0); let v = r() * total; for (const s of list) { v -= Math.sqrt(s.ayahs); if (v <= 0) return s; } return list[list.length - 1]!; };
/** "Different reciter each question" deals these out evenly, like cards: everyone plays once before anyone repeats. */
const MIX = ["dosari", "alafasy", "minshawi", "husary", "ayyub", "shuraim", "sudais", "maher", "alijaber", "hudhaify", "jalil"];
/** When a reciter can't be used for a question, these step in first (then any other with word times). */
const BACKUPS = ["dosari", "alafasy", "minshawi"];
const backupOrder = () => [...BACKUPS.map((k) => RECITERS.find((r) => r.key === k)!), ...RECITERS.filter((r) => r.words && !BACKUPS.includes(r.key))];
let bag: string[] = [];
/** Reciters without Quran.com word times whose word times were made in Admin → Quiz reciters (seen while playing):
    from then on they also read in the "hidden word" games. If one has none for a particular verse, a backup reads it. */
// remembered per reciter and surah ("ayyub:112"): which surahs have word times and which don't (word times can be made for some surahs only)
const stored = (name: string) => new Set<string>((() => { try { return JSON.parse(localStorage.getItem(name) ?? "[]") as string[]; } catch { return []; } })());
// "no word times" is forgotten after 6 hours, so surahs aligned later in Quiz reciters are picked up by players soon
const day = Math.floor(Date.now() / 3_600_000); // counted in hours
const aligned = stored("iq_aligned2"), noWords = new Set([...stored("iq_nowords3")].filter((k) => day - Number(k.split("@")[1] ?? 0) < 6).map((k) => k.split("@")[0]!));
const remember = (set: Set<string>, name: string, k: string) => { if (set.has(k)) return; set.add(k); try { localStorage.setItem(name, JSON.stringify([...set].slice(-3000))); } catch { /* ignore */ } };
const markAligned = (k: string, surah: number) => { remember(aligned, "iq_aligned2", `${k}:${surah}`); noWords.delete(`${k}:${surah}`); };
const markNoWords = (k: string, surah: number) => {
  const key = `${k}:${surah}`; if (aligned.has(key) || noWords.has(key)) return; noWords.add(key);
  try { const all = [...stored("iq_nowords3")].filter((x) => !x.startsWith(`${key}@`)); all.push(`${key}@${day}`); localStorage.setItem("iq_nowords3", JSON.stringify(all.slice(-3000))); } catch { /* ignore */ }
};
/** Can this reciter stop before a hidden word in this surah? Yes if Quran.com has word times, or they were made in Quiz reciters;
    not yet known → try him (if he has none for the verse, a backup reads it, and next time he's skipped for that surah). */
const hasWords = (k: string, surah: number) => RECITERS.find((r) => r.key === k)!.words || aligned.has(`${k}:${surah}`) || !noWords.has(`${k}:${surah}`);
function nextMixed(words: boolean, surah: number): Reciter {
  for (let round = 0; round < 2; round++) {
    if (!bag.length) bag = shuffle(Math.random, MIX);
    const i = bag.findIndex((k) => !words || hasWords(k, surah));
    if (i >= 0) { const k = bag.splice(i, 1)[0]; return RECITERS.find((r) => r.key === k)!; }
    bag = []; // only reciters without word times are left: start a new round
  }
  return backupOrder()[0]!;
}
/** `words`: this question hides a word, so it needs a reciter whose recitation can stop just before it. */
const reciterFor = (c: Ctx, surah: number, words = false) => {
  const chosen = RECITERS.find((x) => x.key === c.s.reciter);
  if (chosen && (!words || hasWords(chosen.key, surah))) return chosen;
  return nextMixed(words, surah);
};
const recOf = (c: Ctx, v: Verse, words = false): Rec => ({ reciter: reciterFor(c, v.surah.n, words), surah: v.surah.n, ayah: v.n, global: v.global });
const refOf = (v: Verse) => `Surah ${v.surah.name} · ${v.surah.n}:${v.n}`;
const about = (v: Verse) => ({ ref: refOf(v), meaning: v.meaning, fullArabic: v.text, tag: tagOf(v.surah) });

async function verseFrom(c: Ctx, ok: (v: Verse, all: Verse[]) => boolean, surahs = levelSurahs(c.s.level)) {
  const r = rangeOf(c.s.level);
  if (c.pin && r) { // in order: the first suitable verse from the pinned one on (wrapping round to the start of the range)
    const all = await loadSurah(r.s.n);
    // relax: take the pinned verse even if it is short (verse by verse must not skip it)
    const at = c.relax ? all.find((x) => x.global === c.pin!.next && words(x.text).length >= 2) : undefined;
    const good = all.filter((v) => ok(v, all) && inScope(c.s.level, v.global));
    const v = at ?? good.find((x) => x.global >= c.pin!.next) ?? good[0];
    if (v) { c.pin.used = v.global; return { v, all }; }
  }
  for (let t = 0; t < 10; t++) {
    const s = pickSurah(c.r, surahs);
    const all = await loadSurah(s.n);
    const good = all.filter((v) => ok(v, all) && inScope(c.s.level, v.global) && (!c.s.maxWords || words(v.text).length <= c.s.maxWords));
    if (good.length) return { v: pick(c.r, good), all };
  }
  throw new Error("No verse found");
}
const wc = (min: number, max = 999) => (v: Verse) => { const n = words(v.text).length; return n >= min && n <= max; };

/** Fills up to `need` distinct items from the surah, then nearby surahs. */
/** How alike two answers look (0–1+): same letters in the same order, same ending (ـكم / ـنا…), same start. */
const skel = (t: string) => plain(t).replace(/[ىي]/g, "ي").replace(/[ةه]/g, "ه").replace(/[^\u0621-\u064A ]/g, "");
function likeness(a: string, b: string): number {
  const x = skel(a), y = skel(b); if (!x || !y) return 0;
  const d: number[] = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) { let prev = d[0]!; d[0] = i; for (let j = 1; j <= y.length; j++) { const t = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1)); prev = t; } }
  let sc = 1 - d[y.length]! / Math.max(x.length, y.length);
  if (x.slice(-2) === y.slice(-2)) sc += 0.25; // same ending: عليكم / إليكم
  if (x.slice(0, 2) === y.slice(0, 2)) sc += 0.2; // same start: عليكم / علينا
  if (Math.abs(x.length - y.length) <= 1) sc += 0.1;
  return sc;
}
async function gather<T>(c: Ctx, s: SurahMeta, need: number, from: (all: Verse[]) => T[], key: (x: T) => string, skip: Set<string>, near?: string) {
  const out: T[] = [];
  if (near) { // wrong answers that look like the right one (close enough to make people think), not random words
    const pool: T[] = []; const seen = new Set(skip);
    // this surah, plus nearby surahs only if they are already loaded (never wait on the network for wrong answers)
    const ed = quranEdition(reelLang);
    const near6 = [s.n, s.n + 1, s.n - 1, s.n + 2, s.n - 2, s.n + 3].filter((n) => n >= 1 && n <= 114 && (n === s.n || surahCache.has(`${n}:${ed}`)));
    for (const n of near6) for (const x of from(await loadSurah(n))) { const k = key(x); if (k && !seen.has(k)) { seen.add(k); pool.push(x); } }
    if (pool.length < need) { for (const n of [s.n + 1, s.n - 1]) if (n >= 1 && n <= 114 && !near6.includes(n)) for (const x of from(await loadSurah(n))) { const k = key(x); if (k && !seen.has(k)) { seen.add(k); pool.push(x); } } } // a tiny surah: one neighbour more
    const best = pool.map((x) => ({ x, sc: likeness(near, String(x)) + c.r() * 0.15 })).sort((a, b) => b.sc - a.sc).slice(0, need + 3);
    for (const { x } of shuffle(c.r, best)) { if (out.length >= need) break; skip.add(key(x)); out.push(x); }
    return out;
  }
  const take = (items: T[]) => { for (const x of shuffle(c.r, items)) { if (out.length >= need) break; const k = key(x); if (!k || skip.has(k)) continue; skip.add(k); out.push(x); } };
  take(from(await loadSurah(s.n)));
  for (const n of [s.n + 1, s.n - 1, s.n + 2, s.n - 2, s.n + 3]) { if (out.length >= need) break; if (n >= 1 && n <= 114) take(from(await loadSurah(n))); }
  return out;
}

/* ---------------- Qur'an games ---------------- */
/** The answer must not be readable in the question: the surah's name in its own verse, or hidden words that are shown elsewhere. */
const pl = (t: string) => plain(t).replace(/[ةه]/g, "ه").replace(/ى/g, "ي");
const nameCore = (s: SurahMeta) => pl(s.arabic).replace(/^ال/, "");
const leaksName = (text: string, s: SurahMeta) => { const n = nameCore(s); return n.length >= 3 && pl(text).includes(n); };
const leaksWords = (shown: string[], hidden: string) => { const h = pl(hidden).trim(); return h.replace(/\s/g, "").length >= 3 && ` ${pl(shown.join(" "))} `.includes(` ${h} `); };
/** Tries a question maker a few times until its question gives nothing away (then takes the last one). */
async function clean(make: () => Promise<Q>, leaks: (q: Q) => boolean, tries = 6): Promise<Q> {
  let q = await make();
  for (let i = 1; i < tries && leaks(q); i++) q = await make();
  return q;
}
async function guessSurah(c: Ctx): Promise<Q> {
  let { v } = await verseFrom(c, wc(4, 18));
  for (let i = 0; i < 6 && leaksName(v.text, v.surah); i++) v = (await verseFrom(c, wc(4, 18))).v; // e.g. a verse of Al-Kawthar that says الكوثر
  const opts = shuffle(c.r, [v.surah, ...otherSurahs(c.r, c.s.level, v.surah.n)]);
  return { kind: "choice", prompt: "Guess the surah", pk: "surah", verse: words(v.text), ...win(words(v.text).length), options: opts.map((o) => ({ label: o.arabic, sub: o.name, arabic: true })), answer: opts.indexOf(v.surah),
    rec: recOf(c, v), preAudio: true, secs: 20, ...about(v), fullArabic: undefined };
}

async function lastWordQ(c: Ctx) {
  const { v } = await verseFrom(c, wc(4));
  const w = words(v.text); const blank = w.length - 1; const right = w[blank]!;
  const ends = await gather(c, v.surah, 3, (all) => all.filter((x) => x.n !== v.n).map((x) => words(x.text).at(-1) ?? ""), plain, new Set([plain(right)]), right);
  return { v, w, blank, right, ends };
}
const shownOf = (q: Q) => (q.kind === "choice" && "verse" in q && q.verse && q.blank !== undefined ? [...(q.context ?? []), ...q.verse.slice(0, q.blank), ...q.verse.slice(q.blank + (q.blankLen ?? 1))] : []);
const hiddenOf = (q: Q) => (q.kind === "choice" && q.blankWord ? q.blankWord : "");
const finishAyah = (c: Ctx) => clean(() => finishAyahOnce(c), (q) => leaksWords(shownOf(q), hiddenOf(q)));
async function finishAyahOnce(c: Ctx): Promise<Q> {
  if (reelAns === "short" || reelAns === "long") return finishLonger(c, reelAns);
  const { v, w, blank, right, ends } = await lastWordQ(c);
  const opts = shuffle(c.r, [right, ...ends]);
  return { kind: "choice", prompt: "Finish the ayah", pk: "finish", verse: w, ...win(w.length, true), blank, blankWord: right, options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
    ...(() => { const rec = recOf(c, v, true); return { rec, ans: { rec, from: blank } }; })(), preAudio: true, stopBefore: blank, secs: 20, ...about(v) };
}
/** Reels: the last few words (short: 2–3, long: 4–6) are hidden; the choices are endings of other verses of the same length. */
async function finishLonger(c: Ctx, size: AnsLen): Promise<Q> {
  const { v } = await verseFrom(c, wc(size === "long" ? 9 : 5));
  const w = words(v.text); const len = Math.min(w.length - 1, size === "long" ? Math.min(6, Math.max(4, Math.floor(w.length / 2))) : w.length >= 8 ? 3 : 2);
  const blank = w.length - len; const right = w.slice(blank).join(" ");
  const others = await gather(c, v.surah, 3, (list) => list.filter((x) => x.global !== v.global).map((x) => words(x.text)).filter((x) => x.length >= len + 2).map((x) => x.slice(-len).join(" ")), plain, new Set([plain(right)]), right);
  if (others.length < 3) throw new Error("not enough choices");
  const opts = shuffle(c.r, [right, ...others]); const rec = recOf(c, v, true);
  return { kind: "choice", prompt: "Finish the ayah", pk: "finish", verse: w, ...win(w.length, true), blank, blankLen: len, blankWord: right, options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
    rec, ans: { rec, from: blank }, preAudio: true, stopBefore: blank, secs: 20, ...about(v) };
}
/** 2–3 words hidden at the start, middle or end of a verse; the verse before is shown for context. */
const fillMissing = (c: Ctx) => clean(() => fillMissingOnce(c), (q) => leaksWords(shownOf(q), hiddenOf(q)));
async function fillMissingOnce(c: Ctx): Promise<Q> {
  const { v, all } = await verseFrom(c, wc(reelAns === "long" ? 9 : 5, reelAns === "long" ? 20 : 14));
  const w = words(v.text); const len = reelAns === "one" ? 1 : reelAns === "long" ? Math.min(6, Math.max(4, Math.floor(w.length / 2) - 1)) : w.length >= 8 ? 3 : 2;
  const where = pick(c.r, ["start", "middle", "end"] as const);
  const blank = where === "start" ? 0 : where === "end" ? w.length - len : 1 + Math.floor(c.r() * Math.max(1, w.length - len - 1));
  const right = w.slice(blank, blank + len).join(" ");
  const sliceOf = (x: string[]) => (where === "start" ? x.slice(0, len) : where === "end" ? x.slice(-len) : x.slice(blank, blank + len));
  const need = where === "middle" ? blank + len + 1 : len + 2;
  const others = await gather(c, v.surah, 3, (list) => list.filter((x) => x.global !== v.global && x.global !== v.global - 1).map((x) => words(x.text)).filter((x) => x.length >= need).map((x) => sliceOf(x).join(" ")), plain, new Set([plain(right)]), right);
  if (others.length < 3) throw new Error("not enough choices");
  const opts = shuffle(c.r, [right, ...others]);
  const prev = all[v.n - 2];
  const context = prev && words(prev.text).length <= 10 ? words(prev.text) : undefined;
  const rec = recOf(c, v, true);
  return { kind: "choice", prompt: "Fill in the missing words", pk: "fill", verse: w, blank, blankLen: len, blankWord: right, context,
    options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
    rec, preAudio: true, stopBefore: blank, preRec: blank === 0 && prev ? { ...rec, ayah: prev.n, global: prev.global } : undefined,
    ans: { rec, from: blank }, secs: 20, ...about(v) }; // after answering: from the missing words to the end of the verse
}

/** A long verse in parts of about 6 words (for reels, verse by verse). */
export function partsOf(n: number): [number, number][] { const k = Math.ceil(n / 6), size = Math.ceil(n / k); const out: [number, number][] = []; for (let a = 0; a < n; a += size) out.push([a, Math.min(n, a + size)]); return out; }
/** One part of a long verse: shows part k and hides the next part ("Finish the ayah"), or hides part k+1 between k and k+2 ("Fill").
    The reciter reads only the part shown, stops before the hidden part, and after the answer reads on to the end of what's shown. */
async function partQ(c: Ctx, v: Verse, k: number, fill: boolean): Promise<Q> {
  const w = words(v.text); const ch = partsOf(w.length);
  const useFill = fill && k + 2 < ch.length;
  const shown = ch[k]!, hidden = ch[k + 1]!, end = useFill ? ch[k + 2]![1] : hidden[1];
  const full = hidden[1] - hidden[0]; const len = reelAns === "one" ? 1 : reelAns === "short" ? Math.min(3, full) : full;
  const blank = hidden[0], right = w.slice(blank, blank + len).join(" ");
  const fromVerse = ch.filter((_, j) => j !== k && j !== k + 1).map(([a]) => w.slice(a, a + len)).filter((x) => x.length === len).map((x) => x.join(" "));
  const skip = new Set([plain(right)]); const others: string[] = [];
  for (const t of shuffle(c.r, fromVerse)) if (others.length < 2 && !skip.has(plain(t))) { skip.add(plain(t)); others.push(t); }
  others.push(...(await gather(c, v.surah, 3 - others.length, (list) => list.filter((x) => x.global !== v.global).flatMap((x) => { const ww = words(x.text); return partsOf(ww.length).map(([a]) => ww.slice(a, a + len)).filter((y) => y.length === len).map((y) => y.join(" ")); }), plain, skip, right)));
  if (others.length < 3) throw new Error("not enough choices");
  const opts = shuffle(c.r, [right, ...others]); const rec = recOf(c, v, true);
  return { kind: "choice", prompt: useFill ? "Fill in the missing words" : "Finish the ayah", pk: useFill ? "fill" : "finish", verse: w, vFrom: shown[0], vTo: end, blank, blankLen: len, blankWord: right,
    ...(!useFill && len < full ? { vTo: blank + len } : {}), // Finish with a short answer: show nothing after it
    options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right), rec, preAudio: true, stopBefore: blank, preFrom: shown[0],
    ans: { rec, from: blank, ...(end < w.length ? { to: end } : {}) }, secs: 20, ...about(v) };
}

/** Reels "Keep reading" (flow): one surah range recited straight through, stopping for questions — like a hafiz being tested.
    Each question the reciter reads on a little, then stops and you pick what comes next. The questions mix:
    - Fill in the missing words: a few words hidden with the words after them shown; the answer is recited with the rest
    - Finish the ayah: the last word(s) of the verse hidden
    - Pick the next verse: at a verse start, the beginning of the next verse hidden (the verse before is shown)
    Nothing is recited twice: each answer flows straight into the next question. The next reel carries on from there. */
async function flowQuestions(level: string, n: number): Promise<ReelQ[]> {
  if (reelPlan) return planQuestions(level, n, reelPlan);
  const rg = rangeOf(level)!; const all = await loadSurah(rg.s.n);
  const verses = all.filter((v) => v.n >= rg.a && v.n <= rg.b); const W = verses.map((v) => words(v.text));
  // a recording that stops inside the last verse: only the words it has
  if (reelSpan?.toWord !== undefined && W.length) W[W.length - 1] = W.at(-1)!.slice(0, reelSpan.toWord + 1);
  const top = Math.min(reelSpan?.fromWord ?? 0, (W[0]?.length ?? 1) - 1); // …and one that starts inside the first verse
  const total = W.reduce((t, x) => t + x.length, 0); if (total < 3) throw new Error("Pick more verses for Keep reading");
  const key = `iq_reel_flow2_${rg.s.n}:${rg.a}-${rg.b}`;
  let [vi, wi] = (localStorage.getItem(key) ?? "0:0").split(":").map(Number) as [number, number];
  if (!(vi >= 0 && vi < verses.length) || !(wi >= 0 && wi < W[vi]!.length)) { vi = 0; wi = top; }
  if (vi === 0 && wi < top) wi = top;
  const k0 = reelAns === "long" ? 6 : reelAns === "short" ? 3 : 1;
  const ctx: Ctx = { r: Math.random, s: { level, reciter: "alafasy" } };
  const out: ReelQ[] = []; const usedV = new Set<number>(); let fresh = true; // fresh: nothing heard yet (the reel's start, or after going round to the top)
  for (let i = 0; i < n; i++) {
    if (vi >= verses.length) { vi = 0; wi = top; fresh = true; } // the end of the range: round to the top
    if ((wi === 0 || (vi === 0 && wi === top)) && usedV.has(vi)) break; // a small range used up: a shorter reel, never a verse twice
    const v = verses[vi]!, w = W[vi]!, rem = w.length - wi; usedV.add(vi);
    // which question fits here
    const kinds: ("fill" | "finish" | "next")[] = [];
    const k = Math.max(1, Math.min(k0, rem - 1));
    if (rem >= k + 2) kinds.push("fill", "fill");
    if (rem >= k + 1) kinds.push("finish", "finish");
    if (wi === 0 && !fresh && vi > 0) kinds.push("next"); // the verse before was just heard
    if (!kinds.length) kinds.push(wi === 0 && vi > 0 && !fresh ? "next" : "finish");
    const kind = pick(Math.random, kinds);
    let r: number, t: number; // r words read first, k hidden, t shown after (fill)
    if (kind === "next") { r = 0; t = 0; }
    else if (kind === "finish") { r = rem - k > 7 ? 1 + Math.floor(Math.random() * 6) : rem - k; t = 0; } // a long verse: read up to 6 words, hide the next
    else { r = Math.min(rem - k - 1, 1 + Math.floor(Math.random() * Math.min(5, rem - k - 1))); t = Math.min(rem - r - k, 2 + Math.floor(Math.random() * 4)); }
    // never leave a single word for the next question (it would have nothing to read first)
    if (kind === "finish" && rem - r - k === 1) r += 1;
    if (kind === "fill" && rem - r - k - t === 1) t += 1;
    if (rem === 1) r = 0; // only the last word is left: it is the answer (nothing new to read first)
    const kk = Math.max(1, Math.min(kind === "next" ? Math.min(k0, w.length) : k, w.length - wi - r));
    const blank = wi + r, end = blank + kk + t;
    const right = w.slice(blank, blank + kk).join(" ");
    const skip = new Set([plain(right)]);
    const others = await gather(ctx, rg.s, 3, (list) => list.flatMap((x) => { const ww = words(x.text); const outW: string[] = []; for (let a = 0; a + kk <= ww.length; a += 1) outW.push(ww.slice(a, a + kk).join(" ")); return outW; }), plain, skip, right);
    if (others.length < 3) throw new Error("not enough choices");
    const opts = shuffle(Math.random, [right, ...others]);
    const rec = recOf(ctx, v, true); const prev = vi > 0 ? verses[vi - 1]! : undefined;
    const q: Q = { kind: "choice", prompt: kind === "fill" ? "Fill in the missing words" : kind === "next" ? "Pick the next verse" : "Finish the ayah", pk: kind === "fill" ? "fill" : "finish", flow: true,
      verse: w, blank, blankLen: kk, blankWord: right, vFrom: wi, vTo: end, vToAfter: end,
      context: kind === "next" && prev ? W[vi - 1]!.slice(-6) : undefined, preRecFrom: kind === "next" && prev ? Math.max(0, W[vi - 1]!.length - 6) : undefined,
      options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
      rec, preAudio: kind !== "next" && r > 0, stopBefore: blank, preFrom: wi > 0 ? wi : undefined,
      ans: { rec, from: blank, ...(end < w.length ? { to: end } : {}) }, secs: 5, ...about(v) };
    out.push(q as ReelQ); fresh = false;
    wi = end; if (wi >= w.length) { vi += 1; wi = 0; }
  }
  try { localStorage.setItem(key, vi >= verses.length ? "0:0" : `${vi}:${wi}`); } catch { /* ignore */ }
  return out;
}

/** Keep reading with the stops the admin chose (verse + word). Each reel takes the next 4 stops, in order.
    Between stops everything is recited (across verses too, when the reciter's audio allows); the question type comes from
    where the stop is: a verse's start → Pick the next verse, its end → Finish the ayah, otherwise Fill in the missing words. */
async function planQuestions(level: string, n: number, plan: FlowStop[]): Promise<ReelQ[]> {
  const rg = rangeOf(level)!; const all = await loadSurah(rg.s.n);
  const byN = new Map(all.map((v) => [v.n, v]));
  const stops = [...plan].filter((g) => g.ayah >= rg.a && g.ayah <= rg.b && byN.has(g.ayah)).sort((x, y) => x.ayah - y.ayah || x.at - y.at);
  if (!stops.length) throw new Error("Mark at least one word for a question");
  const key = `iq_reel_plan_at_${rg.s.n}:${rg.a}-${rg.b}:${stops.map((g) => `${g.ayah}.${g.at}.${g.len}`).join(",")}`;
  let ci = Number(localStorage.getItem(key) ?? 0); if (!(ci >= 0 && ci < stops.length)) ci = 0;
  const ctx: Ctx = { r: Math.random, s: { level, reciter: "alafasy" } };
  const out: ReelQ[] = []; let resume: { ayah: number; word: number } | null = null; // where the recitation carries on from (null: the reel's start)
  for (let i = 0; i < n && ci < stops.length; i++, ci++) {
    const g = stops[ci]!; const v = byN.get(g.ayah)!; const w = words(v.text);
    const at = Math.min(g.at, w.length - 1), len = Math.max(1, Math.min(g.len, w.length - at));
    const nx = stops[ci + 1]; const stopEnd = nx && nx.ayah === g.ayah && nx.at > at + len - 1 ? nx.at : w.length; // the answer is recited up to the next stop in this verse, or the verse end
    // the reel's start: from the start of this verse (or the verse before, when the gap opens the verse)
    const prev = byN.get(g.ayah - 1);
    const from = resume ?? (at === 0 && prev ? { ayah: g.ayah - 1, word: 0 } : { ayah: g.ayah, word: 0 }); const kind = at === 0 ? (prev ? "next" : "first") : at + len >= w.length ? "finish" : "fill";
    const right = w.slice(at, at + len).join(" "); const skip = new Set([plain(right)]);
    const others = await gather(ctx, rg.s, 3, (list) => list.flatMap((x) => { const ww = words(x.text); const o: string[] = []; for (let a = 0; a + len <= ww.length; a += 1) o.push(ww.slice(a, a + len).join(" ")); return o; }), plain, skip, right);
    if (others.length < 3) throw new Error("not enough choices");
    const opts = shuffle(Math.random, [right, ...others]); const rec = recOf(ctx, v, true);
    const sameVerse = from.ayah === g.ayah; const readsSomething = !(sameVerse && from.word >= at) && !(at === 0 && from.ayah === g.ayah);
    const q: Q = { kind: "choice", prompt: kind === "fill" ? "Fill in the missing words" : kind === "finish" ? "Finish the ayah" : kind === "next" ? "Pick the next verse" : "How does it begin?", pk: kind === "fill" ? "fill" : "finish", flow: true,
      verse: w, blank: at, blankLen: len, blankWord: right, vFrom: sameVerse ? Math.max(0, Math.min(from.word, at) - (readsSomething ? 0 : 4)) : 0, vTo: kind === "fill" ? stopEnd : at + len, vToAfter: stopEnd, // vFrom: nothing new to read → a few words before the gap
      context: at === 0 && prev ? words(prev.text).slice(-6) : undefined, preRecFrom: at === 0 && prev ? Math.max(0, words(prev.text).length - 6) : undefined,
      options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
      rec, preAudio: readsSomething, stopBefore: at, flowFrom: from,
      ans: { rec, from: at, ...(stopEnd < w.length ? { to: stopEnd } : {}) }, secs: 5, ...about(v) };
    out.push(q as ReelQ);
    resume = stopEnd < w.length ? { ayah: g.ayah, word: stopEnd } : { ayah: g.ayah + 1, word: 0 };
  }
  try { localStorage.setItem(key, String(ci >= stops.length ? 0 : ci)); } catch { /* ignore */ }
  return out;
}

async function onlyHuffaz(c: Ctx): Promise<Q> {
  const { v } = await verseFrom(c, wc(4));
  const w = words(v.text);
  return { kind: "reveal", prompt: "Finish the ayah", pk: "finish", verse: w, ...win(w.length, true), blank: w.length - 1, blankWord: w.at(-1)!, ...(() => { const rec = recOf(c, v, true); return { rec, ans: { rec, from: w.length - 1 } }; })(), preAudio: true, stopBefore: w.length - 1, secs: 15, ...about(v), tag: "From memory" };
}

/** Shows verse k, asks for the verse after (or before). */
async function neighbourQ(c: Ctx, all: Verse[], k: number, dir: 1 | -1, prompt: string, pk: string): Promise<Q> {
  const cur = all[k]!, right = all[k + dir]!;
  const others = await gather(c, cur.surah, 3, (list) => list.filter((x) => x.global !== cur.global && x.global !== right.global).map((x) => x.text), (t) => plain(short(t)), new Set([plain(short(right.text)), plain(short(cur.text))]), short(right.text));
  const opts = shuffle(c.r, [right.text, ...others]);
  const opt = (t: string) => (dir === 1 ? short(t, 9) : shortEnd(t));
  const rec = recOf(c, cur);
  return { kind: "choice", prompt, pk, verse: words(cur.text), ...win(words(cur.text).length, dir === 1), options: opts.map((o) => ({ label: opt(o), arabic: true })), answer: opts.indexOf(right.text),
    rec, ans: { rec: { ...rec, ayah: right.n, global: right.global } }, preAudio: true, secs: 25, ...about(right) };
}
async function nextVerse(c: Ctx): Promise<Q> { const { v, all } = await verseFrom(c, (x, a) => x.n < a.length); return neighbourQ(c, all, v.n - 1, 1, "What comes next?", "next"); }
async function prevVerse(c: Ctx): Promise<Q> { const { v, all } = await verseFrom(c, (x) => x.n > 1); return neighbourQ(c, all, v.n - 1, -1, "What comes before?", "prev"); }

async function verseNumber(c: Ctx): Promise<Q> {
  const { v } = await verseFrom(c, wc(3), levelSurahs(c.s.level).filter((s) => s.ayahs >= 4));
  const near = shuffle(c.r, Array.from({ length: v.surah.ayahs }, (_, i) => i + 1).filter((x) => x !== v.n && Math.abs(x - v.n) <= 5));
  const opts = [v.n, ...near.slice(0, 3)].sort((a, b) => a - b);
  return { kind: "choice", prompt: `Which ayah of Surah ${v.surah.name} is this?`, pk: "number", ps: v.surah, verse: words(v.text), ...win(words(v.text).length), options: opts.map((o) => ({ label: `Ayah ${o}` })), answer: opts.indexOf(v.n),
    rec: recOf(c, v), preAudio: true, secs: 20, ...about(v), fullArabic: undefined };
}

async function edgeVerse(c: Ctx, end: "first" | "last"): Promise<Q> {
  const list = levelSurahs(c.s.level);
  const s = pickSurah(c.r, list);
  const at = async (x: SurahMeta) => { const all = await loadSurah(x.n); return end === "first" ? all[0]! : all[all.length - 1]!; };
  const right = await at(s);
  const seen = new Set([plain(short(right.text))]); const others: Verse[] = [];
  for (const x of otherSurahs(c.r, c.s.level, s.n, 10)) { if (others.length >= 3) break; const v = await at(x); const k = plain(short(v.text)); if (!seen.has(k)) { seen.add(k); others.push(v); } }
  const opts = shuffle(c.r, [right, ...others]);
  return { kind: "choice", prompt: end === "first" ? `How does Surah ${s.name} begin?` : `How does Surah ${s.name} end?`, pk: end === "first" ? "begin" : "end", ps: s,
    options: opts.map((o) => ({ label: end === "first" ? short(o.text, 9) : shortEnd(o.text), arabic: true })), answer: opts.indexOf(right),
    ...(() => { const rec = recOf(c, right); return { rec, ans: { rec }, optRecs: opts.map((o) => ({ ...rec, surah: o.surah.n, ayah: o.n, global: o.global })) }; })(), secs: 30, ...about(right) };
}

async function makkahMadinah(c: Ctx): Promise<Q> {
  const { v } = await verseFrom(c, wc(3));
  const med = v.surah.type === "Medinan";
  return { kind: "choice", prompt: `Was Surah ${v.surah.name} revealed in Makkah or Madinah?`, pk: "place", ps: v.surah, verse: words(v.text), ...win(words(v.text).length), options: [{ label: "Makkah", sub: "مكية" }, { label: "Madinah", sub: "مدنية" }], answer: med ? 1 : 0,
    rec: recOf(c, v), preAudio: true, secs: 15, ...about(v), fullArabic: undefined, note: `Surah ${v.surah.name} is ${med ? "Madani" : "Makki"} by the common classification. Scholars differ on a few surahs.` };
}

async function findMistake(c: Ctx): Promise<Q> {
  const { v, all } = await verseFrom(c, wc(5, 14));
  const w = words(v.text);
  const mine = new Set(w.map(plain));
  const pool = [...new Set(all.filter((x) => x.n !== v.n).flatMap((x) => words(x.text)))].filter((x) => !mine.has(plain(x)) && plain(x).length >= 3);
  if (!pool.length) throw new Error("no swap");
  const p = Math.floor(c.r() * w.length);
  const shown = [...w]; shown[p] = pick(c.r, pool);
  const rec = recOf(c, v);
  return { kind: "tap", prompt: "Find the mistake", pk: "mistake", verse: shown, answer: p, correctWord: w[p]!, rec, ans: { rec }, secs: 30, ...about(v), tag: "Hard" };
}

/** Short meanings only: verses whose whole meaning is short (up to 90 letters), with short meanings of other verses as the wrong choices. */
const MAX_MEANING = 90;
async function meaningMatch(c: Ctx): Promise<Q> {
  const fits = (x: Verse) => !!x.meaning && x.meaning.length <= MAX_MEANING;
  const { v } = await verseFrom(c, (x) => wc(3)(x) && fits(x)).catch(() => verseFrom(c, (x) => wc(3)(x) && !!x.meaning));
  const skip = new Set([v.meaning.slice(0, 60)]);
  const others = await gather(c, v.surah, 3, (all) => all.filter((x) => x.n !== v.n && fits(x)).map((x) => x.meaning), (t) => t.slice(0, 60), skip);
  if (others.length < 3) others.push(...(await gather(c, v.surah, 3 - others.length, (all) => all.filter((x) => x.n !== v.n && !!x.meaning).map((x) => x.meaning), (t) => t.slice(0, 60), skip)));
  const opts = shuffle(c.r, [v.meaning, ...others]);
  return { kind: "choice", prompt: "What does this verse mean?", pk: "meaning", verse: words(v.text), ...win(words(v.text).length), options: opts.map((o) => ({ label: trimText(o, 100) })), answer: opts.indexOf(v.meaning),
    rec: recOf(c, v), preAudio: true, secs: 30, ...about(v), fullArabic: undefined };
}

async function arrangeVerse(c: Ctx): Promise<Q> {
  const { v } = await verseFrom(c, wc(4));
  const w = words(v.text); const part = w.length > 9; // long verse → arrange its first part
  return { kind: "arrange", prompt: part ? "Arrange the start of the verse" : "Arrange the verse", pk: part ? "arrangeStart" : "arrange", words: part ? w.slice(0, 8) : w, ...(() => { const rec = recOf(c, v); return { rec, ans: { rec, ...(part ? { to: 8 } : {}) } }; })(), secs: 45, ...about(v) };
}

const MAKERS: Record<string, (c: Ctx) => Promise<Q>> = {
  surah: guessSurah, finish: finishAyah, fill: fillMissing, huffaz: onlyHuffaz, next: nextVerse, prev: prevVerse, arrange: arrangeVerse, number: verseNumber,
  first: (c) => edgeVerse(c, "first"), last: (c) => edgeVerse(c, "last"), place: makkahMadinah, mistake: findMistake, meaning: meaningMatch,
};

/** Complete the surah: walk through one surah, verse after verse. */
async function chainSession(c: Ctx): Promise<Session> {
  const s = c.s.surah ? surahList.find((x) => x.n === c.s.surah)! : pickSurah(c.r, levelSurahs(c.s.level).filter((x) => x.ayahs >= 3));
  const all = await loadSurah(s.n);
  const start = all.length <= 11 ? 0 : Math.floor(c.r() * (all.length - 10));
  const total = Math.min(10, all.length - 1 - start);
  let i = 0;
  return { total, next: () => { const k = start + i++; return neighbourQ(c, all, k, 1, "What comes next?", "next"); } };
}

function quranSession(mode: string, s: Settings): Promise<Session> {
  const c: Ctx = { r: Math.random, s };
  if (mode === "chain") return chainSession(c);
  if (mode === "daily") {
    const r = seeded(`quran-${utcDay()}`); const d: Ctx = { r, s: { level: "medium", reciter: "mixed" } };
    const plan = [guessSurah, finishAyah, nextVerse, meaningMatch, findMistake];
    let i = 0;
    return Promise.resolve({ total: DAILY_N, next: () => plan[i++ % plan.length]!(d).catch(() => guessSurah(d)) });
  }
  const keys = Object.keys(MAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => (mode === "mixed" ? MAKERS[pick(c.r, keys)]!(c).catch(() => guessSurah(c)) : (MAKERS[mode] ?? guessSurah)(c)) });
}

/** Hadith Arabic, read by the app's hadith reader (ElevenLabs), made once and kept. */
const hadithUrl = (text: string) => `/api/tts?text=${encodeURIComponent(text)}&voice=abdullah`;
/** Qira'ah: Arabic read exactly as the guide says ("ka-ta-ba"), by the app's Qira'ah reader, made once and kept. */
const readUrl = (ar: string, say: string) => `/api/tts?text=${encodeURIComponent(ar)}&say=${encodeURIComponent(say)}&who=adult`;

/* ---------------- Hadith pack (Imam an-Nawawi's Forty Hadith) ---------------- */
const hw = (h: Hadith) => h.text.split(" ");
const htag = (h: Hadith) => { const n = hw(h).length; return n <= 8 ? "Easy" : n <= 12 ? "Medium" : "Hard"; };
const hbase = (h: Hadith) => ({ tag: htag(h), ref: `Hadith ${h.n}`, secs: 15 });
type HCtx = { r: Rng; used: Set<number>; only?: number[] };
/** The hadith the user chose to be tested on (all of them if none chosen). */
const hpool = (c: HCtx) => (c.only?.length ? NAWAWI.filter((h) => c.only!.includes(h.n)) : NAWAWI);
/** A hadith not used yet in this round. */
const hpick = (c: HCtx, ok: (h: Hadith) => boolean = () => true) => {
  const pool = hpool(c);
  let list = pool.filter((h) => ok(h) && !c.used.has(h.n));
  if (!list.length) { c.used.clear(); list = pool.filter(ok); }
  if (!list.length) list = NAWAWI.filter(ok); // none of the chosen hadith fits this game
  const h = pick(c.r, list); c.used.add(h.n); return h;
};
/** n distinct wrong choices from other hadith. */
const hothers = <T,>(c: HCtx, h: Hadith, of: (x: Hadith) => T | null, key: (x: T) => string, n = 3) => {
  const seen = new Set<string>(); const right = of(h); if (right !== null) seen.add(key(right));
  const out: T[] = [];
  for (const x of shuffle(c.r, NAWAWI.filter((y) => y.n !== h.n))) { if (out.length >= n) break; const v = of(x); if (v === null || seen.has(key(v))) continue; seen.add(key(v)); out.push(v); }
  return out;
};
/** 3 wrong word-groups from other hadith that look like the right one (closest few, picked at random). */
function hlike(c: HCtx, h: Hadith, right: string, len: number): string[] {
  const skip = new Set([plain(right)]);
  const pool = NAWAWI.filter((x) => x.n !== h.n).flatMap((x) => { const ww = hw(x); const o: string[] = []; for (let a = 0; a + len <= ww.length; a += 1) o.push(ww.slice(a, a + len).join(" ")); return o; });
  const close = pool.map((x) => ({ x, sc: likeness(right, x) + c.r() * 0.15 })).sort((p, q) => q.sc - p.sc).map((o) => o.x);
  return shuffle(c.r, close.filter((x) => { const k = plain(x); if (skip.has(k)) return false; skip.add(k); return true; }).slice(0, 6)).slice(0, 3);
}
function hFinish(c: HCtx): Q {
  const h = hpick(c, (x) => hw(x).length >= 4); const w = hw(h);
  const len = w.length >= 8 ? 3 : 2; const blank = w.length - len; const right = w.slice(blank).join(" ");
  const opts = shuffle(c.r, [right, ...hlike(c, h, right, len)]);
  return { kind: "choice", prompt: "Finish the hadith", pk: "hfinish", verse: w, blank, blankLen: len, blankWord: right, options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
    preAudio: true, tts: { pre: hadithUrl(w.slice(0, blank).join(" ")), ans: hadithUrl(right) }, ...hbase(h) };
}
function hFill(c: HCtx): Q {
  const h = hpick(c, (x) => hw(x).length >= 6); const w = hw(h); const len = 2;
  const blank = c.r() < 0.3 ? 0 : 1 + Math.floor(c.r() * (w.length - len - 1));
  const right = w.slice(blank, blank + len).join(" ");
  const opts = shuffle(c.r, [right, ...hlike(c, h, right, len)]);
  return { kind: "choice", prompt: "Fill in the missing words", pk: "fill", verse: w, blank, blankLen: len, blankWord: right, options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
    preAudio: blank > 0, tts: { pre: blank > 0 ? hadithUrl(w.slice(0, blank).join(" ")) : undefined, ans: hadithUrl(w.slice(blank).join(" ")) }, ...hbase(h) };
}
function hNarrator(c: HCtx): Q {
  const h = hpick(c);
  const opts = shuffle(c.r, [h.narrator, ...hothers(c, h, (x) => x.narrator, (v) => v[0])]);
  return { kind: "choice", prompt: "Who narrated this hadith?", pk: "hnarr", verse: hw(h), options: opts.map(([en, ar]) => ({ label: en, sub: ar, ar })), answer: opts.indexOf(h.narrator),
    preAudio: true, tts: { pre: hadithUrl(h.text) }, ...hbase(h), secs: 10 };
}
function hSource(c: HCtx): Q {
  const h = hpick(c);
  const opts = shuffle(c.r, [h.source, ...hothers(c, h, (x) => x.source, (v) => v[0])]);
  return { kind: "choice", prompt: "Which book reported this hadith?", pk: "hsource", verse: hw(h), options: opts.map(([en, ar]) => ({ label: en, sub: ar, ar })), answer: opts.indexOf(h.source),
    preAudio: true, tts: { pre: hadithUrl(h.text) }, ...hbase(h), secs: 10 };
}
function hTeach(c: HCtx): Q {
  const h = hpick(c);
  const opts = shuffle(c.r, [h.topic, ...hothers(c, h, (x) => x.topic, (v) => v[0])]);
  return { kind: "choice", prompt: "What does this hadith teach?", pk: "hteach", verse: hw(h), options: opts.map(([en, ar]) => ({ label: en, ar })), answer: opts.indexOf(h.topic),
    preAudio: true, tts: { pre: hadithUrl(h.text) }, ...hbase(h), secs: 15 };
}
function hArrange(c: HCtx): Q {
  const h = hpick(c, (x) => hw(x).length >= 4); const w = hw(h); const part = w.length > 10 ? w.slice(0, 8) : w;
  return { kind: "arrange", prompt: "Arrange the hadith", pk: "harrange", words: part, tts: { hint: hadithUrl(part.join(" ")), ans: hadithUrl(part.join(" ")) }, ...hbase(h), secs: 25 };
}
/** Reels "Keep reading" for a hadith: one hadith read through, stopping 2–3 times for a missing gap (each answer flows
    straight into the next part, nothing read twice), then who narrated it and/or which book reported it. */
function hFlowSet(c: HCtx, n: number): Q[] {
  const h = hpick(c, (x) => hw(x).length >= 7); const w = hw(h); const base = hbase(h);
  const fills = n <= 2 ? n : n === 3 ? 2 : c.r() < 0.5 ? 2 : 3; // then narrator/book fill the rest
  const len = w.length >= 10 ? 2 : 1;
  // gaps spread along the hadith, in order, with words between them (the first after at least one word read)
  const gaps: number[] = []; const room = w.length - 1;
  for (let i = 0; i < fills; i++) {
    const lo = i === 0 ? 1 : gaps[i - 1]! + len + 1; const hi = Math.floor(1 + ((i + 1) * room) / fills) - len;
    if (lo > Math.min(hi, w.length - len)) break;
    gaps.push(lo + Math.floor(c.r() * (Math.min(hi, w.length - len) - lo + 1)));
  }
  const windows = NAWAWI.filter((x) => x.n !== h.n).flatMap((x) => { const ww = hw(x); const o: string[] = []; for (let a = 0; a + len <= ww.length; a += len) o.push(ww.slice(a, a + len).join(" ")); return o; });
  const out: Q[] = gaps.map((b, i) => {
    const right = w.slice(b, b + len).join(" "); const skip = new Set([plain(right)]);
    // wrong answers that look like the right one (closest few, picked at random)
    const close = windows.map((x) => ({ x, sc: likeness(right, x) + c.r() * 0.15 })).sort((p, q) => q.sc - p.sc).map((o) => o.x);
    const wrong = shuffle(c.r, close.filter((x) => { const k = plain(x); if (skip.has(k)) return false; skip.add(k); return true; }).slice(0, 6)).slice(0, 3);
    const opts = shuffle(c.r, [right, ...wrong]); const next = gaps[i + 1] ?? w.length;
    return { kind: "choice", prompt: "Fill in the missing words", pk: "fill", flow: true, verse: w, blank: b, blankLen: len, blankWord: right, vFrom: 0, vTo: b + len, vToAfter: next,
      options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right),
      preAudio: i === 0, tts: { pre: i === 0 ? hadithUrl(w.slice(0, b).join(" ")) : undefined, ans: hadithUrl(w.slice(b, next).join(" ")) }, ...base, secs: 5 } as Q;
  });
  // then who narrated it / which book (the hadith was just heard: not read again)
  const asks = shuffle(c.r, [hNarrator, hSource]);
  for (let i = 0; out.length < n && i < 2; i++) { c.only = [h.n]; const q = asks[i]!(c); out.push({ ...q, preAudio: false }); }
  return out;
}
const HMAKERS: Record<string, (c: HCtx) => Q> = { hfinish: hFinish, hfill: hFill, hnarr: hNarrator, hsource: hSource, hteach: hTeach, harrange: hArrange };
function hadithSession(mode: string, only?: number[]): Promise<Session> {
  const c: HCtx = { r: Math.random, used: new Set(), only };
  const keys = Object.keys(HMAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((HMAKERS[mode === "hmixed" ? pick(c.r, keys) : mode] ?? hFinish)(c)) });
}
const HADITH_MODES: Mode[] = [
  { id: "hfinish", title: "Finish the hadith", emoji: "✍️", blurb: "The end of the hadith is missing. Pick it." },
  { id: "hfill", title: "Fill in the missing words", emoji: "🧷", blurb: "A few words are missing. Pick the right ones." },
  { id: "hnarr", title: "Who narrated this hadith?", emoji: "👤", blurb: "Pick the Companion who narrated it." },
  { id: "hsource", title: "Which book reported this hadith?", emoji: "📚", blurb: "Bukhari, Muslim, Tirmidhi…?" },
  { id: "hteach", title: "What does this hadith teach?", emoji: "💡", blurb: "Pick the lesson of the hadith." },
  { id: "harrange", title: "Arrange the hadith", emoji: "🧩", blurb: "Tap the words in the right order." },
  { id: "hmixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Riyad as-Salihin (Imam an-Nawawi), from our copy of the book ---------------- */
type RCtx = { r: Rng; pool: RItem[]; books: RiyadBook[]; used: Set<string> };
const RFALLBACK_NARR = ["Abu Hurairah", "'Aishah", "Anas bin Malik", "Ibn 'Umar", "Ibn 'Abbas", "Abu Musa Al-Ash'ari", "Jabir bin 'Abdullah", "Abu Sa'id Al-Khudri"];
const RFALLBACK_SRC = ["Al-Bukhari and Muslim", "Al-Bukhari", "Muslim", "At-Tirmidhi", "Abu Dawud", "An-Nasa'i", "Ibn Majah"];
/** A hadith not used yet in this round that fits the game. */
const rpick = (c: RCtx, ok: (x: RItem) => boolean) => {
  let list = c.pool.filter((x) => ok(x) && !c.used.has(x.n));
  if (!list.length) { c.used.clear(); list = c.pool.filter(ok); }
  if (!list.length) return null;
  const x = pick(c.r, list); c.used.add(x.n); return x;
};
/** The right answer and 3 different wrong ones (from the hadith loaded, then a fallback list). */
function rfour(c: RCtx, right: string, others: string[], fallback: string[] = []): { opts: string[]; answer: number } | null {
  const seen = new Set([rkey(right)]); const wrong: string[] = [];
  for (const o of [...shuffle(c.r, others), ...shuffle(c.r, fallback)]) { if (wrong.length >= 3) break; const k = rkey(o); if (!k || seen.has(k)) continue; seen.add(k); wrong.push(o); }
  if (wrong.length < 3) return null;
  const opts = shuffle(c.r, [right, ...wrong]); return { opts, answer: opts.indexOf(right) };
}
const rbase = (x: RItem, tag: string, secs: number) => ({ tag, secs, ref: `Riyad as-Salihin ${x.n}`, note: x.chapter });
const rq = (x: RItem, prompt: string, pk: string, f: { opts: string[]; answer: number }, passage: string, tag: string, secs: number): Q =>
  ({ kind: "choice", prompt, pk, passage, options: f.opts.map((o) => ({ label: o })), answer: f.answer, ...rbase(x, tag, secs) });
/** Words in a name or title that would give the answer away if they also appear in the hadith text. */
const RSTOP = new Set(["about", "allah", "allah's", "their", "there", "which", "those", "these", "being", "other", "after", "before", "chapter", "prophet", "messenger", "people"]);
const keyWords = (s: string) => s.toLowerCase().replace(/[^a-z\s'-]/g, " ").split(/\s+/).map((w) => w.replace(/^['-]+|['-]+$/g, "").replace(/'s$/, "")).filter((w) => w.length >= 5 && !RSTOP.has(w));
const gives = (text: string, answer: string) => { const t = ` ${text.toLowerCase().replace(/[^a-z\s]/g, " ")} `; return keyWords(answer).some((w) => t.includes(` ${w.replace(/[^a-z]/g, "")}`)); };
function rChapter(c: RCtx): Q | null {
  const x = rpick(c, (y) => !gives(excerpt(y.words), y.chapter)); if (!x) return null;
  const same = c.pool.filter((y) => y.book === x.book).map((y) => y.chapter); const any = c.pool.map((y) => y.chapter);
  const f = rfour(c, x.chapter, same, any); if (!f) return null;
  return rq(x, "Which chapter is this hadith in?", "rchapter", f, excerpt(x.words), "Medium", 30);
}
function rBook(c: RCtx): Q | null {
  const x = rpick(c, () => true); if (!x) return null;
  const f = rfour(c, x.bookEn, c.books.map((b) => b.en)); if (!f) return null;
  return rq(x, "Which book of Riyad as-Salihin is this hadith from?", "rbook", f, excerpt(x.words), "Easy", 30);
}
function rNarr(c: RCtx): Q | null {
  const x = rpick(c, (y) => !!y.narrator && !gives(y.body, y.narrator)); if (!x) return null;
  const f = rfour(c, x.narrator!, c.pool.flatMap((y) => (y.narrator ? [y.narrator] : [])), RFALLBACK_NARR); if (!f) return null;
  return rq(x, "Who narrated this hadith?", "rnarr", f, excerpt(x.words), "Medium", 30);
}
function rSource(c: RCtx): Q | null {
  const x = rpick(c, (y) => !!y.source && !gives(excerpt(y.words), y.source)); if (!x) return null;
  const f = rfour(c, x.source!, c.pool.flatMap((y) => (y.source ? [y.source] : [])), RFALLBACK_SRC); if (!f) return null;
  return rq(x, "Which collection reported this hadith?", "rsource", f, excerpt(x.words), "Hard", 30);
}
function rFinish(c: RCtx): Q | null {
  const x = rpick(c, (y) => y.words.length >= 14); if (!x) return null;
  const len = x.words.length >= 30 ? 5 : 4; const right = tidy(x.words.slice(-len).join(" "));
  const f = rfour(c, right, c.pool.filter((y) => y.n !== x.n && y.words.length >= len + 4).map((y) => tidy(y.words.slice(-len).join(" ")))); if (!f) return null;
  return rq(x, "How does this hadith end?", "rfinish", f, `${excerpt(x.words.slice(0, -len), 45, true)} ____`, "Medium", 30);
}
const RMAKERS: Record<string, (c: RCtx) => Q | null> = { rchapter: rChapter, rbook: rBook, rnarr: rNarr, rsource: rSource, rfinish: rFinish };
/** book: one book of Riyad as-Salihin, or "" for three books picked at random. */
async function riyadSession(mode: string, book = ""): Promise<Session> {
  const books = await riyadBooks();
  const chosen = book && mode !== "rbook" ? books.filter((b) => b.n === book) : shuffle(Math.random, books).slice(0, 3);
  const pool = (await Promise.all(chosen.map((b) => riyadBook(b)))).flat();
  if (pool.length < 8) throw new Error("not enough hadith");
  const c: RCtx = { r: Math.random, pool, books, used: new Set() };
  const keys = Object.keys(RMAKERS).filter((k) => !(book && k === "rbook"));
  return { total: ROUNDS, next: async () => {
    for (let i = 0; i < 12; i++) { const q = (RMAKERS[mode === "rmixed" ? pick(c.r, keys) : mode] ?? rChapter)(c); if (q) return q; }
    throw new Error("no question");
  } };
}
const RIYAD_MODES: Mode[] = [
  { id: "rchapter", title: "Which chapter?", emoji: "🗂️", blurb: "Read the hadith. Pick the chapter it's in." },
  { id: "rnarr", title: "Who narrated it?", emoji: "👤", blurb: "Pick the Companion who narrated it." },
  { id: "rfinish", title: "How does it end?", emoji: "✍️", blurb: "The last words are missing. Pick them." },
  { id: "rsource", title: "Which collection?", emoji: "📚", blurb: "Al-Bukhari, Muslim, At-Tirmidhi…?" },
  { id: "rbook", title: "Which book?", emoji: "📖", blurb: "Pick the book of Riyad as-Salihin it's from." },
  { id: "rmixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Qira'ah pack (reading, the Nour al-Bayan way) ---------------- */
// letter, Arabic name, name, sound (for the reading guide), name as said
const LETTERS: [string, string, string, string, string][] = [
  ["ا", "أَلِف", "Alif", "", "a-lif"], ["ب", "بَاء", "Baa", "b", "baa"], ["ت", "تَاء", "Taa", "t", "taa"], ["ث", "ثَاء", "Thaa", "th", "thaa"], ["ج", "جِيم", "Jeem", "j", "jiim"],
  ["ح", "حَاء", "Ḥaa", "ḥ", "ḥaa"], ["خ", "خَاء", "Khaa", "kh", "khaa"], ["د", "دَال", "Daal", "d", "daal"], ["ذ", "ذَال", "Dhaal", "dh", "dhaal"], ["ر", "رَاء", "Raa", "r", "raa"],
  ["ز", "زَاي", "Zaay", "z", "zaay"], ["س", "سِين", "Seen", "s", "siin"], ["ش", "شِين", "Sheen", "sh", "shiin"], ["ص", "صَاد", "Ṣaad", "ṣ", "ṣaad"], ["ض", "ضَاد", "Ḍaad", "ḍ", "ḍaad"],
  ["ط", "طَاء", "Ṭaa", "ṭ", "ṭaa"], ["ظ", "ظَاء", "Ẓaa", "ẓ", "ẓaa"], ["ع", "عَيْن", "ʿAyn", "ʿ", "ʿayn"], ["غ", "غَيْن", "Ghayn", "gh", "ghayn"], ["ف", "فَاء", "Faa", "f", "faa"],
  ["ق", "قَاف", "Qaaf", "q", "qaaf"], ["ك", "كَاف", "Kaaf", "k", "kaaf"], ["ل", "لَام", "Laam", "l", "laam"], ["م", "مِيم", "Meem", "m", "miim"], ["ن", "نُون", "Noon", "n", "nuun"],
  ["ه", "هَاء", "Haa", "h", "haa"], ["و", "وَاو", "Waaw", "w", "waaw"], ["ي", "يَاء", "Yaa", "y", "yaa"],
];
// letters that look or sound alike: the hardest wrong choices
const SIMILAR = [["ب", "ت", "ث"], ["ج", "ح", "خ"], ["د", "ذ"], ["ر", "ز"], ["س", "ش"], ["ص", "ض"], ["ط", "ظ"], ["ع", "غ"], ["ف", "ق"], ["ح", "ه"], ["س", "ص"], ["ت", "ط"], ["ذ", "ز", "ظ"], ["ك", "ق"], ["د", "ض"], ["ث", "س"]];
const CONS = LETTERS.slice(1).map((l) => l[0]);
const letterOf = (c: string) => LETTERS.find((l) => l[0] === c)!;
type V = "a" | "i" | "u" | "";
type Tok = { c: string; v: V; long?: boolean; tan?: boolean; dbl?: boolean };
const MARK: Record<V, string> = { a: "\u064E", i: "\u0650", u: "\u064F", "": "\u0652" };
const TAN: Record<string, string> = { a: "\u064Bا", i: "\u064D", u: "\u064C" };
const LONG: Record<string, string> = { a: "\u064Eا", i: "\u0650ي", u: "\u064Fو" };
const toAr = (w: Tok[]) => w.map((t) => t.c + (t.dbl ? "\u0651" : "") + (t.tan ? TAN[t.v] : t.long ? LONG[t.v] : MARK[t.v])).join("");
/** The reading guide: "ka-ta-ba", "bat", "rab-ba", "baa", "kitaabun". */
function toSay(w: Tok[]) {
  const syl: string[] = [];
  for (const t of w) {
    const c = letterOf(t.c)[3];
    if (t.dbl && syl.length) syl[syl.length - 1] += c;
    if (t.v === "") { if (syl.length) syl[syl.length - 1] += c; else syl.push(c); continue; }
    syl.push(c + t.v + (t.long ? t.v : "") + (t.tan ? "n" : ""));
  }
  return syl.join("-");
}
const QLEVELS: [string, string][] = [["prep", "Letters & harakat"], ["b1", "Long vowels (madd)"], ["b2", "Sukun & tanween"], ["b3", "Shadda"], ["b4", "Tajweed & Qur’anic spelling"]];
type QCtx = { r: Rng; lv: number; bank: QWord[]; loaded: Set<number> };

/* Real words from the Qur'an for reading practice: each has the reciter's own recording (Mishary Alafasy,
   word by word, Quran.com) and Quran.com's reading guide, so nothing is read by a computer voice. */
type QWord = { ar: string; tr: string; audio: string; surah: number; lv: number };
const qWordCache = new Map<number, Promise<QWord[]>>();
/** Which level a word belongs to: 0 short vowels only, 1 madd, 2 sukun or tanween, 3 shadda,
    4 Qur'anic spelling (hamzat al-wasl ٱ, sun and moon letters, silent letters and the Qur'an's small marks). */
function wordLevel(ar: string): number | null {
  const letters = ar.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").length;
  if (/[\u0610-\u061A\u06D6-\u06ED\u0671]/.test(ar)) return letters >= 2 && letters <= 9 ? 4 : null;
  if (letters < 2 || letters > 6) return null;
  if (/\u0651/.test(ar)) return 3;
  if (/[\u0652\u064B-\u064D\u08F0-\u08F2]/.test(ar)) return 2;
  // a long vowel: و or ي with no vowel of its own after damma / kasra (هُوَ is not one), alif after fatha, dagger alif, maddah
  if (/\u064E\u0627|\u0650\u064A(?![\u064B-\u0652])|\u064F\u0648(?![\u064B-\u0652])|\u0670|\u0653/.test(ar)) return 1;
  return 0;
}
function loadQWords(n: number): Promise<QWord[]> {
  if (!qWordCache.has(n)) {
    const p = fetch(`https://api.quran.com/api/v4/verses/by_chapter/${n}?words=true&word_fields=text_uthmani&per_page=50`).then((r) => r.json())
      .then((j: { verses: { words: { char_type_name: string; text_uthmani: string; audio_url: string | null; transliteration?: { text: string | null } }[] }[] }) =>
        j.verses.flatMap((v) => v.words).filter((w) => w.char_type_name === "word" && w.audio_url && w.transliteration?.text)
          .map((w) => ({ ar: w.text_uthmani.replace(/[\u06D6-\u06DC]/g, "").trim(), tr: w.transliteration!.text!, audio: `https://audio.qurancdn.com/${w.audio_url}`, surah: n, lv: wordLevel(w.text_uthmani) ?? -1 }))
          .filter((w) => w.lv >= 0));
    p.catch(() => qWordCache.delete(n));
    qWordCache.set(n, p);
  }
  return qWordCache.get(n)!;
}
/** Enough words for this level (short surahs, Al-Fatiha and Juz ʿAmma). */
async function qBank(c: QCtx) {
  const pool = [1, ...Array.from({ length: 37 }, (_, i) => 78 + i)];
  for (let t = 0; t < 12; t++) {
    const fit = c.bank.filter((w) => w.lv <= c.lv);
    if (fit.length >= 40 && fit.some((w) => w.lv === c.lv)) break;
    const left = pool.filter((n) => !c.loaded.has(n)); if (!left.length) break;
    const n = pick(c.r, left); c.loaded.add(n);
    for (const w of await loadQWords(n)) if (!c.bank.some((x) => plain(x.ar) === plain(w.ar))) c.bank.push(w);
  }
  const fit = c.bank.filter((w) => w.lv <= c.lv);
  if (fit.length < 4) throw new Error("not enough words");
  return fit;
}
/** A close but wrong reading: one vowel changed, or long and short swapped. */
function mutateTr(r: Rng, t: string) {
  const m = [...t.matchAll(/aa|ii|uu|ā|ī|ū|a|i|u/g)];
  if (!m.length) return t + "a";
  const x = pick(r, m); const v = x[0]; const at = x.index!;
  const LONG2 = { a: "ā", i: "ī", u: "ū" }; // Quran.com's style for long vowels
  let to: string;
  if (v.length === 2 || /[āīū]/.test(v)) to = v[0] === "ā" ? "a" : v[0] === "ī" ? "i" : v[0] === "ū" ? "u" : v[0]!;
  else to = r() < 0.6 ? pick(r, ["a", "i", "u"].filter((y) => y !== v)) : LONG2[v as "a" | "i" | "u"];
  return t.slice(0, at) + to + t.slice(at + v.length);
}
const SURAH_NAME = (n: number) => surahList.find((x) => x.n === n)?.name ?? "";
/** A made-up practice word (as in Nour al-Bayan), using only what the level has taught; the level's newest rule is used often. */
function qWord(c: QCtx, n: number): Tok[] {
  const w: Tok[] = [];
  for (let i = 0; i < n; i++) {
    const prev = w[i - 1]; const last = i === n - 1;
    const t: Tok = { c: pick(c.r, CONS), v: pick(c.r, ["a", "i", "u"] as V[]) };
    const can: string[] = ["short"];
    if (c.lv >= 1 && !last) can.push("long", "long");
    if (c.lv >= 1 && last && c.lv < 2) can.push("long");
    if (c.lv >= 2 && i > 0 && prev?.v !== "" && !prev?.long) can.push("sukun", "sukun");
    if (c.lv >= 2 && last && i > 0) can.push("tan");
    if (c.lv >= 3 && i > 0 && prev?.v !== "" && !prev?.long) can.push("dbl", "dbl", "dbl");
    const k = pick(c.r, can);
    if (k === "long") t.long = true; else if (k === "sukun") t.v = ""; else if (k === "tan") t.tan = true; else if (k === "dbl") t.dbl = true;
    w.push(t);
  }
  return w;
}
/** A close but wrong version: another vowel, long/short swapped, or a look-alike letter. */
function qMutate(c: QCtx, w: Tok[], letters = true): Tok[] {
  const out = w.map((t) => ({ ...t }));
  const i = Math.floor(c.r() * out.length); const t = out[i]!;
  const sim = SIMILAR.filter((g) => g.includes(t.c)).flat().filter((x) => x !== t.c);
  const ways = ["vowel", "vowel"];
  if (c.lv >= 1 && t.v !== "" && !t.tan) ways.push("length");
  if (letters) ways.push("letter");
  const k = pick(c.r, ways);
  if (k === "letter") t.c = pick(c.r, sim.length && c.r() < 0.8 ? sim : CONS.filter((x) => x !== t.c));
  else if (k === "length") t.long = !t.long;
  else if (t.v === "") t.v = pick(c.r, ["a", "i", "u"] as V[]);
  else t.v = pick(c.r, (["a", "i", "u"] as V[]).filter((v) => v !== t.v));
  return out;
}
const qWrong = (c: QCtx, w: Tok[], key: (x: Tok[]) => string, letters = true) => {
  const seen = new Set([key(w)]); const out: Tok[][] = [];
  for (let k = 0; k < 40 && out.length < 3; k++) { const m = qMutate(c, k < 20 ? w : qMutate(c, w, letters), letters); if (!seen.has(key(m))) { seen.add(key(m)); out.push(m); } }
  return out;
};
const qTag = (c: QCtx) => (c.lv <= 1 ? "Easy" : c.lv === 2 ? "Medium" : "Hard");
const qLen = (c: QCtx) => (c.lv === 0 ? 1 + Math.floor(c.r() * 2) : 2 + Math.floor(c.r() * 2));
function qHearLetter(c: QCtx): Q {
  const L = pick(c.r, CONS);
  const near = SIMILAR.filter((g) => g.includes(L)).flat().filter((x) => x !== L);
  const wrong = [...new Set([...shuffle(c.r, near), ...shuffle(c.r, CONS.filter((x) => x !== L))])].slice(0, 3);
  const opts = shuffle(c.r, [L, ...wrong]);
  const [, ar, , , said] = letterOf(L);
  return { kind: "choice", prompt: "Which letter do you hear?", pk: "qhear", options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(L),
    preAudio: true, tts: { pre: hadithUrl(ar) }, tag: "Easy", ref: "", secs: 5 };
}
function qNameLetter(c: QCtx): Q {
  const L = pick(c.r, LETTERS);
  const near = SIMILAR.filter((g) => g.includes(L[0])).flat().filter((x) => x !== L[0]).map(letterOf);
  const wrong = [...new Map([...shuffle(c.r, near), ...shuffle(c.r, LETTERS.filter((x) => x[0] !== L[0]))].map((x) => [x[0], x])).values()].slice(0, 3);
  const opts = shuffle(c.r, [L, ...wrong]);
  return { kind: "choice", prompt: "Name this letter", pk: "qname", verse: [L[0]], big: true, options: opts.map((o) => ({ label: o[2], sub: o[1], ar: o[1] })), answer: opts.indexOf(L),
    tts: { ans: hadithUrl(L[1]) }, tag: "Easy", ref: "", secs: 5 };
}
async function qHearWord(c: QCtx): Promise<Q> {
  const fit = await qBank(c);
  const w = pick(c.r, fit.some((x) => x.lv === c.lv) && c.r() < 0.7 ? fit.filter((x) => x.lv === c.lv) : fit);
  const len = plain(w.ar).length;
  // look-alike words first: same length, or starting with the same letter
  const near = shuffle(c.r, fit.filter((x) => x.ar !== w.ar && (Math.abs(plain(x.ar).length - len) <= 1 || plain(x.ar)[0] === plain(w.ar)[0])));
  const wrong = [...new Map([...near, ...shuffle(c.r, fit)].filter((x) => plain(x.ar) !== plain(w.ar)).map((x) => [plain(x.ar), x])).values()].slice(0, 3);
  const opts = shuffle(c.r, [w, ...wrong]);
  return { kind: "choice", prompt: "Which one do you hear?", pk: "qsound", options: opts.map((o) => ({ label: o.ar, arabic: true })), answer: opts.indexOf(w),
    preAudio: true, tts: { pre: w.audio }, tag: qTag(c), ref: `Surah ${SURAH_NAME(w.surah)}`, secs: 7 };
}
async function qReadWord(c: QCtx): Promise<Q> {
  const fit = await qBank(c);
  const w = pick(c.r, fit.some((x) => x.lv === c.lv) && c.r() < 0.7 ? fit.filter((x) => x.lv === c.lv) : fit);
  const seen = new Set([w.tr]); const wrong: string[] = [];
  for (let k = 0; k < 30 && wrong.length < 3; k++) { const m = mutateTr(c.r, k < 15 ? w.tr : mutateTr(c.r, w.tr)); if (!seen.has(m)) { seen.add(m); wrong.push(m); } }
  const opts = shuffle(c.r, [w.tr, ...wrong]);
  return { kind: "choice", prompt: "How do you read it?", pk: "qread", verse: [w.ar], big: true, options: opts.map((o) => ({ label: o })), answer: opts.indexOf(w.tr),
    tts: { ans: w.audio }, tag: qTag(c), ref: `Surah ${SURAH_NAME(w.surah)}`, secs: 7 };
}
const MARKS: [string, string, string][] = [["a", "Fatha", "فَتْحَة"], ["i", "Kasra", "كَسْرَة"], ["u", "Damma", "ضَمَّة"], ["madd", "Madd", "مَدّ"], ["sukun", "Sukun", "سُكُون"], ["tan", "Tanween", "تَنْوِين"], ["dbl", "Shadda", "شَدَّة"]];
function qNameMark(c: QCtx): Q {
  const allowed = MARKS.filter(([k]) => ["a", "i", "u"].includes(k) || (k === "madd" && c.lv >= 1) || ((k === "sukun" || k === "tan") && c.lv >= 2) || (k === "dbl" && c.lv >= 3));
  const m = pick(c.r, c.lv > 0 && c.r() < 0.6 ? allowed.slice(3) : allowed);
  const L = pick(c.r, CONS); const v = (["a", "i", "u"].includes(m[0]) ? m[0] : pick(c.r, ["a", "i", "u"])) as V;
  const t: Tok = { c: L, v };
  if (m[0] === "madd") t.long = true; else if (m[0] === "sukun") t.v = ""; else if (m[0] === "tan") t.tan = true; else if (m[0] === "dbl") t.dbl = true;
  const w = m[0] === "sukun" || m[0] === "dbl" ? [{ c: pick(c.r, CONS), v: "a" as V }, t] : [t];
  // never offer a mark that is also on the letters shown (e.g. the fatha in بَتْ when the answer is sukun)
  const shown = new Set(w.filter((x) => x.v !== "" && !x.tan).map((x) => x.v as string));
  const opts = shuffle(c.r, [m, ...shuffle(c.r, MARKS.filter((x) => x[0] !== m[0] && !shown.has(x[0]))).slice(0, 3)]);
  return { kind: "choice", prompt: "Name the mark", pk: "qmark", verse: [toAr(w)], big: true, options: opts.map((o) => ({ label: o[1], sub: o[2], ar: o[2] })), answer: opts.indexOf(m),
    tag: qTag(c), ref: "", secs: 5 };
}
/** Sun and moon letters: after ٱل the lam is silent before a sun letter (ٱلشَّمْس) and read before a moon letter (ٱلْقَمَر). */
const SUN = "تثدذرزسشصضطظلن";
const baseOf = (ar: string) => ar.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
/** The letter after ٱل (with و ف ب ك in front allowed), or null. Allah's name is left out: it has its own rule. */
// ٱلَّذِي, ٱلَّتِي: the lam itself carries the shadda and is read, so not a sun/moon question
const afterAl = (ar: string) => { if (/ٱل[\u064E\u0650\u064F]?\u0651/.test(ar)) return null; const m = /^[وفبك]?ٱل(.)(.?)/.exec(baseOf(ar)); return !m || (m[1] === "ل" && m[2] === "ه") ? null : m[1]!; };
async function qSunMoon(c: QCtx): Promise<Q> {
  const fit = (await qBank({ ...c, lv: 4 })).filter((w) => afterAl(w.ar));
  if (fit.length < 2) throw new Error("not enough words");
  // about half and half
  const sun = c.r() < 0.5; const side = fit.filter((w) => SUN.includes(afterAl(w.ar)!) === sun);
  const w = pick(c.r, side.length ? side : fit); const isSun = SUN.includes(afterAl(w.ar)!);
  const opts = [["Lam is read", "قَمَرِيَّة"], ["Lam is silent", "شَمْسِيَّة"]];
  return { kind: "choice", prompt: "Is the lam read or silent?", pk: "qsun", verse: [w.ar], big: true, options: opts.map(([l, ar]) => ({ label: l, sub: ar, ar: `${l === "Lam is read" ? "اللام تُقرأ" : "اللام لا تُقرأ"} (${ar})` })), answer: isSun ? 1 : 0,
    tts: { ans: w.audio }, tag: "Medium", ref: `Surah ${SURAH_NAME(w.surah)}`, secs: 5 };
}
const QMAKERS: Record<string, (c: QCtx) => Q | Promise<Q>> = { qhear: qHearLetter, qname: qNameLetter, qsound: qHearWord, qread: qReadWord, qmark: qNameMark, qsun: qSunMoon };
function qiraahSession(mode: string, level: string): Promise<Session> {
  const c: QCtx = { r: Math.random, lv: Math.max(0, QLEVELS.findIndex(([id]) => id === level)), bank: [], loaded: new Set() };
  const keys = Object.keys(QMAKERS).filter((k) => k !== "qsun" || c.lv >= 4); // sun and moon letters are taught in Beginner 4
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((QMAKERS[mode === "qmixed" ? pick(c.r, keys) : mode] ?? qHearWord)(c)) });
}
const QIRAAH_MODES: Mode[] = [
  { id: "qhear", title: "Which letter do you hear?", emoji: "👂", blurb: "Listen, then pick the letter." },
  { id: "qname", title: "Name this letter", emoji: "🔤", blurb: "Pick the name of the letter." },
  { id: "qsound", title: "Which one do you hear?", emoji: "🎧", blurb: "Hear a word from the Qur’an, then pick it." },
  { id: "qread", title: "How do you read it?", emoji: "📖", blurb: "A word from the Qur’an: pick how it’s read." },
  { id: "qmark", title: "Name the mark", emoji: "✒️", blurb: "Fatha, kasra, damma, sukun…" },
  { id: "qsun", title: "Sun or moon letter?", emoji: "☀️", blurb: "After ٱل: is the lam read or silent?" },
  { id: "qmixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Arabiyyah pack (words of the Qur'an: meaning, grammar, plurals) ---------------- */
type ACtx = { r: Rng; used: Set<string> };
/** The meaning in each app language (Malay uses the Indonesian word; others show English for now). */
/* Hausa, Yoruba, Igbo and Tagalog meanings: translated once on the server (and kept for everyone), loaded when needed. */
const AR_EXTRA: Record<string, Record<string, string>> = {};
const AR_LANGS = ["ha", "yo", "ig", "tl"];
const arLoading: Record<string, Promise<void>> = {};
export function loadArabiyyahMeanings(lang?: string): Promise<void> {
  const l = (lang ?? "").slice(0, 2); if (!AR_LANGS.includes(l)) return Promise.resolve();
  if (AR_EXTRA[l]) return Promise.resolve();
  const key = `iq_ar_mean_${l}`;
  try { const c = JSON.parse(localStorage.getItem(key) ?? "null") as Record<string, string> | null; if (c && Object.keys(c).length > 200) { AR_EXTRA[l] = c; return Promise.resolve(); } } catch { /* ignore */ }
  return (arLoading[l] ??= (async () => {
    const all = [...new Set(AWORDS.filter((w) => w.m).map((w) => w.m!.en))];
    const out: Record<string, string> = {};
    const parts: string[][] = []; for (let i = 0; i < all.length; i += 30) parts.push(all.slice(i, i + 30));
    await Promise.all(parts.map((texts) => fetch("/api/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts, lang: l, words: true }) })
      .then((r) => r.json() as Promise<{ t?: Record<string, string> }>).then((j) => Object.assign(out, j.t ?? {})).catch(() => {})));
    if (Object.keys(out).length) { AR_EXTRA[l] = out; try { if (Object.keys(out).length > 200) localStorage.setItem(key, JSON.stringify(out)); } catch { /* ignore */ } }
    delete arLoading[l];
  })());
}
const aLoc = (w: AWord): Record<string, string> => { const m = w.m!; const extra: Record<string, string> = {}; for (const l of AR_LANGS) { const v = AR_EXTRA[l]?.[m.en]; if (v) extra[l] = v; } return { en: m.en, fr: m.fr, ur: m.ur, id: m.id, ms: m.id, bn: m.bn, ...extra }; };
const apick = (c: ACtx, ok: (w: AWord) => boolean) => {
  let list = AWORDS.filter((w) => ok(w) && !c.used.has(w.ar));
  if (!list.length) { for (const w of AWORDS) if (ok(w)) c.used.delete(w.ar); list = AWORDS.filter(ok); }
  const w = pick(c.r, list); c.used.add(w.ar); return w;
};
/** 3 wrong choices, the same kind of word first (verbs with verbs), never the same text. */
const aothers = (c: ACtx, w: AWord, ok: (x: AWord) => boolean, key: (x: AWord) => string) => {
  const seen = new Set([key(w)]); const out: AWord[] = [];
  for (const x of [...shuffle(c.r, AWORDS.filter((y) => y.t === w.t && ok(y))), ...shuffle(c.r, AWORDS.filter(ok))]) { if (out.length >= 3) break; if (seen.has(key(x))) continue; seen.add(key(x)); out.push(x); }
  return out;
};
const hasM = (w: AWord) => w.m !== null;
function aMeaning(c: ACtx): Q {
  const w = apick(c, hasM); const opts = shuffle(c.r, [w, ...aothers(c, w, hasM, (x) => x.m!.en)]);
  return { kind: "choice", prompt: "What does this word mean?", pk: "ameaning", verse: [w.ar], big: true, options: opts.map((o) => ({ label: o.m!.en, loc: aLoc(o) })), answer: opts.indexOf(w),
    tts: { ans: hadithUrl(w.ar) }, tag: "Easy", ref: "", secs: 7 };
}
function aWord(c: ACtx): Q {
  const w = apick(c, hasM); const opts = shuffle(c.r, [w, ...aothers(c, w, hasM, (x) => x.ar)]);
  return { kind: "choice", prompt: `Which word means “${w.m!.en}”?`, pk: "aword", pm: aLoc(w), options: opts.map((o) => ({ label: o.ar, arabic: true })), answer: opts.indexOf(w),
    tts: { ans: hadithUrl(w.ar) }, tag: "Easy", ref: "", secs: 7 };
}
const KINDS: [AWord["t"], string, string][] = [["n", "Noun (ism)", "اسم"], ["v", "Verb (fiʿl)", "فعل"], ["p", "Particle (ḥarf)", "حرف"]];
function aType(c: ACtx): Q {
  // about a third of each kind
  const t = pick(c.r, ["n", "v", "p"] as const); const w = apick(c, (x) => x.t === t);
  return { kind: "choice", prompt: "Noun, verb or particle?", pk: "atype", verse: [w.ar], big: true, options: KINDS.map(([, l, ar]) => ({ label: l, sub: ar, ar })), answer: KINDS.findIndex(([k]) => k === w.t),
    tts: { ans: hadithUrl(w.ar) }, tag: "Medium", ref: "", secs: 5 };
}
const hasPl = (w: AWord) => !!w.pl;
function aPlural(c: ACtx): Q {
  const w = apick(c, hasPl); const opts = shuffle(c.r, [w, ...aothers(c, w, hasPl, (x) => x.pl!)]);
  return { kind: "choice", prompt: "What is the plural of this word?", pk: "aplural", verse: [w.ar], big: true, options: opts.map((o) => ({ label: o.pl!, arabic: true })), answer: opts.indexOf(w),
    tts: { ans: hadithUrl(w.pl!) }, tag: "Medium", ref: "", secs: 7 };
}
/** Masculine or feminine: half and half, often the feminine words with no ة (شَمْس، أَرْض، نَار). */
function aGender(c: ACtx): Q {
  const f = c.r() < 0.5; const noTa = f && c.r() < 0.6;
  const w = apick(c, (x) => x.g === (f ? "f" : "m") && (!noTa || !/ة$/.test(x.ar)));
  const opts: [string, string, string][] = [["Masculine (mudhakkar)", "مُذَكَّر", "مذكر"], ["Feminine (muʾannath)", "مُؤَنَّث", "مؤنث"]];
  return { kind: "choice", prompt: "Masculine or feminine?", pk: "agender", verse: [w.ar], big: true, options: opts.map(([l, sub, ar]) => ({ label: l, sub, ar })), answer: w.g === "f" ? 1 : 0,
    tts: { ans: hadithUrl(w.ar) }, tag: w.g === "f" && !/ة$/.test(w.ar) ? "Hard" : "Easy", ref: "", secs: 5 };
}
/** Who did it: a regular verb in one of 6 persons (كَتَبْنَا → we). */
function aConj(c: ACtx): Q {
  const w = apick(c, (x) => !!x.conj); const i = Math.floor(c.r() * PERSONS.length); const form = conjugate(w.ar, i);
  const opts = shuffle(c.r, [i, ...shuffle(c.r, [0, 1, 2, 3, 4, 5].filter((k) => k !== i)).slice(0, 3)]);
  return { kind: "choice", prompt: "Who did it?", pk: "aconj", verse: [form], big: true, options: opts.map((k) => ({ label: PERSONS[k]![0], sub: PERSONS[k]![1], ar: PERSONS[k]![1] })), answer: opts.indexOf(i),
    tts: { ans: hadithUrl(`${PERSONS[i]![1]} ${form}`) }, tag: "Medium", ref: "", secs: 7 };
}
/** Find the root: the right letters, other words' roots that share a letter, and a trap made from the word's own extra letters. */
const spaced = (r: string) => [...r].join(" ");
function aRoot(c: ACtx): Q {
  const w = apick(c, (x) => !!x.root && x.t !== "p"); const root = w.root!;
  const letters = [...baseOf(w.ar).replace(/[ٱأإآ]/g, "ا")];
  const seen = new Set([root]); const wrong: string[] = [];
  const add = (r: string) => { if (wrong.length < 3 && [...r].length === 3 && !seen.has(r)) { seen.add(r); wrong.push(r); } };
  // a trap: one root letter swapped for a letter of the word that isn't in the root (كِتَاب → ك ت ا)
  const extra = shuffle(c.r, letters.filter((l) => !root.includes(l)));
  if (extra.length) { const k = Math.floor(c.r() * 3); add([...root].map((x, j) => (j === k ? extra[0]! : x)).join("")); }
  for (const x of shuffle(c.r, AWORDS.filter((y) => y.root && y.root !== root && [...y.root].some((l) => root.includes(l))))) add(x.root!);
  for (const x of shuffle(c.r, AWORDS.filter((y) => y.root))) add(x.root!);
  const opts = shuffle(c.r, [root, ...wrong]);
  const hidden = [...root].some((l) => !letters.includes(l)); // a weak letter changed, like نَار from ن و ر
  return { kind: "choice", prompt: "What is the root of this word?", pk: "aroot", verse: [w.ar], big: true, options: opts.map((o) => ({ label: spaced(o), arabic: true })), answer: opts.indexOf(root),
    tts: { ans: hadithUrl(w.ar) }, tag: hidden ? "Hard" : "Medium", ref: "", secs: 10 };
}
/** Pictures: the word with its picture and meaning, or the picture with Arabic words to choose from. */
const hasPic = (w: AWord) => !!PICTURE[w.ar] && w.m !== null;
const picOpt = (w: AWord): Opt => ({ label: w.m!.en, loc: aLoc(w), emoji: PICTURE[w.ar] });
function aPic(c: ACtx): Q {
  const w = apick(c, hasPic); const opts = shuffle(c.r, [w, ...shuffle(c.r, AWORDS.filter((x) => hasPic(x) && x !== w)).slice(0, 3)]);
  return { kind: "choice", prompt: "Which picture is this word?", pk: "apic", verse: [w.ar], big: true, options: opts.map(picOpt), answer: opts.indexOf(w), tts: { ans: hadithUrl(w.ar) }, tag: "Easy", ref: "", secs: 5 };
}
function aPicWord(c: ACtx): Q {
  const w = apick(c, hasPic); const opts = shuffle(c.r, [w, ...shuffle(c.r, AWORDS.filter((x) => hasPic(x) && x !== w)).slice(0, 3)]);
  return { kind: "choice", prompt: "Which word is this picture?", pk: "apicword", verse: [PICTURE[w.ar]!], big: true, options: opts.map((o) => ({ label: o.ar, arabic: true })), answer: opts.indexOf(w), tts: { ans: hadithUrl(w.ar) }, tag: "Easy", ref: "", secs: 5 };
}
/** Match 4 Arabic words to their pictures (with the meaning under each picture). */
function aMatch(c: ACtx): Q {
  const ws: AWord[] = []; for (let k = 0; k < 4; k++) ws.push(apick(c, (x) => hasPic(x) && !ws.includes(x)));
  const order = shuffle(c.r, [0, 1, 2, 3]);
  return { kind: "match", prompt: "Match each word to its picture", pk: "amatch", left: ws.map((w) => ({ label: w.ar, arabic: true })), right: order.map((i) => picOpt(ws[i]!)), pairs: ws.map((_, i) => order.indexOf(i)), tag: "Easy", ref: "", secs: 20 };
}
const AMAKERS: Record<string, (c: ACtx) => Q> = { apic: aPic, apicword: aPicWord, amatch: aMatch,  ameaning: aMeaning, aword: aWord, atype: aType, aplural: aPlural, agender: aGender, aconj: aConj, aroot: aRoot };
function arabiyyahSession(mode: string): Promise<Session> {
  const c: ACtx = { r: Math.random, used: new Set() }; const keys = Object.keys(AMAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((AMAKERS[mode === "amixed" ? pick(c.r, keys) : mode] ?? aMeaning)(c)) });
}
const ARABIYYAH_MODES: Mode[] = [
  { id: "amatch", title: "Match them", emoji: "🔗", blurb: "Match 4 words to their pictures." },
  { id: "apic", title: "Pick the picture", emoji: "🖼️", blurb: "See an Arabic word, pick its picture." },
  { id: "apicword", title: "Name the picture", emoji: "🔤", blurb: "See a picture, pick the Arabic word." },
  { id: "ameaning", title: "What does it mean?", emoji: "💬", blurb: "See an Arabic word, pick its meaning." },
  { id: "aword", title: "Find the word", emoji: "🔎", blurb: "Read the meaning, pick the Arabic word." },
  { id: "atype", title: "Noun, verb or particle?", emoji: "🧱", blurb: "Ism, fiʿl or ḥarf?" },
  { id: "aplural", title: "What is the plural?", emoji: "👥", blurb: "Pick the plural of the word." },
  { id: "agender", title: "Masculine or feminine?", emoji: "⚖️", blurb: "Mudhakkar or muʾannath?" },
  { id: "aconj", title: "Who did it?", emoji: "🙋", blurb: "He wrote, she wrote, they wrote…?" },
  { id: "aroot", title: "Find the root", emoji: "🌱", blurb: "The three root letters, like ك ت ب." },
  { id: "amixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Seerah pack (the life of the Prophet ﷺ) ---------------- */
type SCtx = { r: Rng; used: Set<string> };
const spick = <T,>(c: SCtx, list: T[], key: (x: T) => string) => {
  let left = list.filter((x) => !c.used.has(key(x)));
  if (!left.length) { for (const x of list) c.used.delete(key(x)); left = list; }
  const x = pick(c.r, left); c.used.add(key(x)); return x;
};
const personOpt = (k: string) => { const [en, ar, ur, bn] = PEOPLE[k]!; return { label: en, loc: { ar, ur, bn } }; };
const placeOpt = (k: string) => { const [en, ar, fr, ur, id, bn] = PLACES[k]!; return { label: en, loc: { ar, fr, ur, id, ms: id, bn } }; };
const named = (t: Record<string, string>) => t; // every question now names the Prophet ﷺ in its own words
function sChoice(c: SCtx, list: SQ[], keys: string[], opt: (k: string) => Opt, pk: string): Q {
  const sq = spick(c, list, (x) => x.q[0]);
  const opts = shuffle(c.r, [sq.a, ...shuffle(c.r, keys.filter((k) => k !== sq.a)).slice(0, 3)]);
  const t = named(loc(sq.q));
  return { kind: "choice", prompt: t.en!, pt: t, pk, options: opts.map(opt), answer: opts.indexOf(sq.a), tag: "Medium", ref: "", secs: 10 };
}
const group = (k: string) => (WOMEN.includes(k) ? WOMEN : ANGELS.includes(k) ? ANGELS : Object.keys(PEOPLE).filter((x) => !WOMEN.includes(x) && !ANGELS.includes(x)));
function sWho(c: SCtx): Q {
  const sq = spick(c, WHO, (x) => x.q[0]);
  const opts = shuffle(c.r, [sq.a, ...shuffle(c.r, group(sq.a).filter((k) => k !== sq.a)).slice(0, 3)]);
  const t = named(loc(sq.q));
  return { kind: "choice", prompt: t.en!, pt: t, pk: "swho", options: opts.map(personOpt), answer: opts.indexOf(sq.a), tag: "Medium", ref: "", secs: 10 };
}
const sWhere = (c: SCtx) => sChoice(c, WHERE, Object.keys(PLACES), placeOpt, "swhere");
function sNum(c: SCtx): Q {
  const x = spick(c, NUMS, (y) => y.q[0]); const opts = shuffle(c.r, [...x.n]);
  const t = named(loc(x.q));
  return { kind: "choice", prompt: t.en!, pt: t, pk: "snum", options: opts.map((n) => ({ label: n.toLocaleString("en") })), answer: opts.indexOf(x.n[0]), tag: "Medium", ref: "", secs: 7 };
}
const AH: Record<string, string> = { en: "{n} AH", ar: "{n} هـ", fr: "an {n} H", ur: "{n} ہجری", ha: "Shekara ta {n}", id: "{n} H", tl: "Taong {n} H", yo: "Ọdún {n}", ig: "Afọ {n}", bn: "{n} হিজরি", ms: "{n} H" };
function sYear(c: SCtx): Q {
  const e = spick(c, EVENTS.filter((x) => x.ah), (x) => x.id); const right = e.ah!;
  const near = shuffle(c.r, [-3, -2, -1, 1, 2, 3].map((d) => right + d).filter((y) => y >= 1 && y <= 11)).slice(0, 3);
  const opts = [right, ...near].sort((a, b) => a - b); const name = loc(e.t);
  return { kind: "choice", prompt: `${name.en}: in which year after the Hijrah?`, pk: "syear", pm: name, options: opts.map((y) => ({ label: AH.en!.replace("{n}", String(y)), loc: Object.fromEntries(Object.entries(AH).map(([l, t]) => [l, t.replace("{n}", String(y))])) })),
    answer: opts.indexOf(right), tag: "Hard", ref: "", secs: 10 };
}
/** Which came first: 4 events, the earliest clearly before the rest (not two in the same year). */
function sOrder(c: SCtx): Q {
  for (;;) {
    const idx = shuffle(c.r, EVENTS.map((_, i) => i)).slice(0, 4).sort((a, b) => a - b);
    if (idx[1]! - idx[0]! < 2) continue;
    const opts = shuffle(c.r, idx);
    return { kind: "choice", prompt: "Which of these happened first?", pk: "sorder", options: opts.map((i) => { const t = loc(EVENTS[i]!.t); return { label: t.en!, loc: t }; }), answer: opts.indexOf(idx[0]!), tag: "Medium", ref: "", secs: 10 };
  }
}
/** True or false: "Badr happened before Uhud", "Tabuk was in 9 AH" — half true, half false. Never two events of the same year. */
function sTrue(c: SCtx): Q {
  const truth = c.r() < 0.5; const fill = (t: readonly string[], v: Record<string, (l: string) => string>) => Object.fromEntries(SL.map((l, i) => [l, Object.entries(v).reduce((x, [k, f]) => x.replace(`{${k}}`, f(l)), t[i]!)]));
  if (c.r() < 0.6) {
    let i = 0, j = 0; while (j - i < 2) { i = Math.floor(c.r() * EVENTS.length); j = Math.floor(c.r() * EVENTS.length); if (i > j) [i, j] = [j, i]; }
    const [a, b] = truth ? [EVENTS[i]!, EVENTS[j]!] : [EVENTS[j]!, EVENTS[i]!];
    const t = fill(BEFORE, { a: (l) => loc(a.t)[l]!, b: (l) => loc(b.t)[l]! });
    return { kind: "choice", prompt: t.en!, pt: t, pk: "strue", options: [{ label: "True" }, { label: "False" }], answer: truth ? 0 : 1, tag: "Medium", ref: "", secs: 7 };
  }
  const e = pick(c.r, EVENTS.filter((x) => x.ah)); const n = truth ? e.ah! : pick(c.r, [-2, -1, 1, 2].map((d) => e.ah! + d).filter((y) => y >= 1 && y <= 11 && y !== e.ah));
  const t = fill(INYEAR, { a: (l) => loc(e.t)[l]!, n: () => String(n) });
  return { kind: "choice", prompt: t.en!, pt: t, pk: "strue", options: [{ label: "True" }, { label: "False" }], answer: truth ? 0 : 1, tag: "Hard", ref: "", secs: 7 };
}
/** Match 4 titles to the Companions who carried them. */
function sMatch(c: SCtx): Q {
  const ts: (typeof TITLES)[number][] = []; for (let k = 0; k < 4; k++) ts.push(spick(c, TITLES.filter((x) => !ts.includes(x) && !ts.some((y) => y.p === x.p)), (x) => x.t[0]));
  const order = shuffle(c.r, [0, 1, 2, 3]);
  return { kind: "match", prompt: "Match each title to the right person", pk: "smatch", left: ts.map((x) => { const t = loc(x.t); return { label: t.en!, loc: t }; }), right: order.map((i) => personOpt(ts[i]!.p)), pairs: ts.map((_, i) => order.indexOf(i)), tag: "Medium", ref: "", secs: 25 };
}
const SMAKERS: Record<string, (c: SCtx) => Q> = { smatch: sMatch,  swho: sWho, swhere: sWhere, syear: sYear, sorder: sOrder, snum: sNum, strue: sTrue };
function seerahSession(mode: string): Promise<Session> {
  const c: SCtx = { r: Math.random, used: new Set() }; const keys = Object.keys(SMAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((SMAKERS[mode === "smixed" ? pick(c.r, keys) : mode] ?? sWho)(c)) });
}
const SEERAH_MODES: Mode[] = [
  { id: "smatch", title: "Match them", emoji: "🔗", blurb: "As-Siddiq, al-Faruq, Sword of Allah…" },
  { id: "swho", title: "Who was it?", emoji: "👤", blurb: "His family and Companions." },
  { id: "swhere", title: "Where did it happen?", emoji: "📍", blurb: "Makkah, Madinah, Hira, Badr…" },
  { id: "sorder", title: "Which came first?", emoji: "⏳", blurb: "Put the events of his life in order." },
  { id: "syear", title: "Which year after the Hijrah?", emoji: "🗓️", blurb: "Badr, Uhud, the Conquest of Makkah…" },
  { id: "strue", title: "True or false?", emoji: "✅", blurb: "Did Badr come before Uhud?" },
  { id: "snum", title: "How many?", emoji: "🔢", blurb: "Ages, years and numbers from the Seerah." },
  { id: "smixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Fiqh pack (rulings the four madhhabs agree on) ---------------- */
const termOpt = (t: (typeof TERMS)[number]) => ({ label: t.name, sub: t.ar, ar: t.ar });
function fTerm(c: SCtx): Q {
  const t = spick(c, TERMS, (x) => x.name); const opts = shuffle(c.r, [t, ...shuffle(c.r, TERMS.filter((x) => x !== t)).slice(0, 3)]);
  return { kind: "choice", prompt: `What is it called? ${t.d[0]}`, pt: Object.fromEntries(Object.entries(loc(t.d)).map(([l, d]) => [l, `${FQ[l] ?? FQ.en} ${d}`])), pk: "fterm", options: opts.map(termOpt), answer: opts.indexOf(t), tag: "Easy", ref: "", secs: 7 };
}
const FQ: Record<string, string> = { en: "What is it called?", ar: "ما اسمه؟", fr: "Comment cela s’appelle-t-il ?", ur: "اسے کیا کہتے ہیں؟", ha: "Me ake kira shi?", id: "Apa namanya?", tl: "Ano ang tawag dito?", yo: "Kí ni wọ́n ń pè é?", ig: "Gịnị ka a na-akpọ ya?", bn: "একে কী বলে?", ms: "Apakah namanya?" };
function fMean(c: SCtx): Q {
  const t = spick(c, TERMS, (x) => x.name); const opts = shuffle(c.r, [t, ...shuffle(c.r, TERMS.filter((x) => x !== t)).slice(0, 3)]);
  return { kind: "choice", prompt: "What does it mean?", pk: "fmean", verse: [t.ar], big: true, options: opts.map((o) => { const d = loc(o.d); return { label: d.en!, loc: d }; }), answer: opts.indexOf(t), tag: "Easy", ref: "", secs: 10 };
}
function fNum(c: SCtx): Q {
  const x = spick(c, FNUMS, (y) => y.q[0]); const opts = shuffle(c.r, [...x.n]);
  return { kind: "choice", prompt: x.q[0], pt: loc(x.q), pk: "fnum", options: opts.map((n) => ({ label: n })), answer: opts.indexOf(x.n[0]), tag: "Medium", ref: "", secs: 7 };
}
function fBreak(c: SCtx): Q {
  const x = spick(c, BREAKS, (y) => y.q[0]);
  return { kind: "choice", prompt: x.q[0], pt: loc(x.q), pk: "fbreak", options: [{ label: "Yes" }, { label: "No" }], answer: x.yes ? 0 : 1, tag: "Easy", ref: "", secs: 5 };
}
const HQ: Record<string, string> = { en: "Obligatory or recommended?", ar: "فرض أم سنة؟", fr: "Obligatoire ou recommandé ?", ur: "فرض یا سنت؟", ha: "Farilla ne ko sunna?", id: "Wajib atau sunnah?", tl: "Obligado o inirerekomenda?", yo: "Ọ̀ranyàn ni tàbí sunnah?", ig: "Iwu ka ọ bụ sunnah?", bn: "ফরজ নাকি সুন্নত?", ms: "Wajib atau sunat?" };
function fHukm(c: SCtx): Q {
  const x = spick(c, HUKM, (y) => y.q[0]);
  return { kind: "choice", prompt: `${HQ.en} ${x.q[0]}`, pt: Object.fromEntries(Object.entries(loc(x.q)).map(([l, t]) => [l, `${HQ[l] ?? HQ.en} ${t}`])), pk: "fhukm",
    options: [{ label: "Obligatory (fard)", sub: "فرض", ar: "فرض" }, { label: "Recommended (sunnah)", sub: "سنة", ar: "سنة" }], answer: x.fard ? 0 : 1, tag: "Medium", ref: "", secs: 7 };
}
/** Match 4 terms to their meanings. */
function fMatch(c: SCtx): Q {
  const ts: (typeof TERMS)[number][] = []; for (let k = 0; k < 4; k++) ts.push(spick(c, TERMS.filter((x) => !ts.includes(x)), (x) => x.name));
  const order = shuffle(c.r, [0, 1, 2, 3]);
  return { kind: "match", prompt: "Match each term to its meaning", pk: "fmatch", left: ts.map(termOpt), right: order.map((i) => { const d = loc(ts[i]!.d); return { label: d.en!, loc: d }; }), pairs: ts.map((_, i) => order.indexOf(i)), tag: "Hard", ref: "", secs: 35 };
}
const FMAKERS: Record<string, (c: SCtx) => Q> = { fmatch: fMatch,  fterm: fTerm, fmean: fMean, fnum: fNum, fbreak: fBreak, fhukm: fHukm };
function fiqhSession(mode: string): Promise<Session> {
  const c: SCtx = { r: Math.random, used: new Set() }; const keys = Object.keys(FMAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((FMAKERS[mode === "fmixed" ? pick(c.r, keys) : mode] ?? fTerm)(c)) });
}
const FIQH_MODES: Mode[] = [
  { id: "fmatch", title: "Match them", emoji: "🔗", blurb: "Match 4 terms to their meanings." },
  { id: "fterm", title: "What is it called?", emoji: "🏷️", blurb: "Wudu’, tayammum, i‘tikaf, nisab…" },
  { id: "fmean", title: "What does it mean?", emoji: "💬", blurb: "See the word, pick its meaning." },
  { id: "fnum", title: "How many?", emoji: "🔢", blurb: "Rak‘ahs, takbirs, rounds of tawaf, zakat…" },
  { id: "fhukm", title: "Obligatory or recommended?", emoji: "⚖️", blurb: "Fard or sunnah?" },
  { id: "fbreak", title: "Does it break it?", emoji: "⚠️", blurb: "Wudu’, the fast and the prayer." },
  { id: "fmixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

/* ---------------- Duʿa & Adhkar pack (authentic, short supplications) ---------------- */
type DuaT = (typeof DUAS)[number];
const whenOf = (d: DuaT) => loc(d.when);
const WHAT_SAY: Record<string, string> = { en: "{w}: what do you say?", ar: "{w}: ماذا تقول؟", fr: "{w} : que dis-tu ?", ur: "{w}: آپ کیا پڑھتے ہیں؟", ha: "{w}: me kake faɗa?", id: "{w}: apa yang kamu baca?", tl: "{w}: ano ang sinasabi mo?", yo: "{w}: kí lo máa sọ?", ig: "{w}: gịnị ka ị na-ekwu?", bn: "{w}: আপনি কী বলেন?", ms: "{w}: apa yang anda baca?" };
const others = (c: SCtx, d: DuaT, n = 3) => shuffle(c.r, DUAS.filter((x) => x !== d)).slice(0, n);
/** The occasion → pick the duʿa. */
function dSay(c: SCtx): Q {
  const d = spick(c, DUAS, (x) => x.ar); const opts = shuffle(c.r, [d, ...others(c, d)]); const w = whenOf(d);
  const pt = Object.fromEntries(Object.entries(w).map(([l, t]) => [l, (WHAT_SAY[l] ?? WHAT_SAY.en!).replace("{w}", t)]));
  return { kind: "choice", prompt: pt.en!, pt, pk: "dsay", options: opts.map((o) => ({ label: o.ar, arabic: true })), answer: opts.indexOf(d), tts: { ans: hadithUrl(d.ar) }, tag: "Easy", ref: d.src, secs: 10 };
}
/** The duʿa → when is it said? */
function dWhen(c: SCtx): Q {
  const d = spick(c, DUAS, (x) => x.ar); const opts = shuffle(c.r, [d, ...others(c, d)]);
  return { kind: "choice", prompt: "When do you say this?", pk: "dwhen", verse: d.ar.split(" "), options: opts.map((o) => { const w = whenOf(o); return { label: w.en!, loc: w }; }), answer: opts.indexOf(d), tts: { ans: hadithUrl(d.ar) }, tag: "Easy", ref: d.src, secs: 10 };
}
/** Finish the duʿa: one word is missing (duʿas of 4+ words). */
function dFill(c: SCtx): Q {
  const d = spick(c, DUAS.filter((x) => x.ar.split(" ").length >= 4), (x) => x.ar); const w = d.ar.split(" ");
  const k = 1 + Math.floor(c.r() * (w.length - 1)); const right = w[k]!;
  const pool = [...new Set(DUAS.flatMap((x) => x.ar.split(" ")))].filter((x) => x !== right && !w.includes(x));
  const opts = shuffle(c.r, [right, ...shuffle(c.r, pool).slice(0, 3)]);
  return { kind: "choice", prompt: "Which word is missing?", pk: "dfill", verse: w, blank: k, options: opts.map((o) => ({ label: o, arabic: true })), answer: opts.indexOf(right), tts: { ans: hadithUrl(d.ar) }, tag: "Medium", ref: `${whenOf(d).en} · ${d.src}`, secs: 10 };
}
/** Match 4 occasions to their duʿas. */
function dMatch(c: SCtx): Q {
  const ds: DuaT[] = []; for (let k = 0; k < 4; k++) ds.push(spick(c, DUAS.filter((x) => !ds.includes(x) && x.ar.split(" ").length <= 7), (x) => x.ar));
  const order = shuffle(c.r, [0, 1, 2, 3]);
  return { kind: "match", prompt: "Match each time to its duʿa", pk: "dmatch", left: ds.map((d) => { const w = whenOf(d); return { label: w.en!, loc: w }; }), right: order.map((i) => ({ label: ds[i]!.ar, arabic: true })), pairs: ds.map((_, i) => order.indexOf(i)), tag: "Medium", ref: "", secs: 30 };
}
const DMAKERS: Record<string, (c: SCtx) => Q> = { dmatch: dMatch, dsay: dSay, dwhen: dWhen, dfill: dFill };
function duaSession(mode: string): Promise<Session> {
  const c: SCtx = { r: Math.random, used: new Set() }; const keys = Object.keys(DMAKERS);
  return Promise.resolve({ total: ROUNDS, next: () => Promise.resolve((DMAKERS[mode === "dmixed" ? pick(c.r, keys) : mode] ?? dSay)(c)) });
}
const DUA_MODES: Mode[] = [
  { id: "dsay", title: "What do you say?", emoji: "🤲", blurb: "Before eating, before sleeping, leaving home…" },
  { id: "dwhen", title: "When do you say it?", emoji: "⏰", blurb: "See the duʿa, pick the time." },
  { id: "dfill", title: "Finish the duʿa", emoji: "🧩", blurb: "One word is missing." },
  { id: "dmatch", title: "Match them", emoji: "🔗", blurb: "Match 4 times to their duʿas." },
  { id: "dmixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
];

const QURAN_GROUPS: [string, Mode[]][] = [
  ["Memorisation", [
    { id: "finish", title: "Finish the ayah", emoji: "✍️", blurb: "The last word is missing. Pick it." },
    { id: "fill", title: "Fill in the missing words", emoji: "🧷", blurb: "A few words are missing. Pick the right ones." },
    { id: "chain", title: "Pick the next verse", emoji: "📿", blurb: "Go through a surah, one verse after another." },
    { id: "huffaz", title: "Hifz check", emoji: "🧠", blurb: "No choices. Recite the missing word from memory." },
    { id: "prev", title: "What comes before?", emoji: "⏪", blurb: "Pick the verse before this one." },
    { id: "arrange", title: "Arrange the verse", emoji: "🧩", blurb: "Tap the words in the right order." },
    { id: "first", title: "How does it begin?", emoji: "🌅", blurb: "Pick the first verse of a surah." },
    { id: "last", title: "How does it end?", emoji: "🌙", blurb: "Pick the last verse of a surah." },
    { id: "mistake", title: "Find the mistake", emoji: "🔍", blurb: "One word was swapped. Tap it." },
  ]],
  ["Know the Qur’an", [
    { id: "surah", title: "Guess the surah", emoji: "🎧", blurb: "Hear a reciter. Which surah is it?" },
    { id: "number", title: "Which ayah number?", emoji: "🔢", blurb: "Pick the verse number." },
    { id: "place", title: "Makkah or Madinah?", emoji: "🕋", blurb: "Where was this surah revealed?" },
    { id: "meaning", title: "What does it mean?", emoji: "💬", blurb: "Pick the meaning in your language." },
    { id: "mixed", title: "Mixed", emoji: "🎲", blurb: "A bit of every game." },
  ]],
];

type Pack = { id: string; title: string; arabic: string; emoji: string; tint: string; live: boolean; games: number; icon: LucideIcon; bg: string; mark: string };
// each subject has its own colour (the same in light and dark mode), a drawn icon and its Arabic letter
const PACKS: Pack[] = [
  { id: "quran", title: "Qur’an", arabic: "القرآن", emoji: "📖", tint: "bg-primary", live: true, games: 13, icon: BookOpenText, bg: "#f2c14e", mark: "ق" },
  { id: "hadith", title: "Hadith", arabic: "الحديث", emoji: "📜", tint: "bg-secondary text-secondary-foreground", live: true, games: 6, icon: ScrollText, bg: "#7cc79a", mark: "ح" },
  { id: "qiraah", title: "Qira’ah", arabic: "القراءة", emoji: "🔤", tint: "bg-[#d7ecd9] text-[#1c1a17]", live: true, games: 5, icon: AudioLines, bg: "#bfe0f2", mark: "ر" },
  { id: "arabiyyah", title: "Arabiyyah", arabic: "العربية", emoji: "✍️", tint: "bg-[#f7d9c4] text-[#1c1a17]", live: true, games: 11, icon: Languages, bg: "#f6b994", mark: "ع" },
  { id: "seerah", title: "Seerah", arabic: "السيرة", emoji: "🌙", tint: "bg-background", live: true, games: 8, icon: MoonStar, bg: "#c8bff2", mark: "س" },
  { id: "fiqh", title: "Fiqh", arabic: "الفقه", emoji: "🕌", tint: "bg-muted", live: true, games: 7, icon: Scale, bg: "#a9dcc9", mark: "ف" },
  { id: "dua", title: "Duʿa & Adhkar", arabic: "الأدعية والأذكار", emoji: "🤲", tint: "bg-[#d7ecd9] text-[#1c1a17]", live: true, games: 5, icon: HandHeart, bg: "#f5c0cf", mark: "د" },
];


/* ---------------- game cards inside a subject: drawn icons, the subject's own colour ---------------- */
const MODE_ICONS: Record<string, LucideIcon> = { finish: PenLine, fill: TextCursorInput, chain: ChevronsDown, huffaz: Brain, prev: ChevronsUp, arrange: Puzzle, first: Sunrise, last: Sunset, mistake: ScanSearch, surah: Headphones, number: Hash, place: Landmark, meaning: MessageCircle, mixed: Shuffle, hfinish: PenLine, hfill: TextCursorInput, hnarr: UserRound, hsource: Library, hteach: Lightbulb, harrange: Puzzle, hmixed: Shuffle, qhear: Ear, qname: CaseSensitive, qsound: Headphones, qread: BookOpen, qmark: PenTool, qsun: SunMoon, qmixed: Shuffle, amatch: Link, apic: Image, apicword: Images, ameaning: MessageCircle, aword: Search, atype: Blocks, aplural: Users, agender: Scale, aconj: PersonStanding, aroot: Sprout, amixed: Shuffle, smatch: Link, swho: UserRound, swhere: MapPin, sorder: Hourglass, syear: CalendarDays, strue: CircleCheck, snum: Hash, smixed: Shuffle, fmatch: Link, fterm: Tag, fmean: MessageCircle, fnum: Hash, fhukm: Scale, fbreak: TriangleAlert, fmixed: Shuffle, dsay: HandHeart, dwhen: AlarmClock, dfill: Puzzle, dmatch: Link, dmixed: Shuffle };
function IconTile({ icon: Icon, size = "md" }: { icon: LucideIcon; size?: "md" | "lg" }) {
  return <span className={cn("grid shrink-0 place-items-center border-[2.5px] border-[#1c1a17] bg-[#fffaf0] text-[#1c1a17] shadow-[0_3px_0_#1c1a17]", size === "lg" ? "size-14 rounded-2xl" : "size-12 rounded-xl")}><Icon className={size === "lg" ? "size-7" : "size-6"} strokeWidth={2.25} /></span>;
}
const modeCard = "group flex items-center gap-3.5 rounded-[1.4rem] border-[2.5px] border-[#1c1a17] p-4 text-start text-[#1c1a17] shadow-[0_5px_0_#1c1a17] transition hover:-translate-y-1 hover:shadow-[0_8px_0_#1c1a17] active:translate-y-1 active:shadow-[0_1px_0_#1c1a17]";
function ModeFace({ m }: { m: Mode }) {
  const tr = useT();
  return <>
    <span className="transition-transform group-hover:-rotate-6"><IconTile icon={MODE_ICONS[m.id] ?? Shuffle} /></span>
    <span className="min-w-0 flex-1"><b className="block font-serif text-2xl leading-tight">{tr(m.title)}</b><span className="text-sm opacity-80">{tr(m.blurb)}</span></span>
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1c1a17] px-3 py-1.5 text-sm font-bold text-[#fffaf0]"><PlayIcon className="size-3.5 fill-current" /> {tr("Start")}</span>
  </>;
}
const packOf = (id: string) => PACKS.find((p) => p.id === id)!;
function PackHead({ id }: { id: string }) {
  const tr = useT(); const p = packOf(id);
  return <h1 className="mt-4 flex items-center gap-3 font-serif text-5xl leading-none"><span className="rounded-2xl p-0.5" style={{ background: p.bg }}><IconTile icon={p.icon} size="lg" /></span>{tr(p.title)}</h1>;
}

/* ---------------- reciter with words lighting up ---------------- */
type Track = { url: string; from: number; to: number; words: number[][] };
const trackCache = new Map<string, Promise<{ url: string; verses: Record<number, { from: number; to: number; words?: number[][]; url?: string }> }>>();
const cdnTrack = (R: Reciter, global: number): Track | null => (R.cdn ? { url: `https://cdn.islamic.network/quran/audio/${R.bitrate}/${R.cdn}/${global}.mp3`, from: 0, to: Infinity, words: [] } : null);
async function trackFor(rec: Rec): Promise<Track | null> {
  const R = rec.reciter;
  const key = `${R.key}:${rec.surah}`;
  if (!trackCache.has(key)) {
    const p = fetch(`/api/recite?r=${R.key}&s=${rec.surah}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("recite"))));
    p.catch(() => trackCache.delete(key));
    trackCache.set(key, p);
  }
  try {
    const d = await trackCache.get(key)!; const v = d.verses[rec.ayah];
    if (v) { if (!R.words) { if (v.words?.length) markAligned(R.key, rec.surah); else markNoWords(R.key, rec.surah); } return { url: v.url ?? d.url, from: v.from, to: v.to || Infinity, words: v.words ?? [] }; }
  } catch { /* use the backup */ }
  return cdnTrack(R, rec.global);
}

/* One audio player for the whole quiz. Phones (iPhone especially) only let a page play sound after a tap,
   so the first tap "unlocks" this player and every later verse plays through it. */
let shared: HTMLAudioElement | null = null;
const player = () => (shared ??= new Audio());
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
/** Call inside a tap (Start, an answer…). */
function unlockAudio() { try { actx ??= new AudioContext(); void actx.resume(); } catch { /* ignore */ } const a = player(); if (!a.src || a.src === SILENT) { a.src = SILENT; void a.play().catch(() => {}); } }

function useRecital() {
  const [active, setActive] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [who, setWho] = useState<string | null>(null); // the backup reciter, when one was used
  const [now, setNow] = useState("");                    // "surah:ayah" being recited, so only that verse lights up
  const cur = useRef<{ t?: number; tok: number; done?: () => void }>({ tok: 0 });
  const stop = useCallback(() => {
    const c = cur.current; c.tok++; player().pause(); if (c.t) clearInterval(c.t);
    const d = c.done; c.done = undefined; d?.();
    setPlaying(false); setActive(-1);
  }, []);
  /** Spoken guide (the question in the user's language). Resolves when it ends or is stopped. */
  const say = useCallback((url: string) => new Promise<void>((resolve) => {
    stop(); const tok = cur.current.tok; cur.current.done = resolve;
    const a = player();
    const end = () => { if (cur.current.tok !== tok) return; cur.current.done = undefined; resolve(); };
    a.onended = end; a.onerror = end; a.volume = 1; a.src = url;
    a.play().catch(end);
  }), [stop]);
  /** Plays one verse, or part of it: `from` = first word (0-based), `to` = stop just before this word.
      Resolves when it has finished (or was stopped). Needs word times for a part; if this reciter has none for it, a backup reciter is used. */
  const play = useCallback((rec: Rec, part: Span = {}) => new Promise<void>((resolve) => {
    stop(); const tok = cur.current.tok; cur.current.done = resolve;
    const end = () => { if (cur.current.tok !== tok) return; player().pause(); if (cur.current.t) clearInterval(cur.current.t); cur.current.done = undefined; setPlaying(false); setActive(-1); resolve(); };
    const needWords = !!part.from || part.to !== undefined;
    const spanOf = (t: Track | null): [number, number] | null => {
      if (!t) return null;
      let a = t.from, b = t.to;
      if (part.from) { const w = t.words.find((x) => x[0] === part.from! + 1); if (!w) return null; a = w[1]!; }
      if (part.to !== undefined) {
        // reciters join words, so the next word's sound starts a little before its mark: when hiding it, stop at the
        // end of the word before (or earlier), with a safety margin
        const prevEnd = t.words.find((x) => x[0] === part.to)?.[2], nextStart = t.words.find((x) => x[0] === part.to! + 1)?.[1];
        // the word marks often end before the last letter has finished sounding, so stop right where the hidden word
        // begins (not where the word before is marked to end); without that mark, a little after the word before
        const c = nextStart ?? (prevEnd !== undefined ? prevEnd + 150 : undefined);
        if (c === undefined) return null;
        b = c - 50;
        if (b <= a) return null;
      }
      return [a, b];
    };
    void (async () => {
      let tr = await trackFor(rec); let backup: string | null = null; let span = spanOf(tr);
      if (needWords && !span) {
        for (const R of backupOrder().filter((x) => x.key !== rec.reciter.key)) {
          const t2 = await trackFor({ ...rec, reciter: R }); const s2 = spanOf(t2);
          if (s2) { tr = t2; span = s2; backup = R.name; break; }
        }
      }
      if (cur.current.tok !== tok) return;
      setWho(backup); setNow(`${rec.surah}:${rec.ayah}`);
      if (!tr || !span) { end(); return; }
      const [startAt, endAt] = span;
      const words = tr.words;
      const a = player();
      a.onended = end; a.onerror = end;
      const go = () => {
        if (cur.current.tok !== tok) return;
        a.volume = 1;
        setPlaying(true);
        cur.current.t = window.setInterval(() => {
          const ms = a.currentTime * 1000;
          if (ms >= endAt) { end(); return; }
          a.volume = endAt - ms < 80 && endAt < tr.to ? Math.max(0, (endAt - ms) / 80) : 1;
          let w = -1; for (const x of words) if (ms >= x[1]!) w = x[0]! - 1;
          setActive(w);
        }, 50);
        a.play().catch(end);
      };
      a.src = tr.url;
      if (startAt > 0) { a.addEventListener("loadedmetadata", () => { if (cur.current.tok !== tok) return; a.currentTime = startAt / 1000; go(); }, { once: true }); a.load(); } else go();
    })().catch(end);
  }), [stop]);
  useEffect(() => stop, [stop]);
  return { active, playing, who, now, play, stop, say };
}

/* ---------------- the question in the user's language ----------------
   Fixed translations ({s} = surah name). Machine translation refused Qur'an-related text, so these are written out. */
const PROMPTS: Record<string, Record<string, string>> = {
  ar: { dwhen: "متى تقول هذا؟", dfill: "ما الكلمة الناقصة؟", dmatch: "صِل كل وقت بدعائه", apic: "أيّ صورة لهذه الكلمة؟", apicword: "أيّ كلمة لهذه الصورة؟", amatch: "صِل كل كلمة بصورتها", fmatch: "صِل كل مصطلح بمعناه", smatch: "صِل كل لقب بصاحبه", fmean: "ما معنى هذه الكلمة؟", syear: "{m}: في أي سنة بعد الهجرة؟", sorder: "أيّ هذه الأحداث وقع أولًا؟", agender: "مذكر أم مؤنث؟", aconj: "من الفاعل؟", aroot: "ما جذر هذه الكلمة؟", ameaning: "ما معنى هذه الكلمة؟", aword: "أيّ كلمة تعني «{m}»؟", atype: "اسم أم فعل أم حرف؟", aplural: "ما جمع هذه الكلمة؟", qsun: "هل تُقرأ اللام أم لا؟", qhear: "أي حرف تسمع؟", qname: "ما اسم هذا الحرف؟", qsound: "أيّها تسمع؟", qread: "كيف تقرؤها؟", qmark: "ما اسم هذه الحركة؟", hfinish: "أكمل الحديث", hnarr: "من راوي هذا الحديث؟", hsource: "من أخرج هذا الحديث؟", hteach: "ماذا يعلّمنا هذا الحديث؟", harrange: "رتّب كلمات الحديث", fill: "أكمل الكلمات الناقصة", surah: "خمّن السورة", finish: "أكمل الآية", next: "ما الآية التالية؟", prev: "ما الآية السابقة؟", number: "ما رقم هذه الآية في سورة {s}؟", begin: "بماذا تبدأ سورة {s}؟", end: "بماذا تنتهي سورة {s}؟", place: "هل سورة {s} مكية أم مدنية؟", mistake: "أين الخطأ؟", meaning: "ما معنى هذه الآية؟", arrange: "رتّب كلمات الآية", arrangeStart: "رتّب بداية الآية" },
  fr: { dwhen: "Quand dis-tu ceci ?", dfill: "Quel mot manque ?", dmatch: "Relie chaque moment à son invocation", apic: "Quelle image correspond à ce mot ?", apicword: "Quel mot correspond à cette image ?", amatch: "Relie chaque mot à son image", fmatch: "Relie chaque terme à son sens", smatch: "Relie chaque titre à la bonne personne", fmean: "Que signifie ce mot ?", syear: "{m} : en quelle année après l’Hégire ?", sorder: "Lequel de ces événements est arrivé en premier ?", agender: "Masculin ou féminin ?", aconj: "Qui l’a fait ?", aroot: "Quelle est la racine de ce mot ?", ameaning: "Que signifie ce mot ?", aword: "Quel mot signifie « {m} » ?", atype: "Nom, verbe ou particule ?", aplural: "Quel est le pluriel de ce mot ?", qsun: "Le lam se lit-il ou est-il muet ?", qhear: "Quelle lettre entends-tu ?", qname: "Quel est le nom de cette lettre ?", qsound: "Lequel entends-tu ?", qread: "Comment le lis-tu ?", qmark: "Quel est ce signe ?", hfinish: "Termine le hadith", hnarr: "Qui a rapporté ce hadith ?", hsource: "Quel recueil a rapporté ce hadith ?", hteach: "Qu’enseigne ce hadith ?", harrange: "Remets le hadith dans l’ordre", fill: "Complète les mots manquants", surah: "Devine la sourate", finish: "Termine le verset", next: "Quel verset vient ensuite ?", prev: "Quel verset vient avant ?", number: "Quel est le numéro de ce verset dans la sourate {s} ?", begin: "Comment commence la sourate {s} ?", end: "Comment se termine la sourate {s} ?", place: "La sourate {s} a-t-elle été révélée à La Mecque ou à Médine ?", mistake: "Trouve l’erreur", meaning: "Que signifie ce verset ?", arrange: "Remets les mots du verset dans l’ordre", arrangeStart: "Remets le début du verset dans l’ordre" },
  ur: { dwhen: "یہ کب پڑھا جاتا ہے؟", dfill: "کون سا لفظ غائب ہے؟", dmatch: "ہر موقع کو اس کی دعا سے ملائیں", apic: "اس لفظ کی تصویر کون سی ہے؟", apicword: "اس تصویر کا لفظ کون سا ہے؟", amatch: "ہر لفظ کو اس کی تصویر سے ملائیں", fmatch: "ہر اصطلاح کو اس کے معنی سے ملائیں", smatch: "ہر لقب کو صحیح شخص سے ملائیں", fmean: "اس لفظ کا مطلب کیا ہے؟", syear: "{m}: ہجرت کے کون سے سال میں؟", sorder: "ان میں سے پہلے کیا ہوا؟", agender: "مذکر یا مؤنث؟", aconj: "یہ کام کس نے کیا؟", aroot: "اس لفظ کا مادہ کیا ہے؟", ameaning: "اس لفظ کا مطلب کیا ہے؟", aword: "کون سا لفظ «{m}» کے معنی میں ہے؟", atype: "اسم، فعل یا حرف؟", aplural: "اس لفظ کی جمع کیا ہے؟", qsun: "کیا لام پڑھا جاتا ہے یا خاموش ہے؟", qhear: "آپ کون سا حرف سن رہے ہیں؟", qname: "اس حرف کا نام کیا ہے؟", qsound: "آپ کون سا سن رہے ہیں؟", qread: "اسے کیسے پڑھیں گے؟", qmark: "اس علامت کا نام کیا ہے؟", hfinish: "حدیث مکمل کریں", hnarr: "اس حدیث کے راوی کون ہیں؟", hsource: "یہ حدیث کس کتاب میں ہے؟", hteach: "یہ حدیث کیا سکھاتی ہے؟", harrange: "حدیث کے الفاظ ترتیب دیں", fill: "غائب الفاظ مکمل کریں", surah: "سورت پہچانیں", finish: "آیت مکمل کریں", next: "اگلی آیت کون سی ہے؟", prev: "پچھلی آیت کون سی ہے؟", number: "سورہ {s} میں یہ کون سی آیت ہے؟", begin: "سورہ {s} کیسے شروع ہوتی ہے؟", end: "سورہ {s} کیسے ختم ہوتی ہے؟", place: "کیا سورہ {s} مکہ میں نازل ہوئی یا مدینہ میں؟", mistake: "غلطی تلاش کریں", meaning: "اس آیت کا مطلب کیا ہے؟", arrange: "آیت کے الفاظ ترتیب دیں", arrangeStart: "آیت کے شروع کے الفاظ ترتیب دیں" },
  ha: { dwhen: "Yaushe ake faɗin wannan?", dfill: "Wace kalma ce ta ɓace?", dmatch: "Haɗa kowane lokaci da addu’arsa", apic: "Wane hoto ne wannan kalma?", apicword: "Wace kalma ce wannan hoto?", amatch: "Haɗa kowace kalma da hotonta", fmatch: "Haɗa kowace kalma da ma’anarta", smatch: "Haɗa kowane laƙabi da mai shi", fmean: "Mene ne ma’anar wannan kalma?", syear: "{m}: a wace shekara bayan Hijira?", sorder: "Wanne ne ya fara faruwa?", agender: "Namiji ne ko mace?", aconj: "Wane ne ya yi shi?", aroot: "Mene ne tushen wannan kalma?", ameaning: "Mene ne ma’anar wannan kalma?", aword: "Wace kalma ce ke nufin “{m}”?", atype: "Suna ne, aiki ne, ko harafi?", aplural: "Mene ne jam’in wannan kalma?", qsun: "Ana karanta lam ko ba a karanta ba?", qhear: "Wane harafi kake ji?", qname: "Mene ne sunan wannan harafi?", qsound: "Wanne kake ji?", qread: "Yaya ake karanta shi?", qmark: "Mene ne sunan wannan alama?", hfinish: "Cika hadisin", hnarr: "Wane ne ya ruwaito wannan hadisi?", hsource: "Wane littafi ne ya fitar da wannan hadisi?", hteach: "Me wannan hadisi yake koyarwa?", harrange: "Jera kalmomin hadisin", fill: "Cike kalmomin da suka ɓace", surah: "Gane surar", finish: "Cika ayar", next: "Wace aya ce ta biyo baya?", prev: "Wace aya ce ta gabace ta?", number: "Wannan aya ta nawa ce a Surat {s}?", begin: "Da me Surat {s} ke farawa?", end: "Da me Surat {s} ke ƙarewa?", place: "An saukar da Surat {s} a Makka ne ko a Madina?", mistake: "Nemo kuskuren", meaning: "Mene ne ma’anar wannan aya?", arrange: "Jera kalmomin ayar", arrangeStart: "Jera farkon ayar" },
  id: { dwhen: "Kapan kamu membaca ini?", dfill: "Kata mana yang hilang?", dmatch: "Pasangkan setiap waktu dengan doanya", apic: "Gambar mana untuk kata ini?", apicword: "Kata mana untuk gambar ini?", amatch: "Pasangkan setiap kata dengan gambarnya", fmatch: "Pasangkan setiap istilah dengan artinya", smatch: "Pasangkan setiap gelar dengan orangnya", fmean: "Apa arti kata ini?", syear: "{m}: pada tahun ke berapa setelah Hijrah?", sorder: "Mana yang terjadi lebih dulu?", agender: "Mudzakkar atau muannats?", aconj: "Siapa yang melakukannya?", aroot: "Apa akar kata ini?", ameaning: "Apa arti kata ini?", aword: "Kata mana yang berarti “{m}”?", atype: "Isim, fi’il, atau huruf?", aplural: "Apa bentuk jamak kata ini?", qsun: "Apakah lam dibaca atau tidak?", qhear: "Huruf apa yang kamu dengar?", qname: "Apa nama huruf ini?", qsound: "Mana yang kamu dengar?", qread: "Bagaimana membacanya?", qmark: "Apa nama tanda ini?", hfinish: "Lengkapi haditsnya", hnarr: "Siapa perawi hadits ini?", hsource: "Kitab mana yang meriwayatkan hadits ini?", hteach: "Apa pelajaran dari hadits ini?", harrange: "Susun kata-kata hadits ini", fill: "Lengkapi kata yang hilang", surah: "Tebak suratnya", finish: "Lengkapi ayatnya", next: "Ayat apa selanjutnya?", prev: "Ayat apa sebelumnya?", number: "Ini ayat ke berapa dalam Surah {s}?", begin: "Bagaimana Surah {s} dimulai?", end: "Bagaimana Surah {s} diakhiri?", place: "Apakah Surah {s} turun di Makkah atau Madinah?", mistake: "Temukan kesalahannya", meaning: "Apa arti ayat ini?", arrange: "Susun kata-kata ayat ini", arrangeStart: "Susun awal ayat ini" },
  tl: { dwhen: "Kailan mo ito sinasabi?", dfill: "Aling salita ang nawawala?", dmatch: "Itugma ang bawat oras sa duʿa nito", apic: "Aling larawan ang salitang ito?", apicword: "Aling salita ang larawang ito?", amatch: "Itugma ang bawat salita sa larawan nito", fmatch: "Itugma ang bawat termino sa kahulugan nito", smatch: "Itugma ang bawat titulo sa tamang tao", fmean: "Ano ang kahulugan ng salitang ito?", syear: "{m}: sa anong taon pagkatapos ng Hijrah?", sorder: "Alin ang unang nangyari?", agender: "Panlalaki o pambabae?", aconj: "Sino ang gumawa nito?", aroot: "Ano ang ugat ng salitang ito?", ameaning: "Ano ang kahulugan ng salitang ito?", aword: "Aling salita ang nangangahulugang “{m}”?", atype: "Pangngalan, pandiwa, o partikula?", aplural: "Ano ang maramihan ng salitang ito?", qsun: "Binabasa ba ang lam o tahimik?", qhear: "Anong titik ang naririnig mo?", qname: "Ano ang pangalan ng titik na ito?", qsound: "Alin ang naririnig mo?", qread: "Paano ito binabasa?", qmark: "Ano ang pangalan ng markang ito?", hfinish: "Tapusin ang hadith", hnarr: "Sino ang nagsalaysay ng hadith na ito?", hsource: "Aling aklat ang nagtala ng hadith na ito?", hteach: "Ano ang itinuturo ng hadith na ito?", harrange: "Ayusin ang hadith", fill: "Punan ang mga nawawalang salita", surah: "Hulaan ang surah", finish: "Tapusin ang ayah", next: "Ano ang susunod na ayah?", prev: "Ano ang naunang ayah?", number: "Pang-ilang ayah ito sa Surah {s}?", begin: "Paano nagsisimula ang Surah {s}?", end: "Paano nagtatapos ang Surah {s}?", place: "Ibinaba ba ang Surah {s} sa Makkah o sa Madinah?", mistake: "Hanapin ang mali", meaning: "Ano ang ibig sabihin ng ayah na ito?", arrange: "Ayusin ang mga salita ng ayah", arrangeStart: "Ayusin ang simula ng ayah" },
  yo: { dwhen: "Ìgbà wo lo máa sọ èyí?", dfill: "Ọ̀rọ̀ wo ló kù?", dmatch: "So àsìkò kọ̀ọ̀kan pọ̀ mọ́ àdúrà rẹ̀", apic: "Àwòrán wo ni ọ̀rọ̀ yìí?", apicword: "Ọ̀rọ̀ wo ni àwòrán yìí?", amatch: "So ọ̀rọ̀ kọ̀ọ̀kan pọ̀ mọ́ àwòrán rẹ̀", fmatch: "So àkọlé kọ̀ọ̀kan pọ̀ mọ́ ìtumọ̀ rẹ̀", smatch: "So orúkọ ìnagijẹ kọ̀ọ̀kan pọ̀ mọ́ ẹni tó ni í", fmean: "Kí ni ìtumọ̀ ọ̀rọ̀ yìí?", syear: "{m}: ọdún wo lẹ́yìn Hijrah?", sorder: "Èwo ló kọ́kọ́ ṣẹlẹ̀?", agender: "Akọ tàbí abo?", aconj: "Ta ló ṣe é?", aroot: "Kí ni gbòǹgbò ọ̀rọ̀ yìí?", ameaning: "Kí ni ìtumọ̀ ọ̀rọ̀ yìí?", aword: "Ọ̀rọ̀ wo ló túmọ̀ sí “{m}”?", atype: "Ọ̀rọ̀-orúkọ, ọ̀rọ̀-ìṣe, tàbí wúnrẹ̀n?", aplural: "Kí ni ọ̀pọ̀ ọ̀rọ̀ yìí?", qsun: "Ṣé a ń ka lam náà àbí kò dún?", qhear: "Lẹ́tà wo lò ń gbọ́?", qname: "Kí ni orúkọ lẹ́tà yìí?", qsound: "Èwo lò ń gbọ́?", qread: "Báwo lo ṣe ń kà á?", qmark: "Kí ni orúkọ àmì yìí?", hfinish: "Parí hadith náà", hnarr: "Ta ni ó gba hadith yìí wá?", hsource: "Ìwé wo ló gba hadith yìí sílẹ̀?", hteach: "Kí ni hadith yìí ń kọ́ wa?", harrange: "To hadith náà lẹ́sẹẹsẹ", fill: "Fi àwọn ọ̀rọ̀ tó kù kún un", surah: "Dá sùúrà náà mọ̀", finish: "Parí àyá náà", next: "Àyá wo ló tẹ̀lé e?", prev: "Àyá wo ló ṣáájú rẹ̀?", number: "Àyá mélòó ni èyí nínú Sùúrà {s}?", begin: "Báwo ni Sùúrà {s} ṣe bẹ̀rẹ̀?", end: "Báwo ni Sùúrà {s} ṣe parí?", place: "Ṣé ní Mẹ́kà tàbí ní Mẹ́dínà ni wọ́n ti sọ Sùúrà {s} kalẹ̀?", mistake: "Wá àṣìṣe náà", meaning: "Kí ni ìtumọ̀ àyá yìí?", arrange: "To àwọn ọ̀rọ̀ àyá náà lẹ́sẹẹsẹ", arrangeStart: "To ìbẹ̀rẹ̀ àyá náà lẹ́sẹẹsẹ" },
  ig: { dwhen: "Olee mgbe ị na-ekwu nke a?", dfill: "Kedu okwu na-efu?", dmatch: "Jikọọ oge ọ bụla na ekpere ya", apic: "Kedu foto bụ okwu a?", apicword: "Kedu okwu bụ foto a?", amatch: "Jikọọ okwu ọ bụla na foto ya", fmatch: "Jikọọ okwu ọ bụla na ihe ọ pụtara", smatch: "Jikọọ aha otuto ọ bụla na onye nwe ya", fmean: "Gịnị bụ ihe okwu a pụtara?", syear: "{m}: n’afọ ole mgbe Hijrah gasịrị?", sorder: "Kedu nke buru ụzọ mee?", agender: "Nwoke ka nwanyị?", aconj: "Onye mere ya?", aroot: "Gịnị bụ mgbọrọgwụ okwu a?", ameaning: "Gịnị bụ ihe okwu a pụtara?", aword: "Kedu okwu pụtara “{m}”?", atype: "Aha, ngwaa, ka mkpụrụokwu?", aplural: "Gịnị bụ ọtụtụ nke okwu a?", qsun: "A na-agụ lam ka ọ bụ na ọ dị jụụ?", qhear: "Mkpụrụedemede olee ka ị na-anụ?", qname: "Gịnị bụ aha mkpụrụedemede a?", qsound: "Kedu nke ị na-anụ?", qread: "Kedu ka ị ga-esi gụọ ya?", qmark: "Gịnị bụ aha akara a?", hfinish: "Mechaa hadith ahụ", hnarr: "Onye kọrọ hadith a?", hsource: "Akwụkwọ olee dekọrọ hadith a?", hteach: "Gịnị ka hadith a na-akụzi?", harrange: "Hazie hadith ahụ n’usoro", fill: "Dejupụta okwu ndị na-efu", surah: "Chọpụta surah ahụ", finish: "Mechaa ayah ahụ", next: "Kedu ayah na-esote?", prev: "Kedu ayah bu ụzọ?", number: "Ayah nke ole ka nke a bụ na Surah {s}?", begin: "Kedu ka Surah {s} si malite?", end: "Kedu ka Surah {s} si agwụ?", place: "E zitere Surah {s} na Makkah ka ọ bụ na Madinah?", mistake: "Chọta njehie ahụ", meaning: "Gịnị ka ayah a pụtara?", arrange: "Hazie okwu ayah ahụ n’usoro", arrangeStart: "Hazie mmalite ayah ahụ n’usoro" },
  bn: { dwhen: "এটি কখন পড়া হয়?", dfill: "কোন শব্দটি নেই?", dmatch: "প্রতিটি সময় তার দোয়ার সাথে মেলান", apic: "এই শব্দের ছবি কোনটি?", apicword: "এই ছবির শব্দ কোনটি?", amatch: "প্রতিটি শব্দ তার ছবির সাথে মেলান", fmatch: "প্রতিটি পরিভাষা তার অর্থের সাথে মেলান", smatch: "প্রতিটি উপাধি সঠিক ব্যক্তির সাথে মেলান", fmean: "এই শব্দের অর্থ কী?", syear: "{m}: হিজরতের কত সালে?", sorder: "এগুলোর মধ্যে কোনটি আগে ঘটেছিল?", agender: "পুংলিঙ্গ নাকি স্ত্রীলিঙ্গ?", aconj: "কে কাজটি করেছে?", aroot: "এই শব্দের মূল ধাতু কী?", ameaning: "এই শব্দের অর্থ কী?", aword: "কোন শব্দের অর্থ “{m}”?", atype: "ইসম, ফি’ল নাকি হরফ?", aplural: "এই শব্দের বহুবচন কী?", qsun: "লাম কি পড়া হয়, নাকি পড়া হয় না?", qhear: "কোন হরফ শুনছেন?", qname: "এই হরফের নাম কী?", qsound: "কোনটি শুনছেন?", qread: "এটি কীভাবে পড়বেন?", qmark: "এই চিহ্নের নাম কী?", hfinish: "হাদিসটি সম্পূর্ণ করুন", hnarr: "এই হাদিসের বর্ণনাকারী কে?", hsource: "কোন গ্রন্থে এই হাদিসটি বর্ণিত?", hteach: "এই হাদিস কী শিক্ষা দেয়?", harrange: "হাদিসের শব্দগুলো সাজান", fill: "হারানো শব্দগুলো পূরণ করুন", surah: "সূরাটি চিনুন", finish: "আয়াতটি সম্পূর্ণ করুন", next: "পরের আয়াত কোনটি?", prev: "আগের আয়াত কোনটি?", number: "সূরা {s}-এ এটি কত নম্বর আয়াত?", begin: "সূরা {s} কীভাবে শুরু হয়?", end: "সূরা {s} কীভাবে শেষ হয়?", place: "সূরা {s} কি মক্কায় নাকি মদিনায় নাযিল হয়েছে?", mistake: "ভুলটি খুঁজুন", meaning: "এই আয়াতের অর্থ কী?", arrange: "আয়াতের শব্দগুলো সাজান", arrangeStart: "আয়াতের শুরুটা সাজান" },
  ms: { dwhen: "Bilakah anda membaca ini?", dfill: "Perkataan manakah yang hilang?", dmatch: "Padankan setiap waktu dengan doanya", apic: "Gambar manakah untuk perkataan ini?", apicword: "Perkataan manakah untuk gambar ini?", amatch: "Padankan setiap perkataan dengan gambarnya", fmatch: "Padankan setiap istilah dengan maksudnya", smatch: "Padankan setiap gelaran dengan orangnya", fmean: "Apakah maksud perkataan ini?", syear: "{m}: pada tahun ke berapa selepas Hijrah?", sorder: "Yang manakah berlaku dahulu?", agender: "Muzakkar atau muannas?", aconj: "Siapakah yang melakukannya?", aroot: "Apakah akar perkataan ini?", ameaning: "Apakah maksud perkataan ini?", aword: "Perkataan manakah yang bermaksud “{m}”?", atype: "Isim, fi’il atau huruf?", aplural: "Apakah bentuk jamak perkataan ini?", qsun: "Adakah lam dibaca atau tidak?", qhear: "Huruf apakah yang anda dengar?", qname: "Apakah nama huruf ini?", qsound: "Yang manakah anda dengar?", qread: "Bagaimanakah membacanya?", qmark: "Apakah nama tanda ini?", hfinish: "Lengkapkan hadis ini", hnarr: "Siapakah perawi hadis ini?", hsource: "Kitab manakah yang meriwayatkan hadis ini?", hteach: "Apakah pengajaran hadis ini?", harrange: "Susun perkataan hadis ini", fill: "Lengkapkan perkataan yang hilang", surah: "Teka surahnya", finish: "Lengkapkan ayat ini", next: "Apakah ayat seterusnya?", prev: "Apakah ayat sebelumnya?", number: "Ini ayat ke berapa dalam Surah {s}?", begin: "Bagaimanakah Surah {s} bermula?", end: "Bagaimanakah Surah {s} berakhir?", place: "Adakah Surah {s} diturunkan di Makkah atau Madinah?", mistake: "Cari kesilapannya", meaning: "Apakah maksud ayat ini?", arrange: "Susun perkataan ayat ini", arrangeStart: "Susun permulaan ayat ini" },
};
function promptFor(q: Q, lang: string): string {
  if (q.pt) return q.pt[lang] ?? q.prompt; // a question written out in every language (Seerah)
  const t = lang === "en" ? undefined : PROMPTS[lang]?.[q.pk];
  if (!t) return q.prompt;
  // plain spelling for the title (the Qur'anic marks don't show well outside the Qur'an font)
  const name = q.ps ? (lang === "ar" || lang === "ur" ? q.ps.arabic.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").replace(/ٱ/g, "ا") : q.ps.name) : "";
  return t.replace("{s}", name).replace("{m}", (q.pm?.[lang] ?? q.pm?.en ?? ""));
}
const QT: Record<string, Partial<Record<string, string>>> = {
  "Juz {n}": {ar: "الجزء {n}", fr: "Juz {n}", ur: "پارہ {n}", ha: "Juz’i {n}", id: "Juz {n}", tl: "Juz {n}", yo: "Juz {n}", ig: "Juz {n}", bn: "পারা {n}", ms: "Juzuk {n}"},
  "{n} juz": {ar: "{n} أجزاء", fr: "{n} juz", ur: "{n} پارے", ha: "Juz’i {n}", id: "{n} juz", tl: "{n} juz", yo: "Juz {n}", ig: "Juz {n}", bn: "{n} পারা", ms: "{n} juzuk"},
  "Done": {ar: "تم", fr: "OK", ur: "ہو گیا", ha: "Shi ke nan", id: "Selesai", tl: "Tapos", yo: "Ó ti parí", ig: "Emechaala", bn: "হয়ে গেছে", ms: "Selesai"},
  "Tajweed & Qur’anic spelling": {ar: "التجويد والرسم القرآني", fr: "Tajwid et écriture du Coran", ur: "تجوید اور قرآنی رسم", ha: "Tajwidi da rubutun Alƙur’ani", id: "Tajwid dan rasm Al-Qur’an", tl: "Tajweed at baybay ng Qur’an", yo: "Tajwīd àti àkọsílẹ̀ Kùránì", ig: "Tajwīd na ndepụta Kọran", bn: "তাজবীদ ও কুরআনের বানান", ms: "Tajwid dan rasm Al-Quran"},
  "Sun or moon letter?": {ar: "شمسية أم قمرية؟", fr: "Lettre solaire ou lunaire ?", ur: "شمسی یا قمری حرف؟", ha: "Harafin rana ko na wata?", id: "Huruf syamsiah atau qamariah?", tl: "Titik ng araw o ng buwan?", yo: "Lẹ́tà oòrùn tàbí ti òṣùpá?", ig: "Mkpụrụedemede anyanwụ ka ọnwa?", bn: "শামসি না কামারি হরফ?", ms: "Huruf syamsiah atau qamariah?"},
  "After ٱل: is the lam read or silent?": {ar: "بعد «ال»: هل تُقرأ اللام أم لا؟", fr: "Après ٱل : le lam se lit-il ou est-il muet ?", ur: "ٱل کے بعد: کیا لام پڑھا جاتا ہے یا خاموش ہے؟", ha: "Bayan ٱل: ana karanta lam ko a’a?", id: "Setelah ٱل: lam dibaca atau tidak?", tl: "Pagkatapos ng ٱل: binabasa ba ang lam o tahimik?", yo: "Lẹ́yìn ٱل: ṣé a ń ka lam àbí kò dún?", ig: "Mgbe ٱل gasịrị: a na-agụ lam ka ọ dị jụụ?", bn: "ٱل-এর পরে: লাম কি পড়া হয়, নাকি হয় না?", ms: "Selepas ٱل: adakah lam dibaca atau tidak?"},
  "Is the lam read or silent?": {ar: "هل تُقرأ اللام أم لا؟", fr: "Le lam se lit-il ou est-il muet ?", ur: "کیا لام پڑھا جاتا ہے یا خاموش ہے؟", ha: "Ana karanta lam ko ba a karanta ba?", id: "Apakah lam dibaca atau tidak?", tl: "Binabasa ba ang lam o tahimik?", yo: "Ṣé a ń ka lam náà àbí kò dún?", ig: "A na-agụ lam ka ọ bụ na ọ dị jụụ?", bn: "লাম কি পড়া হয়, নাকি পড়া হয় না?", ms: "Adakah lam dibaca atau tidak?"},
  "Lam is read": {ar: "اللام تُقرأ", fr: "Le lam se lit", ur: "لام پڑھا جاتا ہے", ha: "Ana karanta lam", id: "Lam dibaca", tl: "Binabasa ang lam", yo: "A ń ka lam", ig: "A na-agụ lam", bn: "লাম পড়া হয়", ms: "Lam dibaca"},
  "Lam is silent": {ar: "اللام لا تُقرأ", fr: "Le lam est muet", ur: "لام خاموش ہے", ha: "Ba a karanta lam", id: "Lam tidak dibaca", tl: "Tahimik ang lam", yo: "Lam kò dún", ig: "Lam dị jụụ", bn: "লাম পড়া হয় না", ms: "Lam tidak dibaca"},
  "Words of the Qur’an": {ar: "كلمات القرآن", fr: "Les mots du Coran", ur: "قرآن کے الفاظ", ha: "Kalmomin Alƙur’ani", id: "Kosakata Al-Qur’an", tl: "Mga salita ng Qur’an", yo: "Àwọn ọ̀rọ̀ Kùránì", ig: "Okwu ndị dị na Kọran", bn: "কুরআনের শব্দ", ms: "Perkataan Al-Quran"},
  "What does it mean?": {ar: "ما معناها؟", fr: "Que signifie-t-il ?", ur: "اس کا مطلب کیا ہے؟", ha: "Me yake nufi?", id: "Apa artinya?", tl: "Ano ang kahulugan?", yo: "Kí ni ìtumọ̀ rẹ̀?", ig: "Gịnị ka ọ pụtara?", bn: "এর অর্থ কী?", ms: "Apakah maksudnya?"},
  "See an Arabic word, pick its meaning.": {ar: "اقرأ الكلمة واختر معناها.", fr: "Lis le mot arabe, choisis son sens.", ur: "عربی لفظ دیکھیں، اس کا مطلب چنیں۔", ha: "Duba kalmar Larabci, zaɓi ma’anarta.", id: "Lihat kata Arab, pilih artinya.", tl: "Tingnan ang salitang Arabe, piliin ang kahulugan.", yo: "Wo ọ̀rọ̀ Lárúbáwá, yan ìtumọ̀ rẹ̀.", ig: "Lee okwu Arabik, họrọ ihe ọ pụtara.", bn: "আরবি শব্দ দেখে অর্থ বেছে নিন।", ms: "Lihat perkataan Arab, pilih maksudnya."},
  "Find the word": {ar: "ابحث عن الكلمة", fr: "Trouve le mot", ur: "لفظ تلاش کریں", ha: "Nemo kalmar", id: "Temukan katanya", tl: "Hanapin ang salita", yo: "Wá ọ̀rọ̀ náà", ig: "Chọta okwu ahụ", bn: "শব্দটি খুঁজুন", ms: "Cari perkataannya"},
  "Read the meaning, pick the Arabic word.": {ar: "اقرأ المعنى واختر الكلمة.", fr: "Lis le sens, choisis le mot arabe.", ur: "مطلب پڑھیں، عربی لفظ چنیں۔", ha: "Karanta ma’anar, zaɓi kalmar Larabci.", id: "Baca artinya, pilih kata Arabnya.", tl: "Basahin ang kahulugan, piliin ang salitang Arabe.", yo: "Ka ìtumọ̀ náà, yan ọ̀rọ̀ Lárúbáwá.", ig: "Gụọ ihe ọ pụtara, họrọ okwu Arabik.", bn: "অর্থ পড়ে আরবি শব্দ বেছে নিন।", ms: "Baca maksudnya, pilih perkataan Arab."},
  "Noun, verb or particle?": {ar: "اسم أم فعل أم حرف؟", fr: "Nom, verbe ou particule ?", ur: "اسم، فعل یا حرف؟", ha: "Suna ne, aiki ne, ko harafi?", id: "Isim, fi’il, atau huruf?", tl: "Pangngalan, pandiwa, o partikula?", yo: "Ọ̀rọ̀-orúkọ, ọ̀rọ̀-ìṣe, tàbí wúnrẹ̀n?", ig: "Aha, ngwaa, ka mkpụrụokwu?", bn: "ইসম, ফি’ল নাকি হরফ?", ms: "Isim, fi’il atau huruf?"},
  "Ism, fiʿl or ḥarf?": {ar: "اسم أم فعل أم حرف؟", fr: "Ism, fiʿl ou ḥarf ?", ur: "اسم، فعل یا حرف؟", ha: "Ism, fiʿl ko ḥarf?", id: "Isim, fiʿil atau ḥarf?", tl: "Ism, fiʿl o ḥarf?", yo: "Ism, fiʿl tàbí ḥarf?", ig: "Ism, fiʿl ka ḥarf?", bn: "ইসম, ফি’ল নাকি হরফ?", ms: "Isim, fiʿil atau ḥarf?"},
  "What is the plural?": {ar: "ما الجمع؟", fr: "Quel est le pluriel ?", ur: "جمع کیا ہے؟", ha: "Mene ne jam’i?", id: "Apa bentuk jamaknya?", tl: "Ano ang maramihan?", yo: "Kí ni ọ̀pọ̀ rẹ̀?", ig: "Gịnị bụ ọtụtụ ya?", bn: "বহুবচন কী?", ms: "Apakah bentuk jamaknya?"},
  "Pick the plural of the word.": {ar: "اختر جمع الكلمة.", fr: "Choisis le pluriel du mot.", ur: "لفظ کی جمع چنیں۔", ha: "Zaɓi jam’in kalmar.", id: "Pilih bentuk jamak kata itu.", tl: "Piliin ang maramihan ng salita.", yo: "Yan ọ̀pọ̀ ọ̀rọ̀ náà.", ig: "Họrọ ọtụtụ nke okwu ahụ.", bn: "শব্দটির বহুবচন বেছে নিন।", ms: "Pilih bentuk jamak perkataan itu."},
  "Noun (ism)": {ar: "اسم", fr: "Nom (ism)", ur: "اسم", ha: "Suna (ism)", id: "Kata benda (isim)", tl: "Pangngalan (ism)", yo: "Ọ̀rọ̀-orúkọ (ism)", ig: "Aha (ism)", bn: "বিশেষ্য (ইসম)", ms: "Kata nama (isim)"},
  "Verb (fiʿl)": {ar: "فعل", fr: "Verbe (fiʿl)", ur: "فعل", ha: "Aiki (fiʿl)", id: "Kata kerja (fiʿil)", tl: "Pandiwa (fiʿl)", yo: "Ọ̀rọ̀-ìṣe (fiʿl)", ig: "Ngwaa (fiʿl)", bn: "ক্রিয়া (ফি’ল)", ms: "Kata kerja (fiʿil)"},
  "Particle (ḥarf)": {ar: "حرف", fr: "Particule (ḥarf)", ur: "حرف", ha: "Harafi (ḥarf)", id: "Partikel (ḥarf)", tl: "Partikula (ḥarf)", yo: "Wúnrẹ̀n (ḥarf)", ig: "Mkpụrụokwu (ḥarf)", bn: "অব্যয় (হরফ)", ms: "Partikel (ḥarf)"},
  "Masculine or feminine?": {ar: "مذكر أم مؤنث؟", fr: "Masculin ou féminin ?", ur: "مذکر یا مؤنث؟", ha: "Namiji ne ko mace?", id: "Mudzakkar atau muannats?", tl: "Panlalaki o pambabae?", yo: "Akọ tàbí abo?", ig: "Nwoke ka nwanyị?", bn: "পুংলিঙ্গ নাকি স্ত্রীলিঙ্গ?", ms: "Muzakkar atau muannas?"},
  "Who did it?": {ar: "من الفاعل؟", fr: "Qui l’a fait ?", ur: "یہ کام کس نے کیا؟", ha: "Wane ne ya yi shi?", id: "Siapa yang melakukannya?", tl: "Sino ang gumawa nito?", yo: "Ta ló ṣe é?", ig: "Onye mere ya?", bn: "কে কাজটি করেছে?", ms: "Siapakah yang melakukannya?"},
  "Find the root": {ar: "ابحث عن الجذر", fr: "Trouve la racine", ur: "مادہ تلاش کریں", ha: "Nemo tushen", id: "Temukan akar katanya", tl: "Hanapin ang ugat", yo: "Wá gbòǹgbò rẹ̀", ig: "Chọta mgbọrọgwụ", bn: "মূল ধাতু খুঁজুন", ms: "Cari akar katanya"},
  "Mudhakkar or muʾannath?": {ar: "مذكّر أم مؤنّث؟", fr: "Mudhakkar ou muʾannath ?", ur: "مذکر یا مؤنث؟", ha: "Mudhakkar ko muʾannath?", id: "Mudzakkar atau muannats?", tl: "Mudhakkar o muʾannath?", yo: "Mudhakkar tàbí muʾannath?", ig: "Mudhakkar ka muʾannath?", bn: "মুযাক্কার নাকি মুআন্নাস?", ms: "Muzakkar atau muannas?"},
  "He wrote, she wrote, they wrote…?": {ar: "كَتَبَ، كَتَبَتْ، كَتَبُوا…؟", fr: "Il a écrit, elle a écrit, ils ont écrit… ?", ur: "اس نے لکھا، اُس (عورت) نے لکھا، انہوں نے لکھا…؟", ha: "Ya rubuta, ta rubuta, sun rubuta…?", id: "Dia menulis, mereka menulis…?", tl: "Sumulat siya, sumulat sila…?", yo: "Ó kọ, wọ́n kọ…?", ig: "O dere, ha dere…?", bn: "সে লিখল, তারা লিখল…?", ms: "Dia menulis, mereka menulis…?"},
  "The three root letters, like ك ت ب.": {ar: "الحروف الثلاثة الأصلية، مثل ك ت ب.", fr: "Les trois lettres de la racine, comme ك ت ب.", ur: "تین بنیادی حروف، جیسے ك ت ب۔", ha: "Haruffa uku na tushe, kamar ك ت ب.", id: "Tiga huruf akar, seperti ك ت ب.", tl: "Ang tatlong titik ng ugat, gaya ng ك ت ب.", yo: "Lẹ́tà mẹ́ta gbòǹgbò, bíi ك ت ب.", ig: "Mkpụrụedemede atọ nke mgbọrọgwụ, dịka ك ت ب.", bn: "মূলের তিনটি হরফ, যেমন ك ت ب।", ms: "Tiga huruf akar, seperti ك ت ب."},
  "What is the root of this word?": {ar: "ما جذر هذه الكلمة؟", fr: "Quelle est la racine de ce mot ?", ur: "اس لفظ کا مادہ کیا ہے؟", ha: "Mene ne tushen wannan kalma?", id: "Apa akar kata ini?", tl: "Ano ang ugat ng salitang ito?", yo: "Kí ni gbòǹgbò ọ̀rọ̀ yìí?", ig: "Gịnị bụ mgbọrọgwụ okwu a?", bn: "এই শব্দের মূল ধাতু কী?", ms: "Apakah akar perkataan ini?"},
  "Masculine (mudhakkar)": {ar: "مذكر", fr: "Masculin (mudhakkar)", ur: "مذکر", ha: "Namiji (mudhakkar)", id: "Maskulin (mudzakkar)", tl: "Panlalaki (mudhakkar)", yo: "Akọ (mudhakkar)", ig: "Nwoke (mudhakkar)", bn: "পুংলিঙ্গ (মুযাক্কার)", ms: "Maskulin (muzakkar)"},
  "Feminine (muʾannath)": {ar: "مؤنث", fr: "Féminin (muʾannath)", ur: "مؤنث", ha: "Mace (muʾannath)", id: "Feminin (muannats)", tl: "Pambabae (muʾannath)", yo: "Abo (muʾannath)", ig: "Nwanyị (muʾannath)", bn: "স্ত্রীলিঙ্গ (মুআন্নাস)", ms: "Feminin (muannas)"},
  "he": {ar: "هو", fr: "il", ur: "وہ (مرد)", ha: "shi", id: "dia (laki-laki)", tl: "siya (lalaki)", yo: "òun (ọkùnrin)", ig: "ya (nwoke)", bn: "সে (পুরুষ)", ms: "dia (lelaki)"},
  "she": {ar: "هي", fr: "elle", ur: "وہ (عورت)", ha: "ita", id: "dia (perempuan)", tl: "siya (babae)", yo: "òun (obìnrin)", ig: "ya (nwanyị)", bn: "সে (নারী)", ms: "dia (perempuan)"},
  "they": {ar: "هم", fr: "ils", ur: "وہ سب", ha: "su", id: "mereka", tl: "sila", yo: "àwọn", ig: "ha", bn: "তারা", ms: "mereka"},
  "I": {ar: "أنا", fr: "je", ur: "میں", ha: "ni", id: "saya", tl: "ako", yo: "èmi", ig: "m", bn: "আমি", ms: "saya"},
  "you": {ar: "أنتَ", fr: "tu", ur: "تم", ha: "kai", id: "kamu", tl: "ikaw", yo: "ìwọ", ig: "gị", bn: "তুমি", ms: "kamu"},
  "we": {ar: "نحن", fr: "nous", ur: "ہم", ha: "mu", id: "kami", tl: "kami", yo: "àwa", ig: "anyị", bn: "আমরা", ms: "kami"},
  "The life of the Prophet ﷺ": {ar: "سيرة النبي ﷺ", fr: "La vie du Prophète ﷺ", ur: "نبی ﷺ کی سیرت", ha: "Rayuwar Annabi ﷺ", id: "Kehidupan Nabi ﷺ", tl: "Ang buhay ng Propeta ﷺ", yo: "Ìgbésí ayé Ànábì ﷺ", ig: "Ndụ Onye amụma ﷺ", bn: "নবীজির ﷺ জীবনী", ms: "Kehidupan Nabi ﷺ"},
  "Who was it?": {ar: "من هو؟", fr: "Qui était-ce ?", ur: "وہ کون تھے؟", ha: "Wane ne?", id: "Siapakah dia?", tl: "Sino iyon?", yo: "Ta ni?", ig: "Onye ka ọ bụ?", bn: "তিনি কে ছিলেন?", ms: "Siapakah dia?"},
  "His family and Companions.": {ar: "أهله وأصحابه.", fr: "Sa famille et ses Compagnons.", ur: "ان کے اہلِ خانہ اور صحابہ۔", ha: "Iyalinsa da Sahabbansa.", id: "Keluarga dan para sahabatnya.", tl: "Ang kanyang pamilya at mga Sahabah.", yo: "Ìdílé rẹ̀ àti àwọn Sàábé.", ig: "Ezinụlọ ya na ndị Sahaba.", bn: "তাঁর পরিবার ও সাহাবিগণ।", ms: "Keluarga dan para sahabat baginda."},
  "Where did it happen?": {ar: "أين حدث ذلك؟", fr: "Où cela s’est-il passé ?", ur: "یہ کہاں ہوا؟", ha: "A ina ya faru?", id: "Di mana itu terjadi?", tl: "Saan ito nangyari?", yo: "Níbo ló ti ṣẹlẹ̀?", ig: "Ebee ka ọ mere?", bn: "এটি কোথায় ঘটেছিল?", ms: "Di manakah ia berlaku?"},
  "Makkah, Madinah, Hira, Badr…": {ar: "مكة، المدينة، حراء، بدر…", fr: "La Mecque, Médine, Hira, Badr…", ur: "مکہ، مدینہ، حرا، بدر…", ha: "Makka, Madina, Hira, Badar…", id: "Makkah, Madinah, Hira, Badar…", tl: "Makkah, Madinah, Hira, Badr…", yo: "Makkah, Madinah, Hira, Badr…", ig: "Makkah, Madinah, Hira, Badr…", bn: "মক্কা, মদিনা, হেরা, বদর…", ms: "Makkah, Madinah, Hira, Badar…"},
  "Which came first?": {ar: "أيّها كان أولًا؟", fr: "Lequel est arrivé en premier ?", ur: "پہلے کیا ہوا؟", ha: "Wanne ya fara?", id: "Mana yang lebih dulu?", tl: "Alin ang nauna?", yo: "Èwo ló kọ́kọ́ ṣẹlẹ̀?", ig: "Kedu nke bu ụzọ?", bn: "কোনটি আগে?", ms: "Yang manakah dahulu?"},
  "Put the events of his life in order.": {ar: "رتّب أحداث سيرته.", fr: "Remets les événements de sa vie dans l’ordre.", ur: "ان کی زندگی کے واقعات ترتیب دیں۔", ha: "Jera abubuwan da suka faru a rayuwarsa.", id: "Urutkan peristiwa dalam hidupnya.", tl: "Ayusin ang mga pangyayari sa kanyang buhay.", yo: "To àwọn ìṣẹ̀lẹ̀ ayé rẹ̀ lẹ́sẹẹsẹ.", ig: "Hazie ihe ndị mere na ndụ ya n’usoro.", bn: "তাঁর জীবনের ঘটনাগুলো ক্রমানুসারে সাজান।", ms: "Susun peristiwa dalam hidup baginda."},
  "Which year after the Hijrah?": {ar: "في أي سنة بعد الهجرة؟", fr: "Quelle année après l’Hégire ?", ur: "ہجرت کے کون سے سال؟", ha: "Wace shekara bayan Hijira?", id: "Tahun ke berapa setelah Hijrah?", tl: "Anong taon pagkatapos ng Hijrah?", yo: "Ọdún wo lẹ́yìn Hijrah?", ig: "Afọ ole mgbe Hijrah gasịrị?", bn: "হিজরতের কত সালে?", ms: "Tahun ke berapa selepas Hijrah?"},
  "Badr, Uhud, the Conquest of Makkah…": {ar: "بدر، أحد، فتح مكة…", fr: "Badr, Uhud, la conquête de La Mecque…", ur: "بدر، احد، فتحِ مکہ…", ha: "Badar, Uhudu, Cin Makka…", id: "Badar, Uhud, Fathu Makkah…", tl: "Badr, Uhud, ang Pagsakop sa Makkah…", yo: "Badr, Uhud, Ìṣẹ́gun Makkah…", ig: "Badr, Uhud, Mmeri Makkah…", bn: "বদর, উহুদ, মক্কা বিজয়…", ms: "Badar, Uhud, Pembukaan Kota Makkah…"},
  "How many?": {ar: "كم؟", fr: "Combien ?", ur: "کتنے؟", ha: "Nawa?", id: "Berapa?", tl: "Ilan?", yo: "Mélòó?", ig: "Ole?", bn: "কত?", ms: "Berapa?"},
  "Ages, years and numbers from the Seerah.": {ar: "أعمار وسنوات وأعداد من السيرة.", fr: "Âges, années et nombres de la Sîra.", ur: "سیرت سے عمریں، سال اور تعداد۔", ha: "Shekaru da adadi daga Sira.", id: "Usia, tahun, dan angka dari Sirah.", tl: "Mga edad, taon at bilang mula sa Seerah.", yo: "Ọjọ́ orí, ọdún àti iye láti inú Seerah.", ig: "Afọ na ọnụọgụ sitere na Seerah.", bn: "সীরাত থেকে বয়স, বছর ও সংখ্যা।", ms: "Umur, tahun dan angka daripada Sirah."},
  "Seerah": {ar: "السيرة", fr: "Sîra", ur: "سیرت", ha: "Sira", id: "Sirah", tl: "Seerah", yo: "Seerah", ig: "Seerah", bn: "সীরাত", ms: "Sirah"},
  "Arabiyyah": {ar: "العربية", fr: "Langue arabe", ur: "عربی", ha: "Larabci", id: "Bahasa Arab", tl: "Arabe", yo: "Lárúbáwá", ig: "Arabik", bn: "আরবি", ms: "Bahasa Arab"},
  "True": {ar: "صحيح", fr: "Vrai", ur: "درست", ha: "Gaskiya", id: "Benar", tl: "Tama", yo: "Òótọ́", ig: "Eziokwu", bn: "সত্য", ms: "Betul"},
  "False": {ar: "خطأ", fr: "Faux", ur: "غلط", ha: "Ƙarya", id: "Salah", tl: "Mali", yo: "Irọ́", ig: "Ụgha", bn: "মিথ্যা", ms: "Salah"},
  "True or false?": {ar: "صح أم خطأ؟", fr: "Vrai ou faux ?", ur: "درست یا غلط؟", ha: "Gaskiya ko ƙarya?", id: "Benar atau salah?", tl: "Tama o mali?", yo: "Òótọ́ tàbí irọ́?", ig: "Eziokwu ka ụgha?", bn: "সত্য নাকি মিথ্যা?", ms: "Betul atau salah?"},
  "Did Badr come before Uhud?": {ar: "هل كانت بدر قبل أحد؟", fr: "Badr a-t-elle eu lieu avant Uhud ?", ur: "کیا بدر احد سے پہلے ہوا؟", ha: "Badar ya riga Uhudu?", id: "Apakah Badar sebelum Uhud?", tl: "Nauna ba ang Badr sa Uhud?", yo: "Ṣé Badr ṣáájú Uhud?", ig: "Badr ọ bu ụzọ tupu Uhud?", bn: "বদর কি উহুদের আগে?", ms: "Adakah Badar sebelum Uhud?"},
  "Fiqh": {ar: "الفقه", fr: "Fiqh", ur: "فقہ", ha: "Fiƙihu", id: "Fikih", tl: "Fiqh", yo: "Fiqh", ig: "Fiqh", bn: "ফিকহ", ms: "Fiqah"},
  "Rulings the four madhhabs agree on": {ar: "أحكام اتفقت عليها المذاهب الأربعة", fr: "Règles sur lesquelles les quatre écoles s’accordent", ur: "وہ احکام جن پر چاروں مذاہب متفق ہیں", ha: "Hukunce-hukuncen da mazhabobi huɗu suka yarda da su", id: "Hukum yang disepakati empat mazhab", tl: "Mga hatol na pinagkakasunduan ng apat na madhhab", yo: "Àwọn ìdájọ́ tí madhhab mẹ́rẹ̀ẹ̀rin fohùn ṣọ̀kan lé", ig: "Iwu ndị madhhab anọ kwekọrịtara na ha", bn: "চার মাযহাব একমত এমন বিধান", ms: "Hukum yang disepakati empat mazhab"},
  "What is it called?": {ar: "ما اسمه؟", fr: "Comment cela s’appelle-t-il ?", ur: "اسے کیا کہتے ہیں؟", ha: "Me ake kira shi?", id: "Apa namanya?", tl: "Ano ang tawag dito?", yo: "Kí ni wọ́n ń pè é?", ig: "Gịnị ka a na-akpọ ya?", bn: "একে কী বলে?", ms: "Apakah namanya?"},
  "Wudu’, tayammum, i‘tikaf, nisab…": {ar: "الوضوء، التيمم، الاعتكاف، النصاب…", fr: "Wudu’, tayammum, i‘tikaf, nisab…", ur: "وضو، تیمم، اعتکاف، نصاب…", ha: "Alwala, taimama, i’tikafi, nisabi…", id: "Wudhu, tayamum, iktikaf, nisab…", tl: "Wudu’, tayammum, i‘tikaf, nisab…", yo: "Wudu’, tayammum, i‘tikaf, nisab…", ig: "Wudu’, tayammum, i‘tikaf, nisab…", bn: "অজু, তায়াম্মুম, ইতিকাফ, নিসাব…", ms: "Wuduk, tayamum, iktikaf, nisab…"},
  "See the word, pick its meaning.": {ar: "اقرأ الكلمة واختر معناها.", fr: "Lis le mot, choisis son sens.", ur: "لفظ دیکھیں، اس کا مطلب چنیں۔", ha: "Duba kalmar, zaɓi ma’anarta.", id: "Lihat katanya, pilih artinya.", tl: "Tingnan ang salita, piliin ang kahulugan.", yo: "Wo ọ̀rọ̀ náà, yan ìtumọ̀ rẹ̀.", ig: "Lee okwu ahụ, họrọ ihe ọ pụtara.", bn: "শব্দটি দেখে অর্থ বেছে নিন।", ms: "Lihat perkataan itu, pilih maksudnya."},
  "Rak‘ahs, takbirs, rounds of tawaf, zakat…": {ar: "الركعات، التكبيرات، أشواط الطواف، الزكاة…", fr: "Rak‘as, takbirs, tours du tawaf, zakat…", ur: "رکعتیں، تکبیریں، طواف کے چکر، زکوٰۃ…", ha: "Raka’o’i, kabbarori, zagayen ɗawafi, zakka…", id: "Rakaat, takbir, putaran tawaf, zakat…", tl: "Rak‘ah, takbir, ikot ng tawaf, zakat…", yo: "Rakah, tàkbír, yíyípo tawaf, zakat…", ig: "Rak‘ah, takbir, ịgagharị tawaf, zakat…", bn: "রাকাত, তাকবির, তাওয়াফের চক্কর, যাকাত…", ms: "Rakaat, takbir, pusingan tawaf, zakat…"},
  "Does it break it?": {ar: "هل ينقضه؟", fr: "Est-ce que cela l’annule ?", ur: "کیا اس سے ٹوٹ جاتا ہے؟", ha: "Shin yana warware shi?", id: "Apakah itu membatalkan?", tl: "Nasisira ba ito?", yo: "Ṣé ó ń bà á jẹ́?", ig: "Ọ̀ na-emebi ya?", bn: "এতে কি ভেঙে যায়?", ms: "Adakah ia membatalkan?"},
  "Wudu’, the fast and the prayer.": {ar: "الوضوء والصوم والصلاة.", fr: "Les ablutions, le jeûne et la prière.", ur: "وضو، روزہ اور نماز۔", ha: "Alwala, azumi da sallah.", id: "Wudhu, puasa, dan shalat.", tl: "Wudu’, ayuno at dasal.", yo: "Àlùwàlá, ààwẹ̀ àti ìrun.", ig: "Wudu’, ibu ọnụ na ekpere.", bn: "অজু, রোজা ও নামাজ।", ms: "Wuduk, puasa dan solat."},
  "Yes": {ar: "نعم", fr: "Oui", ur: "ہاں", ha: "Ee", id: "Ya", tl: "Oo", yo: "Bẹ́ẹ̀ ni", ig: "Ee", bn: "হ্যাঁ", ms: "Ya"},
  "No": {ar: "لا", fr: "Non", ur: "نہیں", ha: "A’a", id: "Tidak", tl: "Hindi", yo: "Rárá", ig: "Mba", bn: "না", ms: "Tidak"},
  "Arabiyyah quiz": {ar: "مسابقة العربية", fr: "Quiz d’arabe", ur: "عربی کوئز", ha: "Gasar Larabci", id: "Kuis Bahasa Arab", tl: "Pagsusulit sa Arabe", yo: "Ìdánwò Lárúbáwá", ig: "Ajụjụ Arabik", bn: "আরবি কুইজ", ms: "Kuiz Bahasa Arab"},
  "Seerah quiz": {ar: "مسابقة السيرة", fr: "Quiz de Sîra", ur: "سیرت کوئز", ha: "Gasar Sira", id: "Kuis Sirah", tl: "Pagsusulit sa Seerah", yo: "Ìdánwò Seerah", ig: "Ajụjụ Seerah", bn: "সীরাত কুইজ", ms: "Kuiz Sirah"},
  "Fiqh quiz": {ar: "مسابقة الفقه", fr: "Quiz de fiqh", ur: "فقہ کوئز", ha: "Gasar Fiƙihu", id: "Kuis Fikih", tl: "Pagsusulit sa Fiqh", yo: "Ìdánwò Fiqh", ig: "Ajụjụ Fiqh", bn: "ফিকহ কুইজ", ms: "Kuiz Fiqah"},
  "Obligatory or recommended?": {ar: "فرض أم سنة؟", fr: "Obligatoire ou recommandé ?", ur: "فرض یا سنت؟", ha: "Farilla ne ko sunna?", id: "Wajib atau sunnah?", tl: "Obligado o inirerekomenda?", yo: "Ọ̀ranyàn ni tàbí sunnah?", ig: "Iwu ka ọ bụ sunnah?", bn: "ফরজ নাকি সুন্নত?", ms: "Wajib atau sunat?"},
  "Fard or sunnah?": {ar: "فرض أم سنة؟", fr: "Fard ou sunna ?", ur: "فرض یا سنت؟", ha: "Farilla ko sunna?", id: "Fardu atau sunnah?", tl: "Fard o sunnah?", yo: "Fard tàbí sunnah?", ig: "Fard ka sunnah?", bn: "ফরজ নাকি সুন্নত?", ms: "Fardu atau sunat?"},
  "Obligatory (fard)": {ar: "فرض", fr: "Obligatoire (fard)", ur: "فرض", ha: "Farilla", id: "Wajib (fardu)", tl: "Obligado (fard)", yo: "Ọ̀ranyàn (fard)", ig: "Iwu (fard)", bn: "ফরজ", ms: "Wajib (fardu)"},
  "Recommended (sunnah)": {ar: "سنة", fr: "Recommandé (sunna)", ur: "سنت", ha: "Sunna", id: "Sunnah", tl: "Inirerekomenda (sunnah)", yo: "Sunnah", ig: "Sunnah", bn: "সুন্নত", ms: "Sunat"},
  "Match them": {ar: "صِل بينها", fr: "Relie-les", ur: "جوڑیاں ملائیں", ha: "Haɗa su", id: "Pasangkan", tl: "Itugma", yo: "So wọ́n pọ̀", ig: "Jikọọ ha", bn: "মেলান", ms: "Padankan"},
  "Pick the picture": {ar: "اختر الصورة", fr: "Choisis l’image", ur: "تصویر چنیں", ha: "Zaɓi hoton", id: "Pilih gambarnya", tl: "Piliin ang larawan", yo: "Yan àwòrán", ig: "Họrọ foto", bn: "ছবি বেছে নিন", ms: "Pilih gambar"},
  "Name the picture": {ar: "سمِّ الصورة", fr: "Nomme l’image", ur: "تصویر کا نام بتائیں", ha: "Faɗi sunan hoton", id: "Sebutkan nama gambar", tl: "Pangalanan ang larawan", yo: "Dárúkọ àwòrán náà", ig: "Kpọọ foto aha", bn: "ছবির নাম বলুন", ms: "Namakan gambar"},
  "Match 4 words to their pictures.": {ar: "صِل 4 كلمات بصورها.", fr: "Relie 4 mots à leurs images.", ur: "4 الفاظ کو ان کی تصویروں سے ملائیں۔", ha: "Haɗa kalmomi 4 da hotunansu.", id: "Pasangkan 4 kata dengan gambarnya.", tl: "Itugma ang 4 na salita sa kanilang larawan.", yo: "So ọ̀rọ̀ mẹ́rin pọ̀ mọ́ àwòrán wọn.", ig: "Jikọọ okwu 4 na foto ha.", bn: "৪টি শব্দ তাদের ছবির সাথে মেলান।", ms: "Padankan 4 perkataan dengan gambarnya."},
  "See an Arabic word, pick its picture.": {ar: "اقرأ الكلمة واختر صورتها.", fr: "Lis le mot arabe, choisis son image.", ur: "عربی لفظ دیکھیں، اس کی تصویر چنیں۔", ha: "Duba kalmar Larabci, zaɓi hotonta.", id: "Lihat kata Arab, pilih gambarnya.", tl: "Tingnan ang salitang Arabe, piliin ang larawan.", yo: "Wo ọ̀rọ̀ Lárúbáwá, yan àwòrán rẹ̀.", ig: "Lee okwu Arabik, họrọ foto ya.", bn: "আরবি শব্দ দেখে ছবি বেছে নিন।", ms: "Lihat perkataan Arab, pilih gambarnya."},
  "See a picture, pick the Arabic word.": {ar: "انظر إلى الصورة واختر الكلمة.", fr: "Regarde l’image, choisis le mot arabe.", ur: "تصویر دیکھیں، عربی لفظ چنیں۔", ha: "Duba hoton, zaɓi kalmar Larabci.", id: "Lihat gambar, pilih kata Arabnya.", tl: "Tingnan ang larawan, piliin ang salitang Arabe.", yo: "Wo àwòrán, yan ọ̀rọ̀ Lárúbáwá.", ig: "Lee foto, họrọ okwu Arabik.", bn: "ছবি দেখে আরবি শব্দ বেছে নিন।", ms: "Lihat gambar, pilih perkataan Arab."},
  "Match 4 terms to their meanings.": {ar: "صِل 4 مصطلحات بمعانيها.", fr: "Relie 4 termes à leur sens.", ur: "4 اصطلاحات کو ان کے معانی سے ملائیں۔", ha: "Haɗa kalmomi 4 da ma’anoninsu.", id: "Pasangkan 4 istilah dengan artinya.", tl: "Itugma ang 4 na termino sa kahulugan nila.", yo: "So àkọlé mẹ́rin pọ̀ mọ́ ìtumọ̀ wọn.", ig: "Jikọọ okwu 4 na ihe ha pụtara.", bn: "৪টি পরিভাষা তাদের অর্থের সাথে মেলান।", ms: "Padankan 4 istilah dengan maksudnya."},
  "As-Siddiq, al-Faruq, Sword of Allah…": {ar: "الصدّيق، الفاروق، سيف الله…", fr: "As-Siddiq, al-Farouq, l’Épée d’Allah…", ur: "صدیق، فاروق، اللہ کی تلوار…", ha: "Siddiƙ, Faruƙ, Takobin Allah…", id: "Ash-Shiddiq, al-Faruq, Pedang Allah…", tl: "As-Siddiq, al-Faruq, Espada ni Allah…", yo: "As-Siddiq, al-Faruq, Idà Allāh…", ig: "As-Siddiq, al-Faruq, Mma agha Allah…", bn: "সিদ্দিক, ফারুক, আল্লাহর তরবারি…", ms: "As-Siddiq, al-Faruq, Pedang Allah…"},
  "Tap one on the left, then its partner on the right.": {ar: "اضغط على عنصر في اليمين ثم على ما يناسبه.", fr: "Touche un élément à gauche, puis son partenaire à droite.", ur: "بائیں طرف ایک چیز چنیں، پھر دائیں طرف اس کی جوڑی۔", ha: "Taɓa ɗaya a hagu, sannan abokinsa a dama.", id: "Ketuk satu di kiri, lalu pasangannya di kanan.", tl: "Pindutin ang isa sa kaliwa, saka ang kapareha nito sa kanan.", yo: "Tẹ ọ̀kan ní òsì, lẹ́yìn náà ẹnìkejì rẹ̀ ní ọ̀tún.", ig: "Pịa otu n’aka ekpe, wee pịa onye ya n’aka nri.", bn: "বাঁ দিকে একটি চাপুন, তারপর ডান দিকে তার জোড়া।", ms: "Ketik satu di kiri, kemudian pasangannya di kanan."},
  "The right pairs have the same colour.": {ar: "الأزواج الصحيحة بنفس اللون.", fr: "Les bonnes paires ont la même couleur.", ur: "صحیح جوڑیاں ایک ہی رنگ کی ہیں۔", ha: "Ma’aurata daidai suna da launi ɗaya.", id: "Pasangan yang benar berwarna sama.", tl: "Magkapareho ang kulay ng tamang magkapares.", yo: "Àwọn tọkọtaya tó tọ́ ní àwọ̀ kan náà.", ig: "Ụzọ abụọ ziri ezi nwere otu agba.", bn: "সঠিক জোড়াগুলো একই রঙের।", ms: "Pasangan yang betul berwarna sama."},
  "Mistakes: {n}": {ar: "الأخطاء: {n}", fr: "Erreurs : {n}", ur: "غلطیاں: {n}", ha: "Kurakurai: {n}", id: "Kesalahan: {n}", tl: "Mga mali: {n}", yo: "Àṣìṣe: {n}", ig: "Mmejọ: {n}", bn: "ভুল: {n}", ms: "Kesilapan: {n}"},
  "Say it from memory!": {ar: "اقرأها من حفظك!", fr: "Récite-le de mémoire !", ur: "زبانی پڑھیں!", ha: "Faɗe shi daga haddace!", id: "Ucapkan dari hafalan!", tl: "Bigkasin mula sa memorya!", yo: "Kà á láti orí!", ig: "Kwuo ya site n’isi!", bn: "মুখস্থ থেকে বলুন!", ms: "Sebut dari hafalan!"},
  "Duʿa & Adhkar": {ar: "الأدعية والأذكار", fr: "Invocations et adhkar", ur: "دعائیں اور اذکار", ha: "Addu’o’i da Zikirori", id: "Doa & Zikir", tl: "Duʿa at Adhkar", yo: "Àdúrà àti Adhkar", ig: "Ekpere na Adhkar", bn: "দোয়া ও জিকির", ms: "Doa & Zikir"},
  "Duʿa quiz": {ar: "مسابقة الأدعية", fr: "Quiz d’invocations", ur: "دعاؤں کا کوئز", ha: "Gasar addu’a", id: "Kuis doa", tl: "Pagsusulit sa duʿa", yo: "Ìdánwò àdúrà", ig: "Ajụjụ ekpere", bn: "দোয়া কুইজ", ms: "Kuiz doa"},
  "Authentic duʿas for every day": {ar: "أدعية صحيحة لكل يوم", fr: "Des invocations authentiques pour chaque jour", ur: "ہر دن کی مستند دعائیں", ha: "Ingantattun addu’o’i na kowace rana", id: "Doa-doa sahih untuk setiap hari", tl: "Mga tunay na duʿa para sa bawat araw", yo: "Àwọn àdúrà òtítọ́ fún ojoojúmọ́", ig: "Ekpere ndị ezi okwu maka ụbọchị ọ bụla", bn: "প্রতিদিনের সহিহ দোয়া", ms: "Doa-doa sahih untuk setiap hari"},
  "What do you say?": {ar: "ماذا تقول؟", fr: "Que dis-tu ?", ur: "آپ کیا پڑھتے ہیں؟", ha: "Me kake faɗa?", id: "Apa yang kamu baca?", tl: "Ano ang sinasabi mo?", yo: "Kí lo máa sọ?", ig: "Gịnị ka ị na-ekwu?", bn: "আপনি কী বলেন?", ms: "Apa yang anda baca?"},
  "Before eating, before sleeping, leaving home…": {ar: "قبل الأكل، قبل النوم، الخروج من البيت…", fr: "Avant de manger, avant de dormir, en sortant…", ur: "کھانے سے پہلے، سونے سے پہلے، گھر سے نکلتے وقت…", ha: "Kafin cin abinci, kafin barci, fita daga gida…", id: "Sebelum makan, sebelum tidur, keluar rumah…", tl: "Bago kumain, bago matulog, paglabas ng bahay…", yo: "Ṣáájú jíjẹun, ṣáájú oorun, jíjáde nílé…", ig: "Tupu iri nri, tupu ihi ụra, ịpụ n’ụlọ…", bn: "খাওয়ার আগে, ঘুমানোর আগে, ঘর থেকে বের হওয়ার সময়…", ms: "Sebelum makan, sebelum tidur, keluar rumah…"},
  "When do you say it?": {ar: "متى تقوله؟", fr: "Quand le dis-tu ?", ur: "یہ کب پڑھتے ہیں؟", ha: "Yaushe ake faɗa?", id: "Kapan dibaca?", tl: "Kailan ito sinasabi?", yo: "Ìgbà wo la ń sọ ọ́?", ig: "Olee mgbe a na-ekwu ya?", bn: "কখন পড়া হয়?", ms: "Bilakah dibaca?"},
  "See the duʿa, pick the time.": {ar: "اقرأ الدعاء واختر وقته.", fr: "Lis l’invocation, choisis le moment.", ur: "دعا دیکھیں، اس کا وقت چنیں۔", ha: "Duba addu’ar, zaɓi lokacinta.", id: "Lihat doanya, pilih waktunya.", tl: "Tingnan ang duʿa, piliin ang oras.", yo: "Wo àdúrà, yan àsìkò rẹ̀.", ig: "Lee ekpere ahụ, họrọ oge ya.", bn: "দোয়া দেখে সময় বেছে নিন।", ms: "Lihat doa, pilih waktunya."},
  "Finish the duʿa": {ar: "أكمل الدعاء", fr: "Complète l’invocation", ur: "دعا مکمل کریں", ha: "Cika addu’ar", id: "Lengkapi doanya", tl: "Tapusin ang duʿa", yo: "Parí àdúrà náà", ig: "Mezue ekpere ahụ", bn: "দোয়াটি সম্পূর্ণ করুন", ms: "Lengkapkan doa"},
  "One word is missing.": {ar: "كلمة واحدة ناقصة.", fr: "Un mot manque.", ur: "ایک لفظ غائب ہے۔", ha: "Kalma ɗaya ta ɓace.", id: "Satu kata hilang.", tl: "May isang salitang nawawala.", yo: "Ọ̀rọ̀ kan ló kù.", ig: "Otu okwu na-efu.", bn: "একটি শব্দ নেই।", ms: "Satu perkataan hilang."},
  "Match 4 times to their duʿas.": {ar: "صِل 4 أوقات بأدعيتها.", fr: "Relie 4 moments à leurs invocations.", ur: "4 مواقع کو ان کی دعاؤں سے ملائیں۔", ha: "Haɗa lokuta 4 da addu’o’insu.", id: "Pasangkan 4 waktu dengan doanya.", tl: "Itugma ang 4 na oras sa kanilang duʿa.", yo: "So àsìkò mẹ́rin pọ̀ mọ́ àdúrà wọn.", ig: "Jikọọ oge 4 na ekpere ha.", bn: "৪টি সময় তাদের দোয়ার সাথে মেলান।", ms: "Padankan 4 waktu dengan doanya."},
  "Share my score": {ar: "شارك نتيجتي", fr: "Partager mon score", ur: "اپنا اسکور شیئر کریں", ha: "Raba makina na", id: "Bagikan skor saya", tl: "Ibahagi ang aking iskor", yo: "Pín àmì mi", ig: "Kekọrịta akara m", bn: "আমার স্কোর শেয়ার করুন", ms: "Kongsi skor saya"},
  "Can you beat me?": {ar: "هل تستطيع التفوق عليّ؟", fr: "Peux-tu me battre ?", ur: "کیا آپ مجھ سے آگے نکل سکتے ہیں؟", ha: "Za ka iya doke ni?", id: "Bisakah kamu mengalahkanku?", tl: "Kaya mo ba akong talunin?", yo: "Ṣé o lè borí mi?", ig: "Ị nwere ike imeri m?", bn: "আমাকে হারাতে পারবেন?", ms: "Bolehkah anda mengalahkan saya?"},
  "I got {s} out of {t} in {g} on IlmStation. Can you beat me?": {ar: "حصلت على {s} من {t} في {g} على IlmStation. هل تستطيع التفوق عليّ؟", fr: "J’ai eu {s} sur {t} en {g} sur IlmStation. Peux-tu me battre ?", ur: "میں نے IlmStation پر {g} میں {t} میں سے {s} حاصل کیے۔ کیا آپ مجھ سے آگے نکل سکتے ہیں؟", ha: "Na samu {s} cikin {t} a {g} a IlmStation. Za ka iya doke ni?", id: "Saya dapat {s} dari {t} di {g} di IlmStation. Bisakah kamu mengalahkanku?", tl: "Nakakuha ako ng {s} sa {t} sa {g} sa IlmStation. Kaya mo ba akong talunin?", yo: "Mo gba {s} nínú {t} nínú {g} lórí IlmStation. Ṣé o lè borí mi?", ig: "Enwetara m {s} n’ime {t} na {g} na IlmStation. Ị nwere ike imeri m?", bn: "আমি IlmStation-এ {g}-এ {t}-এর মধ্যে {s} পেয়েছি। আমাকে হারাতে পারবেন?", ms: "Saya dapat {s} daripada {t} dalam {g} di IlmStation. Bolehkah anda mengalahkan saya?"},
  "All hadith": {ar: "كل الأحاديث", fr: "Tous les hadiths", ur: "تمام احادیث", ha: "Dukkan hadisai", id: "Semua hadis", tl: "Lahat ng hadith", yo: "Gbogbo hadith", ig: "Hadith niile", bn: "সব হাদিস", ms: "Semua hadis"},
  "Hadith {a}–{b}": {ar: "الأحاديث {a}–{b}", fr: "Hadiths {a}–{b}", ur: "احادیث {a}–{b}", ha: "Hadisi {a}–{b}", id: "Hadis {a}–{b}", tl: "Hadith {a}–{b}", yo: "Hadith {a}–{b}", ig: "Hadith {a}–{b}", bn: "হাদিস {a}–{b}", ms: "Hadis {a}–{b}"},
  "{n} hadith": {ar: "{n} أحاديث", fr: "{n} hadiths", ur: "{n} احادیث", ha: "Hadisai {n}", id: "{n} hadis", tl: "{n} hadith", yo: "Hadith {n}", ig: "Hadith {n}", bn: "{n}টি হাদিস", ms: "{n} hadis"},
  "Pick at least 4 hadith": {ar: "اختر 4 أحاديث على الأقل", fr: "Choisis au moins 4 hadiths", ur: "کم از کم 4 احادیث چنیں", ha: "Zaɓi aƙalla hadisai 4", id: "Pilih minimal 4 hadis", tl: "Pumili ng hindi bababa sa 4 na hadith", yo: "Yan hadith mẹ́rin ó kéré tán", ig: "Họrọ opekata mpe hadith 4", bn: "অন্তত ৪টি হাদিস বেছে নিন", ms: "Pilih sekurang-kurangnya 4 hadis"},
  "Pick one or more juz": {ar: "اختر جزءًا أو أكثر", fr: "Choisis un ou plusieurs juz", ur: "ایک یا زیادہ پارے چنیں", ha: "Zaɓi juz’i ɗaya ko fiye", id: "Pilih satu juz atau lebih", tl: "Pumili ng isa o higit pang juz", yo: "Yan juz kan tàbí jù bẹ́ẹ̀ lọ", ig: "Họrọ otu juz ma ọ bụ karịa", bn: "এক বা একাধিক পারা বেছে নিন", ms: "Pilih satu juzuk atau lebih"},
  "Hadith quiz": {ar: "مسابقة الحديث", fr: "Quiz de hadith", ur: "حدیث کوئز", ha: "Gasar tambayoyin Hadisi", id: "Kuis Hadits", tl: "Pagsusulit sa Hadith", yo: "Ìdánwò Hadith", ig: "Asọmpi Hadith", bn: "হাদিস কুইজ", ms: "Kuiz Hadis"},
  "Qira’ah quiz": {ar: "مسابقة القراءة", fr: "Quiz de lecture", ur: "قراءت کوئز", ha: "Gasar tambayoyin karatu", id: "Kuis Qira’ah", tl: "Pagsusulit sa Qira’ah", yo: "Ìdánwò kíkà", ig: "Asọmpi ịgụ", bn: "কিরাআত কুইজ", ms: "Kuiz Qira’ah"},
  "Qur’an quiz": {ar: "مسابقة القرآن", fr: "Quiz du Coran", ur: "قرآن کوئز", ha: "Gasar tambayoyin Alƙur’ani", id: "Kuis Al-Qur’an", tl: "Pagsusulit sa Qur’an", yo: "Ìdánwò Kùránì", ig: "Asọmpi Kọran", bn: "কুরআন কুইজ", ms: "Kuiz Al-Quran"},
  "{n} questions": {ar: "{n} أسئلة", fr: "{n} questions", ur: "{n} سوالات", ha: "Tambayoyi {n}", id: "{n} soal", tl: "{n} tanong", yo: "Ìbéèrè {n}", ig: "Ajụjụ {n}", bn: "{n}টি প্রশ্ন", ms: "{n} soalan"},
  "Can you get them all?": {ar: "هل تستطيع الإجابة عنها كلها؟", fr: "Arriveras-tu à tout trouver ?", ur: "کیا آپ سب درست کر سکتے ہیں؟", ha: "Za ka iya amsa duka?", id: "Bisakah kamu menjawab semuanya?", tl: "Masasagot mo ba lahat?", yo: "Ṣé o lè gba gbogbo rẹ̀?", ig: "Ị nwere ike ịza ha niile?", bn: "সবগুলো পারবেন তো?", ms: "Bolehkah anda jawab semuanya?"},
  "What’s your score?": {ar: "كم نتيجتك؟", fr: "Quel est ton score ?", ur: "آپ کا اسکور کیا ہے؟", ha: "Maki nawa ka samu?", id: "Berapa skormu?", tl: "Ano ang iskor mo?", yo: "Àmì mélòó lo gbà?", ig: "Akara ole ka ị nwetara?", bn: "আপনার স্কোর কত?", ms: "Berapa skor anda?"},
  "Comment below 👇": {ar: "اكتبها في التعليقات 👇", fr: "Dis-le en commentaire 👇", ur: "کمنٹ میں بتائیں 👇", ha: "Rubuta a ƙasa 👇", id: "Tulis di komentar 👇", tl: "I-comment sa ibaba 👇", yo: "Kọ ọ́ sí ìsàlẹ̀ 👇", ig: "Dee ya n’okpuru 👇", bn: "নিচে কমেন্ট করুন 👇", ms: "Komen di bawah 👇"},
  "Play more at ilmstation.com": {ar: "العب المزيد على ilmstation.com", fr: "Joue encore sur ilmstation.com", ur: "مزید کھیلیں ilmstation.com پر", ha: "Ƙara wasa a ilmstation.com", id: "Main lagi di ilmstation.com", tl: "Maglaro pa sa ilmstation.com", yo: "Ṣeré sí i ní ilmstation.com", ig: "Gwuo ọzọ na ilmstation.com", bn: "আরও খেলুন ilmstation.com-এ", ms: "Main lagi di ilmstation.com"},
  "Which letter do you hear?": {ar: "أي حرف تسمع؟", fr: "Quelle lettre entends-tu ?", ur: "آپ کون سا حرف سن رہے ہیں؟", ha: "Wane harafi kake ji?", id: "Huruf apa yang kamu dengar?", tl: "Anong titik ang naririnig mo?", yo: "Lẹ́tà wo lò ń gbọ́?", ig: "Mkpụrụedemede olee ka ị na-anụ?", bn: "কোন হরফ শুনছেন?", ms: "Huruf apakah yang anda dengar?"},
  "Name this letter": {ar: "ما اسم هذا الحرف؟", fr: "Quel est le nom de cette lettre ?", ur: "اس حرف کا نام کیا ہے؟", ha: "Mene ne sunan wannan harafi?", id: "Apa nama huruf ini?", tl: "Ano ang pangalan ng titik na ito?", yo: "Kí ni orúkọ lẹ́tà yìí?", ig: "Gịnị bụ aha mkpụrụedemede a?", bn: "এই হরফের নাম কী?", ms: "Apakah nama huruf ini?"},
  "Which one do you hear?": {ar: "أيّها تسمع؟", fr: "Lequel entends-tu ?", ur: "آپ کون سا سن رہے ہیں؟", ha: "Wanne kake ji?", id: "Mana yang kamu dengar?", tl: "Alin ang naririnig mo?", yo: "Èwo lò ń gbọ́?", ig: "Kedu nke ị na-anụ?", bn: "কোনটি শুনছেন?", ms: "Yang manakah anda dengar?"},
  "How do you read it?": {ar: "كيف تقرؤها؟", fr: "Comment le lis-tu ?", ur: "اسے کیسے پڑھیں گے؟", ha: "Yaya ake karanta shi?", id: "Bagaimana membacanya?", tl: "Paano ito binabasa?", yo: "Báwo lo ṣe ń kà á?", ig: "Kedu ka ị ga-esi gụọ ya?", bn: "এটি কীভাবে পড়বেন?", ms: "Bagaimanakah membacanya?"},
  "Name the mark": {ar: "ما اسم هذه الحركة؟", fr: "Quel est ce signe ?", ur: "اس علامت کا نام کیا ہے؟", ha: "Mene ne sunan wannan alama?", id: "Apa nama tanda ini?", tl: "Ano ang pangalan ng markang ito?", yo: "Kí ni orúkọ àmì yìí?", ig: "Gịnị bụ aha akara a?", bn: "এই চিহ্নের নাম কী?", ms: "Apakah nama tanda ini?"},
  "Listen, then pick the letter.": {ar: "استمع ثم اختر الحرف.", fr: "Écoute, puis choisis la lettre.", ur: "سنیں، پھر حرف چنیں۔", ha: "Saurara, sannan ka zaɓi harafin.", id: "Dengarkan, lalu pilih hurufnya.", tl: "Makinig, saka piliin ang titik.", yo: "Gbọ́, lẹ́yìn náà yan lẹ́tà náà.", ig: "Gee ntị, wee họrọ mkpụrụedemede ahụ.", bn: "শুনুন, তারপর হরফ বেছে নিন।", ms: "Dengar, kemudian pilih hurufnya."},
  "Pick the name of the letter.": {ar: "اختر اسم الحرف.", fr: "Choisis le nom de la lettre.", ur: "حرف کا نام چنیں۔", ha: "Zaɓi sunan harafin.", id: "Pilih nama hurufnya.", tl: "Piliin ang pangalan ng titik.", yo: "Yan orúkọ lẹ́tà náà.", ig: "Họrọ aha mkpụrụedemede ahụ.", bn: "হরফের নাম বেছে নিন।", ms: "Pilih nama huruf itu."},
  "Listen, then pick what was read.": {ar: "استمع ثم اختر ما قُرئ.", fr: "Écoute, puis choisis ce qui a été lu.", ur: "سنیں، پھر جو پڑھا گیا وہ چنیں۔", ha: "Saurara, sannan ka zaɓi abin da aka karanta.", id: "Dengarkan, lalu pilih yang dibaca.", tl: "Makinig, saka piliin ang binasa.", yo: "Gbọ́, lẹ́yìn náà yan ohun tí a kà.", ig: "Gee ntị, wee họrọ ihe a gụrụ.", bn: "শুনুন, তারপর যা পড়া হলো তা বেছে নিন।", ms: "Dengar, kemudian pilih apa yang dibaca."},
  "Pick the right way to read it.": {ar: "اختر القراءة الصحيحة.", fr: "Choisis la bonne lecture.", ur: "صحیح پڑھنے کا طریقہ چنیں۔", ha: "Zaɓi yadda ake karanta shi daidai.", id: "Pilih cara baca yang benar.", tl: "Piliin ang tamang pagbasa.", yo: "Yan ọ̀nà kíkà tó tọ́.", ig: "Họrọ ụzọ ziri ezi isi gụọ ya.", bn: "সঠিক পড়ার নিয়মটি বেছে নিন।", ms: "Pilih bacaan yang betul."},
  "Fatha, kasra, damma, sukun…": {ar: "فتحة، كسرة، ضمة، سكون…", fr: "Fatha, kasra, damma, soukoun…", ur: "فتحہ، کسرہ، ضمہ، سکون…", ha: "Fatha, kasra, damma, sukun…", id: "Fathah, kasrah, dammah, sukun…", tl: "Fatha, kasra, damma, sukun…", yo: "Fatha, kasra, damma, sukun…", ig: "Fatha, kasra, damma, sukun…", bn: "ফাতহা, কাসরা, দাম্মা, সুকুন…", ms: "Baris atas, bawah, depan, sukun…"},
  "Letters & harakat": {ar: "الحروف والحركات", fr: "Lettres et voyelles", ur: "حروف اور حرکات", ha: "Haruffa da wasula", id: "Huruf dan harakat", tl: "Mga titik at harakat", yo: "Lẹ́tà àti àmì fáwẹ́lì", ig: "Mkpụrụedemede na harakat", bn: "হরফ ও হরকত", ms: "Huruf dan baris"},
  "Long vowels (madd)": {ar: "المدود", fr: "Voyelles longues (madd)", ur: "مد (لمبی آوازیں)", ha: "Dogayen wasula (madd)", id: "Mad (bacaan panjang)", tl: "Mahabang patinig (madd)", yo: "Fáwẹ́lì gígùn (madd)", ig: "Ụdaume ogologo (madd)", bn: "মদ (দীর্ঘ স্বর)", ms: "Mad (bacaan panjang)"},
  "Sukun & tanween": {ar: "السكون والتنوين", fr: "Soukoun et tanwin", ur: "سکون اور تنوین", ha: "Sukun da tanwin", id: "Sukun dan tanwin", tl: "Sukun at tanween", yo: "Sukun àti tanwin", ig: "Sukun na tanwin", bn: "সুকুন ও তানবীন", ms: "Sukun dan tanwin"},
  "Shadda": {ar: "الشدة", fr: "Chadda", ur: "تشدید", ha: "Shadda", id: "Syaddah", tl: "Shadda", yo: "Shadda", ig: "Shadda", bn: "শাদ্দা", ms: "Sabdu"},
  "Level": {ar: "المستوى", fr: "Niveau", ur: "سطح", ha: "Mataki", id: "Tingkat", tl: "Antas", yo: "Ìpele", ig: "Ọkwa", bn: "স্তর", ms: "Tahap"},
  "Qira’ah": {ar: "القراءة", fr: "Lecture (Qira’ah)", ur: "قراءت", ha: "Karatu (Qira’ah)", id: "Qira’ah", tl: "Qira’ah", yo: "Kíkà (Qira’ah)", ig: "Ịgụ (Qira’ah)", bn: "কিরাআত", ms: "Qira’ah"},
  "Reading practice (Nour al-Bayan)": {ar: "تدريب على القراءة (نور البيان)", fr: "Entraînement à la lecture (Nour al-Bayan)", ur: "پڑھنے کی مشق (نور البیان)", ha: "Atisayen karatu (Nour al-Bayan)", id: "Latihan membaca (Nour al-Bayan)", tl: "Pagsasanay sa pagbasa (Nour al-Bayan)", yo: "Ìdánrawò kíkà (Nour al-Bayan)", ig: "Mmega ịgụ (Nour al-Bayan)", bn: "পড়ার অনুশীলন (নূর আল-বায়ান)", ms: "Latihan membaca (Nour al-Bayan)"},
  // hadith topics (Arabic comes from the hadith data)
  "Actions are judged by intentions": {fr: "Les actes ne valent que par les intentions", ur: "اعمال کا دارومدار نیتوں پر ہے", ha: "Ayyuka suna tare da niyya", id: "Amal tergantung niatnya", tl: "Ang mga gawa ay ayon sa layunin", yo: "Àwọn iṣẹ́ wà pẹ̀lú èrò ọkàn", ig: "Ọrụ dabere na ebumnuche", bn: "সব কাজ নিয়তের উপর নির্ভরশীল", ms: "Amalan bergantung pada niat"},
  "Islam, Iman and Ihsan": {fr: "L’islam, la foi et l’excellence", ur: "اسلام، ایمان اور احسان", ha: "Musulunci, Imani da Ihsani", id: "Islam, Iman, dan Ihsan", tl: "Islam, Iman at Ihsan", yo: "Ìsìlámù, Ìmánì àti Ìhsánì", ig: "Islam, Iman na Ihsan", bn: "ইসলাম, ঈমান ও ইহসান", ms: "Islam, Iman dan Ihsan"},
  "The five pillars of Islam": {fr: "Les cinq piliers de l’islam", ur: "اسلام کے پانچ ارکان", ha: "Rukunan Musulunci guda biyar", id: "Lima rukun Islam", tl: "Ang limang haligi ng Islam", yo: "Òpó márùn-ún Ìsìlámù", ig: "Ogidi ise nke Islam", bn: "ইসলামের পাঁচ স্তম্ভ", ms: "Lima rukun Islam"},
  "Our creation and destiny": {fr: "Notre création et le destin", ur: "انسان کی تخلیق اور تقدیر", ha: "Halittarmu da ƙaddara", id: "Penciptaan manusia dan takdir", tl: "Ang ating pagkalikha at tadhana", yo: "Ìṣẹ̀dá wa àti kádàrá", ig: "Okike anyị na akara aka", bn: "মানুষের সৃষ্টি ও তাকদির", ms: "Penciptaan kita dan takdir"},
  "Rejecting new things in the religion": {fr: "Rejeter les innovations dans la religion", ur: "دین میں نئی باتوں کا رد", ha: "Ƙin bidi’a a addini", id: "Menolak perkara baru dalam agama", tl: "Pagtanggi sa mga bagong bagay sa relihiyon", yo: "Kíkọ àwọn ohun tuntun nínú ẹ̀sìn", ig: "Ịjụ ihe ọhụrụ n’okpukpe", bn: "দ্বীনে নতুন বিষয় প্রত্যাখ্যান", ms: "Menolak perkara baharu dalam agama"},
  "The halal and the haram are clear": {fr: "Le licite et l’illicite sont clairs", ur: "حلال اور حرام واضح ہیں", ha: "Halal da haram a bayyane suke", id: "Halal dan haram itu jelas", tl: "Malinaw ang halal at haram", yo: "Halal àti haram hàn kedere", ig: "Halal na haram doro anya", bn: "হালাল ও হারাম স্পষ্ট", ms: "Halal dan haram itu jelas"},
  "Religion is sincere advice": {fr: "La religion, c’est le bon conseil", ur: "دین خیر خواہی کا نام ہے", ha: "Addini shi ne nasiha", id: "Agama adalah nasihat", tl: "Ang relihiyon ay tapat na payo", yo: "Ẹ̀sìn ni ìmọ̀ràn rere", ig: "Okpukpe bụ ndụmọdụ ezi", bn: "দ্বীন হলো কল্যাণকামনা", ms: "Agama itu nasihat"},
  "Do what you can of what is commanded": {fr: "Faites ce que vous pouvez des ordres", ur: "حکم پر حسبِ استطاعت عمل کرو", ha: "Ku aikata abin da aka umarta gwargwadon iko", id: "Lakukan perintah semampumu", tl: "Gawin ang makakaya sa iniuutos", yo: "Ẹ ṣe ohun tí a pa láṣẹ bí ẹ ti lè ṣe tó", ig: "Mee ihe e nyere n’iwu dịka ike gị si dị", bn: "আদেশ সাধ্যমতো পালন করো", ms: "Lakukan perintah sekadar kemampuan"},
  "Allah accepts only what is good": {fr: "Allah n’accepte que ce qui est bon", ur: "اللہ صرف پاکیزہ چیز قبول کرتا ہے", ha: "Allah ba ya karɓar sai mai kyau", id: "Allah hanya menerima yang baik", tl: "Ang mabuti lamang ang tinatanggap ng Allah", yo: "Allah kì í gba àyàfi ohun rere", ig: "Allah na-anabata naanị ihe dị mma", bn: "আল্লাহ পবিত্র ছাড়া কিছু গ্রহণ করেন না", ms: "Allah hanya menerima yang baik"},
  "Leave what makes you doubt": {fr: "Laisse ce qui te fait douter", ur: "شک والی چیز چھوڑ دو", ha: "Bar abin da ke sa ka shakka", id: "Tinggalkan yang meragukan", tl: "Iwan ang nagdudulot ng alinlangan", yo: "Fi ohun tó ń mú iyèméjì sílẹ̀", ig: "Hapụ ihe na-eme gị obi abụọ", bn: "সন্দেহজনক বিষয় ছেড়ে দাও", ms: "Tinggalkan apa yang meragukan"},
  "Leaving what does not concern you": {fr: "Délaisser ce qui ne te concerne pas", ur: "بے فائدہ باتوں کو چھوڑنا", ha: "Barin abin da bai shafe ka ba", id: "Meninggalkan yang tidak bermanfaat", tl: "Iwan ang walang kinalaman sa iyo", yo: "Fífi ohun tí kò kàn ọ́ sílẹ̀", ig: "Ịhapụ ihe na-emetụtaghị gị", bn: "অনর্থক বিষয় ছেড়ে দেওয়া", ms: "Meninggalkan perkara yang tidak berkaitan"},
  "Love for your brother what you love for yourself": {fr: "Aimer pour son frère ce qu’on aime pour soi", ur: "بھائی کے لیے وہی پسند کرو جو اپنے لیے", ha: "So wa ɗan’uwanka abin da kake so wa kanka", id: "Mencintai saudara seperti diri sendiri", tl: "Mahalin para sa kapatid ang mahal mo para sa sarili", yo: "Fẹ́ fún arákùnrin rẹ ohun tí o fẹ́ fún ara rẹ", ig: "Hụ nwanne gị n’anya dịka onwe gị", bn: "ভাইয়ের জন্য তা-ই চাও যা নিজের জন্য চাও", ms: "Kasihi saudaramu seperti dirimu sendiri"},
  "Speak good or stay silent": {fr: "Dire du bien ou se taire", ur: "اچھی بات کہو یا خاموش رہو", ha: "Faɗi alheri ko ka yi shiru", id: "Berkata baik atau diam", tl: "Magsalita ng mabuti o manahimik", yo: "Sọ rere tàbí dákẹ́", ig: "Kwuo ihe ọma ma ọ bụ gbachi nkịtị", bn: "ভালো কথা বলো অথবা চুপ থাকো", ms: "Berkata baik atau diam"},
  "Do not get angry": {fr: "Ne te mets pas en colère", ur: "غصہ نہ کرو", ha: "Kada ka yi fushi", id: "Jangan marah", tl: "Huwag magalit", yo: "Má ṣe bínú", ig: "Ewela iwe", bn: "রাগ করো না", ms: "Jangan marah"},
  "Excellence in everything": {fr: "L’excellence en toute chose", ur: "ہر چیز میں احسان", ha: "Kyautatawa a cikin komai", id: "Berbuat ihsan dalam segala hal", tl: "Kahusayan sa lahat ng bagay", yo: "Ṣíṣe dáradára nínú ohun gbogbo", ig: "Ime nke ọma n’ihe niile", bn: "সব কিছুতে ইহসান", ms: "Ihsan dalam segala perkara"},
  "Fear Allah wherever you are": {fr: "Crains Allah où que tu sois", ur: "جہاں بھی ہو اللہ سے ڈرو", ha: "Ka ji tsoron Allah duk inda kake", id: "Bertakwalah di mana pun kamu berada", tl: "Matakot sa Allah saan ka man naroroon", yo: "Bẹ̀rù Allah níbikíbi tí o bá wà", ig: "Tụọ egwu Allah ebe ọ bụla ị nọ", bn: "যেখানেই থাকো আল্লাহকে ভয় করো", ms: "Bertakwalah di mana sahaja kamu berada"},
  "Be mindful of Allah": {fr: "Préserve Allah", ur: "اللہ کا خیال رکھو", ha: "Ka kiyaye Allah", id: "Jagalah Allah", tl: "Alalahanin ang Allah", yo: "Ṣọ́ Allah", ig: "Chebe iwu Allah", bn: "আল্লাহর বিধান রক্ষা করো", ms: "Jagalah Allah"},
  "Modesty": {fr: "La pudeur", ur: "حیا", ha: "Kunya", id: "Rasa malu", tl: "Hiya", yo: "Ìtìjú", ig: "Ihere", bn: "লজ্জাশীলতা", ms: "Malu"},
  "Believe, then be steadfast": {fr: "Crois, puis sois droit", ur: "ایمان لاؤ پھر ثابت قدم رہو", ha: "Ka yi imani, sannan ka tsaya kai tsaye", id: "Beriman lalu istiqamah", tl: "Maniwala, saka manindigan", yo: "Gbàgbọ́, lẹ́yìn náà dúró ṣinṣin", ig: "Kwere, wee guzosie ike", bn: "ঈমান আনো, তারপর অবিচল থাকো", ms: "Beriman, kemudian istiqamah"},
  "The obligations lead to Paradise": {fr: "Les obligations mènent au Paradis", ur: "فرائض جنت کا راستہ ہیں", ha: "Farillai hanyar Aljanna ne", id: "Kewajiban mengantar ke surga", tl: "Ang mga tungkulin ay daan sa Paraiso", yo: "Àwọn ọ̀ranyàn ń mú wọ Párádísè", ig: "Ọrụ iwu na-eduba na Paradaịs", bn: "ফরজ কাজ জান্নাতের পথ", ms: "Kewajipan membawa ke syurga"},
  "Purification is half of faith": {fr: "La purification est la moitié de la foi", ur: "پاکیزگی آدھا ایمان ہے", ha: "Tsarki rabin imani ne", id: "Bersuci adalah separuh iman", tl: "Ang kalinisan ay kalahati ng pananampalataya", yo: "Ìmọ́tótó jẹ́ ìdajì ìgbàgbọ́", ig: "Ịdị ọcha bụ ọkara okwukwe", bn: "পবিত্রতা ঈমানের অর্ধেক", ms: "Bersuci separuh daripada iman"},
  "Oppression is forbidden": {fr: "L’injustice est interdite", ur: "ظلم حرام ہے", ha: "An haramta zalunci", id: "Kezaliman itu haram", tl: "Ipinagbabawal ang pang-aapi", yo: "A ti ṣe ìwà ìrẹ́jẹ ní èèwọ̀", ig: "A machibidoro mmegbu", bn: "জুলুম হারাম", ms: "Kezaliman itu haram"},
  "Every good deed is charity": {fr: "Toute bonne action est une aumône", ur: "ہر نیکی صدقہ ہے", ha: "Kowane aikin alheri sadaka ne", id: "Setiap kebaikan adalah sedekah", tl: "Bawat mabuting gawa ay kawanggawa", yo: "Gbogbo iṣẹ́ rere jẹ́ sàráà", ig: "Ezi ọrụ ọ bụla bụ onyinye ebere", bn: "প্রতিটি ভালো কাজ সদকা", ms: "Setiap kebaikan adalah sedekah"},
  "Charity is due on every joint": {fr: "Une aumône pour chaque articulation", ur: "ہر جوڑ پر صدقہ ہے", ha: "Sadaka a kan kowace gaɓa", id: "Sedekah atas setiap persendian", tl: "Kawanggawa sa bawat kasukasuan", yo: "Sàráà lórí gbogbo oríkèé", ig: "Onyinye ebere maka nkwonkwo ọ bụla", bn: "প্রতিটি অস্থিসন্ধির জন্য সদকা", ms: "Sedekah atas setiap sendi"},
  "Righteousness is good character": {fr: "La piété, c’est le bon caractère", ur: "نیکی اچھے اخلاق کا نام ہے", ha: "Biyayya ita ce kyawawan halaye", id: "Kebajikan adalah akhlak yang baik", tl: "Ang kabutihan ay mabuting asal", yo: "Olódodo ni ìwà rere", ig: "Ezi omume bụ àgwà ọma", bn: "নেকি হলো উত্তম চরিত্র", ms: "Kebajikan ialah akhlak yang baik"},
  "Holding to the Sunnah": {fr: "S’attacher à la Sunna", ur: "سنت کو مضبوطی سے تھامنا", ha: "Riƙo da Sunna", id: "Berpegang pada Sunnah", tl: "Pagkapit sa Sunnah", yo: "Dídi Sunnah mú", ig: "Ijide Sunnah", bn: "সুন্নাহকে আঁকড়ে ধরা", ms: "Berpegang kepada Sunnah"},
  "Deeds that lead to Paradise": {fr: "Les actes qui mènent au Paradis", ur: "جنت میں لے جانے والے اعمال", ha: "Ayyukan da ke kai wa Aljanna", id: "Amalan yang memasukkan ke surga", tl: "Mga gawang humahantong sa Paraiso", yo: "Àwọn iṣẹ́ tó ń mú wọ Párádísè", ig: "Ọrụ na-eduba na Paradaịs", bn: "জান্নাতে নেওয়ার আমল", ms: "Amalan yang membawa ke syurga"},
  "No harm and no harming back": {fr: "Ni nuire, ni rendre le mal", ur: "نہ نقصان پہنچاؤ نہ بدلے میں نقصان", ha: "Babu cutarwa babu ramuwar cutarwa", id: "Tidak boleh membahayakan dan membalas bahaya", tl: "Walang pinsala at walang pagganti ng pinsala", yo: "Kò sí ìpalára, kò sí ẹ̀san ìpalára", ig: "Enweghị mmerụ, enweghị ịbọ ọbọ mmerụ", bn: "ক্ষতি করা যাবে না, ক্ষতির বদলা ক্ষতি নয়", ms: "Tidak boleh memudaratkan dan membalas mudarat"},
  "Proof is upon the claimant": {fr: "La preuve incombe au demandeur", ur: "ثبوت دعویٰ کرنے والے پر ہے", ha: "Hujja tana kan mai da’awa", id: "Bukti wajib atas penuduh", tl: "Ang patunay ay nasa nagsasakdal", yo: "Ẹ̀rí wà lọ́dọ̀ olùfisùn", ig: "Ihe akaebe dịịrị onye na-ebo ebubo", bn: "প্রমাণ দাবিদারের দায়িত্ব", ms: "Bukti atas pendakwa"},
  "Changing what is wrong": {fr: "Changer le mal", ur: "برائی کو بدلنا", ha: "Canza mummunan abu", id: "Mengubah kemungkaran", tl: "Pagbabago sa masama", yo: "Yíyí aburú padà", ig: "Ịgbanwe ihe ọjọọ", bn: "অন্যায় পরিবর্তন করা", ms: "Mengubah kemungkaran"},
  "Brotherhood in Islam": {fr: "La fraternité en islam", ur: "اسلامی بھائی چارہ", ha: "’Yan’uwantaka a Musulunci", id: "Persaudaraan dalam Islam", tl: "Kapatiran sa Islam", yo: "Ẹgbẹ́ ará nínú Ìsìlámù", ig: "Ụmụnna n’Islam", bn: "ইসলামি ভ্রাতৃত্ব", ms: "Persaudaraan dalam Islam"},
  "Relieving a believer's hardship": {fr: "Soulager la peine d’un croyant", ur: "مومن کی مشکل دور کرنا", ha: "Yaye wa mumini damuwa", id: "Meringankan kesulitan orang mukmin", tl: "Pagpapagaan ng hirap ng mananampalataya", yo: "Mímú ìnira kúrò fún onígbàgbọ́", ig: "Iwepụ nsogbu onye kwere ekwe", bn: "মুমিনের কষ্ট দূর করা", ms: "Melapangkan kesusahan orang mukmin"},
  "Good and bad deeds are recorded": {fr: "Les bonnes et mauvaises actions sont inscrites", ur: "نیکیاں اور برائیاں لکھی جاتی ہیں", ha: "Ana rubuta kyawawan ayyuka da munana", id: "Kebaikan dan keburukan dicatat", tl: "Itinatala ang mabubuti at masasamang gawa", yo: "A ń kọ iṣẹ́ rere àti iṣẹ́ burúkú sílẹ̀", ig: "A na-edekọ ezi ọrụ na ọrụ ọjọọ", bn: "ভালো ও মন্দ কাজ লেখা হয়", ms: "Kebaikan dan kejahatan dicatat"},
  "The friends of Allah": {fr: "Les alliés d’Allah", ur: "اللہ کے دوست", ha: "Waliyyan Allah", id: "Wali-wali Allah", tl: "Ang mga kaibigan ng Allah", yo: "Àwọn olùfẹ́ Allah", ig: "Ndị enyi Allah", bn: "আল্লাহর ওলিগণ", ms: "Wali-wali Allah"},
  "Be in this world like a stranger": {fr: "Sois dans ce monde comme un étranger", ur: "دنیا میں اجنبی کی طرح رہو", ha: "Ka zama a duniya kamar baƙo", id: "Jadilah di dunia seperti orang asing", tl: "Maging tulad ng dayuhan sa mundong ito", yo: "Wà ní ayé bí àlejò", ig: "Nọrọ n’ụwa dịka ọbịa", bn: "দুনিয়াতে অপরিচিতের মতো থাকো", ms: "Jadilah di dunia seperti orang asing"},
  "Allah's forgiveness is vast": {fr: "Le pardon d’Allah est immense", ur: "اللہ کی مغفرت وسیع ہے", ha: "Gafarar Allah tana da yawa", id: "Ampunan Allah sangat luas", tl: "Malawak ang kapatawaran ng Allah", yo: "Àforíjìn Allah gbòòrò", ig: "Mgbaghara Allah sara mbara", bn: "আল্লাহর ক্ষমা অসীম", ms: "Keampunan Allah sangat luas"},
  "Finish the hadith": {ar: "أكمل الحديث", fr: "Termine le hadith", ur: "حدیث مکمل کریں", ha: "Cika hadisin", id: "Lengkapi haditsnya", tl: "Tapusin ang hadith", yo: "Parí hadith náà", ig: "Mechaa hadith ahụ", bn: "হাদিসটি সম্পূর্ণ করুন", ms: "Lengkapkan hadis ini"},
  "Who narrated this hadith?": {ar: "من راوي هذا الحديث؟", fr: "Qui a rapporté ce hadith ?", ur: "اس حدیث کے راوی کون ہیں؟", ha: "Wane ne ya ruwaito wannan hadisi?", id: "Siapa perawi hadits ini?", tl: "Sino ang nagsalaysay ng hadith na ito?", yo: "Ta ni ó gba hadith yìí wá?", ig: "Onye kọrọ hadith a?", bn: "এই হাদিসের বর্ণনাকারী কে?", ms: "Siapakah perawi hadis ini?"},
  "Which book reported this hadith?": {ar: "من أخرج هذا الحديث؟", fr: "Quel recueil a rapporté ce hadith ?", ur: "یہ حدیث کس کتاب میں ہے؟", ha: "Wane littafi ne ya fitar da wannan hadisi?", id: "Kitab mana yang meriwayatkan hadits ini?", tl: "Aling aklat ang nagtala ng hadith na ito?", yo: "Ìwé wo ló gba hadith yìí sílẹ̀?", ig: "Akwụkwọ olee dekọrọ hadith a?", bn: "কোন গ্রন্থে এই হাদিসটি বর্ণিত?", ms: "Kitab manakah yang meriwayatkan hadis ini?"},
  "What does this hadith teach?": {ar: "ماذا يعلّمنا هذا الحديث؟", fr: "Qu’enseigne ce hadith ?", ur: "یہ حدیث کیا سکھاتی ہے؟", ha: "Me wannan hadisi yake koyarwa?", id: "Apa pelajaran dari hadits ini?", tl: "Ano ang itinuturo ng hadith na ito?", yo: "Kí ni hadith yìí ń kọ́ wa?", ig: "Gịnị ka hadith a na-akụzi?", bn: "এই হাদিস কী শিক্ষা দেয়?", ms: "Apakah pengajaran hadis ini?"},
  "Arrange the hadith": {ar: "رتّب كلمات الحديث", fr: "Remets le hadith dans l’ordre", ur: "حدیث کے الفاظ ترتیب دیں", ha: "Jera kalmomin hadisin", id: "Susun kata-kata hadits ini", tl: "Ayusin ang hadith", yo: "To hadith náà lẹ́sẹẹsẹ", ig: "Hazie hadith ahụ n’usoro", bn: "হাদিসের শব্দগুলো সাজান", ms: "Susun perkataan hadis ini"},
  "The end of the hadith is missing. Pick it.": {ar: "نهاية الحديث ناقصة. اخترها.", fr: "La fin du hadith manque. Choisis-la.", ur: "حدیث کا آخری حصہ غائب ہے۔ اسے چنیں۔", ha: "Ƙarshen hadisin ya ɓace. Zaɓe shi.", id: "Akhir hadits hilang. Pilihlah.", tl: "Nawawala ang dulo ng hadith. Piliin ito.", yo: "Ìparí hadith náà kò sí. Yàn án.", ig: "Njedebe hadith ahụ na-efu. Họrọ ya.", bn: "হাদিসের শেষাংশ নেই। বেছে নিন।", ms: "Hujung hadis hilang. Pilihlah."},
  "Pick the Companion who narrated it.": {ar: "اختر الصحابي الذي رواه.", fr: "Choisis le Compagnon qui l’a rapporté.", ur: "وہ صحابی چنیں جنہوں نے اسے روایت کیا۔", ha: "Zaɓi Sahabin da ya ruwaito shi.", id: "Pilih sahabat yang meriwayatkannya.", tl: "Piliin ang Sahabah na nagsalaysay nito.", yo: "Yan Sàhábì tó gbà á wá.", ig: "Họrọ onye Sahaba kọrọ ya.", bn: "যে সাহাবি বর্ণনা করেছেন তাকে বেছে নিন।", ms: "Pilih sahabat yang meriwayatkannya."},
  "Bukhari, Muslim, Tirmidhi…?": {ar: "البخاري، مسلم، الترمذي…؟", fr: "Bukhari, Muslim, Tirmidhi… ?", ur: "بخاری، مسلم، ترمذی…؟", ha: "Bukhari, Muslim, Tirmidhi…?", id: "Bukhari, Muslim, Tirmidzi…?", tl: "Bukhari, Muslim, Tirmidhi…?", yo: "Bukhari, Muslim, Tirmidhi…?", ig: "Bukhari, Muslim, Tirmidhi…?", bn: "বুখারি, মুসলিম, তিরমিযি…?", ms: "Bukhari, Muslim, Tirmizi…?"},
  "Pick the lesson of the hadith.": {ar: "اختر درس الحديث.", fr: "Choisis la leçon du hadith.", ur: "حدیث کا سبق چنیں۔", ha: "Zaɓi darasin hadisin.", id: "Pilih pelajaran dari hadits.", tl: "Piliin ang aral ng hadith.", yo: "Yan ẹ̀kọ́ inú hadith náà.", ig: "Họrọ ihe mmụta hadith ahụ.", bn: "হাদিসের শিক্ষাটি বেছে নিন।", ms: "Pilih pengajaran hadis."},
  "Hadith": {ar: "الحديث", fr: "Hadith", ur: "حدیث", ha: "Hadisi", id: "Hadits", tl: "Hadith", yo: "Hadith", ig: "Hadith", bn: "হাদিস", ms: "Hadis"},
  "Forty Hadith of Imam an-Nawawi": {ar: "الأربعون النووية", fr: "Les 40 hadiths de l’imam an-Nawawi", ur: "اربعین نووی", ha: "Hadisai Arba’in na Imam Nawawi", id: "Hadits Arbain Imam an-Nawawi", tl: "Apatnapung Hadith ni Imam an-Nawawi", yo: "Hadith Ogójì ti Imam an-Nawawi", ig: "Hadith iri anọ nke Imam an-Nawawi", bn: "ইমাম নববীর চল্লিশ হাদিস", ms: "Hadis 40 Imam an-Nawawi"},
  "Hadith {n}": {ar: "الحديث {n}", fr: "Hadith {n}", ur: "حدیث {n}", ha: "Hadisi na {n}", id: "Hadits ke-{n}", tl: "Hadith {n}", yo: "Hadith {n}", ig: "Hadith {n}", bn: "হাদিস {n}", ms: "Hadis {n}"},
  "Play and learn": {ar: "العب وتعلّم", fr: "Joue et apprends", ur: "کھیلیں اور سیکھیں", ha: "Yi wasa ka koya", id: "Bermain dan belajar", tl: "Maglaro at matuto", yo: "Ṣeré kí o kọ́ ẹ̀kọ́", ig: "Gwuo egwu ma mụta", bn: "খেলুন ও শিখুন", ms: "Bermain dan belajar"},
  "Games & quizzes": {ar: "ألعاب ومسابقات", fr: "Jeux et quiz", ur: "گیمز اور کوئز", ha: "Wasanni da tambayoyi", id: "Permainan & kuis", tl: "Mga laro at pagsusulit", yo: "Eré àti ìdánwò", ig: "Egwuregwu na ajụjụ", bn: "গেম ও কুইজ", ms: "Permainan & kuiz"},
  "Pick a subject. Every right answer earns XP.": {ar: "اختر مادة. كل إجابة صحيحة تمنحك نقاط XP.", fr: "Choisis une matière. Chaque bonne réponse rapporte des XP.", ur: "ایک مضمون چنیں۔ ہر درست جواب پر XP ملتے ہیں۔", ha: "Zaɓi darasi. Kowace amsa daidai tana ba ka XP.", id: "Pilih pelajaran. Setiap jawaban benar mendapat XP.", tl: "Pumili ng paksa. Bawat tamang sagot ay may XP.", yo: "Yan ẹ̀kọ́ kan. Gbogbo ìdáhùn tó tọ́ ló ń mú XP wá.", ig: "Họrọ isiokwu. Azịza ọ bụla ziri ezi na-enye XP.", bn: "একটি বিষয় বেছে নিন। প্রতিটি সঠিক উত্তরে XP পাবেন।", ms: "Pilih subjek. Setiap jawapan betul mendapat XP."},
  "Coming soon": {ar: "قريبًا", fr: "Bientôt", ur: "جلد آ رہا ہے", ha: "Nan ba da daɗewa ba", id: "Segera hadir", tl: "Malapit na", yo: "Ó ń bọ̀ láìpẹ́", ig: "Na-abịa n’oge na-adịghị anya", bn: "শীঘ্রই আসছে", ms: "Akan datang"},
  "{n} games": {ar: "{n} ألعاب", fr: "{n} jeux", ur: "{n} گیمز", ha: "Wasanni {n}", id: "{n} permainan", tl: "{n} laro", yo: "Eré {n}", ig: "Egwuregwu {n}", bn: "{n}টি গেম", ms: "{n} permainan"},
  "Play": {ar: "العب", fr: "Jouer", ur: "کھیلیں", ha: "Fara", id: "Main", tl: "Laro", yo: "Ṣeré", ig: "Gwuo", bn: "খেলুন", ms: "Main"},
  "{n} games · ▶ Play": {ar: "{n} ألعاب · ▶ العب", fr: "{n} jeux · ▶ Jouer", ur: "{n} گیمز · ▶ کھیلیں", ha: "Wasanni {n} · ▶ Fara", id: "{n} permainan · ▶ Main", tl: "{n} laro · ▶ Laro", yo: "Eré {n} · ▶ Ṣeré", ig: "Egwuregwu {n} · ▶ Gwuo", bn: "{n}টি গেম · ▶ খেলুন", ms: "{n} permainan · ▶ Main"},
  "More games": {ar: "ألعاب أخرى", fr: "Plus de jeux", ur: "مزید گیمز", ha: "Ƙarin wasanni", id: "Permainan lainnya", tl: "Iba pang laro", yo: "Àwọn eré míì", ig: "Egwuregwu ndị ọzọ", bn: "আরও গেম", ms: "Lagi permainan"},
  "{n} from the IlmStation team": {ar: "{n} من فريق IlmStation", fr: "{n} de l’équipe IlmStation", ur: "IlmStation ٹیم کی طرف سے {n}", ha: "{n} daga ƙungiyar IlmStation", id: "{n} dari tim IlmStation", tl: "{n} mula sa IlmStation team", yo: "{n} láti ọ̀dọ̀ ẹgbẹ́ IlmStation", ig: "{n} sitere n’otu IlmStation", bn: "IlmStation টিম থেকে {n}টি", ms: "{n} daripada pasukan IlmStation"},
  "Subjects": {ar: "المواد", fr: "Matières", ur: "مضامین", ha: "Darussa", id: "Pelajaran", tl: "Mga paksa", yo: "Àwọn ẹ̀kọ́", ig: "Isiokwu", bn: "বিষয়সমূহ", ms: "Subjek"},
  "Qur’an": {ar: "القرآن", fr: "Coran", ur: "قرآن", ha: "Alƙur’ani", id: "Al-Qur’an", tl: "Qur’an", yo: "Kùránì", ig: "Kọran", bn: "কুরআন", ms: "Al-Quran"},
  "Daily challenge": {ar: "التحدي اليومي", fr: "Défi du jour", ur: "روزانہ چیلنج", ha: "Ƙalubalen yau", id: "Tantangan harian", tl: "Hamon sa araw-araw", yo: "Ìpèníjà ojoojúmọ́", ig: "Ihe ịma aka kwa ụbọchị", bn: "দৈনিক চ্যালেঞ্জ", ms: "Cabaran harian"},
  "{n} questions · one try a day": {ar: "{n} أسئلة · محاولة واحدة يوميًا", fr: "{n} questions · un essai par jour", ur: "{n} سوالات · روزانہ ایک کوشش", ha: "Tambayoyi {n} · gwaji ɗaya a rana", id: "{n} soal · satu kali sehari", tl: "{n} tanong · isang subok bawat araw", yo: "Ìbéèrè {n} · ẹ̀ẹ̀kan lójúmọ́", ig: "Ajụjụ {n} · otu ugboro kwa ụbọchị", bn: "{n}টি প্রশ্ন · দিনে একবার", ms: "{n} soalan · sekali sehari"},
  "You scored {s}/{n} today · new one tomorrow": {ar: "نتيجتك اليوم {s}/{n} · تحدٍّ جديد غدًا", fr: "Ton score : {s}/{n} aujourd’hui · nouveau défi demain", ur: "آج آپ کا اسکور {s}/{n} · کل نیا چیلنج", ha: "Maki {s}/{n} yau · sabo gobe", id: "Skor kamu hari ini {s}/{n} · yang baru besok", tl: "Iskor mo ngayon: {s}/{n} · bago bukas", yo: "O gba {s}/{n} lónìí · tuntun lọ́la", ig: "Ị nwetara {s}/{n} taa · ọhụrụ echi", bn: "আজ আপনার স্কোর {s}/{n} · কাল নতুন", ms: "Skor anda hari ini {s}/{n} · baharu esok"},
  "Start": {ar: "ابدأ", fr: "Commencer", ur: "شروع کریں", ha: "Fara", id: "Mulai", tl: "Simulan", yo: "Bẹ̀rẹ̀", ig: "Malite", bn: "শুরু", ms: "Mula"},
  "Board": {ar: "الترتيب", fr: "Classement", ur: "بورڈ", ha: "Jadawali", id: "Papan skor", tl: "Ranggo", yo: "Àtẹ", ig: "Bọọdụ", bn: "বোর্ড", ms: "Papan"},
  "Questions from": {ar: "الأسئلة من", fr: "Questions tirées de", ur: "سوالات کہاں سے", ha: "Tambayoyi daga", id: "Soal dari", tl: "Mga tanong mula sa", yo: "Àwọn ìbéèrè láti", ig: "Ajụjụ sitere na", bn: "প্রশ্ন কোথা থেকে", ms: "Soalan daripada"},
  "Short surahs (Juz ʿAmma)": {ar: "قصار السور (جزء عمّ)", fr: "Sourates courtes (Juz ʿAmma)", ur: "چھوٹی سورتیں (پارہ عم)", ha: "Gajerun surori (Juz ʿAmma)", id: "Surah pendek (Juz ʿAmma)", tl: "Maiikling surah (Juz ʿAmma)", yo: "Àwọn sùúrà kúkúrú (Juz ʿAmma)", ig: "Surah ndị dị mkpụmkpụ (Juz ʿAmma)", bn: "ছোট সূরা (আম্মা পারা)", ms: "Surah pendek (Juz ʿAmma)"},
  "Last 3 juz (28–30)": {ar: "آخر 3 أجزاء (28–30)", fr: "Les 3 derniers juz (28–30)", ur: "آخری 3 پارے (28–30)", ha: "Juz 3 na ƙarshe (28–30)", id: "3 juz terakhir (28–30)", tl: "Huling 3 juz (28–30)", yo: "Juz 3 tó gbẹ̀yìn (28–30)", ig: "Juz 3 ikpeazụ (28–30)", bn: "শেষ ৩ পারা (২৮–৩০)", ms: "3 juz terakhir (28–30)"},
  "Whole Qur’an": {ar: "القرآن كاملًا", fr: "Tout le Coran", ur: "پورا قرآن", ha: "Alƙur’ani duka", id: "Seluruh Al-Qur’an", tl: "Buong Qur’an", yo: "Gbogbo Kùránì", ig: "Kọran niile", bn: "পুরো কুরআন", ms: "Seluruh Al-Quran"},
  "Memorisation": {ar: "الحفظ", fr: "Mémorisation", ur: "حفظ", ha: "Haddacewa", id: "Hafalan", tl: "Pagsasaulo", yo: "Àkọ́sórí", ig: "Ncheta", bn: "হিফজ", ms: "Hafazan"},
  "Know the Qur’an": {ar: "اعرف القرآن", fr: "Connaître le Coran", ur: "قرآن کو جانیں", ha: "San Alƙur’ani", id: "Mengenal Al-Qur’an", tl: "Kilalanin ang Qur’an", yo: "Mọ Kùránì", ig: "Mara Kọran", bn: "কুরআন জানুন", ms: "Kenali Al-Quran"},
  "Finish the ayah": {ar: "أكمل الآية", fr: "Termine le verset", ur: "آیت مکمل کریں", ha: "Cika ayar", id: "Lengkapi ayatnya", tl: "Tapusin ang ayah", yo: "Parí àyá náà", ig: "Mechaa ayah ahụ", bn: "আয়াতটি সম্পূর্ণ করুন", ms: "Lengkapkan ayat ini"},
  "Fill in the missing words": {ar: "أكمل الكلمات الناقصة", fr: "Complète les mots manquants", ur: "غائب الفاظ مکمل کریں", ha: "Cike kalmomin da suka ɓace", id: "Lengkapi kata yang hilang", tl: "Punan ang mga nawawalang salita", yo: "Fi àwọn ọ̀rọ̀ tó kù kún un", ig: "Dejupụta okwu ndị na-efu", bn: "হারানো শব্দগুলো পূরণ করুন", ms: "Lengkapkan perkataan yang hilang"},
  "Pick the next verse": {ar: "اختر الآية التالية", fr: "Choisis le verset suivant", ur: "اگلی آیت چنیں", ha: "Zaɓi aya ta gaba", id: "Pilih ayat berikutnya", tl: "Piliin ang susunod na ayah", yo: "Yan àyá tó kàn", ig: "Họrọ ayah na-esote", bn: "পরের আয়াত বেছে নিন", ms: "Pilih ayat seterusnya"},
  "Hifz check": {ar: "اختبار الحفظ", fr: "Test de mémorisation", ur: "حفظ کی جانچ", ha: "Gwajin haddace", id: "Cek hafalan", tl: "Pagsusulit sa hifz", yo: "Ìdánwò hifz", ig: "Nlele hifz", bn: "হিফজ পরীক্ষা", ms: "Semak hafazan"},
  "What comes before?": {ar: "ما الآية السابقة؟", fr: "Quel verset vient avant ?", ur: "پچھلی آیت کون سی ہے؟", ha: "Wace aya ce ta gabace ta?", id: "Ayat apa sebelumnya?", tl: "Ano ang naunang ayah?", yo: "Àyá wo ló ṣáájú rẹ̀?", ig: "Kedu ayah bu ụzọ?", bn: "আগের আয়াত কোনটি?", ms: "Apakah ayat sebelumnya?"},
  "Arrange the verse": {ar: "رتّب كلمات الآية", fr: "Remets les mots du verset dans l’ordre", ur: "آیت کے الفاظ ترتیب دیں", ha: "Jera kalmomin ayar", id: "Susun kata-kata ayat ini", tl: "Ayusin ang mga salita ng ayah", yo: "To àwọn ọ̀rọ̀ àyá náà lẹ́sẹẹsẹ", ig: "Hazie okwu ayah ahụ n’usoro", bn: "আয়াতের শব্দগুলো সাজান", ms: "Susun perkataan ayat ini"},
  "How does it begin?": {ar: "بماذا تبدأ؟", fr: "Comment commence-t-elle ?", ur: "کیسے شروع ہوتی ہے؟", ha: "Da me take farawa?", id: "Bagaimana awalnya?", tl: "Paano ito nagsisimula?", yo: "Báwo ló ṣe bẹ̀rẹ̀?", ig: "Kedu ka o si malite?", bn: "কীভাবে শুরু হয়?", ms: "Bagaimana ia bermula?"},
  "How does it end?": {ar: "بماذا تنتهي؟", fr: "Comment se termine-t-elle ?", ur: "کیسے ختم ہوتی ہے؟", ha: "Da me take ƙarewa?", id: "Bagaimana akhirnya?", tl: "Paano ito nagtatapos?", yo: "Báwo ló ṣe parí?", ig: "Kedu ka o si agwụ?", bn: "কীভাবে শেষ হয়?", ms: "Bagaimana ia berakhir?"},
  "Find the mistake": {ar: "أين الخطأ؟", fr: "Trouve l’erreur", ur: "غلطی تلاش کریں", ha: "Nemo kuskuren", id: "Temukan kesalahannya", tl: "Hanapin ang mali", yo: "Wá àṣìṣe náà", ig: "Chọta njehie ahụ", bn: "ভুলটি খুঁজুন", ms: "Cari kesilapannya"},
  "Guess the surah": {ar: "خمّن السورة", fr: "Devine la sourate", ur: "سورت پہچانیں", ha: "Gane surar", id: "Tebak suratnya", tl: "Hulaan ang surah", yo: "Dá sùúrà náà mọ̀", ig: "Chọpụta surah ahụ", bn: "সূরাটি চিনুন", ms: "Teka surahnya"},
  "Which ayah number?": {ar: "ما رقم الآية؟", fr: "Quel numéro de verset ?", ur: "آیت نمبر کون سا؟", ha: "Aya ta nawa?", id: "Ayat ke berapa?", tl: "Anong numero ng ayah?", yo: "Àyá mélòó?", ig: "Ayah nke ole?", bn: "কত নম্বর আয়াত?", ms: "Ayat ke berapa?"},
  "Makkah or Madinah?": {ar: "مكية أم مدنية؟", fr: "La Mecque ou Médine ?", ur: "مکی یا مدنی؟", ha: "Makka ko Madina?", id: "Makkah atau Madinah?", tl: "Makkah o Madinah?", yo: "Mẹ́kà tàbí Mẹ́dínà?", ig: "Makkah ka ọ bụ Madinah?", bn: "মক্কা না মদিনা?", ms: "Makkah atau Madinah?"},
  "Mixed": {ar: "منوّعة", fr: "Mélange", ur: "ملی جلی", ha: "Gauraye", id: "Campuran", tl: "Halo-halo", yo: "Àdàlù", ig: "Agwakọtara", bn: "মিশ্র", ms: "Campuran"},
  "The last word is missing. Pick it.": {ar: "الكلمة الأخيرة ناقصة. اخترها.", fr: "Le dernier mot manque. Choisis-le.", ur: "آخری لفظ غائب ہے۔ اسے چنیں۔", ha: "Kalmar ƙarshe ta ɓace. Zaɓe ta.", id: "Kata terakhir hilang. Pilihlah.", tl: "Nawawala ang huling salita. Piliin ito.", yo: "Ọ̀rọ̀ ìkẹyìn kò sí. Yàn án.", ig: "Okwu ikpeazụ na-efu. Họrọ ya.", bn: "শেষ শব্দটি নেই। বেছে নিন।", ms: "Perkataan terakhir hilang. Pilihlah."},
  "A few words are missing. Pick the right ones.": {ar: "بعض الكلمات ناقصة. اختر الصحيحة.", fr: "Quelques mots manquent. Choisis les bons.", ur: "کچھ الفاظ غائب ہیں۔ صحیح چنیں۔", ha: "Wasu kalmomi sun ɓace. Zaɓi daidai.", id: "Beberapa kata hilang. Pilih yang benar.", tl: "May ilang nawawalang salita. Piliin ang tama.", yo: "Ọ̀rọ̀ díẹ̀ kò sí. Yan èyí tó tọ́.", ig: "Okwu ole na ole na-efu. Họrọ nke ziri ezi.", bn: "কয়েকটি শব্দ নেই। সঠিকগুলো বেছে নিন।", ms: "Beberapa perkataan hilang. Pilih yang betul."},
  "Go through a surah, one verse after another.": {ar: "تنقّل في السورة آيةً بعد آية.", fr: "Parcours une sourate, verset après verset.", ur: "سورت میں آیت بہ آیت آگے بڑھیں۔", ha: "Bi sura aya bayan aya.", id: "Telusuri surah, ayat demi ayat.", tl: "Daanan ang surah, isa-isang ayah.", yo: "Lọ nínú sùúrà, àyá kan lẹ́yìn òmíràn.", ig: "Gaa n’ime surah, otu ayah n’otu n’otu.", bn: "সূরা ধরে আয়াতের পর আয়াত এগোন।", ms: "Lalui surah, ayat demi ayat."},
  "No choices. Recite the missing word from memory.": {ar: "بلا خيارات. اقرأ الكلمة الناقصة من حفظك.", fr: "Sans choix. Récite le mot manquant de mémoire.", ur: "کوئی آپشن نہیں۔ غائب لفظ زبانی پڑھیں۔", ha: "Babu zaɓi. Karanta kalmar da ta ɓace daga haddarka.", id: "Tanpa pilihan. Lafalkan kata yang hilang dari hafalan.", tl: "Walang pagpipilian. Bigkasin ang nawawalang salita mula sa memorya.", yo: "Kò sí àṣàyàn. Ka ọ̀rọ̀ tó kù láti orí.", ig: "Enweghị nhọrọ. Gụọ okwu na-efu site n’isi.", bn: "কোনো বিকল্প নেই। মুখস্থ থেকে হারানো শব্দটি পড়ুন।", ms: "Tiada pilihan. Baca perkataan yang hilang dari hafalan."},
  "Pick the verse before this one.": {ar: "اختر الآية التي قبلها.", fr: "Choisis le verset d’avant.", ur: "اس سے پہلے والی آیت چنیں۔", ha: "Zaɓi ayar da ke gabanta.", id: "Pilih ayat sebelum ini.", tl: "Piliin ang ayah bago nito.", yo: "Yan àyá tó ṣáájú èyí.", ig: "Họrọ ayah tupu nke a.", bn: "এর আগের আয়াতটি বেছে নিন।", ms: "Pilih ayat sebelum ini."},
  "Tap the words in the right order.": {ar: "اضغط الكلمات بالترتيب الصحيح.", fr: "Touche les mots dans le bon ordre.", ur: "الفاظ کو درست ترتیب میں دبائیں۔", ha: "Taɓa kalmomin bisa tsari.", id: "Ketuk kata-kata sesuai urutan.", tl: "I-tap ang mga salita sa tamang ayos.", yo: "Tẹ àwọn ọ̀rọ̀ ní ètò tó tọ́.", ig: "Pịa okwu ndị ahụ n’usoro ziri ezi.", bn: "সঠিক ক্রমে শব্দগুলোতে চাপুন।", ms: "Ketik perkataan mengikut susunan."},
  "Pick the first verse of a surah.": {ar: "اختر أول آية في السورة.", fr: "Choisis le premier verset d’une sourate.", ur: "سورت کی پہلی آیت چنیں۔", ha: "Zaɓi ayar farko ta sura.", id: "Pilih ayat pertama surah.", tl: "Piliin ang unang ayah ng surah.", yo: "Yan àyá àkọ́kọ́ sùúrà.", ig: "Họrọ ayah mbụ nke surah.", bn: "সূরার প্রথম আয়াতটি বেছে নিন।", ms: "Pilih ayat pertama surah."},
  "Pick the last verse of a surah.": {ar: "اختر آخر آية في السورة.", fr: "Choisis le dernier verset d’une sourate.", ur: "سورت کی آخری آیت چنیں۔", ha: "Zaɓi ayar ƙarshe ta sura.", id: "Pilih ayat terakhir surah.", tl: "Piliin ang huling ayah ng surah.", yo: "Yan àyá ìkẹyìn sùúrà.", ig: "Họrọ ayah ikpeazụ nke surah.", bn: "সূরার শেষ আয়াতটি বেছে নিন।", ms: "Pilih ayat terakhir surah."},
  "One word was swapped. Tap it.": {ar: "تم تبديل كلمة. اضغط عليها.", fr: "Un mot a été changé. Touche-le.", ur: "ایک لفظ بدل دیا گیا ہے۔ اسے دبائیں۔", ha: "An canza kalma ɗaya. Taɓa ta.", id: "Satu kata ditukar. Ketuk kata itu.", tl: "May isang salitang pinalitan. I-tap ito.", yo: "Wọ́n pààrọ̀ ọ̀rọ̀ kan. Tẹ̀ ẹ́.", ig: "Agbanwere otu okwu. Pịa ya.", bn: "একটি শব্দ বদলানো হয়েছে। সেটিতে চাপুন।", ms: "Satu perkataan ditukar. Ketiklah."},
  "Hear a reciter. Which surah is it?": {ar: "استمع إلى القارئ. ما السورة؟", fr: "Écoute un récitateur. Quelle sourate ?", ur: "قاری کو سنیں۔ کون سی سورت ہے؟", ha: "Saurari mai karatu. Wace sura ce?", id: "Dengarkan qari. Surah apa ini?", tl: "Pakinggan ang qari. Anong surah ito?", yo: "Tẹ́tí sí olùkà. Sùúrà wo ni?", ig: "Gee onye na-agụ ntị. Kedu surah ọ bụ?", bn: "কারীর তিলাওয়াত শুনুন। কোন সূরা?", ms: "Dengar qari. Surah apakah ini?"},
  "Pick the verse number.": {ar: "اختر رقم الآية.", fr: "Choisis le numéro du verset.", ur: "آیت کا نمبر چنیں۔", ha: "Zaɓi lambar ayar.", id: "Pilih nomor ayat.", tl: "Piliin ang numero ng ayah.", yo: "Yan nọ́mbà àyá náà.", ig: "Họrọ nọmba ayah.", bn: "আয়াতের নম্বর বেছে নিন।", ms: "Pilih nombor ayat."},
  "Where was this surah revealed?": {ar: "أين نزلت هذه السورة؟", fr: "Où cette sourate a-t-elle été révélée ?", ur: "یہ سورت کہاں نازل ہوئی؟", ha: "A ina aka saukar da wannan sura?", id: "Di mana surah ini turun?", tl: "Saan ibinaba ang surah na ito?", yo: "Níbo ni wọ́n ti sọ sùúrà yìí kalẹ̀?", ig: "Ebee ka e zitere surah a?", bn: "এই সূরা কোথায় নাযিল হয়েছে?", ms: "Di manakah surah ini diturunkan?"},
  "Pick the meaning in your language.": {ar: "اختر المعنى بلغتك.", fr: "Choisis le sens dans ta langue.", ur: "اپنی زبان میں مطلب چنیں۔", ha: "Zaɓi ma’ana a yarenka.", id: "Pilih artinya dalam bahasamu.", tl: "Piliin ang kahulugan sa iyong wika.", yo: "Yan ìtumọ̀ ní èdè rẹ.", ig: "Họrọ ihe ọ pụtara n’asụsụ gị.", bn: "আপনার ভাষায় অর্থটি বেছে নিন।", ms: "Pilih maksud dalam bahasa anda."},
  "A bit of every game.": {ar: "شيء من كل لعبة.", fr: "Un peu de chaque jeu.", ur: "ہر گیم سے تھوڑا سا۔", ha: "Kaɗan daga kowane wasa.", id: "Sedikit dari setiap permainan.", tl: "Kaunti sa bawat laro.", yo: "Díẹ̀ nínú gbogbo eré.", ig: "Ntakịrị n’egwuregwu ọ bụla.", bn: "প্রতিটি গেম থেকে একটু।", ms: "Sedikit daripada setiap permainan."},
  "Games": {ar: "الألعاب", fr: "Jeux", ur: "گیمز", ha: "Wasanni", id: "Permainan", tl: "Mga laro", yo: "Eré", ig: "Egwuregwu", bn: "গেম", ms: "Permainan"},
  "Question {n} of {t}": {ar: "السؤال {n} من {t}", fr: "Question {n} sur {t}", ur: "سوال {n} از {t}", ha: "Tambaya {n} cikin {t}", id: "Soal {n} dari {t}", tl: "Tanong {n} sa {t}", yo: "Ìbéèrè {n} nínú {t}", ig: "Ajụjụ {n} n’ime {t}", bn: "প্রশ্ন {n} / {t}", ms: "Soalan {n} daripada {t}"},
  "Easy": {ar: "سهل", fr: "Facile", ur: "آسان", ha: "Mai sauƙi", id: "Mudah", tl: "Madali", yo: "Rọrùn", ig: "Dị mfe", bn: "সহজ", ms: "Mudah"},
  "Medium": {ar: "متوسط", fr: "Moyen", ur: "درمیانہ", ha: "Matsakaici", id: "Sedang", tl: "Katamtaman", yo: "Àárín", ig: "Etiti", bn: "মাঝারি", ms: "Sederhana"},
  "Hard": {ar: "صعب", fr: "Difficile", ur: "مشکل", ha: "Mai wuya", id: "Sulit", tl: "Mahirap", yo: "Le", ig: "Siri ike", bn: "কঠিন", ms: "Sukar"},
  "From memory": {ar: "من الحفظ", fr: "De mémoire", ur: "زبانی", ha: "Daga hadda", id: "Dari hafalan", tl: "Mula sa memorya", yo: "Láti orí", ig: "Site n’isi", bn: "মুখস্থ থেকে", ms: "Dari hafalan"},
  "Listen": {ar: "استمع", fr: "Écouter", ur: "سنیں", ha: "Saurara", id: "Dengar", tl: "Pakinggan", yo: "Gbọ́", ig: "Gee ntị", bn: "শুনুন", ms: "Dengar"},
  "Listen (hint)": {ar: "استمع (تلميح)", fr: "Écouter (indice)", ur: "سنیں (اشارہ)", ha: "Saurara (alama)", id: "Dengar (petunjuk)", tl: "Pakinggan (pahiwatig)", yo: "Gbọ́ (àmì)", ig: "Gee ntị (ntụaka)", bn: "শুনুন (ইঙ্গিত)", ms: "Dengar (petunjuk)"},
  "Next question": {ar: "السؤال التالي", fr: "Question suivante", ur: "اگلا سوال", ha: "Tambaya ta gaba", id: "Soal berikutnya", tl: "Susunod na tanong", yo: "Ìbéèrè tó kàn", ig: "Ajụjụ ọzọ", bn: "পরের প্রশ্ন", ms: "Soalan seterusnya"},
  "See my score": {ar: "اعرض نتيجتي", fr: "Voir mon score", ur: "میرا اسکور دیکھیں", ha: "Duba makina", id: "Lihat skorku", tl: "Tingnan ang iskor ko", yo: "Wo àmì mi", ig: "Lee akara m", bn: "আমার স্কোর দেখুন", ms: "Lihat skor saya"},
  "Moving on…": {ar: "ننتقل…", fr: "On continue…", ur: "آگے بڑھ رہے ہیں…", ha: "Ana ci gaba…", id: "Lanjut…", tl: "Susunod na…", yo: "À ń tẹ̀síwájú…", ig: "Na-aga n’ihu…", bn: "এগোচ্ছি…", ms: "Seterusnya…"},
  "Stay here": {ar: "ابقَ هنا", fr: "Rester ici", ur: "یہیں رکیں", ha: "Tsaya nan", id: "Tetap di sini", tl: "Manatili rito", yo: "Dúró síbí", ig: "Nọrọ ebe a", bn: "এখানে থাকুন", ms: "Kekal di sini"},
  "Tap Next when you’re ready.": {ar: "اضغط «التالي» عندما تكون جاهزًا.", fr: "Touche Suivant quand tu es prêt.", ur: "تیار ہوں تو اگلا دبائیں۔", ha: "Taɓa Gaba idan ka shirya.", id: "Ketuk Berikutnya jika sudah siap.", tl: "I-tap ang Susunod kapag handa ka na.", yo: "Tẹ Èyí tó kàn nígbà tí o bá ṣetán.", ig: "Pịa Ọzọ mgbe ị dị njikere.", bn: "প্রস্তুত হলে পরেরটিতে চাপুন।", ms: "Ketik Seterusnya apabila sedia."},
  "Listening to the verse…": {ar: "الاستماع إلى الآية…", fr: "Écoute du verset…", ur: "آیت سنی جا رہی ہے…", ha: "Ana sauraron ayar…", id: "Mendengarkan ayat…", tl: "Pinakikinggan ang ayah…", yo: "À ń gbọ́ àyá náà…", ig: "Na-ege ayah ntị…", bn: "আয়াত শোনা হচ্ছে…", ms: "Mendengar ayat…"},
  "Recite the missing word from memory, then tap to check.": {ar: "اقرأ الكلمة الناقصة من حفظك، ثم اضغط للتحقق.", fr: "Récite le mot manquant de mémoire, puis touche pour vérifier.", ur: "غائب لفظ زبانی پڑھیں، پھر جانچنے کے لیے دبائیں۔", ha: "Karanta kalmar da ta ɓace daga hadda, sannan ka taɓa don dubawa.", id: "Lafalkan kata yang hilang dari hafalan, lalu ketuk untuk cek.", tl: "Bigkasin ang nawawalang salita mula sa memorya, saka i-tap para tingnan.", yo: "Ka ọ̀rọ̀ tó kù láti orí, lẹ́yìn náà tẹ̀ láti wò ó.", ig: "Gụọ okwu na-efu site n’isi, wee pịa ka i lelee.", bn: "মুখস্থ থেকে হারানো শব্দটি পড়ুন, তারপর যাচাই করতে চাপুন।", ms: "Baca perkataan yang hilang dari hafalan, kemudian ketik untuk semak."},
  "I knew it": {ar: "عرفتها", fr: "Je savais", ur: "مجھے یاد تھا", ha: "Na sani", id: "Aku tahu", tl: "Alam ko", yo: "Mo mọ̀ ọ́n", ig: "Amaara m ya", bn: "আমি জানতাম", ms: "Saya tahu"},
  "I didn’t": {ar: "لم أعرفها", fr: "Je ne savais pas", ur: "یاد نہیں تھا", ha: "Ban sani ba", id: "Aku tidak tahu", tl: "Hindi ko alam", yo: "Mi ò mọ̀ ọ́n", ig: "Amaghị m", bn: "জানতাম না", ms: "Saya tidak tahu"},
  "The reciter reads it after you answer, so the mistake isn’t given away.": {ar: "يقرؤها القارئ بعد إجابتك حتى لا يُكشف الخطأ.", fr: "Le récitateur la lit après ta réponse, pour ne pas révéler l’erreur.", ur: "قاری آپ کے جواب کے بعد پڑھے گا تاکہ غلطی ظاہر نہ ہو۔", ha: "Mai karatu zai karanta bayan ka amsa, don kada a tona kuskuren.", id: "Qari membacanya setelah kamu menjawab, agar kesalahannya tidak ketahuan.", tl: "Bibigkasin ito ng qari pagkasagot mo, para hindi mabunyag ang mali.", yo: "Olùkà yóò kà á lẹ́yìn ìdáhùn rẹ, kí àṣìṣe náà má bàa hàn.", ig: "Onye na-agụ ga-agụ ya mgbe ị zachara, ka njehie ahụ ghara ịpụta ìhè.", bn: "উত্তর দেওয়ার পর কারী পড়বেন, যাতে ভুলটি ধরা না পড়ে।", ms: "Qari membacanya selepas anda menjawab supaya kesilapan tidak terdedah."},
  "The right word:": {ar: "الكلمة الصحيحة:", fr: "Le bon mot :", ur: "درست لفظ:", ha: "Kalmar da ta dace:", id: "Kata yang benar:", tl: "Ang tamang salita:", yo: "Ọ̀rọ̀ tó tọ́:", ig: "Okwu ziri ezi:", bn: "সঠিক শব্দ:", ms: "Perkataan yang betul:"},
  "Time’s up": {ar: "انتهى الوقت", fr: "Temps écoulé", ur: "وقت ختم", ha: "Lokaci ya ƙare", id: "Waktu habis", tl: "Ubos na ang oras", yo: "Àkókò ti tán", ig: "Oge agwụla", bn: "সময় শেষ", ms: "Masa tamat"},
  "Tap the words below, starting with the first word (right to left).": {ar: "اضغط الكلمات بالأسفل، بدءًا بالكلمة الأولى (من اليمين إلى اليسار).", fr: "Touche les mots ci-dessous, en commençant par le premier (de droite à gauche).", ur: "نیچے کے الفاظ دبائیں، پہلے لفظ سے شروع کریں (دائیں سے بائیں)۔", ha: "Taɓa kalmomin da ke ƙasa, farawa da kalma ta farko (daga dama zuwa hagu).", id: "Ketuk kata di bawah, mulai dari kata pertama (kanan ke kiri).", tl: "I-tap ang mga salita sa ibaba, simula sa unang salita (kanan pakaliwa).", yo: "Tẹ àwọn ọ̀rọ̀ ìsàlẹ̀, bẹ̀rẹ̀ láti ọ̀rọ̀ àkọ́kọ́ (ọ̀tún sí òsì).", ig: "Pịa okwu ndị dị n’okpuru, bido n’okwu mbụ (site n’aka nri gaa n’aka ekpe).", bn: "নিচের শব্দগুলোতে চাপুন, প্রথম শব্দ থেকে শুরু করে (ডান থেকে বামে)।", ms: "Ketik perkataan di bawah, bermula dengan perkataan pertama (kanan ke kiri)."},
  "Clear": {ar: "مسح", fr: "Effacer", ur: "صاف کریں", ha: "Share", id: "Hapus", tl: "Burahin", yo: "Pa á rẹ́", ig: "Hichapụ", bn: "মুছুন", ms: "Kosongkan"},
  "Couldn’t load the question. Check your internet.": {ar: "تعذّر تحميل السؤال. تحقّق من الإنترنت.", fr: "Impossible de charger la question. Vérifie ta connexion.", ur: "سوال لوڈ نہیں ہو سکا۔ انٹرنیٹ چیک کریں۔", ha: "Ba a iya loda tambayar ba. Duba intanet ɗinka.", id: "Soal gagal dimuat. Periksa internetmu.", tl: "Hindi ma-load ang tanong. Suriin ang internet mo.", yo: "Kò ṣeé ṣí ìbéèrè náà. Ṣàyẹ̀wò íńtánẹ́ẹ̀tì rẹ.", ig: "Enweghị ike ibudata ajụjụ ahụ. Lelee ịntanetị gị.", bn: "প্রশ্ন লোড হয়নি। ইন্টারনেট দেখুন।", ms: "Soalan gagal dimuatkan. Semak internet anda."},
  "Try again": {ar: "حاول مرة أخرى", fr: "Réessayer", ur: "دوبارہ کوشش کریں", ha: "Sake gwadawa", id: "Coba lagi", tl: "Subukan muli", yo: "Gbìyànjú lẹ́ẹ̀kan sí i", ig: "Nwaa ọzọ", bn: "আবার চেষ্টা করুন", ms: "Cuba lagi"},
  "Ayah {n}": {ar: "الآية {n}", fr: "Verset {n}", ur: "آیت {n}", ha: "Aya ta {n}", id: "Ayat {n}", tl: "Ayah {n}", yo: "Àyá {n}", ig: "Ayah {n}", bn: "আয়াত {n}", ms: "Ayat {n}"},
  "Makkah": {ar: "مكة", fr: "La Mecque", ur: "مکہ", ha: "Makka", id: "Makkah", tl: "Makkah", yo: "Mẹ́kà", ig: "Makkah", bn: "মক্কা", ms: "Makkah"},
  "Madinah": {ar: "المدينة", fr: "Médine", ur: "مدینہ", ha: "Madina", id: "Madinah", tl: "Madinah", yo: "Mẹ́dínà", ig: "Madinah", bn: "মদিনা", ms: "Madinah"},
  "Surah": {ar: "سورة", fr: "Sourate", ur: "سورہ", ha: "Surat", id: "Surah", tl: "Surah", yo: "Sùúrà", ig: "Surah", bn: "সূরা", ms: "Surah"},
  "Mā shā’ Allāh!": {ar: "ما شاء الله!", fr: "Mā shā’ Allāh !", ur: "ماشاءاللہ!", ha: "Mā shā’ Allāh!", id: "Mā shā’ Allāh!", tl: "Mā shā’ Allāh!", yo: "Mā shā’ Allāh!", ig: "Mā shā’ Allāh!", bn: "মাশাআল্লাহ!", ms: "Mā shā’ Allāh!"},
  "Bārak Allāhu fīk!": {ar: "بارك الله فيك!", fr: "Bārak Allāhu fīk !", ur: "بارک اللہ فیک!", ha: "Bārak Allāhu fīk!", id: "Bārak Allāhu fīk!", tl: "Bārak Allāhu fīk!", yo: "Bārak Allāhu fīk!", ig: "Bārak Allāhu fīk!", bn: "বারাকাল্লাহু ফিক!", ms: "Bārak Allāhu fīk!"},
  "Keep going!": {ar: "واصل!", fr: "Continue !", ur: "جاری رکھیں!", ha: "Ci gaba!", id: "Terus semangat!", tl: "Ituloy mo!", yo: "Máa bá a lọ!", ig: "Gaa n’ihu!", bn: "চালিয়ে যান!", ms: "Teruskan!"},
  "{s} out of {t}": {ar: "{s} من {t}", fr: "{s} sur {t}", ur: "{t} میں سے {s}", ha: "{s} cikin {t}", id: "{s} dari {t}", tl: "{s} sa {t}", yo: "{s} nínú {t}", ig: "{s} n’ime {t}", bn: "{t}-এর মধ্যে {s}", ms: "{s} daripada {t}"},
  "Play again": {ar: "العب مرة أخرى", fr: "Rejouer", ur: "دوبارہ کھیلیں", ha: "Sake wasa", id: "Main lagi", tl: "Maglaro muli", yo: "Tún ṣeré", ig: "Gwuo ọzọ", bn: "আবার খেলুন", ms: "Main lagi"},
  "Back to games": {ar: "العودة إلى الألعاب", fr: "Retour aux jeux", ur: "گیمز پر واپس", ha: "Koma wasanni", id: "Kembali ke permainan", tl: "Bumalik sa mga laro", yo: "Padà sí eré", ig: "Laghachi na egwuregwu", bn: "গেমে ফিরে যান", ms: "Kembali ke permainan"},
  "Couldn’t save your score to the board.": {ar: "تعذّر حفظ نتيجتك في الترتيب.", fr: "Impossible d’enregistrer ton score.", ur: "آپ کا اسکور محفوظ نہیں ہو سکا۔", ha: "Ba a iya ajiye makinka ba.", id: "Skormu gagal disimpan.", tl: "Hindi na-save ang iskor mo.", yo: "Kò ṣeé fi àmì rẹ pamọ́.", ig: "Enweghị ike ịchekwa akara gị.", bn: "আপনার স্কোর সংরক্ষণ করা যায়নি।", ms: "Skor anda gagal disimpan."},
  "Today’s board": {ar: "ترتيب اليوم", fr: "Classement du jour", ur: "آج کا بورڈ", ha: "Jadawalin yau", id: "Papan skor hari ini", tl: "Ranggo ngayong araw", yo: "Àtẹ ti òní", ig: "Bọọdụ taa", bn: "আজকের বোর্ড", ms: "Papan hari ini"},
  "Couldn’t load the board.": {ar: "تعذّر تحميل الترتيب.", fr: "Impossible de charger le classement.", ur: "بورڈ لوڈ نہیں ہو سکا۔", ha: "Ba a iya loda jadawali ba.", id: "Papan skor gagal dimuat.", tl: "Hindi ma-load ang ranggo.", yo: "Kò ṣeé ṣí àtẹ náà.", ig: "Enweghị ike ibudata bọọdụ.", bn: "বোর্ড লোড হয়নি।", ms: "Papan gagal dimuatkan."},
  "{n} players today": {ar: "{n} لاعبين اليوم", fr: "{n} joueurs aujourd’hui", ur: "آج {n} کھلاڑی", ha: "’Yan wasa {n} yau", id: "{n} pemain hari ini", tl: "{n} manlalaro ngayon", yo: "Òṣèré {n} lónìí", ig: "Ndị egwuregwu {n} taa", bn: "আজ {n} জন খেলোয়াড়", ms: "{n} pemain hari ini"},
  " · you are #{n}": {ar: " · ترتيبك #{n}", fr: " · tu es n°{n}", ur: " · آپ #{n} ہیں", ha: " · kai ne na {n}", id: " · kamu #{n}", tl: " · ikaw ay #{n}", yo: " · ìwọ ni #{n}", ig: " · ị bụ #{n}", bn: " · আপনি #{n}", ms: " · anda #{n}"},
  "No one yet. Be the first!": {ar: "لا أحد بعد. كن الأول!", fr: "Personne encore. Sois le premier !", ur: "ابھی کوئی نہیں۔ پہلے بنیں!", ha: "Babu kowa tukuna. Ka zama na farko!", id: "Belum ada. Jadilah yang pertama!", tl: "Wala pa. Maging una!", yo: "Kò sí ẹnìkan síbẹ̀. Jẹ́ àkọ́kọ́!", ig: "Ọ dịbeghị onye. Bụrụ onye mbụ!", bn: "এখনও কেউ নেই। প্রথম হন!", ms: "Belum ada. Jadilah yang pertama!"},
  "(you)": {ar: "(أنت)", fr: "(toi)", ur: "(آپ)", ha: "(kai)", id: "(kamu)", tl: "(ikaw)", yo: "(ìwọ)", ig: "(gị)", bn: "(আপনি)", ms: "(anda)"},
  "Pick the next verse: which surah?": {ar: "اختر الآية التالية: أي سورة؟", fr: "Verset suivant : quelle sourate ?", ur: "اگلی آیت: کون سی سورت؟", ha: "Aya ta gaba: wace sura?", id: "Ayat berikutnya: surah apa?", tl: "Susunod na ayah: aling surah?", yo: "Àyá tó kàn: sùúrà wo?", ig: "Ayah na-esote: kedu surah?", bn: "পরের আয়াত: কোন সূরা?", ms: "Ayat seterusnya: surah mana?"},
  "Surprise me": {ar: "فاجئني", fr: "Surprends-moi", ur: "حیران کریں", ha: "Zaɓa mini", id: "Pilihkan acak", tl: "Sorpresahin mo ako", yo: "Yàn fún mi", ig: "Họrọọ m", bn: "চমকে দিন", ms: "Pilih rawak"},
  "Next verse": {ar: "الآية التالية", fr: "Verset suivant", ur: "اگلی آیت", ha: "Aya ta gaba", id: "Ayat berikutnya", tl: "Susunod na ayah", yo: "Àyá tó kàn", ig: "Ayah na-esote", bn: "পরের আয়াত", ms: "Ayat seterusnya"},
};
/** Quiz screen text in the user's language ({n}, {s}, {t} filled in). */
function useT() {
  const { lang } = useLanguage();
  return (en: string, vars: Record<string, string | number> = {}) => {
    let out = lang === "en" ? en : QT[en]?.[lang] ?? en;
    for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, String(v));
    return out;
  };
}
/** The right answer as words in the user's language, for questions with nothing else to read after answering. */
export function answerText(q: Q, lang: string): string | undefined {
  if (q.kind !== "choice") return undefined;
  const o = q.options[q.answer]; if (!o || o.arabic) return undefined;
  return o.loc ? (o.loc[lang] ?? o.label) : (lang === "ar" || lang === "ur") && o.ar ? o.ar : trIn(lang, o.label);
}
/** Text the voice can read: ﷺ written out, curly quotes and dashes made plain (the voice server refuses symbols it doesn't know). */
const SALLA: Record<string, string> = { ar: "صلى الله عليه وسلم", ur: "صلی اللہ علیہ وسلم" };
export function speakable(text: string, lang: string) {
  return text.replace(/\s*ﷺ/g, ` ${SALLA[lang] ?? "sallallahu alayhi wa sallam"}`).replace(/[‘’ʿʾ]/g, "'").replace(/[“”«»]/g, "\"").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/\s+/g, " ").trim();
}
export const guideUrl = (text: string, lang: string) => `/api/tts?text=${encodeURIComponent(speakable(text, lang))}&lang=${lang}&who=adult`;

/* ---------------- screens ---------------- */

/** Adult Play → Games & quizzes. */
export function AdultGames() {
  const tr = useT();
  const [pack, setPack] = useState<Pack | null>(null);
  const [more, setMore] = useState(false);
  const adminGames = useAdminGames("all");
  if (more) return <div><Button variant="outline" onClick={() => setMore(false)}>← {tr("Games & quizzes")}</Button><div className="mt-4"><KidGames audience="all" /></div></div>;
  if (pack?.id === "hadith") return <HadithPack onBack={() => setPack(null)} />;
  if (pack?.id === "qiraah") return <QiraahPack onBack={() => setPack(null)} />;
  if (pack?.id === "fiqh") return <FiqhPack onBack={() => setPack(null)} />;
  if (pack?.id === "dua") return <DuaPack onBack={() => setPack(null)} />;
  if (pack?.id === "seerah") return <SeerahPack onBack={() => setPack(null)} />;
  if (pack?.id === "arabiyyah") return <ArabiyyahPack onBack={() => setPack(null)} />;
  if (pack) return <QuranPack onBack={() => setPack(null)} />;
  return <div className="iq-rise">
    <p className="text-xs font-bold uppercase text-muted-foreground">{tr("Play and learn")}</p>
    <h1 className="font-serif text-5xl leading-none">{tr("Games & quizzes")}</h1>
    <p className="mt-3 text-lg text-muted-foreground">{tr("Pick a subject. Every right answer earns XP.")}</p>
    <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">{PACKS.map((p, i) => { const Icon = p.icon; return <button key={p.id} disabled={!p.live} onClick={() => setPack(p)}
      style={{ background: p.bg, animationDelay: `${i * 50}ms` }} data-wide={i === PACKS.length - 1 && PACKS.length % 2 ? "" : undefined}
      className={cn("iq-rise group relative isolate flex min-h-44 data-[wide]:col-span-2 sm:data-[wide]:col-span-1 flex-col justify-between overflow-hidden rounded-[1.4rem] border-[2.5px] border-[#1c1a17] p-4 text-start text-[#1c1a17] shadow-[0_5px_0_#1c1a17] transition", p.live ? "hover:-translate-y-1 hover:shadow-[0_8px_0_#1c1a17] active:translate-y-1 active:shadow-[0_1px_0_#1c1a17]" : "opacity-60")}>
      <span aria-hidden dir="rtl" lang="ar" className="pointer-events-none absolute -bottom-10 right-1 -z-10 font-arabic text-[9.5rem] leading-none text-[#1c1a17] opacity-[0.09] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">{p.mark}</span>
      <span className="flex items-start justify-between gap-2">
        <span className="grid size-12 place-items-center rounded-2xl border-[2.5px] border-[#1c1a17] bg-[#fffaf0] shadow-[0_3px_0_#1c1a17] transition-transform group-hover:-rotate-6"><Icon className="size-6" strokeWidth={2.25} /></span>
        {!p.live && <span className="rounded-full border-2 border-[#1c1a17] bg-[#fffaf0]/80 px-2 py-0.5 text-[11px] font-extrabold">{tr("Coming soon")}</span>}
      </span>
      <span className="mt-4 block">
        <b className="block font-serif text-[1.7rem] leading-[1.05] sm:text-3xl">{tr(p.title)}</b>
        <span dir="rtl" lang="ar" className="inline-block font-arabic text-lg leading-snug opacity-75">{p.arabic}</span>
        {p.live && <br />}{p.live && <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-[#1c1a17] px-3 py-1 text-xs font-bold text-[#fffaf0]"><PlayIcon className="size-3 fill-current" /> {tr("Play")}</span>}
      </span>
    </button>; })}</div>
    {adminGames.length > 0 && <button onClick={() => setMore(true)} className="mt-6 flex w-full items-center justify-between border-2 border-foreground bg-background p-5 text-start shadow-brutal">
      <span><b className="block font-serif text-2xl">{tr("More games")}</b><span className="text-sm text-muted-foreground">{tr("{n} from the IlmStation team", { n: adminGames.length })}</span></span><ChevronRight />
    </button>}
  </div>;
}

function QuranPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  const [daily, setDaily] = useState<"play" | "board" | null>(null);
  const [choosingSurah, setChoosingSurah] = useState(false);
  const [surah, setSurah] = useState<number | undefined>();
  const [level, setLevel] = useState(() => { try { return localStorage.getItem("iq_qlevel") ?? "easy"; } catch { return "easy"; } });
  const reciter = "mixed"; // the app mixes the reciters evenly
  useEffect(() => { try { localStorage.setItem("iq_qlevel", level); } catch { /* ignore */ } }, [level]);
  const guide = true; // questions are always read aloud in the user's language
  const today = utcDay();
  const played = (() => { try { return localStorage.getItem(`iq_qdaily_${today}`); } catch { return null; } })();
  const [pickingJuz, setPickingJuz] = useState(false);

  if (daily === "board") return <div className="iq-rise mx-auto max-w-2xl"><Button variant="outline" onClick={() => setDaily(null)}>← {tr("Qur’an")}</Button><div className="mt-4"><DailyBoard date={today} /></div></div>;
  if (daily === "play") return <QuizRun title="Daily challenge" daily guide={guide} start={() => quranSession("daily", { level: "medium", reciter: "mixed" })} xpLevel="Intermediate" topic="Qur’an: Daily challenge" onExit={() => setDaily(null)} />;
  if (mode) return <QuizRun title={mode.title} guide={guide} start={() => quranSession(mode.id, { level, reciter, surah })} xpLevel={xpLevelOf(level)} topic={`Qur’an: ${mode.title}`} onExit={() => { setMode(null); setSurah(undefined); }} />;

  if (choosingSurah) return <div className="iq-rise">
    <Button variant="outline" onClick={() => setChoosingSurah(false)}>← {tr("Qur’an")}</Button>
    <h1 className="mt-4 flex items-center gap-3 font-serif text-4xl"><span className="rounded-xl" style={{ background: packOf("quran").bg }}><IconTile icon={ChevronsDown} /></span>{tr("Pick the next verse: which surah?")}</h1>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <button onClick={() => { setChoosingSurah(false); setMode({ id: "chain", title: "Pick the next verse", emoji: "📿", blurb: "" }); }} className="border-2 border-foreground bg-primary p-3 font-bold">🎲 {tr("Surprise me")}</button>
      {levelSurahs(level).filter((s) => s.ayahs >= 3).map((s) => <button key={s.n} onClick={() => { setSurah(s.n); setChoosingSurah(false); setMode({ id: "chain", title: `${tr("Next verse")} · ${s.name}`, emoji: "📿", blurb: "" }); }}
        className="flex items-center justify-between gap-2 border-2 border-foreground bg-background p-3 text-start"><span className="text-sm font-semibold">{s.n}. {s.name}</span><span dir="rtl" lang="ar" className="font-arabic">{s.arabic}</span></button>)}
    </div>
  </div>;

  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="quran" />

    <div className="mt-5 flex items-center gap-3 border-2 border-foreground bg-secondary p-3 text-secondary-foreground shadow-brutal">
      <IconTile icon={Trophy} />
      <span className="min-w-0 flex-1"><b className="block font-serif text-xl leading-tight">{tr("Daily challenge")}</b>
        <span className="text-xs opacity-90">{played !== null ? tr("You scored {s}/{n} today · new one tomorrow", { s: played, n: DAILY_N }) : tr("{n} questions · one try a day", { n: DAILY_N })}</span></span>
      {played === null
        ? <button onClick={() => { unlockAudio(); setDaily("play"); }} className="shrink-0 animate-pulse border-2 border-foreground bg-primary px-3 py-1.5 text-sm font-bold text-foreground shadow-brutal-sm">▶ {tr("Start")}</button>
        : <button onClick={() => setDaily("board")} className="shrink-0 border-2 border-foreground bg-background px-3 py-1.5 text-sm font-bold text-foreground shadow-brutal-sm"><Trophy className="inline size-4" /> {tr("Board")}</button>}
    </div>

    <div className="mt-5 border-2 border-foreground bg-background p-4">
      <p className="text-xs font-bold uppercase">{tr("Questions from")}</p>
      <JuzPicker value={level} onChange={setLevel} open={pickingJuz} setOpen={setPickingJuz} />
    </div>

    {QURAN_GROUPS.map(([group, modes]) => <section key={group} className="mt-6">
      <h2 className="font-serif text-3xl">{tr(group)}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{modes.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); if (m.id === "chain") setChoosingSurah(true); else setMode(m); }}
        className={modeCard} style={{ background: packOf("quran").bg }}>
        <ModeFace m={m} />
      </button>)}</div>
    </section>)}
  </div>;
}

/** Seconds to answer, counted after the question has been read: by difficulty, a little more where there's more to read or tap. */
const BASE_SECS: Record<string, number> = { Easy: 5, Medium: 10, Hard: 15, "From memory": 10 };
const timeFor = (q: Q) => (BASE_SECS[q.tag] ?? 10) + (q.kind === "arrange" ? 10 : q.kind === "match" ? 20 : ["meaning", "begin", "end"].includes(q.pk) ? 5 : 0);

/** Clock tick for the countdown (made in the browser, no file). Higher and louder for the last 3 seconds. */
let actx: AudioContext | null = null;
function tick(last: boolean) {
  try {
    actx ??= new AudioContext();
    if (actx.state === "suspended") void actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = "square"; o.frequency.value = last ? 1320 : 880;
    g.gain.setValueAtTime(last ? 0.12 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.07);
  } catch { /* no sound */ }
}

/** A short happy sound for a right answer, a soft low one for a wrong answer. */
function chime(ok: boolean) {
  try {
    actx ??= new AudioContext(); if (actx.state === "suspended") void actx.resume();
    const t = actx.currentTime;
    (ok ? [[660, 0], [990, 0.09]] : [[220, 0]]).forEach(([hz, at]) => {
      const o = actx!.createOscillator(), g = actx!.createGain(); o.type = "sine"; o.frequency.value = hz!;
      g.gain.setValueAtTime(0.0001, t + at!); g.gain.exponentialRampToValueAtTime(ok ? 0.18 : 0.12, t + at! + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + at! + (ok ? 0.18 : 0.3));
      o.connect(g).connect(actx!.destination); o.start(t + at!); o.stop(t + at! + 0.35);
    });
  } catch { /* no sound */ }
}

/** IlmStation's own look: cream, charcoal and the logo's gold, bold borders. */
const GOLD = "#e6b84a";
/** "Questions from": tap to open, pick any juz (one or several), or a quick preset. */
export function JuzPicker({ value, onChange, open, setOpen }: { value: string; onChange: (v: string) => void; open: boolean; setOpen: (o: boolean) => void }) {
  const tr = useT();
  const sel = juzOf(value);
  const label = sel.length === 30 ? tr("Whole Qur’an") : sel.length === 1 ? tr("Juz {n}", { n: sel[0]! }) + (sel[0] === 30 ? " (ʿAmma)" : "")
    : sel.every((j, i) => i === 0 || j === sel[i - 1]! + 1) ? `${tr("Juz {n}", { n: sel[0]! })}–${sel.at(-1)}` : tr("{n} juz", { n: sel.length });
  const toggle = (j: number) => { const next = sel.includes(j) ? sel.filter((x) => x !== j) : [...sel, j]; if (next.length) onChange(`juz:${next.sort((a, b) => a - b).join(",")}`); };
  return <div className="mt-2">
    <button data-plain onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-foreground bg-primary px-4 py-2.5 text-start font-bold shadow-[0_3px_0_var(--foreground)]">
      <span>📖 {label}</span><ChevronRight className={cn("size-5 transition", open && "rotate-90")} />
    </button>
    {open && <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap gap-2">{([["Short surahs (Juz ʿAmma)", "juz:30"], ["Last 3 juz (28–30)", "juz:28,29,30"], ["Whole Qur’an", "hard"]] as const).map(([t, v]) =>
        <Button key={v} size="sm" variant={juzOf(value).join() === juzOf(v).join() ? "default" : "outline"} onClick={() => onChange(v)}>{tr(t)}</Button>)}</div>
      <p className="text-xs text-muted-foreground">{tr("Pick one or more juz")}</p>
      <div className="grid grid-cols-6 gap-2">{Array.from({ length: 30 }, (_, i) => i + 1).map((j) =>
        <button key={j} data-plain onClick={() => toggle(j)} className={cn("h-10 rounded-xl border-2 border-foreground text-sm font-bold", sel.includes(j) ? "bg-secondary text-secondary-foreground" : "bg-background")}>{j}</button>)}</div>
      <Button size="sm" className="justify-self-start" onClick={() => setOpen(false)}>✓ {tr("Done")}</Button>
    </div>}
  </div>;
}

function QiraahPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  const [level, setLevel] = useState(() => { try { return localStorage.getItem("iq_qrlevel") ?? "prep"; } catch { return "prep"; } });
  useEffect(() => { try { localStorage.setItem("iq_qrlevel", level); } catch { /* ignore */ } }, [level]);
  if (mode) return <QuizRun title={mode.title} guide start={() => qiraahSession(mode.id, level)} xpLevel="Beginner" topic={`Qira’ah: ${mode.title}`} onExit={() => setMode(null)} />;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="qiraah" />
    <p className="mt-2 text-muted-foreground">{tr("Reading practice (Nour al-Bayan)")}</p>
    <div className="mt-5 border-2 border-foreground bg-background p-4">
      <p className="text-xs font-bold uppercase">{tr("Level")}</p>
      <div className="mt-2 flex flex-wrap gap-2">{QLEVELS.map(([id, label]) => <Button key={id} size="sm" variant={level === id ? "default" : "outline"} onClick={() => setLevel(id)}>{tr(label)}</Button>)}</div>
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{QIRAAH_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("qiraah").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
  </div>;
}

/** "Questions from" for Hadith: a quick group (1–10 …) or any hadith tapped one by one, at least 4. */
const HMIN = 4;
const HGROUPS: [number, number][] = [[1, 10], [11, 20], [21, 30], [31, 42]];
function HadithPicker({ value, onChange, open, setOpen }: { value: number[]; onChange: (v: number[]) => void; open: boolean; setOpen: (o: boolean) => void }) {
  const tr = useT();
  const all = NAWAWI.map((h) => h.n);
  const sel = value.filter((n) => all.includes(n));
  const isAll = !sel.length || sel.length === all.length;
  const inGroup = ([a, b]: [number, number]) => all.filter((n) => n >= a && n <= b);
  const same = (x: number[], y: number[]) => x.length === y.length && x.every((n) => y.includes(n));
  const g = HGROUPS.find((r) => same(sel, inGroup(r)));
  const label = isAll ? tr("All hadith") : g ? tr("Hadith {a}–{b}", { a: g[0], b: g[1] }) : tr("{n} hadith", { n: sel.length });
  const cur = isAll ? all : sel;
  const toggle = (n: number) => { const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]; if (next.length >= HMIN) onChange(next.length === all.length ? [] : next.sort((a, b) => a - b)); };
  return <div className="mt-2">
    <button data-plain onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-foreground bg-primary px-4 py-2.5 text-start font-bold shadow-[0_3px_0_var(--foreground)]">
      <span>📜 {label}</span><ChevronRight className={cn("size-5 transition", open && "rotate-90")} />
    </button>
    {open && <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap gap-2">
        {HGROUPS.map((r) => <Button key={r[0]} size="sm" variant={!isAll && same(sel, inGroup(r)) ? "default" : "outline"} onClick={() => onChange(inGroup(r))}>{tr("Hadith {a}–{b}", { a: r[0], b: r[1] })}</Button>)}
        <Button size="sm" variant={isAll ? "default" : "outline"} onClick={() => onChange([])}>{tr("All hadith")}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{tr("Pick at least 4 hadith")}</p>
      <div className="grid grid-cols-6 gap-2">{all.map((n) =>
        <button key={n} data-plain onClick={() => toggle(n)} className={cn("h-10 rounded-xl border-2 border-foreground text-sm font-bold", cur.includes(n) ? "bg-secondary text-secondary-foreground" : "bg-background")}>{n}</button>)}</div>
      <Button size="sm" className="justify-self-start" onClick={() => setOpen(false)}>✓ {tr("Done")}</Button>
    </div>}
  </div>;
}

function DuaPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode) return <QuizRun title={mode.title} guide start={() => duaSession(mode.id)} xpLevel="Beginner" topic={`Dua: ${mode.title}`} onExit={() => setMode(null)} />;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="dua" />
    <p className="mt-2 text-muted-foreground">{tr("Authentic duʿas for every day")}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{DUA_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("dua").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
  </div>;
}

function FiqhPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode) return <QuizRun title={mode.title} guide start={() => fiqhSession(mode.id)} xpLevel="Beginner" topic={`Fiqh: ${mode.title}`} onExit={() => setMode(null)} />;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="fiqh" />
    <p className="mt-2 text-muted-foreground">{tr("Rulings the four madhhabs agree on")}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{FIQH_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("fiqh").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
  </div>;
}

function SeerahPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode) return <QuizRun title={mode.title} guide start={() => seerahSession(mode.id)} xpLevel="Beginner" topic={`Seerah: ${mode.title}`} onExit={() => setMode(null)} />;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="seerah" />
    <p className="mt-2 text-muted-foreground">{tr("The life of the Prophet ﷺ")}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{SEERAH_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("seerah").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
  </div>;
}

function ArabiyyahPack({ onBack }: { onBack: () => void }) {
  const tr = useT(); const { lang: appLang } = useLanguage();
  useEffect(() => { void loadArabiyyahMeanings(appLang); }, [appLang]);
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode) return <QuizRun title={mode.title} guide start={() => loadArabiyyahMeanings(appLang).then(() => arabiyyahSession(mode.id))} xpLevel="Beginner" topic={`Arabiyyah: ${mode.title}`} onExit={() => setMode(null)} />;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="arabiyyah" />
    <p className="mt-2 text-muted-foreground">{tr("Words of the Qur’an")}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{ARABIYYAH_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("arabiyyah").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
  </div>;
}

function HadithPack({ onBack }: { onBack: () => void }) {
  const tr = useT();
  const [mode, setMode] = useState<Mode | null>(null);
  const [book, setBook] = useState<"nawawi" | "riyad">(() => { try { return localStorage.getItem("iq_hbook") === "riyad" ? "riyad" : "nawawi"; } catch { return "nawawi"; } });
  const [rBook, setRBook] = useState(() => { try { return localStorage.getItem("iq_rbook") ?? ""; } catch { return ""; } });
  const [rBooks, setRBooks] = useState<RiyadBook[]>([]);
  useEffect(() => { try { localStorage.setItem("iq_hbook", book); localStorage.setItem("iq_rbook", rBook); } catch { /* ignore */ } }, [book, rBook]);
  useEffect(() => { if (book === "riyad" && !rBooks.length) riyadBooks().then(setRBooks).catch(() => {}); }, [book, rBooks.length]);
  const [only, setOnly] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem("iq_hset") ?? "[]") as number[]; } catch { return []; } });
  const [picking, setPicking] = useState(false);
  useEffect(() => { try { localStorage.setItem("iq_hset", JSON.stringify(only)); } catch { /* ignore */ } }, [only]);
  if (mode && book === "riyad") return <QuizRun title={mode.title} guide start={() => riyadSession(mode.id, rBook)} xpLevel="Intermediate" topic={`Riyad as-Salihin: ${mode.title}`} onExit={() => setMode(null)} />;
  if (mode) return <QuizRun title={mode.title} guide start={() => hadithSession(mode.id, only)} xpLevel="Beginner" topic={`Hadith: ${mode.title}`} onExit={() => setMode(null)} />;
  const tab = (id: "nawawi" | "riyad", label: string) => <button data-plain onClick={() => setBook(id)}
    className={cn("flex-1 rounded-full border-2 border-foreground px-3 py-2 text-sm font-bold", book === id ? "bg-foreground text-background" : "bg-background")}>{tr(label)}</button>;
  return <div className="iq-rise">
    <Button variant="outline" onClick={onBack}>← {tr("Subjects")}</Button>
    <PackHead id="hadith" />
    <div className="mt-3 flex gap-2">{tab("nawawi", "Forty Hadith")}{tab("riyad", "Riyad as-Salihin")}</div>
    {book === "riyad" ? <>
      <p className="mt-3 text-muted-foreground">{tr("Riyad as-Salihin of Imam an-Nawawi")}</p>
      <div className="mt-5 border-2 border-foreground bg-background p-4">
        <label className="text-xs font-bold uppercase" htmlFor="rbook">{tr("Questions from")}</label>
        <select id="rbook" value={rBook} onChange={(e) => setRBook(e.target.value)} className="mt-2 block w-full rounded-xl border-2 border-foreground bg-background px-3 py-2 font-semibold">
          <option value="">{tr("All books (mixed)")}</option>
          {rBooks.map((b) => <option key={b.n} value={b.n}>{b.en}</option>)}
        </select>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{RIYAD_MODES.filter((m) => !(rBook && m.id === "rbook")).map((m) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
        className={modeCard} style={{ background: packOf("hadith").bg }}>
          <ModeFace m={m} />
      </button>)}</div>
      <p className="mt-4 text-xs text-muted-foreground">{tr("Text from sunnah.com. Hadith graded weak are left out.")}</p>
    </> : <>
    <p className="mt-2 text-muted-foreground">{tr("Forty Hadith of Imam an-Nawawi")}</p>
    <div className="mt-5 border-2 border-foreground bg-background p-4">
      <p className="text-xs font-bold uppercase">{tr("Questions from")}</p>
      <HadithPicker value={only} onChange={setOnly} open={picking} setOpen={setPicking} />
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{HADITH_MODES.map((m, i) => <button key={m.id} onClick={() => { unlockAudio(); setMode(m); }}
      className={modeCard} style={{ background: packOf("hadith").bg }}>
        <ModeFace m={m} />
    </button>)}</div>
    </>}
  </div>;
}

const LEVEL_CHIP: Record<string, [string, string]> = { Easy: ["🌱", "bg-[#d7ecd9] text-[#1c1a17]"], Medium: ["🌿", "bg-primary"], Hard: ["🔥", "bg-[#f7d9c4] text-[#1c1a17]"], "From memory": ["🧠", "bg-secondary text-secondary-foreground"] };

function QuizRun({ title, start, onExit, xpLevel, topic, daily = false, guide = true }: { title: string; start: () => Promise<Session>; onExit: () => void; xpLevel: string; topic: string; daily?: boolean; guide?: boolean }) {
  const { lang } = useLanguage();
  const tr = useT();
  const [shown, setShown] = useState("");      // the question, in the user's language
  const [speaking, setSpeaking] = useState(false);
  const [ready, setReady] = useState(false);       // the question has been read: the countdown can start
  const [afterRead, setAfterRead] = useState(false); // the answer verse has been recited: move on by itself
  const [hold, setHold] = useState(false);          // "Stay here": don't move on by itself
  const showTok = useRef(0);
  const session = useRef<Session | null>(null);
  const prefetch = useRef<Promise<Q> | null>(null);
  const t0 = useRef(Date.now());
  const [total, setTotal] = useState(ROUNDS);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState<Q | null>(null);
  const [err, setErr] = useState(false);
  const [answered, setAnswered] = useState<boolean | null>(null); // null = not yet
  const [picked, setPicked] = useState<number | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [left, setLeft] = useState(0);
  const [finished, setFinished] = useState(false);
  const [sent, setSent] = useState<"idle" | "ok" | "already" | "fail">("idle");
  const rc = useRecital();
  const pt = usePlaytime(!finished);
  const cardRef = useRef<HTMLElement>(null);
  // each new question: bring the whole card into view (no scrolling up on phones)
  useEffect(() => { const el = cardRef.current; if (!el || !q) return; const top = el.getBoundingClientRect().top; if (top < 0 || top > window.innerHeight * 0.25) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, [q]);

  const show = (x: Q) => {
    setQ(x); setLeft(timeFor(x) * 1000); setShown(x.prompt);
    noteQuestion([x.prompt, x.ref, x.pk, x.kind === "choice" ? `answer: ${x.options[x.answer]?.label ?? ""}` : "", x.passage ? `“${x.passage.slice(0, 120)}”` : "verse" in x && x.verse ? `“${x.verse.join(" ").slice(0, 120)}”` : ""].filter(Boolean).join(" · "));
    if (x.kind === "arrange") { let o = shuffle(Math.random, x.words.map((_, i) => i)); if (o.every((v, i) => v === i)) o = o.reverse(); setOrder(o); }
    const tok = ++showTok.current;
    void (async () => {
      const t = promptFor(x, lang);
      setShown(t);
      if (guide) { setSpeaking(true); await rc.say(guideUrl(t, lang)); if (showTok.current !== tok) return; setSpeaking(false); }
      if (x.preAudio && x.tts?.pre) await rc.say(x.tts.pre);
      else if (x.preAudio && x.rec) {
        if (x.stopBefore === 0) { if (x.preRec) await rc.play(x.preRec); } // hidden words at the start: recite the verse before instead
        else await rc.play(x.rec, { to: x.stopBefore, hide: true });
      }
      if (showTok.current === tok) setReady(true);
    })();
  };
  const loadNext = (fresh: boolean) => {
    showTok.current++; setSpeaking(false); setReady(false); setAfterRead(false); setHold(false); rc.stop(); setQ(null); setErr(false); setAnswered(null); setPicked(null); setBuilt([]); setRevealed(false);
    const s = session.current!;
    const p = fresh || !prefetch.current ? s.next() : prefetch.current;
    prefetch.current = null;
    p.then((x) => { show(x); prefetch.current = s.next(); prefetch.current.catch(() => { prefetch.current = null; }); }).catch(() => setErr(true));
  };
  const begin = () => {
    setErr(false); setRound(0); setScore(0); setStreak(0); setFinished(false); t0.current = Date.now();
    start().then((s) => { session.current = daily ? s : freshSession(s, topic.split(":")[0]!.trim()); setTotal(s.total); loadNext(true); }).catch(() => setErr(true));
  };
  useEffect(begin, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = (ok: boolean) => {
    if (answered !== null) return;
    setAnswered(ok); if (ok) setScore((n) => n + 1);
    setStreak((n) => (ok ? n + 1 : 0)); chime(ok);
    setSpeaking(false); setAfterRead(false);
    const tok = ++showTok.current;
    // the full verse after answering, then on to the next question
    // only the answer is recited (the verse isn't read again), except Find the mistake
    if (q?.tts?.ans) void rc.say(q.tts.ans).then(() => { if (showTok.current === tok) setAfterRead(true); });
    else if (q?.ans) void rc.play(q.ans.rec, q.ans).then(() => { if (showTok.current === tok) setAfterRead(true); });
    else if (q && answerText(q, lang)) void rc.say(guideUrl(answerText(q, lang)!, lang)).then(() => { if (showTok.current === tok) setAfterRead(true); }); // Seerah, Fiqh…: say the right answer
    else setAfterRead(true);
  };
  const finish = () => {
    rc.stop(); setFinished(true);
    void awardXp("quiz", { correct: score, total, difficulty: xpLevel, topic });
    if (daily) {
      try { localStorage.setItem(`iq_qdaily_${utcDay()}`, String(score)); } catch { /* ignore */ }
      void (async () => {
        const u = auth.currentUser; if (!u) { setSent("fail"); return; }
        const r = await fetch("/api/quran-daily", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` },
          body: JSON.stringify({ date: utcDay(), score, total, ms: Date.now() - t0.current }) }).catch(() => null);
        setSent(r?.ok ? "ok" : r?.status === 409 ? "already" : "fail");
      })();
    }
  };
  const goNext = () => { if (round + 1 >= total) { finish(); return; } setRound((r) => r + 1); loadNext(false); };

  // timer: runs while the question is open; "pause for more time"
  const waiting = !!q && answered === null && !(q.kind === "reveal" && revealed);
  const counting = waiting && ready && !rc.playing;
  const secLeft = Math.ceil(left / 1000);
  useEffect(() => { if (counting && secLeft > 0) tick(secLeft <= 3); }, [secLeft, counting]);
  // the countdown only runs once the question has been read, and stops while a verse is playing
  useEffect(() => { if (!waiting || !ready || rc.playing) return undefined; const id = setInterval(() => setLeft((l) => Math.max(0, l - 100)), 100); return () => clearInterval(id); }, [waiting, ready, rc.playing]);
  useEffect(() => { if (answered === null || !afterRead || rc.playing || hold) return undefined; const id = setTimeout(goNext, 3500); return () => clearTimeout(id); }, [answered, afterRead, rc.playing, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (left === 0 && waiting) { if (q?.kind === "reveal") setRevealed(true); else mark(false); } }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pt.locked) return <TimeUp resetsAt={pt.resetsAt} kid={false} onBack={onExit} />;
  if (finished) return <div className="iq-rise mx-auto grid max-w-2xl gap-4">
    <div className="border-2 border-foreground bg-primary p-8 text-center shadow-brutal">
      <p className="text-6xl">{score >= total * 0.8 ? "🏆" : score >= total / 2 ? "🌟" : "🤲"}</p>
      <h2 className="mt-3 font-serif text-5xl">{tr(score >= total * 0.8 ? "Mā shā’ Allāh!" : score >= total / 2 ? "Bārak Allāhu fīk!" : "Keep going!")}</h2>
      <p className="mt-2 text-xl font-semibold">{tr("{s} out of {t}", { s: score, t: total })} · {tr(title)}</p>
      {daily && sent === "fail" && <p className="mt-2 text-sm font-semibold text-[#c94653]">{tr("Couldn’t save your score to the board.")}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!daily && <Button size="lg" variant="outline" className="bg-background" onClick={begin}><RotateCcw /> {tr("Play again")}</Button>}
        <Button size="lg" variant="outline" className="bg-background" onClick={onExit}>{tr("Back to games")}</Button>
      </div>
      <Button size="lg" className="mt-3 w-full max-w-sm" onClick={() => void shareScore({ subject: topic.split(":")[0]!.trim(), game: tr(title), score, total, lang, tr })}>📤 {tr("Share my score")}</Button>
    </div>
    {daily && sent !== "idle" && <DailyBoard date={utcDay()} />}
  </div>;

  const done = answered !== null;
  const blankIdx = q && (q.kind === "choice" || q.kind === "reveal") ? q.blank : undefined;
  const blankLen = q && q.kind === "choice" ? q.blankLen ?? 1 : 1;
  const blankShow = q && done ? (q.kind === "reveal" || q.kind === "choice" ? q.blankWord : undefined) : q?.kind === "reveal" && revealed ? q.blankWord : undefined;
  const chip = q ? LEVEL_CHIP[q.tag] ?? LEVEL_CHIP.Medium! : null;
  const mainPlaying = !!q?.rec && rc.playing && rc.now === `${q.rec.surah}:${q.rec.ayah}`;
  const ctxPlaying = !!q?.preRec && rc.playing && rc.now === `${q.preRec.surah}:${q.preRec.ayah}`;
  const secs = Math.ceil(left / 1000);

  return <div className="iq-rise mx-auto grid max-w-3xl gap-2 pb-28 md:pb-0">
    <div className="flex items-center justify-between gap-3">
      <Button size="sm" variant="outline" onClick={() => { showTok.current++; rc.stop(); onExit(); }}>← {tr("Games")}</Button>
      <span className="flex items-center gap-2 text-sm font-bold">{pt.left >= 0 && <span className="border-2 border-foreground px-2 py-0.5">⏱ {Math.ceil(pt.left / 60)} min</span>}{streak >= 2 && <span key={streak} className="iq-rise border-2 border-foreground bg-[#f7d9c4] px-2 py-0.5 text-[#1c1a17]">🔥 {streak}</span>}<span className="border-2 border-foreground bg-primary px-3 py-0.5">✓ {score}</span></span>
    </div>

    <section ref={cardRef} className="scroll-mt-20 border-2 border-foreground bg-background p-4 shadow-brutal">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase text-muted-foreground">{tr("Question {n} of {t}", { n: round + 1, t: total })}</p>
          <div className="mt-2"><QuizProgress value={(round + (done ? 1 : 0)) / total * 100} /></div>
        </div>
        {q && chip && <span className={cn("shrink-0 border-2 border-foreground px-2 py-1 text-xs font-bold", chip[1])}>{chip[0]} {tr(q.tag)}</span>}
        {q && <span aria-label="Seconds left" className={cn("grid size-10 shrink-0 place-items-center border-2 border-foreground text-lg font-extrabold tabular-nums shadow-brutal-sm", !waiting || !ready ? "bg-muted text-muted-foreground" : secs <= 5 ? "animate-pulse bg-[#c94653] text-white" : "bg-background")}>{secs}</span>}
      </div>

      {err && <div className="py-10 text-center"><p>{tr("Couldn’t load the question. Check your internet.")}</p><Button className="mt-3" onClick={() => (session.current ? loadNext(true) : begin())}>{tr("Try again")}</Button></div>}
      {!q && !err && <div className="grid place-items-center py-16"><Loader2 className="size-8 animate-spin" /></div>}

      {q && <>
        <h2 dir="auto" className="mt-2 font-serif text-2xl leading-tight sm:text-3xl">{shown || q.prompt}{speaking && <Volume2 className="ms-2 inline size-6 animate-pulse" />}</h2>

        {q.passage && <p dir="ltr" className="mt-3 rounded-2xl border-2 border-foreground bg-[#fdf8ec] p-3 text-base leading-relaxed text-[#1c1a17]">{q.passage}</p>}
        {q.kind !== "arrange" && "verse" in q && q.verse && <div dir="rtl" lang="ar" className={cn("iq-mushaf mt-3 flex flex-wrap justify-center gap-x-2 px-4 pb-3 pt-6 font-arabic leading-[1.9]", q.big ? "pb-5 text-6xl leading-[1.6]" : "text-[26px] sm:text-4xl")}>
          {q.context && <span className="w-full text-center text-lg leading-[1.8]">{q.context.map((w, i) => {
            const lit = ctxPlaying && i === rc.active;
            return <span key={i} className={cn("px-0.5", ctxPlaying ? (i > rc.active ? "opacity-35" : "") : "opacity-50")} style={lit ? { background: `${GOLD}aa` } : undefined}>{w} </span>;
          })}</span>}
          {(q.vFrom ?? 0) > 0 && <span className="opacity-50">…</span>}
          {q.verse.slice(q.vFrom ?? 0, q.vTo ?? q.verse.length).map((w, j) => {
            const i = j + (q.vFrom ?? 0);
            if (blankIdx !== undefined && i > blankIdx && i < blankIdx + blankLen) return null;
            if (i === blankIdx) return blankShow ? <span key={i} className="iq-pop rounded-lg bg-[#c9f2dc] px-1.5 text-[#2f7352]">{blankShow}</span> : <span key={i} className="iq-gap self-center" aria-label="missing words" />;
            if (q.kind === "tap") {
              const st = !done ? "hover:bg-primary/50" : i === q.answer ? "bg-[#fdecef] text-[#c94653] line-through" : "";
              return <button key={i} data-plain disabled={done} onClick={() => { unlockAudio(); setPicked(i); mark(i === q.answer); }} className={cn("px-1 transition", st)}>{w}</button>;
            }
            const lit = mainPlaying && i === rc.active;
            return <span key={i} className={cn("px-0.5 transition-colors duration-150", mainPlaying && i > rc.active && "opacity-45")} style={lit ? { background: `${GOLD}aa` } : undefined}>{w}</span>;
          })}
          {(q.vTo ?? q.verse.length) < q.verse.length && <span className="opacity-50">…</span>}
        </div>}
        {q.kind === "tap" && !done && <p className="mt-2 text-center text-xs text-muted-foreground">{tr("The reciter reads it after you answer, so the mistake isn’t given away.")}</p>}
        {q.kind === "tap" && done && <p className="mt-2 text-center text-sm">{tr("The right word:")} <span dir="rtl" lang="ar" className="font-arabic text-2xl text-[#2f7352]">{q.correctWord}</span></p>}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {q.tts && (q.preAudio || q.kind === "arrange" || done) && (done ? q.tts.ans : q.tts.pre ?? q.tts.hint) && <Button size="sm" variant="outline" className="h-8 px-2 text-xs" onClick={() => { unlockAudio(); void rc.say((done ? q.tts!.ans : q.tts!.pre ?? q.tts!.hint)!); }}><Volume2 /> {tr(q.kind === "arrange" && !done ? "Listen (hint)" : "Listen")}</Button>}
          {q.rec && (q.preAudio || q.kind === "arrange" || done) && <>
            <Button size="sm" variant="outline" className="h-8 px-2 text-xs" onClick={() => { unlockAudio(); if (done) void rc.play(q.ans?.rec ?? q.rec!, q.ans ?? {}); else if (q.stopBefore === 0) { if (q.preRec) void rc.play(q.preRec); } else void rc.play(q.rec!, { to: q.stopBefore, hide: true }); }}><Volume2 /> {tr(q.kind === "arrange" && !done ? "Listen (hint)" : "Listen")}</Button>
            <span className="text-xs text-muted-foreground">{rc.who ?? q.rec.reciter.name}</span>
          </>}
        </div>

        {q.kind === "choice" && <div className={cn("mt-3 grid gap-2", q.options.every((o) => !o.sub && (o.arabic ? o.label.split(" ").length <= 2 : o.label.length < 24)) && !q.optRecs && "grid-cols-2")}>{q.options.map((o, k) => {
          const listen = q.optRecs?.[k];
          const st = !done ? "bg-background hover:-translate-y-0.5 hover:shadow-[0_5px_0_var(--foreground)]" : k === q.answer ? "bg-[#2f7352] text-white iq-pop" : picked === k ? "bg-[#c94653] text-white iq-shake" : "bg-background opacity-50";
          return <div key={`${k}-${o.label}`} className="flex items-center gap-2">
            <button data-plain disabled={done} onClick={() => { unlockAudio(); setPicked(k); mark(k === q.answer); }}
              className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-foreground px-2.5 py-1.5 text-start shadow-[0_3px_0_var(--foreground)] transition active:translate-y-0.5", st)}>
              <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-current text-xs font-bold">{"ABCD"[k]}</span>
              {o.arabic && (!o.sub || lang === "ar" || lang === "ur") && <span dir="rtl" lang="ar" className="min-w-0 flex-1 text-right font-arabic text-2xl leading-[1.85]">{o.label}</span>}
              {o.arabic && o.sub && lang !== "ar" && lang !== "ur" && <span className="flex min-w-0 flex-1 items-center justify-between gap-3"><span className="text-sm font-semibold">{o.sub}</span><span dir="rtl" lang="ar" className="font-arabic text-xl leading-[1.9]">{o.label}</span></span>}
              {o.emoji && <span className="shrink-0 text-4xl leading-none">{o.emoji}</span>}
              {!o.arabic && <span className="flex min-w-0 flex-1 items-center justify-between gap-3"><span dir="auto" className="font-semibold">{o.loc ? (o.loc[lang] ?? o.label) : (lang === "ar" || (lang === "ur" && !QT[o.label]?.ur)) && o.ar ? o.ar : /^Ayah \d+$/.test(o.label) ? tr("Ayah {n}", { n: o.label.slice(5) }) : tr(o.label)}</span>{o.sub && lang !== "ar" && lang !== "ur" && <span dir="rtl" lang="ar" className="font-arabic text-lg">{o.sub}</span>}</span>}
              {done && k === q.answer && <span className="shrink-0 font-bold">✓</span>}
            </button>
            {listen && <button data-plain aria-label="Listen to this verse" onClick={() => { unlockAudio(); void rc.play(listen); }} className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-foreground bg-background shadow-[0_3px_0_var(--foreground)]"><Volume2 className="size-5" /></button>}
          </div>;
        })}</div>}

        {q.kind === "reveal" && <div className="mt-4 grid gap-3">
          <button data-plain disabled={revealed} onClick={() => setRevealed(true)} className={cn("mx-auto grid h-24 w-full max-w-xs place-items-center border-2 border-foreground", revealed ? "bg-[#c9f2dc] text-[#2f7352]" : "border-dashed bg-muted")}>
            {revealed ? <span dir="rtl" lang="ar" className="font-arabic text-4xl">{q.blankWord}</span> : <span className="font-serif text-5xl">?</span>}
          </button>
          {!revealed && <p className="text-center text-sm text-muted-foreground">{tr("Recite the missing word from memory, then tap to check.")}</p>}
          {revealed && !done && <div className="grid grid-cols-2 gap-3">
            <Button size="lg" className="bg-[#2f7352] text-white hover:bg-[#2f7352]/90" onClick={() => mark(true)}>✓ {tr("I knew it")}</Button>
            <Button size="lg" variant="outline" onClick={() => mark(false)}>✗ {tr("I didn’t")}</Button>
          </div>}
        </div>}

        {q.kind === "match" && <MatchBoard key={round} q={q} answered={answered} onCheck={mark} />}
        {q.kind === "arrange" && <ArrangeBoard q={q} order={order} built={built} setBuilt={setBuilt} answered={answered} onCheck={mark} />}

        {done && <div className="mt-4 grid gap-3">
          {picked === null && q.kind !== "reveal" && q.kind !== "arrange" && q.kind !== "match" && !answered && <p className="text-sm font-bold">⏱ {tr("Time’s up")}</p>}
          {q.kind === "tap" && q.fullArabic && <p dir="rtl" lang="ar" className="border-2 border-foreground bg-[#fdf8ec] p-3 text-right font-arabic text-xl leading-loose text-[#1c1a17]">{q.fullArabic}</p>}
          {q.ref && <p dir="auto" className="text-center font-mono text-xs text-muted-foreground">{/^Hadith \d+$/.test(q.ref) ? tr("Hadith {n}", { n: q.ref.slice(7) }) : q.ref.replace(/^Surah /, `${tr("Surah")} `)}{q.note && lang === "en" && <span className="mt-1 block font-sans">{q.note}</span>}</p>}
          <QuizNext label={tr(round + 1 < total ? "Next question" : "See my score")} onClick={goNext} />
        </div>}
      </>}
    </section>
  </div>;
}

function ArrangeBoard({ q, order, built, setBuilt, answered, onCheck }: { q: ArrangeQ; order: number[]; built: number[]; setBuilt: (b: number[]) => void; answered: boolean | null; onCheck: (ok: boolean) => void }) {
  const tr = useT();
  const done = answered !== null;
  // compare words, not positions, so repeated words in a verse don't count as wrong
  const ok = built.length === q.words.length && built.every((idx, i) => q.words[idx] === q.words[i]);
  useEffect(() => { if (!done && built.length === q.words.length) onCheck(ok); }, [built]); // eslint-disable-line react-hooks/exhaustive-deps
  const chip = "border-2 border-foreground px-3 py-1 font-arabic text-2xl shadow-brutal-sm transition active:translate-y-0.5";
  return <div className="mt-4 grid gap-3">
    <div dir="rtl" className={cn("flex min-h-20 flex-wrap items-center justify-center gap-2 border-2 border-dashed border-foreground p-3", done ? (answered ? "bg-[#c9f2dc]" : "bg-[#fdecef]") : "bg-[#fdf8ec] text-[#1c1a17]")}>
      {built.length === 0 && <span dir="auto" className="text-sm text-muted-foreground">{tr("Tap the words below, starting with the first word (right to left).")}</span>}
      {built.map((idx, i) => <button key={`${idx}-${i}`} data-plain disabled={done} onClick={() => setBuilt(built.filter((_, j) => j !== i))} lang="ar" className={cn(chip, "bg-primary text-foreground")}>{q.words[idx]}</button>)}
    </div>
    {!done && <div dir="rtl" className="flex flex-wrap justify-center gap-2">{order.filter((idx) => !built.includes(idx)).map((idx) => <button key={idx} data-plain onClick={() => setBuilt([...built, idx])} lang="ar" className={cn(chip, "bg-background")}>{q.words[idx]}</button>)}</div>}
    {!done && built.length > 0 && <Button variant="outline" size="sm" className="justify-self-center" onClick={() => setBuilt([])}><RotateCcw /> {tr("Clear")}</Button>}
  </div>;
}

/* ---------------- Share my score: a picture card for WhatsApp, Instagram… ---------------- */
const SUBJECT: Record<string, [string, string]> = { "Qur’an": ["📖", "Qur’an"], Hadith: ["📜", "Hadith"], "Qira’ah": ["🔤", "Qira’ah"], Arabiyyah: ["✍️", "Arabiyyah"], Seerah: ["🌙", "Seerah"], Fiqh: ["🕌", "Fiqh"], Dua: ["🤲", "Duʿa & Adhkar"] };
async function shareScore({ subject, game, score, total, lang, tr }: { subject: string; game: string; score: number; total: number; lang: string; tr: (k: string, v?: Record<string, string | number>) => string }) {
  const [emoji, name] = SUBJECT[subject] ?? ["⭐", subject];
  const W = 1080, H = 1350; const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
  await Promise.all(["700 120px 'Instrument Serif'", "600 40px 'Work Sans'", "60px Amiri"].map((f) => document.fonts.load(f).catch(() => null)));
  const rtl = lang === "ar" || lang === "ur";
  const center = (t: string, y: number, font: string, color = "#1c1a17") => { x.font = font; x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = rtl ? "rtl" : "ltr"; x.fillText(t, W / 2, y); x.direction = "ltr"; };
  const card = (cx: number, cy: number, w: number, h: number, fill: string) => { x.fillStyle = "#1c1a17"; x.beginPath(); x.roundRect(cx + 10, cy + 10, w, h, 36); x.fill(); x.fillStyle = fill; x.beginPath(); x.roundRect(cx, cy, w, h, 36); x.fill(); x.lineWidth = 6; x.strokeStyle = "#1c1a17"; x.stroke(); };
  x.fillStyle = "#f7f2e7"; x.fillRect(0, 0, W, H);
  // brand
  x.fillStyle = "#1c1a17"; x.fillRect(72, 72, 96, 96); x.fillStyle = "#f7f2e7"; x.font = "64px 'Instrument Serif'"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("I", 120, 116); x.fillStyle = "#e6b84a"; x.fillRect(102, 150, 36, 6);
  x.fillStyle = "#1c1a17"; x.textAlign = "left"; x.font = "56px 'Instrument Serif'"; x.fillText("IlmStation", 196, 106); x.font = "600 24px 'Work Sans'"; x.fillStyle = "#6b6559"; x.fillText("SEEK · LEARN · GROW", 198, 150);
  // the score
  const good = score >= total * 0.8, ok = score >= total / 2;
  card(90, 250, W - 180, 760, good ? "#e6b84a" : ok ? "#fdf8ec" : "#d7ecd9");
  center(emoji, 370, "110px serif");
  center(tr(name), 490, "600 52px 'Work Sans'");
  center(game, 560, "500 38px 'Work Sans'", "#3d3a33");
  center(`${score} / ${total}`, 720, "210px 'Instrument Serif'");
  center("⭐".repeat(Math.max(1, Math.round((score / Math.max(1, total)) * 5))), 870, "64px serif");
  center(tr(good ? "Mā shā’ Allāh!" : ok ? "Bārak Allāhu fīk!" : "Keep going!"), 950, "600 40px 'Work Sans'");
  center(tr("Can you beat me?"), 1110, "86px 'Instrument Serif'");
  center("ilmstation.com · @ilmstation_hq", 1240, "600 34px 'Work Sans'", "#2f7352");
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png")); if (!blob) return;
  const file = new File([blob], "ilmstation-score.png", { type: "image/png" });
  const text = `${tr("I got {s} out of {t} in {g} on IlmStation. Can you beat me?", { s: score, t: total, g: `${tr(name)} · ${game}` })} https://ilmstation.com`;
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
  } catch (e) { if ((e as Error).name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ilmstation-score.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const PAIR = ["bg-[#d7ecd9] text-[#1c1a17]", "bg-[#cfe3f7] text-[#1c1a17]", "bg-[#f7d9c4] text-[#1c1a17]", "bg-[#efd9f7] text-[#1c1a17]"];
/** Matching: tap one on the left, then its partner on the right. A wrong pair shakes red; right pairs take the same colour. */
function MatchBoard({ q, answered, onCheck }: { q: MatchQ; answered: boolean | null; onCheck: (ok: boolean) => void }) {
  const { lang } = useLanguage();
  const tr = useT();
  const [sel, setSel] = useState<number | null>(null);
  const [got, setGot] = useState<number[]>([]); // left items matched
  const [bad, setBad] = useState<number | null>(null);
  const [miss, setMiss] = useState(0);
  const done = answered !== null;
  const shown = done ? q.left.map((_, i) => i) : got;
  const text = (o: Opt) => o.loc ? (o.loc[lang] ?? o.label) : (lang === "ar" || lang === "ur") && o.ar ? o.ar : tr(o.label);
  const cell = (o: Opt, cls: string, onClick: () => void, off: boolean) => <button data-plain disabled={off} onClick={onClick}
    className={cn("flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border-2 border-foreground px-2 py-2 text-center shadow-[0_3px_0_var(--foreground)] transition", cls)}>
    {o.emoji && <span className="text-4xl leading-none">{o.emoji}</span>}
    {o.arabic ? <span dir="rtl" lang="ar" className="font-arabic text-2xl leading-[1.8]">{o.label}</span>
      : <span className="flex flex-col"><span dir="auto" className={cn("font-semibold", o.emoji ? "text-xs" : "text-sm")}>{text(o)}</span>{o.sub && lang !== "ar" && lang !== "ur" && <span dir="rtl" lang="ar" className="font-arabic text-base">{o.sub}</span>}</span>}
  </button>;
  const pickRight = (j: number) => {
    if (sel === null || done) return;
    if (q.pairs[sel] === j) { const next = [...got, sel]; setGot(next); setSel(null); chime(true); if (next.length === q.left.length) onCheck(miss === 0); }
    else { setBad(j); setMiss((m) => m + 1); chime(false); setTimeout(() => setBad(null), 500); }
  };
  return <div className="mt-4 grid gap-2">
    <p className="text-center text-xs text-muted-foreground">{tr(done ? "The right pairs have the same colour." : "Tap one on the left, then its partner on the right.")}</p>
    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
      {q.left.map((o, i) => { const li = q.pairs.indexOf(i); return [
        <div key={`l${i}`}>{cell(o, shown.includes(i) ? PAIR[i % 4]! : sel === i ? "bg-primary" : "bg-background", () => setSel(i), done || got.includes(i))}</div>,
        <div key={`r${i}`}>{cell(q.right[i]!, shown.includes(li) ? PAIR[li % 4]! : bad === i ? "animate-pulse bg-[#fdecef]" : "bg-background", () => pickRight(i), done || got.includes(li))}</div>,
      ]; })}
    </div>
    {miss > 0 && <p className="text-center text-xs font-bold text-[#c94653]">{tr("Mistakes: {n}", { n: miss })}</p>}
    {done && !answered && miss === 0 && <p className="text-center text-sm font-bold">⏱ {tr("Time’s up")}</p>}
  </div>;
}

function DailyBoard({ date }: { date: string }) {
  const tr = useT();
  type Row = { name: string; score: number; total: number; secs: number; me: boolean };
  const [data, setData] = useState<{ top: Row[]; mine: Row | null; rank: number | null; players: number } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    void (async () => {
      const u = auth.currentUser;
      const r = await fetch(`/api/quran-daily?date=${date}`, { headers: u ? { authorization: `Bearer ${await u.getIdToken()}` } : {} }).catch(() => null);
      if (!r?.ok) { setErr(true); return; }
      setData(await r.json());
    })();
  }, [date]);
  return <div className="border-2 border-foreground bg-background p-5 shadow-brutal">
    <h2 className="flex items-center gap-2 font-serif text-3xl"><Trophy className="text-[#e6b84a]" /> {tr("Today’s board")}</h2>
    {err && <p className="mt-3 text-sm text-muted-foreground">{tr("Couldn’t load the board.")}</p>}
    {!data && !err && <Loader2 className="mt-4 size-6 animate-spin" />}
    {data && <>
      <p className="mt-1 text-sm text-muted-foreground">{tr("{n} players today", { n: data.players })}{data.rank ? tr(" · you are #{n}", { n: data.rank }) : ""}</p>
      {data.top.length === 0 ? <p className="mt-4 text-sm">{tr("No one yet. Be the first!")}</p>
        : <ol className="mt-4 grid gap-1.5">{data.top.map((r, i) => <li key={i} className={cn("flex items-center gap-3 border-2 border-foreground px-3 py-2", r.me ? "bg-primary" : "bg-background")}>
          <span className="w-7 font-bold">{i < 3 ? ["🥇", "🥈", "🥉"][i] : `#${i + 1}`}</span><span className="flex-1 font-semibold">{r.name}{r.me ? ` ${tr("(you)")}` : ""}</span>
          <span className="font-bold">{r.score}/{r.total}</span><span className="w-12 text-end text-xs text-muted-foreground">{r.secs}s</span></li>)}</ol>}
    </>}
  </div>;
}

/* ---------------- for the Reel maker (Admin → Reels) ---------------- */
export type ReelQ = ChoiceQ | TapQ | MatchQ | RevealQ | ArrangeQ;
export type ReelPack = { id: string; title: string; emoji: string; games: [string, string][]; levels: [string, string][] };
export const REEL_PACKS: ReelPack[] = [
  { id: "quran", title: "Qur’an quiz", emoji: "📖", levels: LEVELS.map(([id, label]) => [id, label] as [string, string]),
    games: [["surah", "Guess the surah"], ["finish", "Finish the ayah"], ["fill", "Fill in the missing words"], ["next", "Pick the next verse"], ["first", "How does it begin?"], ["last", "How does it end?"], ["mistake", "Find the mistake"], ["place", "Makkah or Madinah?"],
      ["prev", "What comes before?"], ["number", "Which ayah number?"], ["meaning", "What does it mean?"], ["arrange", "Arrange the verse"], ["huffaz", "Hifz check"], ["mixed", "Mixed"]] },
  { id: "hadith", title: "Hadith quiz", emoji: "📜", levels: [],
    games: [["hflow", "🔁 Keep reading"], ["hfinish", "Finish the hadith"], ["hfill", "Fill in the missing words"], ["hnarr", "Who narrated this hadith?"], ["hsource", "Which book reported this hadith?"], ["hteach", "What does this hadith teach?"], ["hmixed", "Mixed"]] },
  { id: "qiraah", title: "Qira’ah quiz", emoji: "🔤", levels: QLEVELS,
    games: [["qhear", "Which letter do you hear?"], ["qsound", "Which one do you hear?"], ["qread", "How do you read it?"], ["qmark", "Name the mark"], ["qsun", "Sun or moon letter?"], ["qmixed", "Mixed"]] },
  { id: "arabiyyah", title: "Arabiyyah quiz", emoji: "✍️", levels: [], games: ARABIYYAH_MODES.map((m) => [m.id, m.title]) },
  { id: "seerah", title: "Seerah quiz", emoji: "🌙", levels: [], games: SEERAH_MODES.filter((m) => ["smatch", "swho", "swhere", "snum", "smixed"].includes(m.id)).map((m) => [m.id, m.title]) },
  { id: "fiqh", title: "Fiqh quiz", emoji: "🕌", levels: [], games: FIQH_MODES.map((m) => [m.id, m.title]) },
  { id: "dua", title: "Duʿa quiz", emoji: "🤲", levels: [], games: DUA_MODES.map((m) => [m.id, m.title]) },
];
/** n questions for a reel (multiple choice, or Find the mistake). */
/* The reel maker remembers which questions were already made into reels (on this browser), so each new
   reel uses fresh ones. When a game has none left, it starts over for that game only. */
const usedKey = (pack: string) => `iq_reel_used_${pack}`;

/* Players get fresh questions: each question they've seen is remembered (a short code per question, on this device and,
   the most recent ones, on their account), and skipped until that game has none left; then that game quietly starts over. */
const qCode = (q: Q) => { const t = reelSig(q); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return `${q.pk}:${(h >>> 0).toString(36)}`; };
const seenMem = new Map<string, Set<string>>();
let accountSeen: Promise<Record<string, string[]>> | null = null;
function seenFor(subject: string): Set<string> {
  if (!seenMem.has(subject)) {
    let local: string[] = []; try { local = JSON.parse(localStorage.getItem(`iq_seen_${subject}`) ?? "[]") as string[]; } catch { /* none */ }
    const set = new Set(local); seenMem.set(subject, set);
    const u = auth.currentUser;
    if (u) { accountSeen ??= fGet(fDoc(db, "profiles", u.uid)).then((d) => ((d.data()?.quizSeen ?? {}) as Record<string, string[]>)).catch(() => ({})); void accountSeen.then((m) => { for (const k of m[subject] ?? []) set.add(k); }); }
  }
  return seenMem.get(subject)!;
}
let saveTimer: number | undefined;
function saveSeen(subject: string) {
  const all = [...seenFor(subject)].slice(-4000);
  try { localStorage.setItem(`iq_seen_${subject}`, JSON.stringify(all)); } catch { /* storage full */ }
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => { const u = auth.currentUser; if (u) void fSet(fDoc(db, "profiles", u.uid), { quizSeen: { [subject]: all.slice(-300) } }, { merge: true }).catch(() => {}); }, 4000);
}
/** Wrap a quiz so it skips questions this player has seen; when a game runs out, it starts over (no message). */
function freshSession(s: Session, subject: string): Session {
  const seen = seenFor(subject); const thisRound = new Set<string>();
  return { ...s, next: async () => {
    let q = await s.next();
    for (let t = 0; t < 8 && (seen.has(qCode(q)) || thisRound.has(qCode(q))); t++) q = await s.next();
    const code = qCode(q);
    if (seen.has(code)) for (const k of [...seen]) if (k.startsWith(`${q.pk}:`)) seen.delete(k); // this game has run out: start over
    seen.delete(code); seen.add(code); thisRound.add(code); saveSeen(subject);
    return q;
  } };
}
const reelSig = (q: Q) => [q.pk, q.prompt, "verse" in q && q.verse ? q.verse.join(" ") : "", q.kind === "choice" ? q.options[q.answer]?.label : "", q.kind === "match" ? q.left.map((o) => o.label).sort().join("|") : "", q.kind === "choice" && q.blank !== undefined ? String(q.blank) : ""].join("¦");
function reelUsed(pack: string): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(usedKey(pack)) ?? "[]") as string[]); } catch { return new Set(); } }
/** Reels (Juz or Mixed) leave out long verses: about 20 words is ~15 seconds of recitation. A surah chosen by hand keeps all its verses. */
const REEL_MAX_WORDS = 20;
/** Forget which questions were used in reels for a subject (they can all come back). */
export function resetReelUsed(pack: string) { try { localStorage.removeItem(usedKey(pack)); } catch { /* ignore */ } }
/** Call once a reel is made: its questions won't be picked again until the game runs out. */
export function markReelUsed(pack: string, qs: ReelQ[]) {
  try { const all = [...reelUsed(pack), ...qs.map(reelSig)].slice(-5000); localStorage.setItem(usedKey(pack), JSON.stringify(all)); } catch { /* storage full or blocked: just forget */ }
}
/** How many questions of a subject have already been used in reels. */
export const reelUsedCount = (pack: string) => reelUsed(pack).size;
export async function reelQuestions(pack: string, mode: string, level: string, n = 4, lang?: string, ansLen?: AnsLen, inOrder = false, plan?: FlowStop[], span?: { fromWord: number; toWord?: number }): Promise<ReelQ[]> {
  if (pack === "arabiyyah") await loadArabiyyahMeanings(lang);
  reelLang = lang; reelAns = ansLen; reelInOrder = inOrder; reelPlan = plan?.length ? plan : undefined; reelSpan = span;
  try { return await reelQuestionsIn(pack, lang && pack === "quran" && !hasQuranTranslation(lang) && mode === "meaning" ? "next" : mode, level, n, lang); } finally { reelLang = undefined; reelAns = undefined; reelInOrder = false; reelPlan = undefined; reelSpan = undefined; }
}
/** The verses a question shows or plays (its own, the answer verse, the verse read before). */
const versesOf = (x: Q | ReelQ) => [x.rec, x.ans?.rec, x.preRec].filter(Boolean).map((r) => `${r!.surah}:${r!.ayah}`);
async function reelQuestionsIn(pack: string, mode: string, level: string, n: number, lang?: string): Promise<ReelQ[]> {
  const used = reelUsed(pack);
  // try up to 30 times for a question not used before (and not already in this reel); if the game has run out, forget its old ones
  const fresh = async (make: () => Q | Promise<Q>, inReel: ReelQ[]): Promise<Q> => {
    // the verses a question shows or plays: no verse twice in the same reel
    const vs = versesOf;
    const taken = new Set(inReel.flatMap(vs));
    const clash = (x: Q) => inReel.some((y) => reelSig(y) === reelSig(x)) || vs(x).some((k) => taken.has(k));
    let q = await make();
    for (let t = 0; t < 30 && (used.has(reelSig(q)) || clash(q)); t++) q = await make();
    for (let t = 0; t < 30 && clash(q); t++) q = await make(); // an old question is fine, a repeated verse is not
    if (used.has(reelSig(q))) { for (const k of [...used]) if (k.startsWith(`${q.pk}¦`)) used.delete(k); try { localStorage.setItem(usedKey(pack), JSON.stringify([...used])); } catch { /* ignore */ } }
    return q;
  };
  const P = REEL_PACKS.find((x) => x.id === pack) ?? REEL_PACKS[0]!;
  // no verse meanings in a language without its own Qur'an translation (it would show English)
  const games = P.games.map(([id]) => id).filter((id) => !id.endsWith("mixed") && !(id === "meaning" && lang && !hasQuranTranslation(lang)));
  // several games ticked: share the questions between them (a matching game alone still makes 3 boards)
  const chosen = mode.includes(",") ? mode.split(",").filter((g) => games.includes(g)) : [];
  if (mode.endsWith("match") && !chosen.length) n = 3; // a matching reel: 3 boards
  // Mixed: one matching board at most, the rest normal questions
  // One surah, in order: verse a, a+1, a+2… across reels (the next reel carries on where this one stopped)
  const ordered = pack === "quran" && /:seq$/.test(level) && rangeOf(level);
  if (pack === "quran" && mode === "flow" && rangeOf(level)) return flowQuestions(level, n);
  if (pack === "hadith" && mode === "hflow") { // one hadith, read through
    const only = level.startsWith("h:") ? level.slice(2).split(",").map(Number).filter(Boolean) : undefined;
    const key = "iq_reel_hflow"; const usedH = (localStorage.getItem(key) ?? "").split(",").map(Number).filter(Boolean);
    const pool = (only?.length ? only : NAWAWI.map((x) => x.n)).filter((x) => !usedH.includes(x));
    const hc: HCtx = { r: Math.random, used: new Set(), only: pool.length ? pool : only };
    const qs = hFlowSet(hc, n); const done = qs[0]?.ref ? Number(qs[0].ref.replace(/\D/g, "")) : 0;
    try { localStorage.setItem(key, (pool.length ? [...usedH, done] : [done]).join(",")); } catch { /* ignore */ } // a new hadith each reel until all are used
    return qs as ReelQ[];
  }
  if (ordered) {
    const out: ReelQ[] = [];
    const key = `iq_reel_seq_${level}`; const first = ordered.s.start + ordered.a - 1, last = ordered.s.start + ordered.b - 1;
    const saved = (localStorage.getItem(key) ?? "").split(":"); let cursor = Number(saved[0] || first), part = Number(saved[1] || 0);
    if (!(cursor >= first && cursor <= last)) { cursor = first; part = 0; }
    const all = await loadSurah(ordered.s.n);
    const pool = chosen.length ? chosen : games.includes(mode) ? [mode] : games.filter((g) => g !== "surah" && g !== "place" && !g.endsWith("match")); // "Guess the surah"/"Makkah or Madinah" make no sense inside one surah
    const order = chosen.length && reelInOrder ? pool : shuffle(Math.random, pool);
    const parts = pool.filter((g) => g === "finish" || g === "fill");
    // at the end of the range it goes round to the top (13, then 9, 10…), but no verse twice in one reel
    for (let i = 0; i < n; i++) {
      const v = all.find((x) => x.global === cursor);
      const ch = v ? partsOf(words(v.text).length) : [];
      // a long verse (more than one part) with Finish/Fill ticked: go through it part by part, one question per part
      if (v && parts.length && ch.length > 1 && part + 1 < ch.length) {
        const ctx: Ctx = { r: Math.random, s: { level, reciter: "alafasy" } };
        const q = await partQ(ctx, v, part, parts.includes("fill") && (!parts.includes("finish") || i % 2 === 1)).catch(() => null);
        if (q) { out.push(q as ReelQ); part += 1; if (part + 1 >= ch.length) { part = 0; cursor += 1; if (cursor > last) cursor = first; } continue; }
      }
      const pin: { next: number; used?: number } = { next: cursor }; const ctx: Ctx = { r: Math.random, s: { level, reciter: "alafasy" }, pin };
      let q = await (MAKERS[order[i % order.length]!] ?? nextVerse)(ctx).catch(() => null);
      // the game skipped this verse (too short for it, e.g. a 3-word verse): ask "Finish the ayah" on it instead, so no verse is jumped
      const clash = (x: Q) => versesOf(x).some((k) => out.some((y) => versesOf(y).includes(k)));
      if (!q || pin.used !== cursor || clash(q)) { pin.next = cursor; pin.used = undefined; q = await finishAyah({ ...ctx, relax: true }).catch(() => null) ?? await (MAKERS.number ?? guessSurah)(ctx); }
      // carry on after every verse this question showed or played (e.g. "next verse" plays the one after): none comes twice
      const seen = [pin.used ?? cursor, q.rec?.global, q.ans?.rec.global].filter((x): x is number => typeof x === "number");
      if (clash(q)) break; // the range is used up (a very short range): a shorter reel, never a repeat
      out.push(q as ReelQ); part = 0; cursor = Math.max(...seen) + 1; if (cursor > last) cursor = first;
    }
    try { localStorage.setItem(key, `${cursor}:${part}`); } catch { /* ignore */ }
    return out;
  }
  const plan = chosen.length ? (() => { const sh = reelInOrder ? chosen : shuffle(Math.random, chosen); return Array.from({ length: n }, (_, i) => sh[i % sh.length]!); })() : mode.endsWith("mixed") ? (() => { const m = games.find((g) => g.endsWith("match")); const rest = shuffle(Math.random, games.filter((g) => !g.endsWith("match"))).slice(0, m ? n - 1 : n); return m ? shuffle(Math.random, [m, ...rest]) : rest; })() : Array.from({ length: n }, () => mode);
  const out: ReelQ[] = [];
  // Hadith reels: level "h:1,5,12" = only those hadith
  const hc: HCtx = { r: Math.random, used: new Set(), only: pack === "hadith" && level.startsWith("h:") ? level.slice(2).split(",").map(Number).filter(Boolean) : undefined };
  const qc: QCtx = { r: Math.random, lv: Math.max(0, QLEVELS.findIndex(([id]) => id === level)), bank: [], loaded: new Set() };
  const ac: ACtx = { r: Math.random, used: new Set() }; const sc: SCtx = { r: Math.random, used: new Set() };
  // Seerah reels: short, punchy questions only (who / where / how many), never long statements
  if (pack === "seerah") {
    if (mode === "smatch") n = 3;
    const games2 = ["swho", "smatch", "snum", "swhere"]; const p2 = chosen.length ? plan : mode === "smatch" ? ["smatch", "smatch", "smatch"] : mode === "smixed" || !["swho", "snum", "swhere"].includes(mode) ? shuffle(Math.random, games2).slice(0, n) : Array.from({ length: n }, () => mode);
    for (let tries = 0; out.length < n && tries < 60; tries++) { const q = await fresh(() => (SMAKERS[p2[out.length]!] ?? sWho)(sc), out); if (q.kind === "match" || (q.prompt.length <= 85 && !out.some((x) => x.prompt === q.prompt))) out.push(q as ReelQ); }
    return out;
  }
  for (const m0 of plan) {
    // a game that can only repeat a verse already in this reel (a small range): another game takes its turn
    const tryGames = pack === "quran" ? [m0, ...shuffle(Math.random, (chosen.length ? chosen : games.filter((g) => !g.endsWith("match") && !g.endsWith("mixed"))).filter((g) => g !== m0))] : [m0];
    let q: Q | null = null;
    for (const m of tryGames) {
      const x = await fresh(async () => pack === "arabiyyah" ? (AMAKERS[m] ?? aMeaning)(ac) : pack === "seerah" ? (SMAKERS[m] ?? sWho)(sc) : pack === "fiqh" ? (FMAKERS[m] ?? fTerm)(sc) : pack === "dua" ? (DMAKERS[m] ?? dSay)(sc)
      : pack === "hadith" ? (HMAKERS[m] ?? hFinish)(hc) : pack === "qiraah" ? await (QMAKERS[m] ?? qHearWord)(qc)
      : await (MAKERS[m] ?? guessSurah)({ r: Math.random, s: { level, reciter: "alafasy", maxWords: rangeOf(level) ? undefined : REEL_MAX_WORDS } }).catch(() => guessSurah({ r: Math.random, s: { level, reciter: "alafasy", maxWords: rangeOf(level) ? undefined : REEL_MAX_WORDS } })), out);
      q ??= x;
      if (!versesOf(x).some((k) => out.some((y) => versesOf(y).includes(k)))) { q = x; break; }
    }
    if (q && !(pack === "quran" && rangeOf(level) && versesOf(q).some((k) => out.some((y) => versesOf(y).includes(k))))) out.push(q as ReelQ); // a small range used up: a shorter reel, never a repeat
  }
  return out;
}
export const reelPrompt = (q: ReelQ, lang: string) => promptFor(q, lang);
/** Quiz text in a given language, outside React. */
export function trIn(lang: string, en: string, vars: Record<string, string | number> = {}) {
  let out = lang === "en" ? en : QT[en]?.[lang] ?? en;
  for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, String(v));
  return out;
}

/* ---------- Challenge & Halaqah: plain pick-one questions from the Games & quizzes subjects ---------- */
export const DUEL_PACKS = PACKS.filter((p) => p.live).map((p) => ({ id: p.id, title: p.title }));
function duelModes(pack: string): string[] {
  const ids = (ms: Mode[]) => ms.map((m) => m.id).filter((id) => !/match|chain/.test(id));
  if (pack === "quran") return ids(QURAN_GROUPS.flatMap(([, ms]) => ms));
  return ids(({ hadith: HADITH_MODES, qiraah: QIRAAH_MODES, arabiyyah: ARABIYYAH_MODES, seerah: SEERAH_MODES, fiqh: FIQH_MODES, dua: DUA_MODES } as Record<string, Mode[]>)[pack] ?? []);
}
function duelSessionFor(pack: string, mode: string, level = "easy"): Promise<Session> {
  if (pack === "quran") return quranSession(mode, { level, reciter: "mixed", maxWords: 20 });
  if (pack === "hadith") return hadithSession(mode);
  if (pack === "qiraah") return qiraahSession(mode, "easy");
  if (pack === "arabiyyah") return arabiyyahSession(mode);
  if (pack === "seerah") return seerahSession(mode);
  if (pack === "fiqh") return fiqhSession(mode);
  return duaSession(mode);
}
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("slow")), ms))]);
export async function duelSet(packTitle: string, n: number, level = "easy"): Promise<{ q: string; options: string[]; a: number; why: string }[]> {
  const pack = DUEL_PACKS.find((p) => p.title === packTitle)?.id;
  if (pack === "arabiyyah") await loadArabiyyahMeanings(typeof document !== "undefined" ? document.documentElement.lang : "");
  const modes = pack ? duelModes(pack) : [];
  const out: { q: string; options: string[]; a: number; why: string }[] = [];
  if (!pack || !modes.length) return out;
  const sessions = new Map<string, Session>();
  const seen = new Set<string>();
  // questions this device had in earlier duels: used only if there aren't enough new ones
  const histKey = `iq_duel_seen_${pack}`; let hist: string[] = []; try { hist = JSON.parse(localStorage.getItem(histKey) ?? "[]") as string[]; } catch { /* ignore */ }
  const old = new Set(hist); const spare: typeof out = [];
  const hk = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const skipped: Record<string, number> = {};
  for (let tries = 0; out.length < n && tries < n * 8; tries++) {
    const mode = modes[Math.floor(Math.random() * modes.length)]!;
    try {
      let ses = sessions.get(mode);
      if (!ses) { ses = await within(duelSessionFor(pack, mode, level), 8000); sessions.set(mode, ses); }
      const q = await within(ses.next(), 8000);
      const qv = "verse" in q ? q.verse : undefined; const hasText = !!((qv && qv.length) || (q.context && q.context.length) || q.fullArabic);
      const why = q.kind !== "choice" ? `kind:${q.kind}` : (q.optRecs && q.optRecs.length) ? "audio options" : (!hasText && (q.rec || q.preRec)) ? "audio only" : (pack !== "quran" && (q.preAudio || /\b(hear|listen)\b/i.test(q.prompt))) ? "listening" : "";
      if (why) { skipped[why] = (skipped[why] ?? 0) + 1; continue; }
      if (q.kind !== "choice") continue; // (already counted above; tells TypeScript it's a choice question)
      const lang = (() => { try { return (document.documentElement.lang || "en").slice(0, 2); } catch { return "en"; } })();
      const opts = q.options.map((o) => [o.emoji, o.loc ? (o.loc[lang] ?? o.label) : (lang === "ar" || lang === "ur") && o.ar ? o.ar : trIn(lang, o.label || o.ar || o.sub || "")].filter(Boolean).join(" ").trim());
      if (opts.length < 2 || opts.some((o) => !o)) { skipped["empty option"] = (skipped["empty option"] ?? 0) + 1; continue; }
      let text = q.pt ? (q.pt[lang] ?? q.prompt) : trIn(lang, q.prompt);
      if (q.verse && q.verse.length) {
        const words = [...q.verse];
        if (q.blank !== undefined) {
          const first = (q.blankWord ?? "").split(/\s+/)[0];
          if (first && words[q.blank] === first) words.splice(q.blank, q.blankLen ?? 1, "_____"); else words.splice(q.blank, 0, "_____");
        }
        text += "\n" + words.join(" ");
      }
      else if (q.context && q.context.length) text += "\n" + q.context.join(" ");
      const key = text + "|" + opts.join("|");
      if (seen.has(key)) continue; seen.add(key);
      const item = { q: text, options: opts, a: q.answer, why: [q.meaning, q.ref].filter(Boolean).join(" · ") };
      if (old.has(hk(text))) { spare.push(item); continue; }
      out.push(item);
    } catch (e) { console.warn("[duel]", pack, mode, e); }
  }
  for (const x of spare) { if (out.length >= n) break; out.push(x); } // not enough new ones: some from before
  try { localStorage.setItem(histKey, JSON.stringify([...hist, ...out.map((x) => hk(x.q))].slice(-400))); } catch { /* ignore */ }
  if (!out.length || Object.keys(skipped).length) console.warn("[duel]", packTitle, level, "made", out.length, "skipped", skipped);
  return out;
}
if (typeof window !== "undefined") (window as unknown as { __duelTest?: typeof duelSet }).__duelTest = duelSet;
