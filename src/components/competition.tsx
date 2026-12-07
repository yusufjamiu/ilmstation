import { useEffect, useState } from "react";
import { ArrowLeft, Copy, Loader2, Play, Share2, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { ShareActions } from "@/components/share-actions";
import { PractiseRun, type QSet } from "@/components/my-questions";
import { cn } from "@/lib/utils";

/* Competitions: a host picks one of their sets, a start and an end, and shares the link.
   Players take it (one try by default); everyone sees the leaderboard; the leaderboard card can be downloaded. */
type Row = { uid: string; name: string; user?: string; score: number; total: number; ms: number; bonus?: number };
type Comp = { code: string; owner?: string; title: string; host: string; count: number; secs: number; oneTry: boolean; realNames?: boolean; invite?: { per: number; max: number } | null; prize?: Prize | null; startAt: number; endAt: number; status: "soon" | "live" | "ended"; players: number; rows: Row[]; questions: QSet["questions"] };

const link = (code: string, ref?: string) => `${typeof window !== "undefined" ? window.location.origin : "https://www.ilmstation.com"}/app?comp=${code}${ref ? `&ref=${ref}` : ""}`;
async function api(body: object) {
  const u = auth.currentUser; if (!u) throw new Error("Please log in first.");
  const r = await fetch("/api/compete", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(String(j.error ?? "Something went wrong."));
  return j;
}
async function shareComp(title: string, code: string, ref?: string) {
  const url = link(code, ref), text = `Join the quiz competition “${title}” on IlmStation 🏆`;
  try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast.success("Link copied — paste it in WhatsApp or anywhere"); } catch { window.prompt("Copy this link:", url); }
}
type Prize = { amount: number; cur: string; note?: string };
const CURS = ["NGN", "USD", "GBP", "EUR", "SAR", "AED", "QAR", "KWD", "GHS", "KES", "ZAR", "CAD", "PKR", "INR", "MYR", "IDR"];
export const money = (p: Prize) => { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: p.cur, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(p.amount); } catch { return `${p.cur} ${p.amount.toLocaleString()}`; } };
const prizeText = (p: Prize) => `${money(p)}${p.note ? ` · ${p.note}` : ""}`;
const time = (ms: number) => { const s = Math.round(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`; };
function left(ms: number) {
  if (ms <= 0) return "now";
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${Math.max(1, mm)}m`;
}
const toLocal = (t: number) => { const d = new Date(t - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const when = (t: number) => new Date(t).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
function useNow(every = 30_000) { const [n, setN] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setN(Date.now()), every); return () => clearInterval(t); }, [every]); return n; }

/* ---------------- host: create + my competitions ---------------- */
export function CompeteHub({ sets, onBack, onOpen }: { sets: QSet[]; onBack: () => void; onOpen: (code: string) => void }) {
  const usable = sets.filter((s) => s.questions.length >= 3);
  const [setId, setSetId] = useState(usable[0]?.id ?? "");
  const [start, setStart] = useState(() => toLocal(Date.now()));
  const [end, setEnd] = useState(() => toLocal(Date.now() + 2 * 86_400_000));
  const [secs, setSecs] = useState(20);
  const [oneTry, setOneTry] = useState(true);
  const [realNames, setRealNames] = useState(false);
  const [bonusOn, setBonusOn] = useState(false);
  const [prizeOn, setPrizeOn] = useState(false);
  const [amount, setAmount] = useState("");
  const [cur, setCur] = useState("NGN");
  const [note, setNote] = useState("");
  const [per, setPer] = useState(1);
  const [maxB, setMaxB] = useState(3);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<{ code: string; title: string; startAt: number; endAt: number; count: number }[] | null>(null);
  const now = useNow();
  const load = () => void api({ action: "mine" }).then((j) => setMine((j.list as typeof mine) ?? [])).catch(() => setMine([]));
  useEffect(load, []);
  useEffect(() => { const s = usable.find((x) => x.id === setId); if (s?.secs) setSecs(s.secs); }, [setId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const set = usable.find((s) => s.id === setId); if (!set) { toast.error("Pick a set first."); return; }
    setBusy(true);
    try {
      const j = await api({ action: "create", set: { title: set.title, questions: set.questions, secs }, startAt: new Date(start).getTime(), endAt: new Date(end).getTime(), oneTry, realNames, invite: bonusOn ? { per, max: maxB } : null, prize: prizeOn && Number(amount) > 0 ? { amount: Number(amount), cur, note } : null });
      toast.success("Competition ready"); await shareComp(set.title, String(j.code)); onOpen(String(j.code));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't create it."); } finally { setBusy(false); }
  }
  const field = "mt-1 w-full rounded-xl border-[1.5px] border-foreground bg-background px-3 py-2 text-sm";
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-[#1f4d3a] p-5 text-[#fdf8ec] shadow-[0_4px_0_var(--foreground)]">
      <p className="flex items-center gap-2 text-xs font-bold uppercase text-[#e8b94a]"><Trophy className="size-4" /> Host a competition</p>
      <h2 className="mt-1 font-serif text-3xl">New competition</h2>
      {!usable.length ? <p className="mt-3 text-sm">Make a set with at least 3 questions first, then come back here.</p> : <div className="mt-4 grid gap-3 text-[#1c1a17]">
        <label className="text-sm font-semibold text-[#fdf8ec]">Questions from<select data-no-translate value={setId} onChange={(e) => setSetId(e.target.value)} className={field + " text-foreground"}>{usable.map((s) => <option key={s.id} value={s.id}>{s.title || "Untitled set"} · {s.questions.length} questions</option>)}</select></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#fdf8ec]">Starts<input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className={field + " text-foreground"} /></label>
          <label className="text-sm font-semibold text-[#fdf8ec]">Ends<input type="datetime-local" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={field + " text-foreground"} /></label>
        </div>
        <div className="text-sm font-semibold text-[#fdf8ec]">⏱ Time per question
          <div className="mt-1 flex flex-wrap gap-2">{[10, 15, 20, 30, 60].map((n) => <button key={n} type="button" onClick={() => setSecs(n)} className={cn("rounded-full border-[1.5px] border-[#fdf8ec] px-3 py-1 text-sm font-bold", secs === n ? "bg-[#e8b94a] text-[#1c1a17]" : "")}>{n}s</button>)}</div>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-[#fdf8ec]/60 p-3 text-[#fdf8ec]">
          <input type="checkbox" checked={oneTry} onChange={(e) => setOneTry(e.target.checked)} className="mt-1 size-4 accent-[#e8b94a]" />
          <span><b className="block text-sm">One try only</b><span className="text-xs opacity-80">{oneTry ? "Fair for prizes: each person plays once." : "Off: people can play again; their best score counts."}</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-[#fdf8ec]/60 p-3 text-[#fdf8ec]">
          <input type="checkbox" checked={realNames} onChange={(e) => setRealNames(e.target.checked)} className="mt-1 size-4 accent-[#e8b94a]" />
          <span><b className="block text-sm">Show real names on the leaderboard</b><span className="text-xs opacity-80">{realNames ? "Everyone sees players' real names (players are told before they start)." : "Off: everyone sees @usernames. You still see real names."}</span></span>
        </label>
        <div className="rounded-xl border-[1.5px] border-[#fdf8ec]/60 p-3 text-[#fdf8ec]">
          <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={prizeOn} onChange={(e) => setPrizeOn(e.target.checked)} className="mt-1 size-4 accent-[#e8b94a]" />
            <span><b className="block text-sm">💰 Prize</b><span className="text-xs opacity-80">{prizeOn ? "Shown on the page and on the invite and results cards." : "Off: no prize shown."}</span></span></label>
          {prizeOn && <div className="mt-3 grid gap-2 ps-7">
            <div className="flex gap-2"><select value={cur} onChange={(e) => setCur(e.target.value)} className="rounded-xl border-[1.5px] border-foreground bg-background px-2 py-2 text-sm text-foreground" aria-label="Currency">{CURS.map((c) => <option key={c}>{c}</option>)}</select>
              <input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="20000" className="min-w-0 flex-1 rounded-xl border-[1.5px] border-foreground bg-background px-3 py-2 text-sm text-foreground" aria-label="Amount" /></div>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="Optional, e.g. 1st ₦10k · 2nd ₦6k · 3rd ₦4k" className="rounded-xl border-[1.5px] border-foreground bg-background px-3 py-2 text-sm text-foreground" aria-label="Prize details" />
            {Number(amount) > 0 && <p className="text-xs font-semibold">Shows as: 💰 {prizeText({ amount: Number(amount), cur, note: note.trim() || undefined })}</p>}
            <p className="text-xs opacity-80">You give the prize yourself. IlmStation doesn't collect or pay prize money.</p>
          </div>}
        </div>
        <div className="rounded-xl border-[1.5px] border-[#fdf8ec]/60 p-3 text-[#fdf8ec]">
          <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={bonusOn} onChange={(e) => setBonusOn(e.target.checked)} className="mt-1 size-4 accent-[#e8b94a]" />
            <span><b className="block text-sm">🎁 Invite bonus</b><span className="text-xs opacity-80">{bonusOn ? "Players get extra points when a friend joins from their link and plays." : "Off: only quiz scores count."}</span></span></label>
          {bonusOn && <div className="mt-3 grid gap-2 ps-7 text-xs font-semibold">
            <div>Points per friend<div className="mt-1 flex gap-1.5">{[1, 2, 3].map((n) => <button key={n} type="button" onClick={() => setPer(n)} className={cn("rounded-full border-[1.5px] border-[#fdf8ec] px-3 py-0.5 text-sm font-bold", per === n ? "bg-[#e8b94a] text-[#1c1a17]" : "")}>+{n}</button>)}</div></div>
            <div>Most bonus points anyone can get<div className="mt-1 flex gap-1.5">{[3, 5, 10].map((n) => <button key={n} type="button" onClick={() => setMaxB(n)} className={cn("rounded-full border-[1.5px] border-[#fdf8ec] px-3 py-0.5 text-sm font-bold", maxB === n ? "bg-[#e8b94a] text-[#1c1a17]" : "")}>{n}</button>)}</div></div>
            <p className="font-normal opacity-80">Example: 9/10 with 2 friends = 9 + {Math.min(maxB, 2 * per)} = {9 + Math.min(maxB, 2 * per)} points.</p>
          </div>}
        </div>
        <Button size="lg" variant="secondary" className="w-full" disabled={busy} onClick={() => void create()}>{busy ? <Loader2 className="animate-spin" /> : <Trophy />} Create and share the link</Button>
        <p className="text-xs text-[#fdf8ec]/80">Players can't save the questions. The leaderboard ranks score, then fastest time.</p>
      </div>}
    </section>
    <h2 className="mt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Your competitions</h2>
    {mine === null ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
      : !mine.length ? <p className="rounded-2xl border-[1.5px] border-dashed border-foreground/40 p-5 text-sm text-muted-foreground">None yet.</p>
      : <ul className="grid gap-3">{mine.map((c) => { const st = now < c.startAt ? `Starts in ${left(c.startAt - now)}` : now < c.endAt ? `Live · ends in ${left(c.endAt - now)}` : "Ended"; return <li key={c.code} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-background p-4 shadow-[0_4px_0_var(--foreground)]">
        <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(c.code)}><b className="block truncate" data-no-translate>{c.title}</b><small className={cn("font-semibold", now >= c.startAt && now < c.endAt ? "text-[#2f7352]" : "text-muted-foreground")}>{st} · {c.count} questions</small></button>
        <Button size="sm" variant="ghost" aria-label="Share" onClick={() => void shareComp(c.title, c.code)}><Share2 /></Button>
        <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => { if (window.confirm(`Delete “${c.title}” and its leaderboard?`)) void api({ action: "delete", code: c.code }).then(load).catch((e) => toast.error(String(e.message ?? e))); }}><Trash2 /></Button>
      </li>; })}</ul>}
  </div>;
}

/* ---------------- player (and host) view ---------------- */
export function CompetePlay({ code, onBack }: { code: string; onBack: () => void }) {
  const [c, setC] = useState<Comp | null>(null);
  const [err, setErr] = useState("");
  const [play, setPlay] = useState(false);
  const [mine, setMine] = useState<{ score: number; total: number; rank: number } | null>(null);
  const [page, setFrom] = useState(1);
  const [card, setCard] = useState(false);
  const [refBy] = useState(() => { try { return localStorage.getItem(`iq_comp_ref_${code}`) ?? ""; } catch { return ""; } });
  const [real, setReal] = useState<Record<string, string> | null>(null); // host only: uid → real name
  const now = useNow(15_000);
  const me = auth.currentUser?.uid;
  const load = () => void fetch(`/api/compete?c=${encodeURIComponent(code)}`).then(async (r) => { const j = (await r.json().catch(() => ({}))) as Comp & { error?: string }; if (!r.ok) setErr(j.error ?? "Couldn't open it."); else setC(j); }).catch(() => setErr("Couldn't open it. Check your connection."));
  useEffect(load, [code]);
  useEffect(() => { const t = setInterval(load, 30_000); return () => clearInterval(t); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (play && c) return <PractiseRun set={{ id: c.code, title: c.title, questions: c.questions, at: 0 }} secs={c.secs} onBack={() => setPlay(false)}
    onFinish={(score, total, ms) => { void api({ action: "submit", code, score, total, ms, ref: refBy || undefined }).then((j) => { setMine({ score, total, rank: Number(j.rank) || 0 }); load(); }).catch((e) => toast.error(e instanceof Error ? e.message : "Couldn't save your score.")).finally(() => setPlay(false)); }} />;
  if (err) return <div className="grid gap-4"><button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button><p className="rounded-2xl border-[1.5px] border-foreground p-5 font-semibold">{err}</p></div>;
  if (!c) return <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Opening…</p>;
  const status = now < c.startAt ? "soon" : now >= c.endAt ? "ended" : "live";
  const myRow = c.rows.find((r) => r.uid === me); const myRank = myRow ? c.rows.indexOf(myRow) + 1 : 0;
  const played = !!myRow;
  const isHost = !!me && c.owner === me;
  async function realNames() {
    try { const j = await api({ action: "results", code }); const rows = (j.rows as { uid: string; fullName: string }[]) ?? []; setReal(Object.fromEntries(rows.map((r) => [r.uid, r.fullName]))); return j.rows as { rank: number; name: string; fullName: string; score: number; total: number; bonus?: number; ms: number; at: number }[]; }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't load names."); return null; }
  }
  async function downloadCsv() {
    const rows = await realNames(); if (!rows) return;
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = ["Rank,Real name,Username,Score,Out of,Invite bonus,Total,Time (s),Finished", ...rows.map((r) => [r.rank, r.fullName, r.name, r.score, r.total, r.bonus ?? 0, r.score + (r.bonus ?? 0), Math.round(r.ms / 1000), new Date(r.at).toLocaleString()].map(esc).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = `${c!.title.replace(/[^\w ]+/g, "").trim() || "competition"} results.csv`; a.click();
  }
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-[#1f4d3a] p-5 text-[#fdf8ec] shadow-[0_4px_0_var(--foreground)]">
      <p className="flex items-center gap-2 text-xs font-bold uppercase text-[#e8b94a]"><Trophy className="size-4" /> <span>Competition</span>{c.host && <span data-no-translate> · {c.host}</span>}</p>
      <h2 className="mt-1 font-serif text-4xl leading-tight" dir="auto" data-no-translate>{c.title}</h2>
      {c.prize && <p className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#e8b94a] px-3 py-1.5 font-bold text-[#1c1a17]">💰 <span>Prize</span>: <span data-no-translate>{prizeText(c.prize)}</span></p>}
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">{[`${c.count} questions`, `⏱ ${c.secs}s each`, c.oneTry ? "One try" : "Best score counts", `${c.players} player${c.players === 1 ? "" : "s"}`].filter(Boolean).map((t) => <span key={t} className="rounded-full border-[1.5px] border-[#fdf8ec]/70 px-2.5 py-0.5">{t}</span>)}</div>
      {c.invite && status !== "ended" && <p className="mt-3 text-xs">🎁 Invite bonus: share your own link with the Invite button. Each friend who joins and plays gives you +{c.invite.per} (up to +{c.invite.max}).</p>}
      {c.realNames && status !== "ended" && !played && <p className="mt-3 text-xs">ℹ️ The host shows real names: your name will appear on the leaderboard.</p>}
      <p className={cn("mt-4 inline-block rounded-full px-3 py-1 text-sm font-bold", status === "live" ? "bg-[#e8b94a] text-[#1c1a17]" : "bg-[#fdf8ec]/15")}>
        {status === "soon" ? `Starts in ${left(c.startAt - now)} · ${when(c.startAt)}` : status === "live" ? `● Live · ends in ${left(c.endAt - now)}` : `Ended ${when(c.endAt)}`}</p>
      {mine && <p className="mt-3 text-sm font-semibold">You got {mine.score}/{mine.total}{mine.rank ? ` · you're #${mine.rank}` : ""}.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {status === "live" && (!played || !c.oneTry) && <Button size="lg" variant="secondary" onClick={() => { if (!auth.currentUser) { toast("Log in first so your score counts."); return; } setPlay(true); }}><Play /> {played ? "Play again" : "Start"}</Button>}
        {status === "live" && played && c.oneTry && <span className="rounded-full bg-[#fdf8ec]/15 px-3 py-2 text-sm font-semibold">You've played ✓ #{myRank}</span>}
        <Button variant="outline" className="border-[#fdf8ec] bg-transparent text-[#fdf8ec] hover:bg-[#fdf8ec]/10" onClick={() => void shareComp(c.title, c.code, c.invite ? me : undefined)}><Share2 /> {c.invite ? `Invite (+${c.invite.per} each)` : "Invite"}</Button>
        <Button variant="outline" className="border-[#fdf8ec] bg-transparent text-[#fdf8ec] hover:bg-[#fdf8ec]/10" onClick={() => { void navigator.clipboard?.writeText(link(c.code, c.invite ? me : undefined)).then(() => toast.success("Link copied")); }}><Copy /> Copy link</Button>
      </div>
    </section>
    {status !== "ended" && <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-4 shadow-[0_4px_0_var(--foreground)]">
      <button type="button" onClick={() => setCard(!card)} className="flex w-full items-center justify-between text-left"><span><b className="block font-serif text-2xl">📣 Invite card</b><small className="text-muted-foreground">A picture with the name, time and join code, to post anywhere</small></span><span className="text-sm font-bold">{card ? "Hide" : "Open"}</span></button>
      {card && <div className="mt-3"><ShareActions card={{ invite: { url: link(c.code, c.invite ? me : undefined), title: c.title, host: c.host, code: c.code, count: c.count, secs: c.secs, startAt: c.startAt, endAt: c.endAt, bonusPer: c.invite?.per, prize: c.prize ? prizeText(c.prize) : undefined }, eyebrow: "Competition", headline: c.title, sub: "", cta: "Join",
        text: `🏆 Join the quiz competition “${c.title}” on IlmStation!${c.prize ? ` 💰 Prize: ${prizeText(c.prize)}.` : ""} ${status === "soon" ? `Starts ${when(c.startAt)}` : "Live now"} — ends ${when(c.endAt)}. 👉 ${link(c.code, c.invite ? me : undefined)}` }} /></div>}
    </section>}
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-4 shadow-[0_4px_0_var(--foreground)]">
      <div className="flex items-center justify-between"><h3 className="font-serif text-2xl">{status === "ended" ? "Final results" : "Leaderboard"}</h3>{status === "live" && <small className="text-muted-foreground">updates live</small>}</div>
      {isHost && c.rows.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-dashed border-foreground/50 p-3 text-sm">
        <b className="w-full text-xs uppercase text-muted-foreground">Only you (the host) see this</b>
        {!c.realNames && <Button size="sm" variant="outline" onClick={() => (real ? setReal(null) : void realNames())}>{real ? "Hide real names" : "Show real names"}</Button>}
        <Button size="sm" variant="outline" onClick={() => void downloadCsv()}>Download full results (Excel/CSV)</Button>
      </div>}
      {!c.rows.length ? <p className="mt-2 text-sm text-muted-foreground">{status === "soon" ? "The leaderboard opens when it starts." : "No one has played yet. Be the first!"}</p>
        : <ol className="mt-3 grid max-h-[60vh] gap-1.5 overflow-y-auto pe-1">{c.rows.map((r, k) => <li key={r.uid} className={cn("flex items-center gap-3 rounded-xl border-[1.5px] border-foreground px-3 py-2", r.uid === me && "bg-primary text-[#1c1a17]")}>
          <span className="w-7 text-center font-bold">{k === 0 ? "🥇" : k === 1 ? "🥈" : k === 2 ? "🥉" : k + 1}</span>
          {(() => { const top = real?.[r.uid] || r.name; const under = real?.[r.uid] ? r.name : r.user; // real name on top, @username under it
            return <span data-no-translate className="min-w-0 flex-1 truncate font-semibold">{top}{r.uid === me ? " (you)" : ""}{under && <small className="block truncate font-normal opacity-75">{under}</small>}</span>; })()}
          <span className="font-mono text-xs opacity-75">{time(r.ms)}</span><b className="font-mono">{r.score}/{r.total}</b>{!!r.bonus && <span className="rounded-full bg-[#e8b94a] px-1.5 text-xs font-bold text-[#1c1a17]">+{r.bonus} 🎁</span>}
        </li>)}</ol>}
      {c.rows.length > 0 && <div className="mt-4 border-t-[1.5px] border-dashed border-foreground/40 pt-4">
        <p className="mb-2 text-sm font-semibold">{status === "ended" ? "Share the final results" : "Share the leaderboard so far"}</p>
        {c.rows.length > 10 && <div className="mb-3 flex flex-wrap gap-1.5">{Array.from({ length: Math.ceil(c.rows.length / 10) }, (_, p) => p * 10 + 1).map((from) => <button key={from} type="button" onClick={() => setFrom(from)} className={cn("rounded-full border-[1.5px] border-foreground px-3 py-1 text-xs font-bold", from === page && "bg-primary text-[#1c1a17]")}>{from === 1 ? "Top 10" : `${from}–${Math.min(from + 9, c.rows.length)}`}</button>)}</div>}
        <ShareActions key={page} card={{ board: { title: c.title, host: c.host, ended: status === "ended", players: c.players, rows: c.rows.slice(page - 1, page + 9), from: page, prize: c.prize ? prizeText(c.prize) : undefined }, eyebrow: "Competition", headline: c.title, sub: "", cta: "Play on ilmstation.com",
          text: status === "ended" ? `🏆 Final results: “${c.title}” on IlmStation${page > 1 ? ` (places ${page}–${Math.min(page + 9, c.rows.length)})` : `. Winner: ${c.rows[0]?.name} (${c.rows[0]?.score}/${c.rows[0]?.total})!`}` : `🏆 “${c.title}” on IlmStation — ${c.players} playing. Join before it ends 👉 ${link(c.code)}` }} />
        {c.rows.length > 10 && <p className="mt-2 text-xs text-muted-foreground">One card holds 10 places. Pick another set of places above for the next card.</p>}
      </div>}
    </section>
  </div>;
}
