import { useEffect, useRef, useState } from "react";
import { Check, Star, Volume2, VolumeX, X } from "lucide-react";
import { useLanguage } from "@/components/language";
import { cn } from "@/lib/utils";

/* The children's quiz: big colourful answers, stars, and Nuri reading every question aloud
   in the child's language (children who can't read yet can still play). */
export type KidQ = { q: string; options: string[]; answer: number; why?: string };

const TILES = ["bg-[#ffd966]", "bg-[#a8e6c1]", "bg-[#ffc2a8]", "bg-[#c9c2ff]"];
const PRAISE = ["Masha'Allah! Well done!", "Excellent! Barakallahu feek!", "Mumtaz! That's right!", "Super! You got it!"];
const TRY = ["Good try! Now you know.", "Nice try! Let's learn it together."];
const SPEAK_ON = "iq_kid_voice";

const hasLatin = (s: string) => /[A-Za-z]/.test(s);
const arabicOnly = (s: string) => /^[؀-ۿ\s،.]+$/.test(s.trim());
/** What the voice may read: no emoji or Arabic letters inside other languages (Arabic is read on its own). */
function speakable(s: string, lang: string) {
  const t = s.replace(/[؀-ۿ]+/g, " ").replace(/\p{Extended_Pictographic}|️/gu, " ");
  const kept = lang === "en" ? t.replace(/[^A-Za-z0-9\s.,!?'’‘ʿʾ"“”:;()%\-–—]/g, " ") : t.replace(/[^\p{L}\p{M}\p{N}\s.,!?'’‘ʿʾ:;()%\-–—«»"“”،؟·۔।]/gu, " ");
  return kept.replace(/\s+/g, " ").trim().slice(0, 480);
}
const voiceUrl = (s: string, lang: string) => {
  if (arabicOnly(s)) return s.trim().length <= 120 ? `/api/tts?text=${encodeURIComponent(s.trim())}` : "";
  const t = speakable(s, lang);
  return t ? `/api/tts?text=${encodeURIComponent(t)}&lang=${lang}&who=kid` : "";
};

/** Translates the game's words into the app language (cached on the server and on the phone). */
function useKidWords(texts: string[]) {
  const { lang } = useLanguage();
  const [map, setMap] = useState<Record<string, string>>({});
  const key = texts.join("\u0001");
  useEffect(() => {
    if (lang === "en") { setMap({}); return; }
    const store = `iq_kid_tr_${lang}`;
    let cached: Record<string, string> = {};
    try { cached = JSON.parse(localStorage.getItem(store) ?? "{}") as Record<string, string>; } catch { /* ignore */ }
    setMap(cached);
    const need = [...new Set(texts.filter((t) => t && hasLatin(t) && !cached[t]))];
    if (!need.length) return;
    let off = false;
    (async () => {
      const got: Record<string, string> = {};
      for (let i = 0; i < need.length; i += 30) {
        try {
          const r = await fetch("/api/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts: need.slice(i, i + 30), lang, ui: true }) });
          Object.assign(got, ((await r.json()) as { t?: Record<string, string> }).t ?? {});
        } catch { /* stay in English */ }
      }
      if (off) return;
      const all = { ...cached, ...got };
      setMap(all);
      try { localStorage.setItem(store, JSON.stringify(all)); } catch { /* ignore */ }
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lang]);
  return { tr: (s: string) => map[s] ?? s, lang };
}

export function KidQuiz({ title, emoji, qs, i, pick, score, onPick, onNext, onBack, extra }: {
  title: string; emoji: string; qs: KidQ[]; i: number; pick: number | null; score: number;
  onPick: (k: number) => void; onNext: () => void; onBack: () => void; extra?: React.ReactNode;
}) {
  const q = qs[i]!;
  const { tr, lang } = useKidWords([title, ...qs.flatMap((x) => [x.q, ...x.options, x.why ?? ""]), ...PRAISE, ...TRY, "Next question", "See my stars", "Question", "Games"]);
  const [voice, setVoice] = useState(() => { try { return localStorage.getItem(SPEAK_ON) !== "0"; } catch { return true; } });
  const [talking, setTalking] = useState(-2); // -1 = question, 0.. = an option
  const audio = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);
  const right = pick !== null && pick === q.answer;
  const [line] = useState(() => Math.floor(Math.random() * 4));
  const praise = right ? PRAISE[(line + i) % PRAISE.length]! : TRY[(line + i) % TRY.length]!;

  const stop = () => { run.current += 1; audio.current?.pause(); setTalking(-2); };
  const play = (url: string, id: number) => new Promise<void>((res) => {
    if (!url || run.current !== id) { res(); return; }
    const a = audio.current ?? new Audio(); audio.current = a;
    const done = () => { a.onended = null; a.onerror = null; res(); };
    a.onended = done; a.onerror = done; a.src = url;
    a.play().catch(done);
  });
  const readAll = async () => {
    stop(); const id = run.current;
    setTalking(-1); await play(voiceUrl(tr(q.q), lang), id);
    for (let k = 0; k < q.options.length; k++) {
      if (run.current !== id) return;
      setTalking(k); await play(voiceUrl(tr(q.options[k]!), lang), id);
    }
    if (run.current === id) setTalking(-2);
  };
  // Nuri reads each new question (once the words are in the child's language)
  const ready = lang === "en" || !hasLatin(q.q) || tr(q.q) !== q.q;
  useEffect(() => {
    if (!voice || pick !== null || !ready) return undefined;
    const t = setTimeout(() => void readAll(), 350);
    return () => { clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, voice, ready]);
  // and cheers when they answer
  useEffect(() => {
    if (pick === null) return;
    stop();
    if (voice) { const id = run.current; void play(voiceUrl(tr(praise), lang), id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick]);
  useEffect(() => () => stop(), []);

  const toggleVoice = () => { const v = !voice; setVoice(v); if (!v) stop(); try { localStorage.setItem(SPEAK_ON, v ? "1" : "0"); } catch { /* ignore */ } };

  return <div className="iq-rise mx-auto max-w-3xl">
    <div className="flex items-center justify-between gap-3">
      <button onClick={() => { stop(); onBack(); }} className="rounded-full border-2 border-foreground bg-background px-4 py-2 text-sm font-bold shadow-brutal-sm">← {tr("Games")}</button>
      <span className="flex items-center gap-2">
        {extra}
        <button onClick={toggleVoice} aria-label={voice ? "Turn voice off" : "Turn voice on"} className={cn("grid size-11 place-items-center rounded-full border-2 border-foreground shadow-brutal-sm", voice ? "bg-[#a8e6c1] text-[#1c1a17]" : "bg-background")}>
          {voice ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
        </button>
        <span className="flex items-center gap-1 rounded-full border-2 border-foreground bg-[#ffd966] px-4 py-2 text-lg font-extrabold text-[#1c1a17] shadow-brutal-sm"><Star className="size-5 fill-current" /> {score}</span>
      </span>
    </div>

    {/* progress: one star per question */}
    <div className="mt-5 flex items-center justify-center gap-2" aria-label={`Question ${i + 1} of ${qs.length}`}>
      {qs.map((_, k) => <span key={k} className={cn("grid size-8 place-items-center rounded-full border-2 border-foreground text-xs font-extrabold transition-all",
        k < i ? "bg-[#ffd966] text-[#1c1a17]" : k === i ? "scale-125 bg-secondary text-secondary-foreground" : "bg-background opacity-60")}>{k < i ? <Star className="size-4 fill-current" /> : k + 1}</span>)}
    </div>

    <section className="mt-5 rounded-[28px] border-2 border-foreground bg-[#fff4d6] p-5 text-[#1c1a17] shadow-brutal sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-[#1c1a17] bg-white text-3xl">{emoji}</span>
        <p className="text-sm font-extrabold uppercase tracking-wide opacity-70">{tr(title)} · {tr("Question")} {i + 1}/{qs.length}</p>
      </div>
      <button onClick={() => void readAll()} className={cn("mt-4 flex w-full items-start gap-3 rounded-2xl border-2 border-[#1c1a17] bg-white p-5 text-start transition", talking === -1 && "ring-4 ring-[#ffd966]")}>
        <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-[#1f4d3a] text-white"><Volume2 className={cn("size-5", talking === -1 && "animate-pulse")} /></span>
        <span dir="auto" className="font-serif text-3xl leading-tight sm:text-4xl">{tr(q.q)}</span>
      </button>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {q.options.map((o, k) => {
          const isRight = pick !== null && k === q.answer, isWrong = pick === k && k !== q.answer;
          return <button key={`${k}-${o}`} disabled={pick !== null} onClick={() => onPick(k)}
            style={isRight ? { animation: "iq-pop .45s ease" } : isWrong ? { animation: "iq-shake .4s ease" } : undefined}
            className={cn("flex min-h-20 items-center gap-4 rounded-2xl border-2 border-[#1c1a17] p-4 text-start shadow-[4px_4px_0_#1c1a17] transition-transform",
              pick === null ? `${TILES[k % 4]} hover:-translate-y-1 active:translate-y-0` : isRight ? "bg-[#3fbf74] text-white" : isWrong ? "bg-[#ff7a7a] text-white" : "bg-white opacity-50",
              talking === k && "ring-4 ring-[#1f4d3a]")}>
            <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-[#1c1a17] bg-white text-lg font-extrabold text-[#1c1a17]">
              {isRight ? <Check className="size-6 text-[#1f8a4c]" strokeWidth={3} /> : isWrong ? <X className="size-6 text-[#d93b3b]" strokeWidth={3} /> : "ABCD"[k] ?? "•"}
            </span>
            <span dir="auto" className={cn("text-2xl font-bold", arabicOnly(o) && "font-arabic text-3xl")}>{tr(o)}</span>
          </button>;
        })}
      </div>

      {pick !== null && <div className="iq-rise mt-6 rounded-2xl border-2 border-[#1c1a17] bg-white p-5">
        <p className="flex items-center gap-3 text-2xl font-extrabold">
          <span className="text-4xl">{right ? "🎉" : "💪"}</span>{tr(praise)}
        </p>
        {right && <p className="mt-2 flex gap-1" aria-hidden>{[0, 1, 2].map((s) => <Star key={s} className="size-7 fill-[#ffd966] text-[#1c1a17]" style={{ animation: `iq-pop .5s ease ${s * 0.12}s both` }} />)}</p>}
        {q.why && <p className="mt-3 rounded-xl bg-[#fff4d6] p-3 text-lg" dir="auto">{tr(q.why)}</p>}
        <button onClick={() => { stop(); onNext(); }} className="mt-5 w-full rounded-2xl border-2 border-[#1c1a17] bg-[#1f4d3a] py-4 text-xl font-extrabold text-white shadow-[4px_4px_0_#1c1a17] transition-transform hover:-translate-y-0.5">
          {i + 1 < qs.length ? tr("Next question") : tr("See my stars")} →
        </button>
      </div>}
    </section>
  </div>;
}
