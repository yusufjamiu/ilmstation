import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { CalendarCheck, Flame, Loader2, Play, Share2, Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { auth, db } from "@/lib/firebase";
import { awardXp } from "@/lib/xp";
import { DUEL_PACKS, duelSet } from "@/components/adult-quiz";
import { ShareActions } from "@/components/share-actions";
import { useFriendIds } from "@/components/friends";
import { useAuth } from "@/components/auth";
import { QuizFeedback, QuizNext, QuizOption, QuizProgress, QuizQuestion } from "@/components/quiz-ui";

/** Daily challenge: the same 10 questions for everyone today (mixed subjects), double XP once a day, and a streak. */
type DQ = { q: string; options: string[]; a: number; why?: string; topic?: string };
type Rec = { last?: string; streak?: number; best?: number; score?: number; total?: number };
const SECS = 20;
const lagosDay = (t = Date.now()) => new Date(t + 3_600_000).toISOString().slice(0, 10);

/** today's set: from the server, or (first player of the day) made here and saved for everyone */
async function todaysSet(): Promise<DQ[]> {
  const g = (await fetch("/api/daily").then((r) => r.json()).catch(() => ({}))) as { questions?: DQ[] };
  if (g.questions?.length) return g.questions;
  const u = auth.currentUser; if (!u) return [];
  const packs = [...DUEL_PACKS].sort(() => Math.random() - 0.5).slice(0, 5);
  const made = (await Promise.all(packs.map((p) => duelSet(p.title, 2, "medium").then((qs) => qs.map((q) => ({ ...q, topic: p.title }))).catch(() => [] as DQ[])))).flat();
  if (made.length < 5) return [];
  const r = (await fetch("/api/daily", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify({ questions: made }) }).then((x) => x.json()).catch(() => ({}))) as { questions?: DQ[] };
  return r.questions?.length ? r.questions : made;
}

/** place: on Play it sits at the top until today's is played, then moves to the bottom (two copies, one shows) */
export function DailyChallengeCard({ place }: { place?: "top" | "bottom" } = {}) {
  const [uid, setUid] = useState<string | null>(auth.currentUser?.uid ?? null);
  const [rec, setRec] = useState<Rec>({});
  const [qs, setQs] = useState<DQ[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null)), []);
  useEffect(() => { if (uid) void getDoc(doc(db, "profiles", uid)).then((s) => setRec(((s.data() as { dailyChallenge?: Rec } | undefined)?.dailyChallenge) ?? {})).catch(() => {}); }, [uid]);
  useEffect(() => { const on = (e: Event) => setRec((e as CustomEvent<Rec>).detail); window.addEventListener("ilm:daily", on); return () => window.removeEventListener("ilm:daily", on); }, []);
  const today = lagosDay(), yesterday = lagosDay(Date.now() - 86_400_000);
  const done = rec.last === today;
  const streak = rec.last === today || rec.last === yesterday ? rec.streak ?? 0 : 0;
  const start = async () => {
    setLoading(true);
    try { const s = await todaysSet(); if (s.length) { setQs(s); setPlaying(true); } } finally { setLoading(false); }
  };
  const { account } = useAuth();
  const [boardTick, setBoardTick] = useState(0);
  const finish = async (score: number, total: number, ms: number) => {
    const u = auth.currentUser;
    if (u) await fetch("/api/daily", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify({ score, total, ms, name: account?.username ? `@${account.username}` : (account?.name ?? "").split(" ")[0] }) }).catch(() => {});
    setBoardTick((x) => x + 1);
    const n = rec.last === yesterday ? (rec.streak ?? 0) + 1 : rec.last === today ? rec.streak ?? 1 : 1;
    const next: Rec = { last: today, streak: n, best: Math.max(rec.best ?? 0, n), score, total };
    setRec(next); window.dispatchEvent(new CustomEvent("ilm:daily", { detail: next }));
    if (uid) await setDoc(doc(db, "profiles", uid), { dailyChallenge: next }, { merge: true }).catch(() => {});
    return awardXp("dchallenge", { correct: score, total });
  };
  if (place && !playing && place !== (done ? "bottom" : "top")) return null;
  if (playing && qs) return <DailyRun qs={qs} streakBefore={streak} onFinish={finish} onClose={() => setPlaying(false)} board={<DailyBoard tick={boardTick} me={uid} streak={rec.last === today ? rec.streak ?? 1 : streak + 1} />} />;
  return <section className="border-2 border-foreground bg-[#123528] p-5 text-[#fdf8ec] shadow-brutal md:col-span-2">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <span><small className="text-xs font-bold uppercase text-[#e6b84a]">Daily challenge · ×2 XP</small>
        <strong className="mt-1 block font-serif text-3xl font-normal leading-tight">{done ? "Done for today ✓" : "Today's 10 questions"}</strong>
        <span className="mt-1 block text-sm opacity-85">{done ? `You got ${rec.score}/${rec.total}. A new challenge comes tomorrow.` : "The same questions for everyone today — Qur'an, Hadith, Seerah, Fiqh and more."}</span></span>
      <span className={cn("flex items-center gap-1 rounded-full border-2 border-[#e6b84a] px-3 py-1 text-sm font-bold", streak > 0 ? "bg-[#e6b84a] text-[#2a1c05]" : "text-[#e6b84a]")}><Flame className="size-4" /> {streak} day{streak === 1 ? "" : "s"}</span>
    </div>
    {!uid ? <p className="mt-4 text-sm">Log in to play the daily challenge.</p>
      : done ? <><p className="mt-4 flex items-center gap-2 text-sm"><CalendarCheck className="size-4" /> Come back tomorrow to keep your streak.{rec.best ? ` Best streak: ${rec.best}.` : ""}</p><div className="mt-4"><DailyBoard tick={boardTick} me={uid} streak={streak} dark /></div></>
      : <Button className="mt-4" disabled={loading} onClick={() => void start()}>{loading ? <><Loader2 className="animate-spin" /> Getting today's questions…</> : <><Play /> Start</>}</Button>}
  </section>;
}

function DailyRun({ qs, streakBefore, onFinish, onClose, board }: { qs: DQ[]; streakBefore: number; onFinish: (score: number, total: number, ms: number) => Promise<number>; onClose: () => void; board: React.ReactNode }) {
  const [t0] = useState(() => Date.now());
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number>();
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECS);
  const [xp, setXp] = useState<number | null>(null);
  const { account } = useAuth();
  const myName = account?.username ? `@${account.username}` : (account?.name ?? "").split(" ")[0] || undefined;
  const q = qs[i];
  useEffect(() => { setLeft(SECS); }, [i]);
  useEffect(() => {
    if (picked !== undefined || !q) return;
    if (left <= 0) { setPicked(-1); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(t);
  }, [left, picked, q]);
  useEffect(() => { if (!q && xp === null) void onFinish(score, qs.length, Date.now() - t0).then((g) => setXp(g ?? 0)); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return <section className="border-2 border-foreground bg-primary p-6 text-center text-[#1c1a17] shadow-brutal md:col-span-2">
    <p className="text-xs font-bold uppercase">Daily challenge</p>
    <p className="mt-2 font-serif text-6xl">{score} / {qs.length}</p>
    <p className="mt-2 text-sm font-semibold">{xp === null ? "Adding your XP…" : xp > 0 ? `+${xp} XP · 🔥 ${streakBefore + 1}-day streak` : `🔥 ${streakBefore + 1}-day streak`}</p>
    <div className="mt-5 text-left"><ShareActions card={{ daily: { score, total: qs.length, streak: streakBefore + 1, name: myName, mine: true }, eyebrow: "IlmStation · Daily challenge", headline: `${score}/${qs.length}`, sub: `Today's challenge · 🔥 ${streakBefore + 1} days`, cta: "Can you beat me?",
      text: `I got ${score}/${qs.length} in today's IlmStation daily challenge 🔥 ${streakBefore + 1}-day streak. Can you beat me? 👉` }} /></div>
    <div className="mt-4 text-left">{board}</div>
    <Button variant="outline" className="mt-3 bg-white text-[#1c1a17]" onClick={onClose}>Done</Button>
  </section>;
  const pick = (k: number) => { if (picked !== undefined) return; setPicked(k); if (k === q.a) setScore((s) => s + 1); };
  return <div className="grid gap-4 md:col-span-2">
    <div className="flex items-center justify-between text-sm"><b>Daily challenge</b><span className="flex items-center gap-3"><b className={cn("rounded-full border-[1.5px] border-foreground px-2.5 py-0.5 font-mono tabular-nums", picked === undefined && left <= 5 && "bg-[#c94653] text-white")}>⏱ {picked === -1 ? 0 : left}s</b><b>{i + 1} / {qs.length}</b></span></div>
    <QuizProgress value={(i / qs.length) * 100} />
    <QuizQuestion topic={q.topic || "Daily challenge"} text={q.q} />
    <div className="grid gap-3">{q.options.map((o, k) => <QuizOption key={k} letter={"ABCDEF"[k]!} text={o} disabled={picked !== undefined} onClick={() => pick(k)} state={picked === undefined ? "idle" : k === q.a ? "correct" : k === picked ? "wrong" : "idle"} />)}</div>
    {picked !== undefined && <><QuizFeedback ok={picked === q.a} text={picked === -1 ? `Time's up! The answer is: ${q.options[q.a]}` : q.why || (picked === q.a ? undefined : `The answer is: ${q.options[q.a]}`)} />
      <QuizNext label={i + 1 < qs.length ? "Next question" : "See your score"} onClick={() => { setI(i + 1); setPicked(undefined); }} /></>}
  </div>;
}

/** Today's top scores: everyone, or just friends. More right answers first, then the fastest. */
export function DailyBoard({ tick = 0, me, dark, streak = 0 }: { tick?: number; me: string | null; dark?: boolean; streak?: number }) {
  type Row = { uid: string; name: string; score: number; total: number; ms: number };
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<"all" | "friends">("all");
  const [card, setCard] = useState<{ row: Row; rank: number } | null>(null);
  const friends = useFriendIds();
  useEffect(() => { void fetch("/api/daily?board=1").then((r) => r.json()).then((j: { rows?: Row[] }) => setRows(j.rows ?? [])).catch(() => setRows([])); }, [tick]);
  const list = (rows ?? []).filter((r) => tab === "all" || r.uid === me || friends.includes(r.uid));
  const mine = (rows ?? []).findIndex((r) => r.uid === me);
  const time = (ms: number) => { const s = Math.round(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`; };
  const mineCard = card?.row.uid === me;
  return <div className={cn("rounded-2xl border-2 p-3", dark ? "border-[#e6b84a]/60 bg-black/20 text-[#fdf8ec]" : "border-[#1c1a17] bg-white/60 text-[#1c1a17]")}>
    <div className="flex items-center justify-between gap-2">
      <b className="flex items-center gap-1.5 text-sm"><Trophy className="size-4" /> Today's top scores</b>
      <span className="flex gap-1 text-xs font-bold">{(["all", "friends"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-full border px-2 py-0.5", tab === t ? (dark ? "border-[#e6b84a] bg-[#e6b84a] text-[#2a1c05]" : "border-[#1c1a17] bg-[#1c1a17] text-[#fdf8ec]") : "border-current opacity-70")}>{t === "all" ? "Everyone" : "Friends"}</button>)}</span>
    </div>
    {rows === null ? <p className="mt-2 flex items-center gap-2 text-xs"><Loader2 className="size-3 animate-spin" /> Loading…</p>
      : !list.length ? <p className="mt-2 text-xs opacity-80">{tab === "friends" ? "None of your friends have played today yet." : "No scores yet today — be the first!"}</p>
      : <ol className="mt-2 grid gap-1">{list.slice(0, 10).map((r) => { const n = (rows ?? []).indexOf(r) + 1; return <li key={r.uid}><button type="button" onClick={() => setCard({ row: r, rank: n })} title="Share this score card" className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1 text-start text-sm transition hover:bg-white/10", r.uid === me && (dark ? "bg-[#e6b84a] text-[#2a1c05] hover:bg-[#e6b84a]/90" : "bg-[#e6b84a] hover:bg-[#e6b84a]/90"))}>
        <span className="w-6 text-center font-bold">{n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n}</span><span className="min-w-0 flex-1 truncate font-semibold">{r.name}{r.uid === me ? " (you)" : ""}</span><span className="font-mono text-xs opacity-80">{time(r.ms)}</span><b className="font-mono">{r.score}/{r.total}</b><Share2 className="size-3.5 shrink-0 opacity-60" />
      </button></li>; })}</ol>}
    {mine >= 10 && tab === "all" && <p className="mt-1 text-xs font-semibold">You're #{mine + 1} today.</p>}
    {mine >= 0 && <p className="mt-1.5 text-[11px] opacity-70">Tap a name to share or download that score card.</p>}
    <Dialog open={!!card} onOpenChange={(o) => !o && setCard(null)}><DialogContent className="border-2 border-foreground bg-background text-foreground shadow-brutal sm:rounded-none">
      <DialogHeader><DialogTitle className="font-serif text-3xl">Daily challenge card</DialogTitle><DialogDescription>{card ? `${mineCard ? "You" : card.row.name} · ${card.row.score}/${card.row.total} · #${card.rank} today` : ""}</DialogDescription></DialogHeader>
      {card && <ShareActions card={{ daily: { score: card.row.score, total: card.row.total, streak: mineCard ? streak : 0, name: card.row.name, mine: mineCard, rank: card.rank }, eyebrow: "IlmStation · Daily challenge", headline: `${card.row.score}/${card.row.total}`, sub: `#${card.rank} today`, cta: "Can you beat me?",
        text: mineCard ? `I got ${card.row.score}/${card.row.total} in today's IlmStation daily challenge — #${card.rank} today${streak > 1 ? ` 🔥 ${streak}-day streak` : ""}. Can you beat me? 👉` : `${card.row.name} got ${card.row.score}/${card.row.total} in today's IlmStation daily challenge (#${card.rank}). Can you beat that? 👉` }} onDone={() => setCard(null)} />}
    </DialogContent></Dialog>
  </div>;
}
