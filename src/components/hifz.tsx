import { createPortal } from "react-dom";
import { auth as hAuth, db as hDb } from "@/lib/firebase";
import { getDoc as hGet, arrayUnion as hUnion, arrayRemove as hRemove, doc as hDoc, setDoc as hSet, updateDoc as hUpdate, deleteField as hDel, FieldPath as hPath } from "firebase/firestore";
import "@/lib/cloud-speech";
import { quranEdition } from "@/components/language";
import { LockableSelect } from "@/components/premium";
import { awardXp } from "@/lib/xp";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, BellRing, BookOpen, CalendarDays, ChevronRight, CircleHelp, Download, Ear, Eye, EyeOff, Loader2, Lock, Target, Mic, Pause, Play, Repeat, RotateCcw, Search, Square, Timer, Volume2 } from "lucide-react";
import { Check } from "lucide-react";
import { surahList } from "@/components/quran-data";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WordCheck } from "@/lib/arabic-match";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

type Verse = { arabic: string; meaning: string };
type Surah = { name: string; arabic: string; number: number; juz: number; ayahs: number; start: number; verses: Verse[] };
const localVerses: { number: number; verses: Verse[] }[] = [
  { number: 1, verses: [
    { arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", meaning: "In the name of Allah, the Entirely Merciful, the Especially Merciful." },
    { arabic: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", meaning: "All praise is due to Allah, Lord of the worlds." },
    { arabic: "الرَّحْمَٰنِ الرَّحِيمِ", meaning: "The Entirely Merciful, the Especially Merciful." },
    { arabic: "مَالِكِ يَوْمِ الدِّينِ", meaning: "Sovereign of the Day of Recompense." },
    { arabic: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", meaning: "It is You we worship and You we ask for help." },
    { arabic: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", meaning: "Guide us to the straight path." },
    { arabic: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ", meaning: "The path of those upon whom You have bestowed favor, not of those who have evoked anger or of those who are astray." },
  ] },
  { number: 112, verses: [
    { arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ", meaning: "Say, He is Allah, One." },
    { arabic: "اللَّهُ الصَّمَدُ", meaning: "Allah, the Eternal Refuge." },
    { arabic: "لَمْ يَلِدْ وَلَمْ يُولَدْ", meaning: "He neither begets nor is born." },
    { arabic: "وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ", meaning: "Nor is there to Him any equivalent." },
  ] },
  { number: 103, verses: [
    { arabic: "وَالْعَصْرِ", meaning: "By time." },
    { arabic: "إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ", meaning: "Indeed, mankind is in loss." },
    { arabic: "إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ", meaning: "Except those who believe, do righteous deeds, and advise each other to truth and patience." },
  ] },
];

const verseCache = new Map<number, Verse[]>(localVerses.map(item => [item.number, item.verses]));
export const reciters = [
  { id: "ar.alafasy", bitrate: 128, name: "Mishary Alafasy" },
  { id: "ar.husary", bitrate: 128, name: "Mahmoud Al-Husary" },
  { id: "ar.minshawi", bitrate: 128, name: "Al-Minshawi" },
  { id: "ar.abdulbasitmurattal", bitrate: 192, name: "Abdul Basit (Murattal)" },
  { id: "ar.mahermuaiqly", bitrate: 128, name: "Maher Al-Muaiqly" },
  { id: "ar.abdurrahmaansudais", bitrate: 192, name: "Abdur-Rahman As-Sudais" },
  { id: "ar.saoodshuraym", bitrate: 64, name: "Saud Ash-Shuraim" },
  { id: "ar.muhammadayyoub", bitrate: 128, name: "Muhammad Ayyub" },
];
export const speeds = [0.5, 0.75, 1, 1.25, 1.5];
const ranges = Array.from({ length: 6 }, (_, i) => [i * 20 + 1, Math.min(114, i * 20 + 20)] as const);
const allSurahs = surahList.map(meta => ({ name: meta.name, arabic: meta.arabic, number: meta.n, juz: meta.juz, ayahs: meta.ayahs, start: meta.start, translation: meta.translation }));
/** Traditional memorisation order: Al-Fatiha, then An-Nas back to Al-Baqarah. */
const HIFZ_ORDER: number[] = [1, ...Array.from({ length: 113 }, (_, i) => 114 - i)];
// TEMP TESTING SWITCH: true unlocks every surah and skips the revision gates. Set to false before pushing.
const DEV_UNLOCK_ALL = false;
const REVISION_MINUTE_OPTIONS = [15, 30, 45, 60, 90, 120];
const LONG_SURAH_AYAHS = 40;
const LONG_REVIEW_TAIL = 20;
const RESUME_LOOKBACK = 3;
function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${hrs} hr${hrs > 1 ? "s" : ""}` : `${hrs} hr ${rem} min`;
}

type Mark = "again" | "hard" | "good";
type Stage = "study" | "recall" | "recite";
type Rec = { mark: Mark; level: number; due: string; last: string };
type Plan = { days: number[]; time: string; reminders: boolean; daily: number; revisionMinutes: number; audioCorrection: boolean };
type Tab = "surahs" | "revision" | "plan";
const keyFor = (surah: number, verse: number) => `${surah}:${verse}`;
const parseKey = (key: string) => { const [s, v] = key.split(":").map(Number); return { surah: s ?? 1, verse: v ?? 0 }; };
const steps: { id: Stage; title: string }[] = [{ id: "study", title: "Study" }, { id: "recall", title: "Recall" }, { id: "recite", title: "Recite" }];
const sizes = [{ value: 1, label: "1 ayah" }, { value: 3, label: "3 ayat" }, { value: 5, label: "5 ayat" }, { value: 10, label: "10 ayat" }, { value: 0, label: "Whole surah" }];
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const icsDays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const intervals = [1, 3, 7, 14, 30, 60];
const TOTAL_AYAT = 6236;
const defaultPlan: Plan = { days: [1, 3, 5, 6], time: "06:30", reminders: false, daily: 3, revisionMinutes: 30, audioCorrection: true };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return dayKey(d); };
const surahName = (n: number) => allSurahs.find(s => s.number === n)?.name ?? `Surah ${n}`;
function load<T>(key: string, fallback: T): T { try { const raw = localStorage.getItem(key); return raw ? { ...fallback, ...JSON.parse(raw) } as T : fallback; } catch { return fallback; } }
const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const LONG_VERSE_WORDS = 12;
const PHRASE_SIZE = 8;
const MAX_VISIBLE_ATTEMPTS = 4;
const MAX_BLIND_ATTEMPTS = 3;
const MAX_LINK_ATTEMPTS = 2;
const MAX_LINK_WORDS = 40;
const LOW_CONFIDENCE = 0.4;
const PASS_RATIO = 0.9;
const VERSE_BREAK_MS = 10 * 60 * 1000;

/** Breaks a long ayah into shorter phrases so recitation can be checked piece by piece before the whole-verse pass. Short verses stay whole. */
function splitIntoPhrases(arabic: string): string[] {
  const words = arabic.trim().split(/\s+/).filter(Boolean);
  if (words.length <= LONG_VERSE_WORDS) return [arabic];
  const phraseCount = Math.ceil(words.length / PHRASE_SIZE);
  const size = Math.ceil(words.length / phraseCount);
  const phrases: string[] = [];
  for (let i = 0; i < words.length; i += size) phrases.push(words.slice(i, i + size).join(" "));
  return phrases;
}

const normWordBase = (w: string) => w.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\u0621-\u064A]/g, "");
/** Elongation (madd) often comes back as repeated letters: merge them before comparing. */
const normWord = (w: string) => normWordBase(w).replace(/([اوي])\1+/g, "$1").replace(/(.)\1{2,}/g, "$1");
/** Same word, allowing a small slip from the recogniser on longer words. */
function sameWord(a: string, b: string) {
  if (a === b) return true;
  const n = Math.max(a.length, b.length); if (n < 4) return false;
  const allow = n >= 7 ? 2 : 1;
  const d: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return d[b.length] <= allow;
}
function lev(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}
/** A word reduced to its core letters. The Qur'an is written in Uthmani spelling (missing alifs, small marks) but the browser writes speech in everyday spelling, so we drop alifs and hamzas on both sides before comparing. */
const skel = (w: string) => w.replace(/[\u0627\u0621]/g, "").replace(/\u0624/g, "و").replace(/\u0626/g, "ي");
/** Same word? Spelling differences and a one-letter slip from the speech recogniser are forgiven (two for long words). */
const closeEnough = (a: string, b: string) => {
  if (a === b) return true;
  const x = skel(a), y = skel(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const shortest = Math.min(x.length, y.length);
  return shortest >= 4 && lev(x, y) <= (shortest >= 8 ? 2 : 1);
};
/** Checks recited speech against a verse, word by word and in order, using the forgiving comparison above. */
function matchLoose(heard: string, reference: string): { words: WordCheck[]; ok: boolean } {
  const display = reference.trim().split(/\s+/).filter(Boolean);
  const ref = display.map(normWord);
  const hw = heard.trim().split(/\s+/).filter(Boolean).map(normWord).filter(Boolean);
  const real = ref.map((w, k) => (w ? k : -1)).filter(k => k >= 0);
  const n = hw.length, m = real.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) dp[i]![j] = closeEnough(hw[i - 1]!, ref[real[j - 1]!]!) ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
  const hit: (number | null)[] = new Array(m).fill(null);
  let i = n, j = m;
  while (i > 0 && j > 0) {
    if (closeEnough(hw[i - 1]!, ref[real[j - 1]!]!)) { hit[j - 1] = i - 1; i--; j--; }
    else if (dp[i - 1]![j]! >= dp[i]![j - 1]!) i--;
    else j--;
  }
  const okAt = new Map<number, boolean>(); real.forEach((k, idx) => okAt.set(k, hit[idx] !== null));
  const words = display.map((word, k) => ({ word, ok: !ref[k] || okAt.get(k) === true }));
  if (!n || !words.every(w => w.ok)) return { words, ok: false };
  const idxs = hit.filter((x): x is number => x !== null);
  const span = idxs.length ? idxs[idxs.length - 1]! - idxs[0]! + 1 : 0;
  return { words, ok: span <= m * 1.6 + 2 };
}
/** How many expected words the heard words match, in order from the start. */
function prefixMatch(exp: string[], heard: string[]) {
  let p = 0; let h = 0;
  while (p < exp.length && h < heard.length) {
    if (!exp[p]) { p++; continue; }
    if (closeEnough(exp[p]!, heard[h]!)) { p++; h++; } else break;
  }
  while (p < exp.length && !exp[p]) p++;
  return { p, h };
}

/** Follows the reader's place in a verse. A repeated word, or a restart a few words back, counts as continuing, not as a mistake. */
function follow(exp: string[], heard: string[], startP: number) {
  let p = startP; let bad = 0;
  for (const w of heard) {
    while (p < exp.length && !exp[p]) p++;
    if (p < exp.length && closeEnough(exp[p]!, w)) { p++; bad = 0; continue; }
    let back = -1;
    for (let k = p - 1; k >= Math.max(0, p - 6); k--) if (exp[k] && closeEnough(exp[k]!, w)) { back = k; break; }
    if (back >= 0) { p = back + 1; bad = 0; continue; }
    bad++;
  }
  while (p < exp.length && !exp[p]) p++;
  return { p, bad };
}

/** Removes repeated words and restarts from what was heard, so pausing and picking up again is not scored as an error. */
function dropRestarts(heard: string, reference: string): string {
  const exp = reference.trim().split(/\s+/).filter(Boolean).map(normWord);
  const kept: string[] = []; const pos: number[] = [];
  let p = 0;
  for (const raw of heard.trim().split(/\s+/).filter(Boolean)) {
    const w = normWord(raw);
    if (!w) { kept.push(raw); pos.push(-1); continue; }
    while (p < exp.length && !exp[p]) p++;
    if (p < exp.length && closeEnough(exp[p]!, w)) { kept.push(raw); pos.push(p); p++; continue; }
    let back = -1;
    for (let k = p - 1; k >= Math.max(0, p - 6); k--) if (exp[k] && closeEnough(exp[k]!, w)) { back = k; break; }
    if (back >= 0) {
      const cut = pos.findIndex(x => x >= back);
      if (cut >= 0) { kept.length = cut; pos.length = cut; }
      kept.push(raw); pos.push(back); p = back + 1; continue;
    }
    kept.push(raw); pos.push(-1);
  }
  return kept.join(" ");
}

/** Drops a spoken Bismillah from the start, unless the verse itself begins with it. */
function stripBismillah(heard: string, exp: string[]): string {
  const bism = ["بسم", "الله", "الرحمن", "الرحيم"];
  if (exp[0] && closeEnough(exp[0], bism[0]!)) return heard;
  const raw = heard.trim().split(/\s+/).filter(Boolean);
  let i = 0;
  while (i < raw.length && i < 4 && closeEnough(normWord(raw[i]!), bism[i]!)) i++;
  return i >= 1 ? raw.slice(i).join(" ") : heard;
}

/** A qualitative read of how close an attempt was, only "Excellent" (every word matched, in a sensible order) is allowed to advance. */
function matchLabel(words: WordCheck[]): string {
  const total = words.length || 1;
  const correct = words.filter(w => w.ok).length;
  const pct = correct / total;
  if (pct === 1) return "Excellent";
  if (pct >= 0.9) return "Very good, just a word or two off";
  if (pct >= 0.7) return "Good, a few words to tighten up";
  return "Keep practicing, several words need work";
}

/** A page of the mushaf. Verses are real text in a Qur'anic font, justified like a printed page. Hidden words are blurred in place, so the layout never changes when they are revealed. Verses before `revealUpTo` are shown; in the `focus` verse, `wordsShown` words are shown (revision). With `peek`, hovering (or tapping) a hidden verse reveals it. */
export function PageView({ verses, from, revealUpTo, focus, wordsShown, peek, title, juz, number, marks, hintWord, onSelect }: { verses: Verse[]; from: number; revealUpTo: number; focus: number; wordsShown?: number; peek: boolean; title: string; juz: number; number: number; marks?: ("hit" | "miss" | "hide")[]; hintWord?: number | null; onSelect?: (n: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { setOpen(null); }, [focus, revealUpTo]);
  const gold = "#9a7b2f";
  return <div dir="rtl" lang="ar" style={{ background: "#fdf8ea", border: `3px double ${gold}`, boxShadow: `inset 0 0 0 4px #fdf8ea, inset 0 0 0 5px ${gold}`, padding: "1.1rem 1.4rem 1.4rem", color: "#1b1a17", maxWidth: "42rem", margin: "0 auto", width: "100%" }}>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri+Quran&display=swap" precedence="default"/>
    <div style={{ display: "flex", justifyContent: "space-between", fontFamily: '"Amiri Quran","Amiri",serif', fontSize: "1rem", color: "#6b5520", borderBottom: `1px solid ${gold}`, paddingBottom: ".3rem", marginBottom: ".8rem" }}><span>الجزء {juz.toLocaleString("ar-EG")}</span><span>سورة {title}</span></div>
    {from === 0 && <div style={{ textAlign: "center", margin: ".2rem 0 .9rem" }}>
      <div style={{ border: `2px solid ${gold}`, outline: `1px solid ${gold}`, outlineOffset: "3px", background: "#f3e8c6", padding: ".3rem 1rem", fontFamily: '"Amiri Quran","Amiri",serif', fontSize: "1.5rem", display: "inline-block", minWidth: "60%" }}>سُورَةُ {title}</div>
      {number !== 1 && number !== 9 && <div style={{ fontFamily: '"Amiri Quran","Amiri",serif', fontSize: "1.7rem", marginTop: ".7rem" }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>}
    </div>}
    <p dir="rtl" lang="ar" style={{ userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", margin: 0, fontFamily: '"Amiri Quran","Amiri",serif', fontSize: "clamp(1.2rem, 5vw, 2.1rem)", lineHeight: 2.15, textAlign: "justify", textAlignLast: "center" }}>
      {verses.map((v, i) => {
        const n = from + i;
        const words = v.arabic.trim().split(/\s+/).filter(Boolean);
        const peeking = peek && open === n;
        const shown = peeking || n < revealUpTo ? words.length : n === focus && wordsShown !== undefined ? Math.min(wordsShown, words.length) : 0;
        const hidden = shown < words.length;
        const canPeek = peek && n >= revealUpTo;
        return <span key={n} ref={n === focus ? (el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" }) : undefined} onMouseEnter={canPeek ? () => setOpen(n) : undefined} onMouseLeave={canPeek ? () => setOpen(null) : undefined} onClick={canPeek ? () => setOpen(o => (o === n ? null : n)) : onSelect ? () => onSelect(n) : undefined} title={canPeek ? "Hover or tap to peek" : undefined} style={{ cursor: canPeek || onSelect ? "pointer" : undefined, background: n === focus ? "rgba(214,170,60,.2)" : undefined, borderRadius: ".4rem", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>
          {words.map((w, k) => {
            const mark = n === focus && marks ? marks[k] : undefined;
            const hint = n === focus && hintWord === k;
            const clear = mark ? mark !== "hide" : k < shown;
            const style: React.CSSProperties = clear || hint
              ? { transition: "filter .25s", ...(mark === "miss" ? { color: "#b3261e", textDecoration: "underline wavy #b3261e" } : {}), ...(hint && !clear ? { background: "rgba(214,170,60,.45)", borderBottom: "2px dashed #9a7b2f", borderRadius: ".3rem" } : {}) }
              : { filter: "blur(7px)", opacity: 0.55, userSelect: "none", transition: "filter .25s" };
            return <span key={k}><span aria-hidden={!clear && !hint} style={style}>{w}</span>{" "}</span>;
          })}
          <span aria-label={`Verse ${n + 1}`} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "1.55em", height: "1.55em", margin: "0 .2em", borderRadius: "50%", border: `1.5px solid ${gold}`, boxShadow: `0 0 0 2px #fdf8ea, 0 0 0 3px ${gold}`, fontSize: ".5em", color: "#6b5520", verticalAlign: "middle", background: hidden && !peeking ? "#f3e8c6" : "#fdf8ea" }}>{(n + 1).toLocaleString("ar-EG")}</span>{" "}
        </span>;
      })}
    </p>
  </div>;
}
/** Verses 10 at a time, so the page stays put while you work down it. */
export function pageSlice(chunk: [number, number], current: number, size = 10): [number, number] {
  const start = chunk[0] + Math.floor(Math.max(0, current - chunk[0]) / size) * size;
  return [start, Math.min(chunk[1], start + size - 1)];
}

export function HifzScreen({ section = "hifz", onGoRevision }: { section?: "hifz" | "revision"; onGoRevision?: () => void } = {}) {
  const [tab, setTab] = useState<Tab>("surahs");
  const goRevision = () => { if (onGoRevision) onGoRevision(); else setTab("revision"); };
  const shownTab: Tab = section === "revision" ? "revision" : tab === "revision" ? "surahs" : tab;
  const [marks, setMarks] = useState<("hit" | "miss" | "hide")[] | null>(null);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [hintAsk, setHintAsk] = useState(false);
  const hintResolve = useRef<((v: "yes" | "no" | "skip") => void) | null>(null);
  const [holdAfterMistake, setHold] = useState(false);
  const holdResolve = useRef<(() => void) | null>(null);
  const stallRef = useRef(false);
  const progressRef = useRef(0);
  const [setup, setSetup] = useState<number | null>(null);
  const [setupStart, setSetupStart] = useState(1);
  const [setupSize, setSetupSize] = useState(defaultPlan.daily);
  const [active, setActive] = useState<number | null>(null);
  const [verseIndex, setVerseIndex] = useState(0);
  const [chunk, setChunk] = useState<[number, number]>([0, 0]);
  const [stage, setStage] = useState<Stage>("study");
  const [revealed, setRevealed] = useState(false);
  const [search, setSearch] = useState("");
  const [juz, setJuz] = useState("all");
  const [range, setRange] = useState("0");
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reciter, setReciter] = useState(reciters[0]!.id);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const recital = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState<Record<string, Rec>>({});
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [newCounts, setNewCounts] = useState<Record<string, number>>({});
  const [plan, setPlan] = useState<Plan>(defaultPlan);
  const [hydrated, setHydrated] = useState(false);
  const [revisionCursor, setRevisionCursor] = useState<number>(0);
  const [revisionResume, setRevisionResume] = useState<{ surah: number; verse: number } | null>(null);
  const [revisionMandatoryDoneDate, setRevisionMandatoryDoneDate] = useState<string | null>(null);
  const [revisionDoneDate, setRevisionDoneDate] = useState<string | null>(null);
  const [revisionTimerEnd, setRevisionTimerEnd] = useState<number | null>(null);
  const [mandatoryPass, setMandatoryPass] = useState(false);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [done, setDone] = useState(false);
  const [showKnownDialog, setShowKnownDialog] = useState(false);
  const [knownPicks, setKnownPicks] = useState<number[]>([]);
  const [knownRemovals, setKnownRemovals] = useState<number[]>([]);
  const [portionHidden, setPortionHidden] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordError, setRecordError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const notified = useRef("");

  // Automated reciter-sync matching
  const [speechSupported, setSpeechSupported] = useState(true);
  useEffect(() => {
    const ua = navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const chromium = /Chrome|Edg\//.test(ua) && !/OPR|Firefox/.test(ua);
    setSpeechSupported(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)); void iOS; void chromium;
  }, []);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [autoPhase, setAutoPhase] = useState<"visible" | "blind" | null>(null);
  const [autoAttempt, setAutoAttempt] = useState(0);
  const [lastDiff, setLastDiff] = useState<WordCheck[] | null>(null);
  const [lastLabel, setLastLabel] = useState<string | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [linkChecking, setLinkChecking] = useState(false);
  const [listeningNow, setListeningNow] = useState(false);
  const [wordsShown, setWordsShown] = useState(0);
  const [canSkip, setCanSkip] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  const recognitionRef = useRef<any>(null);
  const autoStopRef = useRef(false);
  const verseStartRef = useRef(0);
  const breakResolve = useRef<((v: "continue" | "stop") => void) | null>(null);
  const [breakPrompt, setBreakPrompt] = useState(false);
  const [quiet, setQuiet] = useState<boolean>(() => { try { return localStorage.getItem("hifz_quiet") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("hifz_quiet", quiet ? "1" : "0"); } catch { /* ignore */ } }, [quiet]);
  const autoActive = true;
  const showText = stage === "study" || revealed;

  const [hifzUid, setHifzUid] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async user => {
      setHydrated(false);
      setProgress({}); setActivity({}); setNewCounts({}); setRevisionCursor(0); setRevisionResume(null);
      setRevisionMandatoryDoneDate(null); setRevisionDoneDate(null); setPlan(defaultPlan); setSetupSize(defaultPlan.daily);
      if (!user) { setHifzUid(null); return; }
      setHifzUid(user.uid);
      try {
        const snap = await getDoc(doc(db, "hifz", user.uid));
        if (cancelled || auth.currentUser?.uid !== user.uid) return;
        const d: any = snap.exists() ? snap.data() : {};
        setProgress(d.progress ?? {}); setActivity(d.activity ?? {}); setNewCounts(d.newCounts ?? {});
        setRevisionCursor(typeof d.revisionCursor === "number" ? d.revisionCursor : 0);
        setRevisionResume(d.revisionResume ?? null);
        setRevisionMandatoryDoneDate(d.revisionMandatoryDoneDate ?? null);
        setRevisionDoneDate(d.revisionDoneDate ?? null);
        const p: Plan = { ...defaultPlan, ...(d.plan ?? {}) };
        setPlan(p); setSetupSize(p.daily);
        setHydrated(true);
      } catch {
        if (!cancelled) toast("We couldn't load your Hifz progress. Check your connection and refresh the page.");
      }
    });
    return () => { cancelled = true; unsub(); };
  }, []);
  useEffect(() => {
    if (!hydrated || !hifzUid) return;
    const id = setTimeout(() => {
      setDoc(doc(db, "hifz", hifzUid), { progress, activity, newCounts, revisionCursor, revisionResume, revisionMandatoryDoneDate, revisionDoneDate, plan }, { merge: true })
        .catch(() => toast("We couldn't save your progress. Check your connection."));
    }, 800);
    return () => clearTimeout(id);
  }, [progress, activity, newCounts, revisionCursor, revisionResume, revisionMandatoryDoneDate, revisionDoneDate, plan, hydrated, hifzUid]);

  useEffect(() => {
    if (!plan.reminders) return;
    const check = () => {
      const now = new Date(); const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const tag = `${dayKey()}-${plan.time}`;
      if (plan.days.includes(now.getDay()) && hhmm === plan.time && notified.current !== tag) {
        notified.current = tag;
        toast("Time for Hifz", { description: `Continue with ${surahName(nextUpSurah())}, ${plan.daily} ayat today.` });
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("IlmStation · Hifz", { body: "Your planned memorisation session is ready." });
      }
    };
    check(); const id = setInterval(check, 30000); return () => clearInterval(id);
  }, [plan]);

  useEffect(() => () => { recorder.current?.stop(); stream.current?.getTracks().forEach(track => track.stop()); }, []);
  useEffect(() => () => { if (recordedUrl) URL.revokeObjectURL(recordedUrl); }, [recordedUrl]);
  useEffect(() => () => { autoStopRef.current = true; try { recognitionRef.current?.stop(); } catch { /* ignore */ } }, []);

  const meta = active === null ? null : allSurahs.find(item => item.number === active) ?? null;
  const surah: Surah | null = meta && verses ? { ...meta, verses } : null;
  const verse = surah?.verses[verseIndex];
  const phrases = useMemo(() => (verse ? splitIntoPhrases(verse.arabic) : []), [verse]);
  const recitalUrl = meta ? (() => { const r = reciters.find(item => item.id === reciter) ?? reciters[0]!; return `https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${meta.start + verseIndex}.mp3`; })() : "";

  useEffect(() => {
    if (active === null) return;
    const cached = verseCache.get(active);
    if (cached) { setVerses(cached); setLoadError(""); return; }
    let cancelled = false;
    setVerses(null); setLoadError("");
    fetch(`https://api.alquran.cloud/v1/surah/${active}/editions/quran-uthmani,${quranEdition()}`).then(res => res.json()).then((json: { data: { ayahs: { text: string }[] }[] }) => {
      const [ar, en] = json.data;
      if (!ar || !en) throw new Error("missing");
      const list = ar.ayahs.map((ayah, i) => ({ arabic: i === 0 && active !== 1 && ayah.text.startsWith("بِسْمِ") ? ayah.text.split(" ").slice(4).join(" ") : ayah.text, meaning: en.ayahs[i]?.text ?? "" }));
      verseCache.set(active, list);
      if (!cancelled) setVerses(list);
    }).catch(() => { if (!cancelled) setLoadError("We couldn't load this surah. Check your connection and try again."); });
    return () => { cancelled = true; };
  }, [active]);

  useEffect(() => { recital.current?.pause(); setPlaying(false); }, [recitalUrl]);
  useEffect(() => { if (recital.current) recital.current.playbackRate = speed; }, [speed, recitalUrl]);
  function toggleRecital() {
    const el = recital.current; if (!el) return;
    if (playing) { el.pause(); return; }
    el.playbackRate = speed;
    el.play().catch(() => setPlaying(false));
  }

  function playRecital(): Promise<void> {
    return new Promise(resolve => {
      const el = recital.current;
      if (!el) { resolve(); return; }
      const onEnd = () => { el.removeEventListener("ended", onEnd); resolve(); };
      el.addEventListener("ended", onEnd);
      el.currentTime = 0;
      el.playbackRate = speed;
      el.play().catch(() => resolve());
    });
  }

  /** Plays one ayah's own audio file (by index within the current surah) outside of the main player, used to re-read a range of already-learned verses during the linking check. */
  function playAyahAudio(idx: number): Promise<void> {
    return new Promise(resolve => {
      if (!meta) { resolve(); return; }
      const r = reciters.find(item => item.id === reciter) ?? reciters[0]!;
      const url = `https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${meta.start + idx}.mp3`;
      const audio = new Audio(url);
      extraAudioRef.current = audio;
      audio.playbackRate = speed;
      audio.addEventListener("ended", () => resolve());
      audio.play().catch(() => resolve());
    });
  }
  async function playJoinedRecital(from: number, to: number) {
    for (let i = from; i <= to; i++) {
      setPlayingIdx(i);
      if (autoStopRef.current) return;
      await playAyahAudio(i);
    }
  }

  function askBreak(): Promise<"continue" | "stop"> {
    return new Promise(resolve => { breakResolve.current = resolve; setBreakPrompt(true); });
  }
  function stopForToday() {
    autoStopRef.current = true;
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    stopRecording(); setRecordedUrl(null);
    setActive(null); setSetup(null); setDone(false);
    toast.success("Saved. You will continue from this verse next time.");
  }

  /** Listens once. In `long` mode (joined verses) it keeps listening through pauses and stops after about 3 seconds of silence. */
  function listenOnce(long = false): Promise<{ transcript: string; confidence: number; alts?: string[] }> {
    return new Promise(resolve => {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) { resolve({ transcript: "", confidence: 0 }); return; }
      const recognition = new SR();
      recognitionRef.current = recognition;
      recognition.lang = "ar-SA";
      recognition.continuous = long;
      recognition.interimResults = long;
      recognition.maxAlternatives = long ? 1 : 3;
      let settled = false;
      let text = ""; let confSum = 0; let confN = 0;
      let silence: any; let cap: any;
      const heard = () => ({ transcript: text.trim(), confidence: confN ? confSum / confN : 0 });
      const finish = (transcript: string, confidence: number, alts?: string[]) => { if (settled) return; settled = true; clearTimeout(silence); clearTimeout(cap); resolve({ transcript, confidence, alts }); };
      const stopIn = (ms: number) => { clearTimeout(silence); silence = setTimeout(() => { try { recognition.stop(); } catch { const h = heard(); finish(h.transcript, h.confidence); } }, ms); };
      recognition.onresult = (e: any) => {
        if (!long) { const res = e.results?.[0]; const r = res?.[0]; const alts: string[] = []; for (let k = 1; k < (res?.length ?? 0); k++) if (res[k]?.transcript) alts.push(res[k].transcript); finish(r?.transcript ?? "", r?.confidence ?? 0, alts); return; }
        let all = ""; confSum = 0; confN = 0;
        for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; all += `${r[0].transcript} `; if (r.isFinal) { confSum += r[0].confidence ?? 0; confN++; } }
        text = all;
        stopIn(4000);
      };
      const done = () => { if (long) { const h = heard(); finish(h.transcript, h.confidence); } else finish("", 0); };
      recognition.onerror = done;
      recognition.onend = done;
      try {
        recognition.start();
        if (long) { stopIn(10000); cap = setTimeout(() => { try { recognition.stop(); } catch { /* ignore */ } }, 60000); }
      } catch { finish("", 0); }
    });
  }

  /** One attempt: play the reciter (unless `silent`), listen, and score. Low-confidence results are treated as a miss, since the browser may "hear" a word the user never finished saying. Doesn't touch `revealed`, callers control visibility for their own stage. */
  async function attempt(reference: string, silent = false, long = false): Promise<{ words: WordCheck[]; ok: boolean }> {
    if (!reviewOnly && verseStartRef.current > 0 && Date.now() - verseStartRef.current >= VERSE_BREAK_MS) {
      const choice = await askBreak();
      breakResolve.current = null; setBreakPrompt(false);
      if (choice === "stop") { stopForToday(); return { words: [], ok: false }; }
      verseStartRef.current = Date.now();
    }
    if (!silent) await playRecital();
    if (autoStopRef.current) return { words: [], ok: false };
    setListeningNow(true);
    const useLong = long || reference.trim().split(/\s+/).length >= 7;
    const listened = await listenOnce(useLong);
    const confidence = listened.confidence;
    const expNorm = reference.trim().split(/\s+/).filter(Boolean).map(normWord);
    const prep = (t: string) => dropRestarts(stripBismillah(t, expNorm), reference);
    let heard = prep(listened.transcript);
    setListeningNow(false);
    if (autoStopRef.current) return { words: [], ok: false };
    let { words, ok } = matchLoose(heard, reference);
    // The recogniser offers a few guesses; use the one closest to the verse.
    for (const alt of listened.alts ?? []) {
      const h = prep(alt); const r = matchLoose(h, reference);
      if ((r.ok && !ok) || (r.ok === ok && r.words.filter(w => w.ok).length > words.filter(w => w.ok).length)) { heard = h; words = r.words; ok = r.ok; }
    }
    if (!ok && words.length > 0) {
      const hit = words.filter(w => w.ok).length / words.length;
      const heardCount = heard.trim().split(/\s+/).filter(Boolean).length;
      if (hit >= PASS_RATIO && heardCount <= words.length * 1.6 + 2) ok = true;
    }
    const label = matchLabel(words);
    setLastDiff(words); setLastLabel(label);
    if (ok) {
      toast.success(label);
      await delay(600);
    } else {
      if (confidence > 0 && confidence < LOW_CONFIDENCE) toast("Hard to hear that clearly. Speak a little louder and finish each word");
    }
    return { words, ok };
  }

  /** Tries a phrase up to MAX_VISIBLE_ATTEMPTS times; if it keeps failing and has more than 2 words, the reciter breaks it into two smaller halves, has you master each, then checks the whole phrase together once more before moving on. */
  async function attemptPhraseWithFallbackSplit(text: string, depth = 0): Promise<boolean> {
    for (let a = 1; a <= MAX_VISIBLE_ATTEMPTS && !autoStopRef.current; a++) {
      setAutoAttempt(a);
      const { ok } = await attempt(text);
      if (ok) return true;
    }
    if (autoStopRef.current) return false;
    const words = text.trim().split(/\s+/);
    if (words.length <= 2 || depth >= 2) return false;
    const mid = Math.ceil(words.length / 2);
    const firstOk = await attemptPhraseWithFallbackSplit(words.slice(0, mid).join(" "), depth + 1);
    if (!firstOk || autoStopRef.current) return false;
    const secondOk = await attemptPhraseWithFallbackSplit(words.slice(mid).join(" "), depth + 1);
    if (!secondOk || autoStopRef.current) return false;
    for (let a = 1; a <= MAX_VISIBLE_ATTEMPTS && !autoStopRef.current; a++) {
      const { ok } = await attempt(text);
      if (ok) return true;
    }
    return false;
  }

  /** Recites the verses from the start of the portion up to this one, together. On a mistake, replays only the verse that went wrong, then carries on from that verse. */
  async function reciteJoined(blind: boolean): Promise<void> {
    if (!surah) return;
    let from = chunk[0]; let misses = 0; let first = true;
    while (!autoStopRef.current) {
      const ref = surah.verses.slice(from, verseIndex + 1).map(v => v.arabic).join(" ");
      if (!blind && first) { await playJoinedRecital(from, verseIndex); first = false; if (autoStopRef.current) return; }
      const { words, ok } = await attempt(ref, true, true);
      if (autoStopRef.current || ok) return;
      let pos = 0; let bad = from;
      for (let i = from; i <= verseIndex; i++) {
        const n = surah.verses[i]!.arabic.trim().split(/\s+/).filter(Boolean).length;
        if (words.slice(pos, pos + n).some(w => !w.ok)) { bad = i; break; }
        pos += n;
      }
      from = bad;
      misses++;
      if (blind && misses >= MAX_BLIND_ATTEMPTS) {
        toast("Let's look at this verse once more");
        setRevealed(true); setAutoPhase("visible");
        await playAyahAudio(from);
        setRevealed(false); setAutoPhase("blind");
        misses = 0;
      } else {
        await playAyahAudio(from);
      }
    }
  }

  async function runAutoVerse() {
    if (!verse) return;
    autoStopRef.current = false;
    verseStartRef.current = Date.now();
    setLastDiff(null); setLastLabel(null); setAutoAttempt(0); setPhraseIndex(0);
    if (!recording) await startRecording();
    const versePhrases = splitIntoPhrases(verse.arabic);

    setStage("study"); setRevealed(true);
    for (let p = 0; p < versePhrases.length; p++) {
      if (autoStopRef.current) return;
      setPhraseIndex(p); setAutoPhase("visible");
      await attemptPhraseWithFallbackSplit(versePhrases[p]!);
      if (autoStopRef.current) return;
    }

    setStage("recite"); setRevealed(false); setAutoPhase("blind");
    let blindAttempt = 0; let blindOk = false;
    while (!autoStopRef.current && !blindOk) {
      blindAttempt++;
      const { ok } = await attempt(verse.arabic, true);
      if (ok) { blindOk = true; break; }
      if (blindAttempt >= MAX_BLIND_ATTEMPTS) {
        toast("Let's look at it once more before trying blind again");
        setStage("study"); setRevealed(true); setAutoPhase("visible");
        blindAttempt = 0;
        await playRecital();
        setStage("recite"); setRevealed(false); setAutoPhase("blind");
      }
    }
    if (autoStopRef.current) return;

    if (verseIndex > chunk[0] && surah) {
      const joined = surah.verses.slice(chunk[0], verseIndex + 1).map(v => v.arabic).join(" ");
      if (joined.trim().split(/\s+/).length <= MAX_LINK_WORDS) {
        setLinkChecking(true); setAutoPhase("visible"); setRevealed(true);
        await reciteJoined(false);
        if (!autoStopRef.current) {
          setRevealed(false); setAutoPhase("blind");
          await reciteJoined(true);
          if (!autoStopRef.current) { setRevealed(true); await delay(900); setRevealed(false); }
        }
        setLinkChecking(false); setRevealed(false);
        if (autoStopRef.current) return;
      }
    }

    if (autoStopRef.current) return;
    setAutoPhase(null);
    nextVerse("good");
  }

  /** Spoken cues in the app language (ElevenLabs via /api/tts, cached). */
  const [countdown, setCountdown] = useState<number | null>(null);
  const CUES: Record<string, Record<string, string>> = {
    en: { now: "Now recite it without looking.", ask: "Did you get it right?", again: "Listen again.", tryAgain: "Try again without looking." },
    ar: { now: "الآن اقرأها دون أن تنظر.", ask: "هل قرأتها صحيحة؟", again: "استمع مرة أخرى.", tryAgain: "حاول مرة أخرى دون أن تنظر." },
    fr: { now: "Maintenant, récite-le sans regarder.", ask: "As-tu réussi ?", again: "Écoute encore.", tryAgain: "Essaie encore sans regarder." },
    ur: { now: "اب بغیر دیکھے پڑھیں۔", ask: "کیا آپ نے صحیح پڑھا؟", again: "دوبارہ سنیں۔", tryAgain: "بغیر دیکھے دوبارہ کوشش کریں۔" },
    ha: { now: "Yanzu karanta ba tare da kallo ba.", ask: "Ka samu daidai?", again: "Saurara kuma.", tryAgain: "Sake gwadawa ba tare da kallo ba." },
    id: { now: "Sekarang bacalah tanpa melihat.", ask: "Apakah kamu benar?", again: "Dengarkan lagi.", tryAgain: "Coba lagi tanpa melihat." },
    yo: { now: "Nísinsìnyí, ka á láì wò ó.", ask: "Ṣé o ṣe é dáadáa?", again: "Tún gbọ́ ọ lẹ́ẹ̀kan sí i.", tryAgain: "Tún gbìyànjú láì wò ó." },
    ig: { now: "Ugbu a, gụọ ya n'enweghị ile anya.", ask: "Ị gụrụ ya nke ọma?", again: "Gee ntị ọzọ.", tryAgain: "Nwaa ọzọ n'enweghị ile anya." },
    tl: { now: "Ngayon, bigkasin ito nang hindi tumitingin.", ask: "Tama ba ang pagbigkas mo?", again: "Makinig ulit.", tryAgain: "Subukan ulit nang hindi tumitingin." },
    tr: { now: "Şimdi bakmadan oku.", ask: "Doğru okudun mu?", again: "Tekrar dinle.", tryAgain: "Bakmadan tekrar dene." },
    sw: { now: "Sasa isome bila kuangalia.", ask: "Umeipata sawa?", again: "Sikiliza tena.", tryAgain: "Jaribu tena bila kuangalia." },
    bn: { now: "এখন না দেখে পড়ুন।", ask: "আপনি কি ঠিকভাবে পড়েছেন?", again: "আবার শুনুন।", tryAgain: "না দেখে আবার চেষ্টা করুন।" },
    ms: { now: "Sekarang baca tanpa melihat.", ask: "Adakah anda betul?", again: "Dengar lagi.", tryAgain: "Cuba lagi tanpa melihat." },
  };
  function sayCue(key: string): Promise<void> {
    return new Promise(resolve => {
      let lang = "en"; try { lang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase(); } catch { /* ignore */ }
      const set = CUES[lang] ? lang : "en";
      const text = CUES[set]![key] ?? CUES.en![key]!;
      const a = new Audio(`/api/tts?text=${encodeURIComponent(text)}&lang=${set}&who=adult`);
      extraAudioRef.current = a;
      let t: any;
      const done = () => { clearTimeout(t); resolve(); };
      t = setTimeout(done, 7000);
      a.addEventListener("ended", done); a.addEventListener("error", done);
      a.play().catch(done);
    });
  }
  function runCountdown(secs: number): Promise<string> {
    return new Promise(res => {
      let left = secs; setCountdown(left);
      const t = setInterval(() => {
        left--;
        if (autoStopRef.current || left <= 0 || !selfResolve.current) { clearInterval(t); setCountdown(null); res("time"); return; }
        setCountdown(left);
      }, 1000);
    });
  }
  async function blindStep(secs: number, cue: string) {
    await sayCue(cue);
    if (autoStopRef.current) return;
    await Promise.race([askSelf("show"), runCountdown(secs)]);
    selfResolve.current = null; setSelfAsk(null); setCountdown(null);
  }

  /** One drill: play (text showing), hide, recite in your head, check. On a miss: play `again` times and retry. */
  async function drill(play: () => Promise<void>, first: number, again: number, linked: boolean, secs: number, maxMiss = Infinity): Promise<"clean" | "missed" | "fail" | "stop"> {
    let round = 0;
    while (!autoStopRef.current) {
      setLinkChecking(linked); setStage("study"); setRevealed(true); setAutoPhase("visible");
      if (round > 0) await sayCue("again");
      const reps = round === 0 ? first : again;
      for (let i = 0; i < reps && !autoStopRef.current; i++) { setRetryNote(`${linked ? "Together" : "Listen"} ${i + 1} of ${reps}`); await play(); await delay(400); }
      setPlayingIdx(null);
      if (autoStopRef.current) return "stop";
      setStage("recite"); setRevealed(false); setAutoPhase("blind"); setRetryNote("");
      await blindStep(secs, round === 0 ? "now" : "tryAgain");
      if (autoStopRef.current) return "stop";
      setRevealed(true); void sayCue("ask");
      const a = await askSelf("check");
      if (autoStopRef.current) return "stop";
      if (a === "got") return round === 0 ? "clean" : "missed";
      round++;
      if (round >= maxMiss) return "fail";
    }
    return "stop";
  }

  /** Listen mode, new Hifz: verse x5, then the chain so far x3, and at the end the whole portion x5. */
  async function runListenVerse() {
    if (!verse || !surah) return;
    autoStopRef.current = false;
    if (recital.current) recital.current.loop = false;
    const secsFor = (a: number, b: number) => Math.min(60, Math.max(8, surah.verses.slice(a, b + 1).reduce((n, v) => n + v.arabic.trim().split(/\s+/).length, 0) + 3));
    let missed = false;
    const one = await drill(() => playRecital(), 5, 3, false, secsFor(verseIndex, verseIndex));
    if (one === "stop") return; if (one === "missed") missed = true;
    const isLast = verseIndex === chunk[1];
    if (verseIndex > chunk[0] && !isLast) {
      const r = await drill(() => playJoinedRecital(chunk[0], verseIndex), 3, 3, true, secsFor(chunk[0], verseIndex));
      if (r === "stop") return; if (r === "missed") missed = true;
    }
    if (isLast && chunk[1] > chunk[0]) {
      const r = await drill(() => playJoinedRecital(chunk[0], chunk[1]), 5, 3, true, secsFor(chunk[0], chunk[1]), 3);
      if (r === "stop") return;
      if (r === "missed") missed = true;
      if (r === "fail") {
        setLinkChecking(false); setRevealed(true);
        const c = await askSelf("restart");
        if (autoStopRef.current) return;
        if (c === "again") { setAutoPhase(null); resetVerseUi(); setStage("study"); setVerseIndex(chunk[0]); return; }
        missed = true;
      }
    }
    setLinkChecking(false); setAutoPhase(null); setRetryNote("");
    nextVerse(missed ? "hard" : "good");
  }
  /** Silent revision: recite in your head, reveal, then mark yourself. */
  async function runQuietReview() {
    if (!verse) return;
    autoStopRef.current = false;
    const secs = Math.min(30, Math.max(8, verse.arabic.trim().split(/\s+/).length + 3));
    setStage("recite"); setRevealed(false); setAutoPhase("blind"); setMarks(null); setWordsShown(0); setHintIdx(null); setRetryNote("");
    await blindStep(secs, "now");
    if (autoStopRef.current) return;
    setWordsShown(verse.arabic.trim().split(/\s+/).length); setRevealed(true);
    void sayCue("ask");
    const a = await askSelf("check");
    if (autoStopRef.current) return;
    setAutoPhase(null);
    nextVerse(a === "got" ? "good" : "hard");
  }

  /** Listens continuously and reports how far you are through the verse. Pauses, repeated words and restarts are allowed. Resolves true when every word is said. */
  function listenLive(expected: string[], onProgress: (n: number) => void): Promise<boolean> {
    return new Promise(resolve => {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) { resolve(false); return; }
      let settled = false; let best = 0; let base = 0; let cur = 0; let restarts = 0;
      stallRef.current = false; progressRef.current = 0;
      let silence: any; let cap: any; let rec: any;
      const end = (ok: boolean) => { if (settled) return; settled = true; clearTimeout(silence); clearTimeout(cap); try { rec?.stop(); } catch { /* ignore */ } resolve(ok); };
      const arm = (ms: number) => { clearTimeout(silence); silence = setTimeout(() => { stallRef.current = true; end(false); }, ms); };
      const begin = () => {
        rec = new SR();
        recognitionRef.current = rec;
        rec.lang = "ar-SA"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = (e: any) => {
          let all = "";
          for (let i = 0; i < e.results.length; i++) all += `${e.results[i][0].transcript} `;
          const heard = stripBismillah(all, expected).trim().split(/\s+/).filter(Boolean).map(normWord).filter(Boolean);
          const { p, bad } = follow(expected, heard, base);
          cur = p;
          if (p > best) { best = p; progressRef.current = p; onProgress(p); }
          if (p >= expected.length) { end(true); return; }
          if (bad >= 4) { end(false); return; }
          arm(best > 0 ? 7000 : 5000);
        };
        rec.onerror = (ev: any) => { if (ev?.error === "no-speech" || ev?.error === "aborted") return; end(false); };
        rec.onend = () => {
          if (settled) return;
          if (autoStopRef.current || restarts >= 25) { end(false); return; }
          restarts++; base = cur;
          setTimeout(() => { if (settled) return; try { begin(); } catch { end(false); } }, 200);
        };
        rec.start();
      };
      try { begin(); arm(9000); cap = setTimeout(() => end(false), 90000); } catch { end(false); }
    });
  }

  /** Moves on from a revision verse the learner believes they recited correctly. Marked "hard" so it comes back sooner. */
  function skipVerse() {
    if (!reviewOnly) return;
    autoStopRef.current = true;
    try { recognitionRef.current?.stop(); } catch { /* ignore */ }
    try { recital.current?.pause(); } catch { /* ignore */ }
    setRetryNote(""); setListeningNow(false); setAutoPhase(null);
    toast("Skipped. This verse will come back soon.");
    setTimeout(() => nextVerse("hard"), 50);
  }

  /** Listens to a whole recitation of one verse and reports everything heard. Used when audio correction is off, so mistakes can be marked afterwards instead of interrupting. Ends when the verse is complete, when the reader has said about as many words as the verse has, or after `patience` ms of silence (stalled). */
  function listenSpeech(reference: string, onHeard: (heard: string) => void, patience: number, seed = ""): Promise<{ heard: string; stalled: boolean }> {
    return new Promise(resolve => {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) { resolve({ heard: seed, stalled: true }); return; }
      const expected = reference.trim().split(/\s+/).filter(Boolean).map(normWord);
      let settled = false; let base = seed; let cur = ""; let restarts = 0;
      let silence: any; let cap: any; let rec: any;
      const all = () => `${base} ${cur}`.trim();
      const finish = (stalled: boolean) => { if (settled) return; settled = true; clearTimeout(silence); clearTimeout(cap); try { rec?.stop(); } catch { /* ignore */ } resolve({ heard: all(), stalled }); };
      const arm = (ms: number) => { clearTimeout(silence); silence = setTimeout(() => finish(true), ms); };
      const begin = () => {
        rec = new SR();
        recognitionRef.current = rec;
        rec.lang = "ar-SA"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = (e: any) => {
          let text = "";
          for (let i = 0; i < e.results.length; i++) text += `${e.results[i][0].transcript} `;
          cur = text.trim();
          const heard = all();
          onHeard(heard);
          const cleaned = dropRestarts(stripBismillah(heard, expected), reference);
          if (matchLoose(cleaned, reference).ok) { finish(false); return; }
          if (cleaned.split(/\s+/).filter(Boolean).length >= expected.length + 2) { finish(false); return; }
          arm(patience);
        };
        rec.onerror = (ev: any) => { if (ev?.error === "no-speech" || ev?.error === "aborted") return; finish(true); };
        rec.onend = () => {
          if (settled) return;
          if (autoStopRef.current || restarts >= 25) { finish(true); return; }
          restarts++; base = all(); cur = "";
          setTimeout(() => { if (settled) return; try { begin(); } catch { finish(true); } }, 200);
        };
        rec.start();
      };
      try { begin(); arm(patience + 2000); cap = setTimeout(() => finish(true), 90000); } catch { finish(true); }
    });
  }
  const hintUsedRef = useRef(false);
  const extraAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [selfAsk, setSelfAsk] = useState<null | "show" | "check" | "restart">(null);
  const selfResolve = useRef<((v: string) => void) | null>(null);
  function askSelf(kind: "show" | "check"): Promise<string> { return new Promise(r => { selfResolve.current = r; setSelfAsk(kind); }); }
  function answerSelf(v: string) { const r = selfResolve.current; selfResolve.current = null; setSelfAsk(null); r?.(v); }
  function askHint(): Promise<"yes" | "no" | "skip"> {
    return new Promise(resolve => { hintResolve.current = resolve; setHintAsk(true); });
  }
  function answerHint(v: "yes" | "no" | "skip") { if (v === "yes") hintUsedRef.current = true; const r = hintResolve.current; hintResolve.current = null; setHintAsk(false); r?.(v); }
  function holdForNext(): Promise<void> {
    return new Promise(resolve => { holdResolve.current = resolve; setHold(true); });
  }

  /** Revision: the page shows the verse blurred, words clear up as you say them. With audio correction on, a slip means "say it again", up to 3 tries, then the reciter reads it. With it off, nothing interrupts you: words you missed turn red and you move on. If you go quiet, we ask whether you want the next word as a reminder. */
  async function runAutoReview() {
    if (!verse) return;
    autoStopRef.current = false;
    setLastDiff(null); setLastLabel(null); setRetryNote(""); setWordsShown(0); setCanSkip(false); setMarks(null); setHintIdx(null);
    if (!recording) await startRecording();
    setStage("recite"); setAutoPhase("blind"); setRevealed(false);
    const shown = verse.arabic.trim().split(/\s+/).filter(Boolean);
    const expected = shown.map(normWord);

    if (!plan.audioCorrection) {
      const prep = (t: string) => dropRestarts(stripBismillah(t, expected), verse.arabic);
      setMarks(shown.map(() => "hide"));
      let seed = ""; let final = matchLoose("", verse.arabic);
      while (!autoStopRef.current) {
        setListeningNow(true);
        const res = await listenSpeech(verse.arabic, heard => { const r = matchLoose(prep(heard), verse.arabic); setMarks(r.words.map(w => (w.ok ? "hit" : "hide"))); }, 6000, seed);
        setListeningNow(false);
        if (autoStopRef.current) return;
        const r = matchLoose(prep(res.heard), verse.arabic);
        final = r; seed = res.heard;
        const said = prep(res.heard).split(/\s+/).filter(Boolean).length;
        if (r.ok || !res.stalled || said >= Math.ceil(shown.length * 0.85)) break;
        const answer = await askHint();
        if (autoStopRef.current) return;
        if (answer === "skip") break;
        if (answer === "yes") { const first = r.words.findIndex(w => !w.ok); setHintIdx(first < 0 ? 0 : first); }
      }
      if (autoStopRef.current) return;
      setHintIdx(null);
      const wrong = final.words.filter(w => !w.ok).length;
      setMarks(final.words.map(w => (w.ok ? "hit" : "miss")));
      if (wrong === 0) {
        setRetryNote(""); await delay(700);
        if (autoStopRef.current) return;
        setMarks(null); setAutoPhase(null);
        nextVerse("good");
        return;
      }
      setRetryNote(`${wrong} word${wrong === 1 ? "" : "s"} to fix, in red`);
      await holdForNext();
      if (autoStopRef.current) return;
      setHold(false); setMarks(null); setRetryNote(""); setAutoPhase(null);
      nextVerse(wrong <= 1 ? "hard" : "again");
      return;
    }

    let ok = false; let tries = 0;
    while (tries < 3 && !ok && !autoStopRef.current) {
      tries++;
      setWordsShown(0);
      if (tries > 1) setRetryNote(`Say it again (${tries} of 3)`);
      setListeningNow(true);
      ok = await listenLive(expected, n => setWordsShown(n));
      setListeningNow(false);
      if (autoStopRef.current) return;
      if (!ok && stallRef.current) {
        const answer = await askHint();
        if (autoStopRef.current) return;
        if (answer === "yes") { setHintIdx(progressRef.current); tries--; }
        else if (answer === "skip") break;
      }
    }
    setHintIdx(null);
    if (ok) {
      setRetryNote(""); setWordsShown(shown.length);
      await delay(700);
      if (autoStopRef.current) return;
      setAutoPhase(null);
      nextVerse(tries === 1 ? "good" : "hard");
      return;
    }
    setRetryNote("Listen to the reciter"); setWordsShown(shown.length);
    await playRecital();
    await delay(500);
    setWordsShown(0);
    if (autoStopRef.current) return;
    let again = 0; let said = false;
    while (!said && !autoStopRef.current) {
      setRetryNote(again === 0 ? "Now say it after the reciter" : "Say it again");
      setWordsShown(0);
      setListeningNow(true);
      said = await listenLive(expected, n => setWordsShown(n));
      setListeningNow(false);
      if (autoStopRef.current) return;
      if (!said) {
        again++;
        if (again % 3 === 0) { setRetryNote("Listen to the reciter"); setWordsShown(shown.length); await playRecital(); await delay(500); setWordsShown(0); setCanSkip(true); }
      }
    }
    if (autoStopRef.current) return;
    setRetryNote("");
    setAutoPhase(null);
    nextVerse("again");
  }

  useEffect(() => {
    if (!autoActive || !verse || !sessionStarted) return;
    void (reviewOnly ? ((quiet || !speechSupported) ? runQuietReview() : runAutoReview()) : runListenVerse());
    return () => { autoStopRef.current = true; try { recital.current?.pause(); } catch { /* ignore */ } try { extraAudioRef.current?.pause(); } catch { /* ignore */ } selfResolve.current?.("again"); selfResolve.current = null; setSelfAsk(null); hintResolve.current?.("no"); hintResolve.current = null; setHintAsk(false); holdResolve.current?.(); holdResolve.current = null; setHold(false); setMarks(null); setHintIdx(null); breakResolve.current?.("stop"); breakResolve.current = null; setBreakPrompt(false); try { recognitionRef.current?.stop(); } catch { /* ignore */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, verseIndex, autoActive, reviewOnly, sessionStarted]);


  const today = dayKey();
  const entries = Object.entries(progress);
  const memorized = entries.filter(([, r]) => r.level >= 1).length;
  const todayCount = newCounts[today] ?? 0;
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return { label: dayNames[d.getDay()]!, count: newCounts[dayKey(d)] ?? 0, today: i === 6 }; });
  const weekCount = week.reduce((s, d) => s + d.count, 0);
  const weeklyGoal = plan.daily * plan.days.length;
  const remainingAyat = Math.max(0, TOTAL_AYAT - memorized);
  const paceWeeks = weeklyGoal > 0 ? Math.ceil(remainingAyat / weeklyGoal) : 0;
  const paceText = paceWeeks < 9 ? `${paceWeeks} week${paceWeeks === 1 ? "" : "s"}` : paceWeeks < 104 ? `${Math.round(paceWeeks / 4.345)} months` : `${(paceWeeks / 52).toFixed(1)} years`;
  const streak = (() => { let n = 0; for (let i = 0; i < 365; i++) { if ((activity[addDays(-i)] ?? 0) > 0) n++; else if (i > 0) break; } return n; })();
  const nextSession = (() => { if (!plan.days.length) return null; const now = new Date(); for (let i = 0; i < 8; i++) { const d = new Date(); d.setDate(now.getDate() + i); if (!plan.days.includes(d.getDay())) continue; const [h, m] = plan.time.split(":").map(Number); d.setHours(h ?? 0, m ?? 0, 0, 0); if (d > now) return i === 0 ? `Today at ${plan.time}` : i === 1 ? `Tomorrow at ${plan.time}` : `${dayNames[d.getDay()]} at ${plan.time}`; } return null; })();
  const [lo, hi] = range === "all" ? [1, 114] : ranges[Number(range)] ?? [1, 114];
  const filtered = allSurahs.filter(item => (juz === "all" || item.juz === Number(juz)) && (search.trim() ? `${item.name} ${item.translation} ${item.arabic} ${item.number}`.toLowerCase().includes(search.toLowerCase()) : juz !== "all" || (item.number >= lo && item.number <= hi)));
  const setupMeta = setup === null ? null : allSurahs.find(s => s.number === setup) ?? null;
  const firstUnlearned = (n: number, ayahs: number) => { for (let v = 0; v < ayahs; v++) if (!progress[keyFor(n, v)] || progress[keyFor(n, v)]!.level < 1) return v + 1; return 1; };
  const isSurahMemorized = (n: number) => {
    const m = allSurahs.find(s => s.number === n);
    if (!m) return false;
    for (let v = 0; v < m.ayahs; v++) { const r = progress[keyFor(n, v)]; if (!r || r.level < 1) return false; }
    return true;
  };
  const surahLocked = (n: number) => {
    if (DEV_UNLOCK_ALL) return false;
    const idx = HIFZ_ORDER.indexOf(n);
    if (idx <= 0) return false;
    const prev = HIFZ_ORDER[idx - 1]!;
    return !isSurahMemorized(prev);
  };
  const nextUpSurah = () => HIFZ_ORDER.find(n => !isSurahMemorized(n)) ?? HIFZ_ORDER[HIFZ_ORDER.length - 1]!;
  const lastLearnedIndex = (n: number) => {
    const m = allSurahs.find(s => s.number === n); if (!m) return -1;
    let maxIdx = -1;
    for (let v = 0; v < m.ayahs; v++) if (progress[keyFor(n, v)]?.level) maxIdx = v;
    return maxIdx;
  };
  const surahAyahs = (n: number) => allSurahs.find(s => s.number === n)?.ayahs ?? 0;
  /** The surah you're memorising, as a revision block. Short or medium: verse 1 to where you stopped. Long (like Al-Baqarah): only the last 20 verses you learned. */
  const currentBlock = () => {
    const cur = nextUpSurah();
    const max = lastLearnedIndex(cur);
    if (max < 0) return null;
    const from = surahAyahs(cur) > LONG_SURAH_AYAHS ? Math.max(0, max - LONG_REVIEW_TAIL + 1) : 0;
    return { surah: cur, from, to: max };
  };
  /** Fully memorised surahs, newest first, going back toward Al-Fatiha. */
  const rotationBlocks = () => {
    const upTo = HIFZ_ORDER.indexOf(nextUpSurah());
    return HIFZ_ORDER.slice(0, upTo).reverse().map(n => ({ surah: n, from: 0, to: surahAyahs(n) - 1 }));
  };
  const rotationIndex = (blocks: { surah: number }[]) => { const i = blocks.findIndex(b => b.surah === revisionCursor); return i >= 0 ? i : 0; };
  const revisionBlocks = () => { const cb = currentBlock(); return [...(cb ? [cb] : []), ...rotationBlocks()]; };
  /** If time ran out partway through a long surah, start a few verses earlier next time. Short surahs restart from verse 1. */
  const withResume = (b: { surah: number; from: number; to: number }) => revisionResume && revisionResume.surah === b.surah ? { ...b, from: Math.min(Math.max(revisionResume.verse, b.from), b.to) } : b;
  /** What the next revision session starts with: the surah you're memorising (once a day), then the rotation from where you stopped. */
  const nextRevisionTarget = () => {
    const cb = currentBlock();
    const rot = rotationBlocks();
    if (rot.length) return { block: withResume(rot[rotationIndex(rot)]!), mandatory: false };
    if (cb && revisionMandatoryDoneDate !== today) return { block: cb, mandatory: true };
    return null;
  };
  /** True if there's an in-progress surah that still needs its mandatory daily revision pass before new memorisation can start. */
  const mandatoryNeeded = (): boolean => false; // revision is suggested, never required
  const mandatoryNeededOld = () => {
    if (DEV_UNLOCK_ALL) return false;
    const cur = nextUpSurah();
    return lastLearnedIndex(cur) >= 0 && revisionMandatoryDoneDate !== today;
  };

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
    setRecording(false);
    stream.current?.getTracks().forEach(track => track.stop());
  }
  async function startRecording() {
    setRecordError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setRecordError("Recording is not available in this browser."); return; }
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = mic;
      const chunks: BlobPart[] = [];
      const next = new MediaRecorder(mic);
      next.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      next.onstop = () => {
        if (chunks.length) setRecordedUrl(URL.createObjectURL(new Blob(chunks, { type: next.mimeType || "audio/webm" })));
        mic.getTracks().forEach(track => track.stop());
      };
      recorder.current = next;
      next.start();
      setRecording(true);
    } catch { setRecordError("Microphone access was declined. Please allow the microphone to continue."); }
  }
  function resetVerseUi() { stopRecording(); setRecordedUrl(null); setRecordError(""); setRevealed(false); setAutoPhase(null); setLastDiff(null); setLastLabel(null); setAutoAttempt(0); setPhraseIndex(0); setLinkChecking(false); }
  function chooseSurah(n: number) {
    const m = allSurahs.find(s => s.number === n); if (!m) return;
    if (!speechSupported) { toast("Please open IlmStation in Chrome or Edge to use Hifz"); return; }
    if (surahLocked(n)) { toast("Finish memorising the previous surah first"); return; }
    if (mandatoryNeeded()) { toast(`Revise ${surahName(nextUpSurah())} before starting new Hifz today`); goRevision(); return; }
    if (!DEV_UNLOCK_ALL && revisionBlocks().length > 0 && revisionDoneDate !== today) { toast("Revise today's cycle before starting new Hifz"); goRevision(); return; }
    setSetup(n); setSetupStart(firstUnlearned(n, m.ayahs)); setSetupSize(plan.daily);
  }
  function markKnownSurahs() {
    if (!knownPicks.length && !knownRemovals.length) { setShowKnownDialog(false); return; }
    const u = hAuth.currentUser;
    if (u && knownRemovals.length) {
      const args: any[] = [];
      for (const n of knownRemovals) { const m = allSurahs.find(x => x.number === n); if (!m) continue; for (let v = 0; v < m.ayahs; v++) args.push(new hPath("progress", keyFor(n, v)), hDel()); }
      if (args.length) void (hUpdate as any)(hDoc(hDb, "hifz", u.uid), ...args).catch(() => {});
    }
    setProgress(prev => {
      const next = { ...prev };
      for (const n of knownRemovals) {
        const m = allSurahs.find(s => s.number === n);
        if (!m) continue;
        for (let v = 0; v < m.ayahs; v++) delete next[keyFor(n, v)];
      }
      for (const n of knownPicks) {
        const m = allSurahs.find(s => s.number === n);
        if (!m) continue;
        for (let v = 0; v < m.ayahs; v++) {
          next[keyFor(n, v)] = { mark: "good", level: intervals.length, due: today, last: today };
        }
      }
      return next;
    });
    toast.success("Your memorised surahs are updated");
    setKnownPicks([]); setKnownRemovals([]); setShowKnownDialog(false);
  }
  function openSession(n: number, from: number, to: number, isReview = false, keepReciter = false) {
    if (!speechSupported) { toast("Please open IlmStation in Chrome or Edge to use Hifz"); return; }
    resetVerseUi();
    if (!keepReciter) setSessionStarted(isReview && !plan.audioCorrection);
    setMandatoryPass(false);
    if (n !== active) setVerses(verseCache.get(n) ?? null);
    setSetup(null); setActive(n); setVerseIndex(from); setChunk([from, to]); setStage(isReview ? "recall" : "study");
    setReviewOnly(isReview); setDone(false); setPortionHidden(false);
  }
  function beginSetup() {
    if (!setupMeta) return;
    const from = Math.min(Math.max(1, setupStart), setupMeta.ayahs) - 1;
    const to = setupSize === 0 ? setupMeta.ayahs - 1 : Math.min(setupMeta.ayahs - 1, from + setupSize - 1);
    openSession(setupMeta.number, from, to);
  }
  function startBlock(target: { block: { surah: number; from: number; to: number }; mandatory: boolean }, keepReciter = false) {
    openSession(target.block.surah, target.block.from, target.block.to, true, keepReciter);
    setMandatoryPass(target.mandatory);
  }
  function beginTimedRevision() {
    const target = nextRevisionTarget();
    if (!target) return;
    setRevisionTimerEnd(Date.now() + plan.revisionMinutes * 60000);
    startBlock(target, false);
  }
  function startMandatoryRevision(keepReciter = false) {
    const cb = currentBlock();
    if (!cb) return;
    setRevisionTimerEnd(null);
    startBlock({ block: cb, mandatory: true }, keepReciter);
  }
  function nextVerse(mark: Mark) {
    if (active === null || !surah) return;
    const key = keyFor(active, verseIndex);
    setProgress(prev => {
      const old = prev[key];
      const level = mark === "good" ? Math.min((old?.level ?? 0) + 1, intervals.length) : mark === "hard" ? Math.max(old?.level ?? 0, 0) : 0;
      const due = mark === "good" ? addDays(intervals[level - 1] ?? 60) : mark === "hard" ? addDays(1) : today;
      return { ...prev, [key]: { mark, level, due, last: today } };
    });
    setActivity(prev => ({ ...prev, [today]: (prev[today] ?? 0) + 1 }));
    if (mark === "good" && !hintUsedRef.current) void awardXp("hifz");
    hintUsedRef.current = false;
    if (!reviewOnly) setNewCounts(prev => ({ ...prev, [today]: (prev[today] ?? 0) + 1 }));
    const finishedSurah = active;
    resetVerseUi(); setStage(reviewOnly ? "recall" : "study");

    if (!reviewOnly) {
      if (verseIndex < chunk[1]) setVerseIndex(index => index + 1); else setDone(true);
      return;
    }

    const timed = revisionTimerEnd !== null;
    const expired = timed && Date.now() >= (revisionTimerEnd as number);

    if (verseIndex < chunk[1]) {
      // Time is checked after every verse, except while revising the surah you're memorising (that one must be finished).
      if (expired && !mandatoryPass) {
        setRevisionDoneDate(today);
        setRevisionResume(surahAyahs(finishedSurah) > LONG_SURAH_AYAHS ? { surah: finishedSurah, verse: Math.max(chunk[0], verseIndex + 1 - RESUME_LOOKBACK) } : null);
        const last = currentBlock();
        if (last && revisionMandatoryDoneDate !== today) { toast("Time's up. One last pass on the surah you're memorising."); startBlock({ block: last, mandatory: true }, true); return; }
        toast.success("Time's up. Revision done for today");
        setDone(true);
        return;
      }
      setVerseIndex(index => index + 1);
      return;
    }

    // This block is finished.
    setRevisionResume(r => (r && r.surah === finishedSurah ? null : r));
    const rot = rotationBlocks();
    // The cycle is done only when the timed session has run out, or there is nothing to rotate through.
    if (expired || !rot.length) setRevisionDoneDate(today);
    let next: { block: { surah: number; from: number; to: number }; mandatory: boolean } | null = null;
    const last = currentBlock();
    const lastOpen = !!last && revisionMandatoryDoneDate !== today;
    if (mandatoryPass) {
      setRevisionMandatoryDoneDate(today);
      toast.success("Revision complete. New Hifz is unlocked for today."); setDone(true); return;
    } else if (expired || !rot.length) {
      if (lastOpen) next = { block: last!, mandatory: true };
    } else {
      const following = rot[(rotationIndex(rot) + 1) % rot.length]!;
      setRevisionCursor(following.surah);
      next = { block: following.surah === finishedSurah ? following : withResume(following), mandatory: false };
    }
    if (!next) { toast.success(expired ? "Time's up. Revision done for today" : "Revision complete"); setDone(true); return; }
    toast.success("Continuing revision…");
    startBlock(next, true);
  }
  function downloadIcs() {
    const [h, m] = plan.time.split(":");
    const d = new Date(); const start = `${dayKey(d).replace(/-/g, "")}T${h}${m}00`;
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IlmStation//Hifz//EN", "BEGIN:VEVENT", `UID:hifz-${Date.now()}@ilmstation`, `DTSTART:${start}`, "DURATION:PT20M", `RRULE:FREQ=WEEKLY;BYDAY=${plan.days.map(x => icsDays[x]).join(",")}`, "SUMMARY:Hifz session · IlmStation", `DESCRIPTION:Memorise ${plan.daily} ayat and revise what is due.`, "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:Hifz session in 10 minutes", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = "ilmstation-hifz.ics"; a.click(); URL.revokeObjectURL(url);
    toast.success("Calendar reminder downloaded", { description: "Open the file to add recurring Hifz reminders to your calendar." });
  }
  async function toggleReminders() {
    if (plan.reminders) { setPlan(p => ({ ...p, reminders: false })); return; }
    if (typeof Notification !== "undefined" && Notification.permission === "default") { try { await Notification.requestPermission(); } catch { /* ignore */ } }
    setPlan(p => ({ ...p, reminders: true }));
    toast.success("Reminders on", { description: nextSession ? `Next session: ${nextSession}` : "Pick at least one day." });
  }

  const tile = "border-2 border-foreground p-4 shadow-brutal-sm";
  const sessionTotal = chunk[1] - chunk[0] + 1;

  return <div className="min-w-0 iq-rise pb-8">
    {breakPrompt && createPortal(<div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"><div className="w-full max-w-sm border-2 border-foreground bg-background p-5 shadow-brutal"><h3 className="font-serif text-2xl">Take a break?</h3><p className="mt-2 text-sm text-muted-foreground">This verse is taking a while. You can stop here for today and continue from this verse next time, or keep going.</p><div className="mt-4 flex flex-wrap gap-2"><Button onClick={() => breakResolve.current?.("continue")}>Keep going</Button><Button variant="outline" onClick={() => breakResolve.current?.("stop")}>Stop for today</Button></div></div></div>, document.body)}
    <header className="border-2 border-foreground bg-primary px-4 py-4 shadow-brutal sm:px-6 max-sm:hidden">
      <p className="text-xs font-bold uppercase max-sm:hidden">IlmStation / Memorisation</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3"><h1 className="font-serif text-4xl leading-none max-sm:text-3xl sm:text-5xl">{section === "revision" ? "Revision" : "Hifz workspace"}</h1>{(active !== null || setup !== null) && <Button variant="outline" size="sm" onClick={() => { autoStopRef.current = true; stopRecording(); setActive(null); setSetup(null); setDone(false); }}><ArrowLeft /> Workspace</Button>}</div>
    </header>
    {false && !speechSupported && <div className="mt-4 border-2 border-foreground bg-destructive/10 p-4"><p className="text-xs font-bold uppercase text-destructive">Browser not supported</p><p className="mt-1 font-serif text-2xl">Please open IlmStation in Chrome or Edge</p><p className="mt-2 text-sm text-muted-foreground">Hifz listens to your recitation and checks it word by word. Use Chrome or Edge on a computer or Android phone, or Safari on iPhone with Siri & Dictation turned on (Settings → Siri).</p><Button className="mt-3" size="sm" onClick={() => setQuiet(true)}>Use Listen mode instead (no microphone)</Button></div>}

    {setupMeta ? <div className="mt-6 max-w-2xl border-2 border-foreground bg-background shadow-brutal max-sm:overflow-hidden max-sm:rounded-2xl max-sm:shadow-none">
      <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-muted px-5 py-3"><div className="min-w-0"><p className="text-xs font-bold uppercase text-muted-foreground">Surah {setupMeta.number} · {setupMeta.ayahs} ayat</p><h2 className="font-serif text-3xl">{setupMeta.name}</h2></div><span className="font-arabic text-3xl" lang="ar" dir="rtl">{setupMeta.arabic}</span></div>
      <div className="space-y-5 p-5">
        <div><p className="text-xs font-bold uppercase">How much would you like to memorise?</p><div className="mt-2 flex flex-wrap gap-2">{sizes.map(s => <Button key={s.value} size="sm" variant={setupSize === s.value ? "default" : "outline"} aria-pressed={setupSize === s.value} onClick={() => setSetupSize(s.value)}>{s.label}</Button>)}</div></div>
        <label className="block"><span className="text-xs font-bold uppercase">Start from ayah</span><input type="number" min={1} max={setupMeta.ayahs} value={setupStart} onChange={e => setSetupStart(Number(e.target.value) || 1)} className="mt-2 block h-11 w-32 border-2 border-foreground bg-background px-3"/></label>
        {(() => { const from = Math.min(Math.max(1, setupStart), setupMeta.ayahs); const to = setupSize === 0 ? setupMeta.ayahs : Math.min(setupMeta.ayahs, from + setupSize - 1); return <p className="border-l-4 border-secondary bg-muted/50 px-3 py-2 text-sm">This session: <b>ayat {from}{to > from ? `–${to}` : ""}</b> · {to - from + 1} {to - from === 0 ? "ayah" : "ayat"}{", you'll pick a reciter next"}.</p>; })()}
        <div className="flex flex-wrap gap-2"><Button onClick={beginSetup}>Begin session <ArrowRight /></Button><Button variant="ghost" onClick={() => setSetup(null)}>Cancel</Button></div>
      </div>
    </div> : active === null ? <div className="mt-6 min-w-0">
      <div className="space-y-3 sm:hidden">
        <h1 data-plain className="pointer-events-none relative z-10 -mt-[78px] mb-8 flex h-11 items-center justify-center font-serif text-3xl leading-none text-foreground">{section === "revision" ? "Revision" : "Hifz"}</h1>
        {section !== "revision" && <>{(() => { const needRev = mandatoryNeeded() || (revisionBlocks().length > 0 && revisionDoneDate !== today); const up = surahName(nextUpSurah()); const revName = mandatoryNeeded() ? up : (() => { const t = nextRevisionTarget(); return t ? surahName(t.block.surah) : up; })(); const goalDone = todayCount >= plan.daily; return <button type="button" onClick={() => needRev ? (mandatoryNeeded() && rotationBlocks().length === 0 ? startMandatoryRevision(false) : beginTimedRevision()) : chooseSurah(nextUpSurah())} className="flex w-full items-center gap-3 rounded-2xl border-2 border-foreground bg-primary p-4 text-left"><span className="min-w-0 flex-1"><small className="block text-[11px] font-bold uppercase opacity-80">{needRev ? "Today · revise first" : goalDone ? "Today's goal done" : "Today"}</small><strong className="mt-0.5 block truncate font-serif text-2xl font-normal leading-tight">{needRev ? `Revise ${revName}` : `Continue ${up}`}</strong><small className="block text-xs opacity-80">{needRev ? "Then your new ayat unlock" : `${todayCount} of ${plan.daily} new ayat today`}</small></span><span className="grid size-12 shrink-0 place-items-center rounded-full bg-foreground text-background">{needRev ? <RotateCcw className="size-5"/> : <ArrowRight className="size-5"/>}</span></button>; })()}
        {(mandatoryNeeded() || (revisionBlocks().length > 0 && revisionDoneDate !== today)) && <button type="button" onClick={() => goRevision()} className="-mt-1 block w-full text-center text-xs font-semibold text-muted-foreground underline">Revision settings · {formatMinutes(plan.revisionMinutes)}</button>}
        <div className="grid grid-cols-3 divide-x-2 divide-foreground rounded-2xl border-2 border-foreground text-center">
          <div className="p-2"><small className="block text-[10px] font-bold uppercase text-muted-foreground">Today</small><b className="font-serif text-xl font-normal">{todayCount}/{plan.daily}</b></div>
          <div className="p-2"><small className="block text-[10px] font-bold uppercase text-muted-foreground">Memorised</small><b className="font-serif text-xl font-normal">{memorized}</b></div>
          <button type="button" onClick={() => { setTab("plan"); setTimeout(() => document.querySelector('[role="tablist"]')?.scrollIntoView({ behavior: "smooth" }), 50); }} className="min-w-0 p-2"><small className="block text-[10px] font-bold uppercase text-muted-foreground">Next</small><b className="block truncate pt-1 text-xs font-bold">{nextSession ?? "Set plan"}</b></button>
        </div>
        <details className="group rounded-2xl border-2 border-foreground px-3 py-2"><summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold uppercase text-muted-foreground"><span>This week · {weekCount} / {weeklyGoal}</span><ChevronRight className="size-4 transition group-open:rotate-90"/></summary><div className="mt-2 flex h-16 items-end gap-1">{week.map((d, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><div className={cn("w-full rounded-sm", d.today ? "bg-primary" : "bg-secondary")} style={{ height: `${Math.max(4, Math.min(44, d.count * 6))}px` }}/><span className="text-[10px]">{d.label[0]}</span></div>)}</div></details></>}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-3 max-sm:hidden lg:grid-cols-4">
        <div className={cn(tile, "bg-primary")}><p className="text-xs font-bold uppercase">Today's goal</p><strong className="mt-1 block font-serif text-3xl font-normal">{todayCount}<span className="text-lg"> / {plan.daily}</span></strong><div className="mt-2 h-2 border border-foreground bg-background"><div className="h-full bg-foreground" style={{ width: `${Math.min(100, (todayCount / Math.max(1, plan.daily)) * 100)}%` }}/></div></div>
        <div className={cn(tile, "bg-secondary text-secondary-foreground")}><p className="text-xs font-bold uppercase">Memorised</p><strong className="mt-1 block font-serif text-3xl font-normal">{memorized}</strong><p className="text-xs opacity-80">{((memorized / TOTAL_AYAT) * 100).toFixed(2)}% of the Qur'an</p></div>
        <div className={cn(tile, "bg-background")}><p className="text-xs font-bold uppercase text-muted-foreground">Revision</p><strong className="mt-1 block font-serif text-2xl font-normal">{(() => { const t = nextRevisionTarget(); return t ? surahName(t.block.surah) : "Nothing yet"; })()}</strong><p className="text-xs text-muted-foreground">{streak ? `${streak}-day streak` : "Start a streak today"}</p></div>
        <div className={cn(tile, "bg-background")}><p className="text-xs font-bold uppercase text-muted-foreground">Next session</p><strong className="mt-1 block font-serif text-2xl font-normal">{nextSession ?? "Not planned"}</strong><button className="text-xs font-semibold underline" onClick={() => setTab("plan")}>{plan.reminders ? "Reminders on · edit" : "Set your plan"}</button></div>
      </div>
      <div className="mt-3 grid min-w-0 gap-3 max-sm:hidden md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={cn(tile, "bg-background")}><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase text-muted-foreground">A gentle practice rhythm</p><div className="flex flex-wrap gap-x-4 gap-y-1">{steps.map((step, index) => <span key={step.id} className="flex items-center gap-2 text-sm"><span className="grid size-6 place-items-center border-2 border-foreground bg-primary font-serif text-xs">{index + 1}</span><b>{step.title}</b></span>)}</div></div><div className="mt-3 flex flex-wrap gap-2">{revisionBlocks().length > 0 && <Button size="sm" variant={mandatoryNeeded() ? "destructive" : "outline"} onClick={() => goRevision()}><RotateCcw /> {mandatoryNeeded() ? `Revise ${surahName(nextUpSurah())}` : "Continue revision"}</Button>}<Button size="sm" variant={(mandatoryNeeded() || (revisionBlocks().length > 0 && revisionDoneDate !== today)) ? "outline" : "default"} disabled={mandatoryNeeded() || (revisionBlocks().length > 0 && revisionDoneDate !== today)} onClick={() => chooseSurah(nextUpSurah())}>Continue with {surahName(nextUpSurah())} <ArrowRight /></Button></div></div>
        <div className={cn(tile, "bg-background")}><div className="flex items-center justify-between text-xs font-bold uppercase text-muted-foreground"><span>This week</span><span>{weekCount} / {weeklyGoal}</span></div><div className="mt-2 flex h-16 items-end gap-1">{week.map((d, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><div className={cn("w-full border border-foreground", d.today ? "bg-primary" : "bg-secondary")} style={{ height: `${Math.max(4, Math.min(44, d.count * 6))}px` }} title={`${d.count} ayat`}/><span className="text-[10px]">{d.label[0]}</span></div>)}</div></div>
      </div>

      {section === "hifz" && <div className="mt-6 flex flex-wrap gap-1 border-b-2 border-foreground" role="tablist">{([["surahs", "Surahs"], ["plan", "Plan & reminders"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={shownTab === id} onClick={() => setTab(id)} className={cn("-mb-0.5 border-2 border-foreground px-4 py-2 text-sm font-bold", shownTab === id ? "bg-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</button>)}</div>}

      {shownTab === "surahs" && <>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground max-sm:hidden">Surahs unlock in order, Al-Fatiha first, then An-Nas back to Al-Baqarah.</p>
          <Button size="sm" variant="outline" className="max-sm:hidden" onClick={() => setShowKnownDialog(true)}>Already know some surahs?</Button>
          <button type="button" onClick={() => setShowKnownDialog(true)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-foreground bg-secondary/15 p-3 text-left sm:hidden"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Check className="size-4"/></span><span className="min-w-0 flex-1"><b className="block text-sm">Already know some surahs?</b><small className="block text-xs text-muted-foreground">Mark them done and skip ahead</small></span><ChevronRight className="size-4 shrink-0"/></button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><label className="relative block min-w-0"><Search className="absolute left-3 top-3.5 size-4"/><span className="sr-only">Search surahs</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, meaning, Arabic or number" className="h-11 w-full border-2 border-foreground bg-background pl-10 pr-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"/></label><div className="grid grid-cols-2 gap-3 max-sm:hidden sm:contents"><select value={range} onChange={event => setRange(event.target.value)} aria-label="Filter by chapter" disabled={juz !== "all"} className="h-11 min-w-0 border-2 border-foreground bg-background px-3 disabled:opacity-50">{ranges.map(([x, y], i) => <option key={i} value={String(i)}>Chapters {x}–{y}</option>)}<option value="all">All chapters</option></select><select value={juz} onChange={event => setJuz(event.target.value)} aria-label="Filter by juz" className="h-11 min-w-0 border-2 border-foreground bg-background px-3"><option value="all">All Juz</option>{Array.from({ length: 30 }, (_, i) => <option key={i} value={String(i + 1)}>Juz {i + 1}</option>)}</select></div></div>
        {(() => {
          const q = search.trim().toLowerCase();
          const all = HIFZ_ORDER.map(n => allSurahs.find(x => x.number === n)).filter(Boolean) as any[];
          const row = (item: any) => { let mem = 0; for (let v = 0; v < item.ayahs; v++) { if (progress[keyFor(item.number, v)]?.level) mem++; } const locked = surahLocked(item.number); const idx = HIFZ_ORDER.indexOf(item.number); const prev = idx > 0 ? surahName(HIFZ_ORDER[idx - 1]!) : ""; const isNext = !locked && item.number === nextUpSurah(); const full = mem >= item.ayahs; return <button key={item.number} type="button" disabled={locked} onClick={() => { if (mandatoryNeeded() || (revisionBlocks().length > 0 && revisionDoneDate !== today)) { toast("Revise first. New Hifz unlocks after."); if (mandatoryNeeded() && rotationBlocks().length === 0) startMandatoryRevision(false); else beginTimedRevision(); return; } chooseSurah(item.number); }} className={cn("flex w-full items-center gap-3 rounded-2xl border-2 border-foreground p-3 text-left disabled:opacity-60", isNext && "bg-primary/15")}><span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-foreground text-xs font-bold">{item.number}</span><span className="min-w-0 flex-1"><strong className="block truncate font-serif text-lg font-normal leading-tight">{item.name}</strong><small className="block truncate text-xs text-muted-foreground">{locked ? `Unlocks after ${prev}` : full ? "Memorised" : isNext ? `Up next · ${mem} of ${item.ayahs}` : mem ? `${mem} of ${item.ayahs}` : `${item.ayahs} ayat`}</small>{!locked && mem > 0 && !full && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-secondary" style={{ width: `${Math.round((mem / item.ayahs) * 100)}%` }}/></span>}</span>{locked ? <Lock className="size-4 shrink-0"/> : <><span className="font-arabic text-xl" lang="ar" dir="rtl">{item.arabic}</span><ChevronRight className="size-4 shrink-0"/></>}</button>; };
          if (q) { const res = all.filter(x => String(x.number) === q || String(x.name).toLowerCase().includes(q) || String(x.translation ?? "").toLowerCase().includes(q) || String(x.arabic ?? "").includes(search.trim())); return <div className="mt-4 space-y-2 sm:hidden">{res.length ? res.map(row) : <p className="rounded-2xl border-2 border-foreground p-4 text-sm">No surahs match that search.</p>}</div>; }
          const open = all.filter(x => !surahLocked(x.number)).reverse();
          const shut = all.filter(x => surahLocked(x.number));
          return <div className="mt-4 space-y-2 sm:hidden">{open.map(row)}{shut.length > 0 && <details className="group"><summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl border-2 border-dashed border-foreground/50 p-3 text-sm font-bold"><span>{shut.length} more surahs · unlock in order</span><ChevronRight className="size-4 transition group-open:rotate-90"/></summary><div className="mt-2 space-y-2">{shut.map(row)}</div></details>}</div>;
        })()}
        <div className="mt-4 grid gap-3 max-sm:hidden md:grid-cols-2">{filtered.length ? filtered.map(item => {
          let mem = 0; for (let v = 0; v < item.ayahs; v++) { const r = progress[keyFor(item.number, v)]; if (r?.level) mem++; }
          const pct = Math.round((mem / item.ayahs) * 100);
          const locked = surahLocked(item.number);
          const idx = HIFZ_ORDER.indexOf(item.number);
          const prevName = idx > 0 ? surahName(HIFZ_ORDER[idx - 1]!) : "";
          return <Button key={item.number} variant="outline" disabled={locked} onClick={() => chooseSurah(item.number)} className={cn("group flex min-h-23 w-full items-center justify-between gap-3 rounded-none px-4 py-3 text-left", locked && "opacity-60")}><span className="min-w-0 flex-1"><small className="block text-[11px] font-bold uppercase text-muted-foreground">Surah {item.number} · Juz {item.juz} · {item.ayahs} ayat</small><strong className="mt-1 block break-words font-serif text-2xl font-normal">{item.name}</strong><small className="block break-words text-xs text-muted-foreground">{locked ? `Locked, finish ${prevName} first` : mem ? `${mem} of ${item.ayahs} memorised` : item.translation}</small>{!locked && mem > 0 && <span className="mt-2 block h-1.5 border border-foreground"><span className="block h-full bg-secondary" style={{ width: `${pct}%` }}/></span>}</span><span className="flex shrink-0 items-center gap-2">{locked ? <Lock className="size-4" /> : <><span className="font-arabic text-2xl" lang="ar" dir="rtl">{item.arabic}</span><ChevronRight className="size-4" /></>}</span></Button>;
        }) : <p className="border-2 border-foreground p-5 text-sm md:col-span-2">No surahs match that search. Try another name, chapter or juz.</p>}</div>
        {showKnownDialog && createPortal(<div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/40 p-4" onClick={() => setShowKnownDialog(false)}>
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto border-2 border-foreground bg-background p-5 shadow-brutal" onClick={e => e.stopPropagation()}>
            <h3 className="font-serif text-2xl">Already know some surahs?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Tick any you can already recite from memory, they'll be marked complete and added to your revision cycle. Untick one to remove it.</p>
            <div className="mt-4 grid max-h-80 gap-1 overflow-y-auto">{HIFZ_ORDER.map(n => { const m = allSurahs.find(s => s.number === n); if (!m) return null; const already = isSurahMemorized(n); const removed = knownRemovals.includes(n); const picked = knownPicks.includes(n); const on = already ? !removed : picked; return <label key={n} className="flex items-center justify-between gap-2 border-b border-foreground/20 py-2 text-sm"><span>{m.name} <span className="text-xs text-muted-foreground">({m.ayahs} ayat)</span></span><input type="checkbox" checked={on} onChange={() => { if (already) setKnownRemovals(r => removed ? r.filter(x => x !== n) : [...r, n]); else setKnownPicks(p => picked ? p.filter(x => x !== n) : [...p, n]); }} className="size-5 accent-foreground"/></label>; })}</div>
            <div className="mt-5 flex flex-wrap gap-2"><Button onClick={markKnownSurahs}>Save</Button><Button variant="ghost" onClick={() => { setKnownPicks([]); setKnownRemovals([]); setShowKnownDialog(false); }}>Cancel</Button></div>
          </div>
        </div>, document.body)}
      </>}

      {shownTab === "revision" && <div className="mt-4 min-w-0 space-y-4">
        {mandatoryNeeded() && <section className={cn(tile, "bg-destructive/10")}>
          <p className="text-xs font-bold uppercase text-destructive">Required before new Hifz today</p>
          <h3 className="mt-1 font-serif text-2xl">Revise {surahName(nextUpSurah())} · ayat {(currentBlock()?.from ?? 0) + 1}–{lastLearnedIndex(nextUpSurah()) + 1}</h3>
          <p className="mt-2 text-sm text-muted-foreground">You're still memorising this surah, revise everything you've learned of it so far before starting anything new today.</p>
          <Button className="mt-3" variant="destructive" onClick={() => (rotationBlocks().length > 0 ? beginTimedRevision() : startMandatoryRevision(false))}>Revise now <ArrowRight /></Button>
        </section>}
        {(() => {
          const target = nextRevisionTarget();
          const cb = currentBlock();
          const rot = rotationBlocks();
          if (!target) return <section className={cn(tile, "bg-background")}><p className="text-sm text-muted-foreground">{cb || rot.length ? "You've finished today's revision." : "Nothing memorised yet, start with Al-Fatiha to begin building your revision cycle."}</p></section>;
          const order = [...(cb ? [cb] : []), ...rot];
          const b = target.block;
          return <>
            <section className={cn(tile, "bg-primary max-sm:flex max-sm:flex-col")}>
              <p className="text-xs font-bold uppercase">{target.mandatory ? "Last step: the surah you're memorising" : "Next up in your revision cycle"}</p>
              <h3 className="mt-1 font-serif text-3xl">{surahName(b.surah)} <span className="text-lg font-normal">· ayat {b.from + 1}–{b.to + 1}</span></h3>
              <p className="mt-2 text-sm max-sm:hidden">Newest first, then back toward Al-Fatiha, then around again. Each session ends with the surah you're memorising, which is required before new Hifz.</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 max-sm:order-2"><Timer className="size-4"/><span className="text-xs font-bold uppercase">Session length</span>{REVISION_MINUTE_OPTIONS.map(m => <Button key={m} size="sm" variant={plan.revisionMinutes === m ? "default" : "outline"} onClick={() => setPlan(p => ({ ...p, revisionMinutes: m }))}>{formatMinutes(m)}</Button>)}</div>
              <div className="mt-4 border-2 border-foreground bg-background p-3 text-sm max-sm:order-2"><p className="text-xs font-bold uppercase">How do you want to revise?</p><div className="mt-2 flex flex-wrap gap-2">{speechSupported && <Button size="sm" variant={!quiet ? "default" : "outline"} onClick={() => setQuiet(false)}><Mic /> Out loud</Button>}<Button size="sm" variant={quiet || !speechSupported ? "default" : "outline"} onClick={() => setQuiet(true)}><EyeOff /> Silently</Button></div><p className="mt-2 text-muted-foreground">{quiet || !speechSupported ? "Recite in your head, tap Show verse, then mark yourself." : "The app listens and checks you word by word."}</p></div>
              <div className={cn("mt-4 border-2 border-foreground bg-background p-3 text-sm max-sm:order-2", quiet && "hidden")}><p className="text-xs font-bold uppercase">Audio correction</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant={plan.audioCorrection ? "default" : "outline"} aria-pressed={plan.audioCorrection} onClick={() => setPlan(p => ({ ...p, audioCorrection: true }))}>On</Button><Button size="sm" variant={!plan.audioCorrection ? "default" : "outline"} aria-pressed={!plan.audioCorrection} onClick={() => setPlan(p => ({ ...p, audioCorrection: false }))}>Off</Button></div><p className="mt-2 text-muted-foreground">{plan.audioCorrection ? "If you slip, you say the verse again, and after 3 tries the reciter reads it for you." : "No reciter and no repeating. Words you miss turn red, then you move on to the next verse."}</p></div>
              <Button className="mt-4 bg-foreground text-background max-sm:order-1 max-sm:h-12" onClick={beginTimedRevision}><RotateCcw /> Start {formatMinutes(plan.revisionMinutes)} revision</Button>
            </section>
            <section className={cn(tile, "bg-background")}>
              <h3 className="font-serif text-xl">Your cycle, in order</h3>
              <ol className="mt-3 flex flex-wrap gap-2 text-sm">{order.map((x, i) => <li key={`${x.surah}-${i}`} className={cn("border-2 border-foreground px-2 py-1", x.surah === b.surah ? "bg-primary font-bold" : "bg-muted text-muted-foreground")}>{surahName(x.surah)}{x.from > 0 || x.to < surahAyahs(x.surah) - 1 ? ` (${x.from + 1}–${x.to + 1})` : ""}</li>)}</ol>
            </section>
          </>;
        })()}
      </div>}

      {shownTab === "plan" && <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
        <section className={cn(tile, "lg:col-span-2 bg-primary")}>
          <p className="text-xs font-bold uppercase">Your path</p>
          <p className="mt-1 font-serif text-2xl">{mandatoryNeeded() ? <>Revise <b>{surahName(nextUpSurah())}</b> before continuing Hifz today</> : revisionBlocks().length > 0 && revisionDoneDate !== today ? <>Revise today's cycle before continuing Hifz</> : <>Memorising <b>{surahName(nextUpSurah())}</b> · revision cycling through what's learned so far</>}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => { goRevision(); }}>Go to revision</Button><Button size="sm" variant="outline" onClick={() => { setTab("surahs"); }}>View surah order</Button></div>
        </section>
        <section className={cn(tile, "space-y-5 bg-background")}><h3 className="flex items-center gap-2 font-serif text-2xl"><CalendarDays className="size-5"/> Your Hifz days</h3>
          <div><p className="text-xs font-bold uppercase">Days</p><div className="mt-2 flex flex-wrap gap-2">{dayNames.map((d, i) => { const on = plan.days.includes(i); return <Button key={d} size="sm" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => setPlan(p => ({ ...p, days: on ? p.days.filter(x => x !== i) : [...p.days, i].sort() }))}>{d}</Button>; })}</div></div>
          <label className="block"><span className="text-xs font-bold uppercase">Time</span><input type="time" value={plan.time} onChange={e => setPlan(p => ({ ...p, time: e.target.value || "06:30" }))} className="mt-2 block h-11 border-2 border-foreground bg-background px-3"/></label>
          
          <div className="space-y-2 border-t-2 border-foreground pt-4"><div className="flex flex-wrap gap-2"><Button variant={plan.reminders ? "secondary" : "outline"} onClick={toggleReminders} aria-pressed={plan.reminders}><BellRing /> {plan.reminders ? "Reminders on" : "Turn on reminders"}</Button><Button variant="outline" onClick={downloadIcs} disabled={!plan.days.length}><Download /> Add to calendar</Button></div><p className="text-xs text-muted-foreground">In-app reminders appear while IlmStation is open. Add to calendar for reminders on your phone even when the app is closed.</p></div>
        </section>
        <section className={cn(tile, "space-y-5 bg-background")}><h3 className="flex items-center gap-2 font-serif text-2xl"><Target className="size-5"/> Goals</h3>
          {([["daily", "New ayat per day", 1, 30]] as const).map(([k, label, min, max]) => <div key={k}><div className="flex justify-between text-sm"><span className="text-xs font-bold uppercase">{label}</span><b>{plan[k]}</b></div><input type="range" min={min} max={max} value={plan[k]} onChange={e => setPlan(p => ({ ...p, [k]: Number(e.target.value) }))} aria-label={label} className="mt-2 w-full accent-[var(--color-secondary)]"/></div>)}
          <div><div className="flex items-center justify-between text-sm"><span className="text-xs font-bold uppercase">Revision session length</span><b>{formatMinutes(plan.revisionMinutes)}</b></div><div className="mt-2 flex flex-wrap gap-2">{REVISION_MINUTE_OPTIONS.map(m => <Button key={m} size="sm" variant={plan.revisionMinutes === m ? "default" : "outline"} onClick={() => setPlan(p => ({ ...p, revisionMinutes: m }))}>{formatMinutes(m)}</Button>)}</div></div>
          <div className="space-y-3 border-t-2 border-foreground pt-4 text-sm"><p>Your weekly goal is <b>{weeklyGoal} new ayat</b> ({plan.daily} a day × {plan.days.length} Hifz days).</p><p>So far this week: <b>{weekCount} of {weeklyGoal}</b>.</p><p>{weeklyGoal > 0 ? <>At this pace, you will finish the Qur'an in about <b>{paceText}</b>.</> : "Pick at least one Hifz day to see your pace."}</p><p className="text-xs text-muted-foreground">Only new memorising counts. Revision does not.</p></div>
          <p className="text-xs text-muted-foreground">Goals, plan and progress are saved on this device.</p>
        </section>
      </div>}
    </div> : !surah ? <div className="mt-6 max-w-xl border-2 border-foreground p-6 shadow-brutal">{loadError ? <><p className="text-sm">{loadError}</p><div className="mt-4 flex gap-2"><Button onClick={() => { const n = active; setActive(null); setTimeout(() => setActive(n), 0); }}>Try again</Button><Button variant="outline" onClick={() => setActive(null)}>Back</Button></div></> : <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin"/> Loading {meta?.name}…</p>}</div> : surah && verse && <div className="mt-6 min-w-0 max-sm:mt-2 max-sm:pb-40">
      {done ? <div className="max-w-3xl border-2 border-foreground bg-background p-6 shadow-brutal"><p className="text-xs font-bold uppercase text-secondary">{reviewOnly ? "Revision" : "Portion complete"}</p><h2 className="mt-2 font-serif text-4xl">Alhamdulillah</h2><p className="mt-3 text-sm text-muted-foreground">{reviewOnly ? (mandatoryPass ? `You've revised ${surah.name} up to where you've stopped. New Hifz is unlocked for today.` : "Today's revision session is complete.") : `You practiced ${surah.name} ${chunk[0] + 1}${chunk[1] > chunk[0] ? `–${chunk[1] + 1}` : ""}. Today: ${todayCount} / ${plan.daily} ayat.`}</p>
        {!reviewOnly && sessionTotal > 1 && <div className="mt-5 border-2 border-foreground"><div className="flex items-center justify-between gap-2 border-b-2 border-foreground bg-muted px-4 py-2"><span className="text-xs font-bold uppercase">Connect the portion · recite it in one go</span><Button size="sm" variant="ghost" onClick={() => setPortionHidden(v => !v)}>{portionHidden ? <Eye /> : <EyeOff />}{portionHidden ? "Show" : "Hide"}</Button></div><div className="max-h-80 space-y-3 overflow-y-auto p-4" dir="rtl" lang="ar">{surah.verses.slice(chunk[0], chunk[1] + 1).map((v, i) => <p key={i} className={cn("font-arabic text-2xl leading-loose transition", portionHidden && "select-none blur-md")}>{v.arabic} <span className="text-base text-muted-foreground">﴿{chunk[0] + i + 1}﴾</span></p>)}</div></div>}
        <div className="mt-5 flex flex-wrap gap-3"><Button onClick={() => { setActive(null); setDone(false); }}>Back to workspace</Button>{!reviewOnly && chunk[1] < surah.verses.length - 1 && <Button variant="outline" onClick={() => openSession(surah.number, chunk[1] + 1, Math.min(surah.verses.length - 1, chunk[1] + sessionTotal))}>Next portion <ArrowRight /></Button>}</div></div> : <>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 max-sm:flex-nowrap max-sm:items-center"><button type="button" aria-label="Exit session" onClick={() => { autoStopRef.current = true; stopRecording(); setActive(null); setSetup(null); setDone(false); }} className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-foreground sm:hidden"><ArrowLeft className="size-4"/></button><div className="min-w-0 max-sm:flex-1"><p className="text-xs font-bold uppercase text-muted-foreground">Surah {surah.number} / Ayah {verseIndex + 1} of {surah.verses.length}</p><h2 className="truncate font-serif text-3xl max-sm:text-2xl">{surah.name} <span className="font-arabic text-2xl" lang="ar" dir="rtl">{surah.arabic}</span></h2></div><span className="border-2 border-foreground bg-muted px-3 py-1 text-xs font-semibold max-sm:hidden">{reviewOnly ? `Revision · ayat ${verseIndex - chunk[0] + 1} of ${sessionTotal}` : `Portion ${verseIndex - chunk[0] + 1} / ${sessionTotal}`}</span></div>
        {!reviewOnly && sessionTotal > 1 && <div className="mb-3 flex gap-1" aria-hidden>{Array.from({ length: sessionTotal }, (_, i) => <span key={i} className={cn("h-2 flex-1 border border-foreground", i < verseIndex - chunk[0] ? "bg-secondary" : i === verseIndex - chunk[0] ? "bg-primary" : "bg-muted")}/>)}</div>}
        <div className={cn("mb-5 flex min-w-0 gap-1", reviewOnly && "max-sm:hidden")} aria-label={`Practice step: ${stage}`}>{steps.map((step, index) => <div key={step.id} className={cn("min-w-0 flex-1 border-2 border-foreground px-2 py-2 text-center text-xs font-bold sm:text-sm", step.id === stage ? "bg-primary" : steps.findIndex(item => item.id === stage) > index ? "bg-secondary text-secondary-foreground" : "bg-muted")}>{index + 1}. {step.title}</div>)}</div>

        {autoActive && !sessionStarted ? <div className="max-w-xl border-2 border-foreground bg-background p-6 shadow-brutal">
          <p className="text-xs font-bold uppercase text-secondary">Choose your reciter</p>
          <h3 className="mt-2 font-serif text-3xl">Who should lead this session?</h3>
          <p className="mt-2 text-sm text-muted-foreground">The reciter reads each verse, you repeat after them, and we check the match, word by word, in order, before moving on automatically. Once you're reciting from memory, and when linking verses together, the text stays hidden until you get it right. Long verses are broken into shorter phrases first.</p>
          <select value={reciter} onChange={e => setReciter(e.target.value)} aria-label="Reciter" className="mt-4 h-11 w-full border-2 border-foreground bg-background px-3">{reciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => setSessionStarted(true)}>Start with {reciters.find(r => r.id === reciter)?.name} <ArrowRight /></Button>
          </div>
        </div> : <>
        {autoActive && ((bar: any) => (typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches) ? createPortal(bar, document.body) : bar)(<div className="mb-4 flex flex-wrap items-center gap-2 border-2 border-foreground bg-secondary/10 px-4 py-3 text-sm max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[92px] max-sm:z-[55] max-sm:px-3 max-sm:py-2 max-sm:mb-0 max-sm:rounded-2xl max-sm:bg-background max-sm:shadow-lg">
          {selfAsk === "show" && <Button className="h-12 w-full text-base" onClick={() => answerSelf("show")}><Eye /> Show verse{countdown ? ` · ${countdown}s` : ""}</Button>}
          {selfAsk === "restart" && <span className="flex w-full flex-wrap items-center gap-2 font-bold">Let's go round once more from the first verse? <Button size="sm" onClick={() => answerSelf("again")}><RotateCcw /> Start again</Button><Button size="sm" variant="outline" onClick={() => answerSelf("finish")}>Finish for now</Button></span>}
          {selfAsk === "check" && <span className="flex w-full flex-col gap-2 rounded-xl border-2 border-foreground bg-primary p-3"><b className="text-center font-serif text-xl font-normal">Did you get it right?</b><span className="flex gap-2"><Button className="h-12 flex-1 text-base" onClick={() => answerSelf("got")}><Check /> Got it</Button><Button className="h-12 flex-1 bg-background text-base" variant="outline" onClick={() => answerSelf("again")}><RotateCcw /> {reviewOnly ? "Missed it" : "Again"}</Button></span></span>}
          <span className={cn("flex shrink-0 items-center gap-2 font-bold", selfAsk && "hidden")}><Ear className={cn("size-4", listeningNow && "animate-pulse text-secondary")}/> {!reviewOnly ? "Listen & repeat" : (quiet || !speechSupported) ? "Silent revision" : listeningNow ? "Listening…" : linkChecking ? (autoPhase === "blind" ? "Recite both from memory" : "Repeat both together") : autoPhase === "blind" ? "Recite from memory" : "Repeat after the reciter"}</span>
          {lastLabel && !listeningNow && reviewOnly && !quiet && <span className={cn("border-2 border-foreground px-2 py-0.5 text-xs font-bold uppercase", lastLabel === "Excellent" ? "bg-secondary text-secondary-foreground" : "bg-background")}>{lastLabel}</span>}
          {reviewOnly && canSkip && <Button size="sm" variant="outline" onClick={skipVerse}>Skip this verse</Button>}
          {retryNote && <span className="border-2 border-foreground bg-primary px-2 py-0.5 text-xs font-bold uppercase">{retryNote}</span>}
          {recordError && reviewOnly && !quiet && <span className="w-full rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive sm:hidden">Microphone is blocked. Tap the lock icon next to the web address, then Permissions, Microphone, Allow. Then reload the page.</span>}
          {hintAsk && <span className="flex w-full flex-wrap items-center gap-2 border-2 border-foreground bg-primary px-3 py-2 font-bold max-sm:rounded-xl max-sm:px-2 max-sm:py-1.5 max-sm:text-xs">Stuck?<span className="max-sm:hidden"> Want a reminder of the next word?</span> <Button size="sm" className="max-sm:h-8 max-sm:px-2.5 max-sm:text-xs" onClick={() => answerHint("yes")}>Show next word</Button><Button size="sm" variant="outline" className="max-sm:h-8 max-sm:px-2.5 max-sm:text-xs" onClick={() => answerHint("no")}>I'll try</Button><Button size="sm" variant="ghost" className="max-sm:h-8 max-sm:px-2 max-sm:text-xs" onClick={() => answerHint("skip")}>Skip verse</Button></span>}
          {holdAfterMistake && <Button size="sm" onClick={() => holdResolve.current?.()}>Next verse <ArrowRight /></Button>}
          {holdAfterMistake && <div className="fixed inset-x-0 bottom-[88px] z-40 mx-auto max-w-md px-3 max-sm:hidden lg:bottom-6">
            <div className="flex items-center justify-between gap-3 border-2 border-foreground bg-primary p-3 shadow-brutal">
              <span className="text-sm font-bold">Check the red words, then continue.</span>
              <Button size="sm" onClick={() => holdResolve.current?.()}>Next verse <ArrowRight /></Button>
            </div>
          </div>}
          {phrases.length > 1 && autoPhase === "visible" && !linkChecking && <span className="w-full text-xs text-muted-foreground">Phrase {phraseIndex + 1} of {phrases.length}</span>}
        </div>)}

        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(240px,0.65fr)]">
          <section className="min-w-0 border-2 border-foreground bg-background shadow-brutal max-sm:overflow-hidden max-sm:rounded-2xl max-sm:shadow-none"><div className="flex items-center justify-between gap-2 border-b-2 border-foreground bg-muted px-4 py-2 text-xs font-bold uppercase"><span>{stage === "study" ? "Read and understand" : stage === "recall" ? "Bring the words to mind" : "Recite aloud"}</span><span>{surah.number}:{verseIndex + 1}</span></div><div className="flex min-h-72 flex-col justify-center px-5 py-8 sm:px-8 max-sm:min-h-0 max-sm:px-2 max-sm:py-3">
            {reviewOnly && sessionStarted && surah ? (() => { const [a, b] = pageSlice(chunk, verseIndex); return <PageView verses={surah.verses.slice(a, b + 1)} from={a} revealUpTo={verseIndex} focus={playingIdx ?? verseIndex} wordsShown={wordsShown} peek={false} marks={marks ?? undefined} hintWord={hintIdx} title={surah.arabic} juz={surah.juz} number={surah.number}/>; })() : showText ? (<>{(() => { const [a, b] = pageSlice(chunk, verseIndex); return <PageView verses={surah.verses.slice(a, b + 1)} from={a} revealUpTo={verseIndex + 1} focus={playingIdx ?? verseIndex} peek title={surah.arabic} juz={surah.juz} number={surah.number}/>; })()}{!linkChecking && <p className="mt-6 border-t border-foreground pt-4 text-sm leading-relaxed text-muted-foreground">{verse.meaning}</p>}</>) : <div className="space-y-6 py-2 text-center">{surah && (() => { const [a, b] = pageSlice(chunk, verseIndex); return <PageView verses={surah.verses.slice(a, b + 1)} from={a} revealUpTo={linkChecking ? chunk[0] : verseIndex} focus={playingIdx ?? verseIndex} peek title={surah.arabic} juz={surah.juz} number={surah.number}/>; })()}<div className="py-4"><BookOpen className="mx-auto size-7 text-secondary"/><p className="mt-4 font-serif text-3xl">Your turn</p><p className="mt-2 text-sm text-muted-foreground">Recite it in your head, then tap Show verse.</p></div></div>}
          </div><div className={cn("flex flex-wrap items-center gap-2 border-t-2 border-foreground bg-muted/50 px-4 py-3", reviewOnly && !plan.audioCorrection && "hidden")}><Button size="sm" variant={playing ? "secondary" : "outline"} onClick={toggleRecital} aria-label={playing ? "Pause recitation" : "Play recitation"}>{playing ? <Pause /> : <Volume2 />}{playing ? "Pause" : "Listen"}</Button><LockableSelect value={reciter} onChange={event => setReciter(event.target.value)} aria-label="Reciter" className="h-9 min-w-0 max-w-full flex-1 border-2 border-foreground bg-background px-2 text-sm sm:flex-none">{reciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</LockableSelect><select value={speed} onChange={event => setSpeed(Number(event.target.value))} aria-label="Playback speed" className="h-9 border-2 border-foreground bg-background px-2 text-sm">{speeds.map(v => <option key={v} value={v}>{v}×</option>)}</select><Button size="sm" variant={loop ? "secondary" : "ghost"} onClick={() => setLoop(v => !v)} aria-pressed={loop} aria-label="Repeat verse"><Repeat /> Repeat</Button><audio ref={recital} src={recitalUrl} preload="none" loop={loop} onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} /></div></section>
          <aside className={cn("min-w-0 border-t-2 border-foreground pt-4 lg:border-l-2 lg:border-t-0 lg:pl-5 lg:pt-0", autoActive && "max-sm:hidden")}><p className="text-xs font-bold uppercase text-muted-foreground">{stage === "recite" ? "Listen to yourself" : "Your practice desk"}</p><h3 className="mt-1 font-serif text-2xl">{stage === "study" ? "Notice the meaning" : stage === "recall" ? "Remember the sequence" : "Hear your recitation"}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{(reviewOnly ? (plan.audioCorrection ? "Recite from memory. Each word appears as you say it. If you slip, you will be asked to say it again, up to 3 times, then the reciter reads it." : "Recite from memory. Each word appears as you say it. Words you miss turn red, and you move on. If you go quiet, you can ask for a reminder of the next word.") : "The reciter leads, you repeat, and an exact word-by-word match, in the right order, decides when you're ready to move on.")}</p>
            {stage === "recite" && <div className="mt-5 border-y-2 border-foreground py-4"><div className="flex flex-wrap gap-2"><Button variant={recording ? "secondary" : "outline"} onClick={recording ? stopRecording : startRecording}>{recording ? <Square /> : <Mic />}{recording ? "Stop recording" : "Record recitation"}</Button>{recordedUrl && <Button variant="outline" onClick={() => { if (audioRef.current) { audioRef.current.currentTime = 0; void audioRef.current.play(); } }}><Play /> Play back</Button>}</div>{recordedUrl && <audio ref={audioRef} src={recordedUrl} controls className="mt-3 w-full" aria-label="Your recorded recitation"/>}{recordError && <p role="alert" className="mt-3 text-sm text-destructive">{recordError}</p>}<p className="mt-3 text-xs text-muted-foreground">Recording stays on this device during this session.</p></div>}
            
            <div className="mt-6 border-t border-foreground pt-4 text-xs text-muted-foreground"><CircleHelp className="mr-1 inline size-4"/> Your memorised surahs come back in the revision cycle, newest first.</div>
          </aside>
        </div>
        </>}
        <div className="mt-5 flex flex-wrap justify-between gap-2">{verseIndex > chunk[0] && !reviewOnly ? <Button variant="ghost" onClick={() => { autoStopRef.current = true; resetVerseUi(); setVerseIndex(v => v - 1); setStage("study"); }}><ArrowLeft /> Previous verse</Button> : <span/>}<Button variant="ghost" onClick={() => { autoStopRef.current = true; stopRecording(); setRecordedUrl(null); setActive(null); }}>Pause session <Pause /></Button></div>
      </>}
    </div>}
  </div>;
}
/** Adds verses revised elsewhere to the Hifz "memorised" list, exactly like "Surahs I already know". */
export async function addMemorised(items: { surah: number; ayah: number }[]): Promise<boolean> {
  const u = hAuth.currentUser; if (!u || !items.length) return false;
  const today = dayKey();
  const progress: Record<string, Rec> = {};
  for (const it of items) progress[keyFor(it.surah, it.ayah - 1)] = { mark: "good", level: intervals.length, due: today, last: today };
  try { await hSet(hDoc(hDb, "hifz", u.uid), { progress }, { merge: true }); return true; } catch { return false; }
}

/** Kids Hifz: starred surahs. */
export async function loadKidStars(): Promise<number[]> {
  try { await (hAuth as any).authStateReady?.(); } catch { /* ignore */ }
  const u = hAuth.currentUser; if (!u) return [];
  try { const snap = await hGet(hDoc(hDb, "hifz", u.uid)); return ((snap.data() as any)?.kidStars ?? []) as number[]; } catch { return []; }
}
export async function addKidStar(n: number) {
  const u = hAuth.currentUser; if (!u) return;
  try { await hSet(hDoc(hDb, "hifz", u.uid), { kidStars: hUnion(n) }, { merge: true }); } catch { /* ignore */ }
}
export async function removeKidStar(n: number) {
  const u = hAuth.currentUser; if (!u) return;
  try { await hSet(hDoc(hDb, "hifz", u.uid), { kidStars: hRemove(n) }, { merge: true }); } catch { /* ignore */ }
}
