import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "lucide-react";
import { loadKidStars, addKidStar, removeKidStar, reciters } from "./hifz";

type SMeta = { number: number; englishName: string; name: string; numberOfAyahs: number };
type Ayah = { text: string; g: number };
const ORDER = Array.from({ length: 37 }, (_, i) => 114 - i);
const AUDIO = (g: number) => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${g}.mp3`;
const cx = (...a: any[]) => a.filter(Boolean).join(" ");
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const CUES: Record<string, Record<string, string>> = {
  en: { now: "Now say it without looking!", ask: "Did you get it?", again: "Let's listen again.", tryAgain: "Try again without looking!", well: "MashaAllah! Well done!", tryLater: "Good try! Let's practise again next time." },
  ar: { now: "الآن اقرأها بدون أن تنظر!", ask: "هل حفظتها؟", again: "لنستمع مرة أخرى.", tryAgain: "حاول مرة أخرى بدون أن تنظر!", well: "ما شاء الله! أحسنت!", tryLater: "محاولة جيدة! لنتدرب مرة أخرى لاحقًا." },
  fr: { now: "Maintenant, récite sans regarder !", ask: "Tu l'as réussi ?", again: "Écoutons encore.", tryAgain: "Essaie encore sans regarder !", well: "Masha'Allah ! Bravo !", tryLater: "Bien essayé ! On s'entraînera encore la prochaine fois." },
  ur: { now: "اب بغیر دیکھے پڑھو!", ask: "کیا تم نے یاد کر لیا؟", again: "چلو دوبارہ سنتے ہیں۔", tryAgain: "بغیر دیکھے دوبارہ کوشش کرو!", well: "ماشاءاللہ! شاباش!", tryLater: "اچھی کوشش! اگلی بار پھر مشق کریں گے۔" },
  ha: { now: "Yanzu karanta ba tare da kallo ba!", ask: "Ka iya?", again: "Mu sake saurara.", tryAgain: "Sake gwadawa ba tare da kallo ba!", well: "Masha Allah! Madalla!", tryLater: "Kyakkyawan ƙoƙari! Za mu sake yi nan gaba." },
  id: { now: "Sekarang baca tanpa melihat!", ask: "Sudah hafal?", again: "Ayo dengarkan lagi.", tryAgain: "Coba lagi tanpa melihat!", well: "Masya Allah! Hebat!", tryLater: "Bagus! Kita latihan lagi nanti ya." },
  yo: { now: "Nísinsìnyí, ka á láì wò ó!", ask: "Ṣé o mọ̀ ọ́n?", again: "Jẹ́ ká tún gbọ́ ọ.", tryAgain: "Tún gbìyànjú láì wò ó!", well: "Masha Allah! O ṣe dáadáa!", tryLater: "O gbìyànjú dáadáa! A ó tún kọ́ ọ nígbà míì." },
  ig: { now: "Ugbu a, gụọ ya n'enweghị ile anya!", ask: "Ị maara ya?", again: "Ka anyị gee ntị ọzọ.", tryAgain: "Nwaa ọzọ n'enweghị ile anya!", well: "Masha Allah! Ị mere nke ọma!", tryLater: "Ị nwara nke ọma! Anyị ga-amụ ya ọzọ oge ọzọ." },
  tl: { now: "Ngayon, bigkasin mo nang hindi tumitingin!", ask: "Nakuha mo ba?", again: "Makinig tayo ulit.", tryAgain: "Subukan ulit nang hindi tumitingin!", well: "Masha Allah! Ang galing mo!", tryLater: "Magaling ang pagsubok mo! Magsanay tayo ulit sa susunod." },
  tr: { now: "Şimdi bakmadan oku!", ask: "Ezberledin mi?", again: "Hadi tekrar dinleyelim.", tryAgain: "Bakmadan tekrar dene!", well: "Maşallah! Aferin!", tryLater: "Güzel deneme! Bir dahaki sefere tekrar çalışalım." },
  sw: { now: "Sasa isome bila kuangalia!", ask: "Umeweza?", again: "Tusikilize tena.", tryAgain: "Jaribu tena bila kuangalia!", well: "Masha Allah! Hongera!", tryLater: "Jaribio zuri! Tutafanya mazoezi tena wakati ujao." },
  bn: { now: "এখন না দেখে পড়ো!", ask: "তুমি কি পেরেছ?", again: "চলো আবার শুনি।", tryAgain: "না দেখে আবার চেষ্টা করো!", well: "মাশাআল্লাহ! খুব ভালো!", tryLater: "ভালো চেষ্টা! পরের বার আবার অনুশীলন করব।" },
  ms: { now: "Sekarang baca tanpa melihat!", ask: "Sudah hafal?", again: "Jom dengar lagi.", tryAgain: "Cuba lagi tanpa melihat!", well: "Masya-Allah! Hebat!", tryLater: "Cubaan yang bagus! Kita berlatih lagi nanti." },
};

export function KidHifz() {
  const [list, setList] = useState<SMeta[]>([]);
  const [stars, setStars] = useState<number[]>([]);
  const [active, setActive] = useState<SMeta | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[] | null>(null);
  const [cur, setCur] = useState<number | null>(null);
  const [hide, setHide] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState("");
  const [ask, setAsk] = useState<null | "show" | "check" | "end" | "goal">(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runId = useRef(0);
  const resolver = useRef<((v: string) => void) | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const [qari, setQari] = useState<string>(() => { try { return localStorage.getItem("kidQari") || reciters[0]!.id; } catch { return reciters[0]!.id; } });
  const [knowOpen, setKnowOpen] = useState(false);
  const [goal, setGoal] = useState<number>(() => { try { return Number(localStorage.getItem("kidGoal")) || 3; } catch { return 3; } });
  const goalRef = useRef(goal); goalRef.current = goal;
  function pickGoal(n: number) { setGoal(n); try { localStorage.setItem("kidGoal", String(n)); } catch { /* ignore */ } }
  const qariRef = useRef(qari); qariRef.current = qari;
  const qariUrl = (g: number) => { const r = reciters.find(x => x.id === qariRef.current) ?? reciters[0]!; return `https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${g}.mp3`; };
  function pickQari(id: string) { setQari(id); try { localStorage.setItem("kidQari", id); } catch { /* ignore */ } }
  function toggleKnown(n: number) { if (stars.includes(n)) { setStars(s => s.filter(x => x !== n)); void removeKidStar(n); } else { setStars(s => [...s, n]); void addKidStar(n); } }

  useEffect(() => {
    try { const c = sessionStorage.getItem("kidSurahList"); if (c) setList(JSON.parse(c)); } catch { /* ignore */ }
    fetch("https://api.alquran.cloud/v1/surah").then(r => r.json()).then(j => {
      const d = (j?.data ?? []).filter((x: SMeta) => x.number >= 78).map((x: SMeta) => ({ number: x.number, englishName: x.englishName, name: x.name, numberOfAyahs: x.numberOfAyahs }));
      setList(d); try { sessionStorage.setItem("kidSurahList", JSON.stringify(d)); } catch { /* ignore */ }
    }).catch(() => {});
    void loadKidStars().then(setStars);
    return () => { runId.current++; try { audioRef.current?.pause(); } catch { /* ignore */ } };
  }, []);
  useEffect(() => { if (cur !== null) lineRefs.current[cur]?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [cur]);

  function play(url: string, id: number): Promise<void> {
    return new Promise(res => {
      if (runId.current !== id) { res(); return; }
      const a = audioRef.current ?? new Audio(); audioRef.current = a;
      const done = () => { a.onended = null; a.onerror = null; res(); };
      a.onended = done; a.onerror = done; a.src = url;
      a.play().catch(done);
    });
  }
  function cue(key: string, id: number) {
    let lang = "en"; try { lang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase(); } catch { /* ignore */ }
    const set = CUES[lang] ? lang : "en";
    const text = CUES[set]![key] ?? CUES.en![key]!;
    return play(`/api/tts?text=${encodeURIComponent(text)}&lang=${set}&who=kid`, id);
  }
  function askFor(kind: "show" | "check" | "goal"): Promise<string> { return new Promise(r => { resolver.current = r; setAsk(kind); }); }
  function answer(v: string) { const r = resolver.current; resolver.current = null; setAsk(null); setCountdown(null); r?.(v); }
  async function playRange(a: number, b: number, id: number, A: Ayah[]) {
    for (let i = a; i <= b; i++) { if (runId.current !== id) return; setCur(i); await play(qariUrl(A[i]!.g), id); await wait(300); }
    setCur(null);
  }
  async function check(a: number, b: number, id: number, A: Ayah[], first: boolean): Promise<boolean | null> {
    setCur(null); setHide([a, b]);
    await cue(first ? "now" : "tryAgain", id);
    if (runId.current !== id) return null;
    const words = A.slice(a, b + 1).reduce((n, x) => n + x.text.trim().split(/\s+/).length, 0);
    const secs = Math.min(40, Math.max(8, words + 4));
    const timer = new Promise<string>(res => {
      let left = secs; setCountdown(left);
      const t = setInterval(() => {
        left--;
        if (runId.current !== id || !resolver.current) { clearInterval(t); res("x"); return; }
        if (left <= 0) { clearInterval(t); res("time"); return; }
        setCountdown(left);
      }, 1000);
    });
    await Promise.race([askFor("show"), timer]);
    resolver.current = null; setAsk(null); setCountdown(null);
    if (runId.current !== id) return null;
    setHide(null);
    void cue("ask", id);
    const v = await askFor("check");
    if (runId.current !== id) return null;
    return v === "yes";
  }
  async function drill(a: number, b: number, first: number, again: number, id: number, A: Ayah[], maxMiss = 99): Promise<"ok" | "fail" | null> {
    let round = 0;
    while (runId.current === id) {
      if (round > 0) { setMsg("Let's listen again"); await cue("again", id); }
      const reps = round === 0 ? first : again;
      for (let r = 0; r < reps; r++) { if (runId.current !== id) return null; setMsg(`Listen ${r + 1} of ${reps}`); await playRange(a, b, id, A); }
      if (runId.current !== id) return null;
      setMsg("");
      const ok = await check(a, b, id, A, round === 0);
      if (ok === null) return null;
      if (ok) return "ok";
      round++; if (round >= maxMiss) return "fail";
    }
    return null;
  }
  async function learn(n: number, A: Ayah[], id: number) {
    const key = `kidHifzPos_${n}`;
    let start = 0; try { start = Math.min(A.length - 1, Number(localStorage.getItem(key)) || 0); } catch { /* ignore */ }
    for (let i = start; i < A.length; i++) {
      if (await drill(i, i, 5, 3, id, A) === null) return;
      { const long = A.length > 10; const g0 = long ? Math.floor(i / 5) * 5 : 0; const gEnd = long ? Math.min(A.length - 1, g0 + 4) : A.length - 1;
        if (i > g0 && i < gEnd) { if (await drill(g0, i, 3, 3, id, A) === null) return; }
        if (long && i === gEnd && i > g0) { if (await drill(g0, gEnd, 5, 3, id, A) === null) return; } }
      try { localStorage.setItem(key, String(i + 1)); } catch { /* ignore */ }
      const today = new Date().toISOString().slice(0, 10);
      let d = { day: today, n: 0 }; try { const x = JSON.parse(localStorage.getItem("kidDaily") || "{}"); if (x.day === today) d = x; } catch { /* ignore */ }
      d.n++; try { localStorage.setItem("kidDaily", JSON.stringify(d)); } catch { /* ignore */ }
      if (d.n === goalRef.current && i < A.length - 1) {
        setHide(null); setMsg(`Great job today! You learned ${goalRef.current} new ${goalRef.current === 1 ? "verse" : "verses"} ⭐`); await cue("well", id);
        if (runId.current !== id) return;
        const c = await askFor("goal");
        if (runId.current !== id) return;
        if (c === "stop") { setMsg("See you tomorrow! 👋"); setAsk("end"); return; }
      }
    }
    if (A.length > 1) {
      if (A.length <= 10) {
        const r = await drill(0, A.length - 1, 5, 3, id, A, 3);
        if (r === null) return;
        if (r === "fail") { try { localStorage.removeItem(key); } catch { /* ignore */ } setMsg("Good try! Let's practise again next time."); await cue("tryLater", id); setAsk("end"); return; }
      } else { setMsg("Say it along"); await playRange(0, A.length - 1, id, A); if (runId.current !== id) return; }
    }
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    void addKidStar(n); setStars(s => (s.includes(n) ? s : [...s, n]));
    setMsg("MashaAllah! You learned it! ⭐"); await cue("well", id); setAsk("end");
  }
  async function along(A: Ayah[], id: number) {
    for (let r = 0; r < 2; r++) { if (runId.current !== id) return; setMsg(`Say it along · ${r + 1} of 2`); await playRange(0, A.length - 1, id, A); }
    if (runId.current !== id) return;
    setMsg("MashaAllah! ⭐"); await cue("well", id); setAsk("end");
  }
  async function open(s: SMeta) {
    const id = ++runId.current;
    setActive(s); setAyahs(null); setMsg("Loading…"); setAsk(null); setHide(null); setCur(null);
    try {
      const j = await fetch(`https://api.alquran.cloud/v1/surah/${s.number}/quran-uthmani`).then(r => r.json());
      const A: Ayah[] = (j?.data?.ayahs ?? []).map((x: any, i: number) => {
        let t = String(x.text);
        if (i === 0 && s.number !== 1 && s.number !== 9) { const w = t.split(/\s+/); if (w.length > 4 && w[0]!.startsWith("بِسْمِ")) t = w.slice(4).join(" "); }
        return { text: t, g: Number(x.number) };
      });
      if (runId.current !== id) return;
      setAyahs(A); setMsg("");
      if (stars.includes(s.number)) await along(A, id); else await learn(s.number, A, id);
    } catch { setMsg("Could not load. Check your internet."); setAsk("end"); }
  }
  async function fetchAyahs(n: number): Promise<Ayah[]> {
    const j = await fetch(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`).then(r => r.json());
    return (j?.data?.ayahs ?? []).map((x: any, i: number) => {
      let t = String(x.text);
      if (i === 0 && n !== 1 && n !== 9) { const w = t.split(/\s+/); if (w.length > 4 && w[0]!.startsWith("بِسْمِ")) t = w.slice(4).join(" "); }
      return { text: t, g: Number(x.number) };
    });
  }
  async function playAll() {
    const id = ++runId.current;
    const queue = ORDER.filter(n => stars.includes(n)).map(n => list.find(x => x.number === n)).filter(Boolean) as SMeta[];
    if (!queue.length) return;
    setAsk(null); setHide(null); setCur(null);
    for (let q = 0; q < queue.length; q++) {
      const sm = queue[q]!;
      setActive(sm); setAyahs(null); setMsg(`Playing ${q + 1} of ${queue.length}`);
      let A: Ayah[] = []; try { A = await fetchAyahs(sm.number); } catch { continue; }
      if (runId.current !== id) return;
      setAyahs(A);
      await playRange(0, A.length - 1, id, A);
      if (runId.current !== id) return;
      await wait(800);
    }
    setMsg("MashaAllah! ⭐"); await cue("well", id); setAsk("end");
  }
  function exit() {
    runId.current++; try { audioRef.current?.pause(); } catch { /* ignore */ }
    resolver.current = null; setAsk(null); setCountdown(null); setActive(null); setAyahs(null); setCur(null); setHide(null); setMsg("");
  }

  const todayN = (() => { try { const x = JSON.parse(localStorage.getItem("kidDaily") || "{}"); return x.day === new Date().toISOString().slice(0, 10) ? Number(x.n) || 0 : 0; } catch { return 0; } })();
  if (active) {
    const controls = (
      <div className="fixed inset-x-3 bottom-[92px] z-[55] mx-auto max-w-md rounded-3xl border-2 border-foreground bg-background p-3 shadow-lg lg:bottom-6">
        {msg && <p className="text-center text-base font-bold">{msg}</p>}
        {ask === "show" && <button type="button" onClick={() => answer("show")} className="mt-2 h-14 w-full rounded-2xl bg-primary text-lg font-bold">👀 Show me{countdown ? ` · ${countdown}` : ""}</button>}
        {ask === "check" && <div className="mt-1"><p className="text-center font-serif text-2xl">Did you get it?</p><div className="mt-2 flex gap-2"><button type="button" onClick={() => answer("yes")} className="h-14 flex-1 rounded-2xl bg-secondary text-lg font-bold text-secondary-foreground">👍 Yes</button><button type="button" onClick={() => answer("again")} className="h-14 flex-1 rounded-2xl border-2 border-foreground text-lg font-bold">🔁 Again</button></div></div>}
        {ask === "goal" && <div className="mt-2 flex gap-2"><button type="button" onClick={() => answer("stop")} className="h-14 flex-1 rounded-2xl bg-primary text-base font-bold">Finish for today</button><button type="button" onClick={() => answer("more")} className="h-14 flex-1 rounded-2xl border-2 border-foreground text-base font-bold">Keep going</button></div>}
        {ask === "end" && <button type="button" onClick={exit} className="mt-2 h-14 w-full rounded-2xl bg-primary text-lg font-bold">Back to my surahs</button>}
      </div>
    );
    return <div className="pb-48">
      <div className="flex items-center gap-3"><button type="button" aria-label="Back" onClick={exit} className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-foreground"><ArrowLeft className="size-5"/></button><div className="min-w-0"><h1 className="truncate font-serif text-3xl leading-none">{active.englishName}</h1><p className="text-sm text-muted-foreground">{stars.includes(active.number) ? "Say it along ⭐" : `Today: ${Math.min(todayN, goal)} of ${goal} new ${goal === 1 ? "verse" : "verses"}${todayN >= goal ? " ✅" : ""}`}</p></div><span className="ml-auto font-arabic text-3xl" lang="ar" dir="rtl">{active.name}</span></div>
      <label className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full border-2 border-foreground px-3 py-1 text-sm font-bold">🎙️ <select value={qari} onChange={e => pickQari(e.target.value)} className="min-w-0 bg-transparent outline-none">{reciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      <div className="mt-4 space-y-3 rounded-3xl border-2 border-foreground bg-background p-4" dir="rtl" lang="ar">
        {!ayahs ? <p className="text-center text-sm" dir="ltr">Loading…</p> : ayahs.map((x, i) => {
          const hidden = hide && i >= hide[0] && i <= hide[1];
          return <p key={i} ref={el => { lineRefs.current[i] = el; }} className={cx("rounded-2xl px-3 py-2 font-arabic text-3xl leading-loose transition", cur === i && "bg-primary/40", hidden && "select-none blur-md")}>{x.text} <span className="text-base text-muted-foreground">﴿{i + 1}﴾</span></p>;
        })}
      </div>
      {typeof document !== "undefined" && createPortal(controls, document.body)}
    </div>;
  }

  const byNum = new Map(list.map(s => [s.number, s]));
  return <div>
    <div className="rounded-3xl border-2 border-foreground bg-primary p-5">
      <p className="text-xs font-bold uppercase">My Qur'an</p>
      <h1 className="mt-1 font-serif text-3xl leading-tight">Learn a surah, one step at a time 📖</h1>
      <p className="mt-1 text-sm">You have {stars.length} ⭐ {stars.length === 1 ? "surah" : "surahs"}</p>
      <p className="mt-2 text-sm font-bold">Today: {Math.min(todayN, goal)} of {goal} new {goal === 1 ? "verse" : "verses"} {todayN >= goal ? "✅" : ""}</p><div className="mt-1 flex max-w-48 gap-1">{Array.from({ length: goal }, (_, i) => <span key={i} className={cx("h-2.5 flex-1 rounded-full border border-foreground", i < todayN ? "bg-foreground" : "bg-background")}/>)}</div><div className="mt-2 flex flex-wrap items-center gap-1 text-xs font-bold">Daily goal:{[1, 2, 3, 5, 7, 10].map(n => <button key={n} type="button" onClick={() => pickGoal(n)} className={cx("rounded-full border-2 border-foreground px-2.5 py-0.5", goal === n ? "bg-foreground text-background" : "bg-background")}>{n}</button>)}</div>
      <div className="mt-3 flex flex-wrap gap-2"><label className="flex max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-background px-3 py-1 text-sm font-bold">🎙️ <select value={qari} onChange={e => pickQari(e.target.value)} className="min-w-0 bg-transparent outline-none">{reciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button type="button" onClick={() => setKnowOpen(true)} className="rounded-full border-2 border-foreground bg-background px-3 py-1 text-sm font-bold">✅ I already know some</button>{stars.length > 0 && <button type="button" onClick={() => void playAll()} className="rounded-full border-2 border-foreground bg-foreground px-3 py-1 text-sm font-bold text-background">▶ Play all my ⭐</button>}</div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3">
      {ORDER.map((n, k) => {
        const s = byNum.get(n); if (!s) return null;
        const done = stars.includes(n);
        const open1 = k === 0 || done || stars.includes(ORDER[k - 1]!);
        const next = open1 && !done;
        return <button key={n} type="button" disabled={!open1} onClick={() => void open(s)} className={cx("flex min-h-32 flex-col justify-between rounded-3xl border-2 border-foreground p-3 text-left transition active:scale-95", next ? "bg-primary" : done ? "bg-secondary/15" : "bg-background opacity-50")}>
          <span className="flex items-start justify-between"><span className="grid size-8 place-items-center rounded-full border-2 border-foreground text-xs font-bold">{n}</span><span className="text-xl">{done ? "⭐" : next ? "✨" : "🔒"}</span></span>
          <span><span className="block font-arabic text-2xl" lang="ar" dir="rtl">{s.name}</span><b className="block truncate text-sm">{s.englishName}</b><small className="text-xs">{done ? "Say it along" : next ? "Learn next" : `${s.numberOfAyahs} ayat`}</small></span>
        </button>;
      })}
    </div>
    {knowOpen && typeof document !== "undefined" && createPortal(<div className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/40 p-3 sm:items-center" onClick={() => setKnowOpen(false)}><div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-foreground bg-background p-5" onClick={e => e.stopPropagation()}><h3 className="font-serif text-2xl">Which surahs do you know? ⭐</h3><p className="mt-1 text-sm text-muted-foreground">Tap the ones you can already say by heart.</p><div className="mt-3 grid grid-cols-2 gap-2">{ORDER.map(n => { const s = byNum.get(n); if (!s) return null; const on = stars.includes(n); return <button key={n} type="button" onClick={() => toggleKnown(n)} className={cx("rounded-2xl border-2 border-foreground p-2 text-left text-sm font-bold", on ? "bg-secondary text-secondary-foreground" : "bg-background")}>{on ? "⭐ " : ""}{s.englishName}</button>; })}</div><button type="button" onClick={() => setKnowOpen(false)} className="mt-4 h-12 w-full rounded-2xl bg-primary text-base font-bold">Done</button></div></div>, document.body)}
  </div>;
}
