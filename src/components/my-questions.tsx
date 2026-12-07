import { ShareActions } from "@/components/share-actions";
import { CompeteHub, CompetePlay } from "@/components/competition";
import { useAuth } from "@/components/auth";
import { useEffect, useState } from "react";
import { doc, onSnapshot, setDoc, updateDoc, deleteField } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { ArrowLeft, BarChart3, ChevronRight, Trophy, Copy, FileUp, Link2, ListChecks, Loader2, Minus, PencilLine, Play, Plus, Save, Swords, Trash2, Users, Wand2 } from "lucide-react";
import { usePremium } from "@/components/premium";
import { toast } from "sonner";
import { unzipSync, strFromU8 } from "fflate";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { auth, db } from "@/lib/firebase";
import { QuizFeedback, QuizNext, QuizOption, QuizProgress, QuizQuestion } from "@/components/quiz-ui";

/** A question the user made (or the AI made from their document and they checked). */
export type MyQ = { q: string; options: string[]; a: number; why?: string; src?: string; topic?: string };
export type QSet = { id: string; title: string; questions: MyQ[]; at: number; from?: "doc" | "own" | "import" | "shared"; shareCode?: string; by?: string; secs?: number; srcCode?: string; noSave?: boolean }; // noSave: people opening the shared link can practise but not save a copy // srcCode: the teacher's link it came from (scores go back to them) // secs: time per question set by the maker (0 = no timer; missing = ask when practising)

/* ---------- the user's sets: kept in their private profile ---------- */
const REG = new Map<string, MyQ[]>(); // topic name → questions, for Challenge and Halaqah
export const setTopic = (s: Pick<QSet, "title">) => `📝 ${s.title}`;
/** Questions for a "📝 …" topic (Challenge / Halaqah), shuffled, `n` of them (repeats if the set is small). */
export function mySetQuestions(topic: string, n: number): MyQ[] | null {
  const qs = REG.get(topic); if (!qs?.length) return null;
  const sh = [...qs].sort(() => Math.random() - 0.5);
  return Array.from({ length: n }, (_, i) => sh[i % sh.length]!);
}
export const isMySetTopic = (t: string) => t.startsWith("📝 ");
export function useMySets() {
  const [uid, setUid] = useState<string | null>(auth.currentUser?.uid ?? null);
  const [sets, setSets] = useState<QSet[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null)), []);
  useEffect(() => {
    if (!uid) { setSets([]); setReady(true); return; }
    return onSnapshot(doc(db, "profiles", uid), (snap) => {
      const m = ((snap.data() as { quizSets?: Record<string, QSet> } | undefined)?.quizSets ?? {});
      const list = Object.values(m).filter((s) => s && s.questions?.length).sort((a, b) => b.at - a.at);
      list.forEach((s) => REG.set(setTopic(s), s.questions));
      setSets(list); setReady(true);
    }, () => setReady(true));
  }, [uid]);
  const save = async (s: QSet) => {
    if (!uid) throw new Error("Log in first.");
    const clean = JSON.parse(JSON.stringify(s)) as QSet; // Firestore refuses "undefined" values (e.g. no timer, not shared)
    // the whole set is replaced (merge would keep a removed timer or share code)
    await updateDoc(doc(db, "profiles", uid), { [`quizSets.${s.id}`]: clean }).catch(() => setDoc(doc(db, "profiles", uid), { quizSets: { [s.id]: clean } }, { merge: true }));
    REG.set(setTopic(s), s.questions);
  };
  const remove = async (id: string) => { if (uid) await updateDoc(doc(db, "profiles", uid), { [`quizSets.${id}`]: deleteField() }); };
  return { sets, ready, uid, save, remove };
}

/* ---------- reading the document in the browser ---------- */
const MAX = 3 * 1024 * 1024;
async function readDocx(f: File): Promise<string> {
  const files = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (x) => x.name === "word/document.xml" });
  const xml = files["word/document.xml"]; if (!xml) throw new Error("That Word file looks empty.");
  return strFromU8(xml).replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\n{3,}/g, "\n\n").trim();
}
const b64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = () => rej(new Error("Couldn't read the file.")); r.readAsDataURL(f); });

/** the set's topics with how many questions each (in the order they first appear) */
const topicsOf = (s: QSet): [string, number][] => { const m = new Map<string, number>(); for (const q of s.questions) { const t = q.topic?.trim(); if (t) m.set(t, (m.get(t) ?? 0) + 1); } return [...m]; };
/* sharing by link (through our server) */
const shareLink = (code: string) => `${typeof window !== "undefined" ? window.location.origin : "https://www.ilmstation.com"}/app?set=${code}`;
async function apiSet(body: object): Promise<{ code?: string; error?: string }> {
  const u = auth.currentUser; if (!u) throw new Error("Log in first.");
  const r = await fetch("/api/quiz-set", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as { code?: string; error?: string };
  if (!r.ok) throw new Error(j.error ?? "Couldn't share it.");
  return j;
}
async function sendLink(title: string, code: string) {
  const url = shareLink(code), text = `Practise my quiz “${title}” on IlmStation:`;
  try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast.success("Link copied — paste it in WhatsApp or anywhere"); } catch { window.prompt("Copy this link:", url); }
}
const blank = (): MyQ => ({ q: "", options: ["", "", "", ""], a: 0 });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const L = "ABCDEF";
const okQ = (q: MyQ) => !!q.q.trim() && q.options.length >= 2 && q.options.every((o) => o.trim()) && new Set(q.options.map((o) => o.trim())).size === q.options.length && q.a >= 0 && q.a < q.options.length;

type View = { k: "compete" } | { k: "comp"; code: string } | { k: "results"; set: QSet } | { k: "shared"; code: string } | { k: "list" } | { k: "new"; mode: "make" | "extract" } | { k: "edit"; set: QSet } | { k: "play"; set: QSet };

export function MyQuestions({ onHalaqah, onChallenge }: { onHalaqah?: (topic: string) => void; onChallenge?: (topic: string) => void }) {
  const { sets, ready, uid, save, remove } = useMySets();
  const [view, setView] = useState<View>(() => { try { const cc = localStorage.getItem("iq_comp"); if (cc) { localStorage.removeItem("iq_comp"); return { k: "comp", code: cc }; } const c = localStorage.getItem("iq_shared_set"); if (c) { localStorage.removeItem("iq_shared_set"); return { k: "shared", code: c }; } } catch { /* ignore */ } return { k: "list" }; });
  const [sharing, setSharing] = useState("");
  const share = async (s: QSet) => {
    setSharing(s.id);
    try { const j = await apiSet({ action: "share", code: s.shareCode, set: { title: s.title, questions: s.questions, secs: s.secs, noSave: !!s.noSave } }); const next = { ...s, shareCode: j.code }; if (j.code !== s.shareCode) await save(next); await sendLink(s.title, j.code!); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't share it."); }
    setSharing("");
  };
  const unshare = async (s: QSet) => {
    if (!window.confirm("Stop sharing? The link will stop working for everyone.")) return;
    try { await apiSet({ action: "unshare", code: s.shareCode }); await save({ ...s, shareCode: undefined }); toast.success("Sharing stopped"); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't stop sharing."); }
  };
  if (view.k === "compete") return <CompeteHub sets={sets} onBack={() => setView({ k: "list" })} onOpen={(code) => setView({ k: "comp", code })} />;
  if (view.k === "comp") return <CompetePlay code={view.code} onBack={() => setView({ k: "list" })} />;
  if (view.k === "results") return <Results set={view.set} onBack={() => setView({ k: "list" })} />;
  if (view.k === "shared") return <SharedSet code={view.code} onBack={() => setView({ k: "list" })} onSave={async (s) => { try { await save(s); toast.success("Saved to your sets"); setView({ k: "list" }); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); } }} />;
  if (!uid && ready) return <p className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 text-sm shadow-[0_4px_0_var(--foreground)]">Log in to make your own question sets.</p>;
  if (view.k === "new") return <NewSet mode={view.mode} onBack={() => setView({ k: "list" })} onMade={(s) => setView({ k: "edit", set: s })} />;
  if (view.k === "edit") return <EditSet set={view.set} onBack={() => setView({ k: "list" })} onSave={async (s) => {
    try { await save(s); if (s.shareCode) await apiSet({ action: "share", code: s.shareCode, set: { title: s.title, questions: s.questions, secs: s.secs, noSave: !!s.noSave } }).catch(() => {}); toast.success(s.shareCode ? "Saved — the shared link shows the new version" : "Saved"); setView({ k: "list" }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); } }} />;
  if (view.k === "play") return <Practise set={view.set} onBack={() => setView({ k: "list" })} />;
  return <div className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-3">
      <button onClick={() => setView({ k: "new", mode: "make" })} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-primary p-4 text-[#1c1a17] text-left shadow-[0_4px_0_var(--foreground)] transition hover:-translate-y-0.5 active:translate-y-1 sm:flex-col sm:items-start">
        <Wand2 className="size-8 shrink-0" /><span><b className="block text-lg leading-tight">Make from notes</b><span className="text-sm opacity-80">Upload notes, a PDF or a photo — we write the questions</span></span>
      </button>
      <button onClick={() => setView({ k: "new", mode: "extract" })} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-background p-4 text-left shadow-[0_4px_0_var(--foreground)] transition hover:-translate-y-0.5 active:translate-y-1 sm:flex-col sm:items-start">
        <ListChecks className="size-8 shrink-0" /><span><b className="block text-lg leading-tight">Upload your questions</b><span className="text-sm text-muted-foreground">Already have questions and choices? Upload the worksheet — we copy them as they are</span></span>
      </button>
      <button onClick={() => setView({ k: "edit", set: { id: newId(), title: "", questions: [blank()], at: Date.now(), from: "own" } })} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-background p-4 text-left shadow-[0_4px_0_var(--foreground)] transition hover:-translate-y-0.5 active:translate-y-1 sm:flex-col sm:items-start">
        <PencilLine className="size-8 shrink-0" /><span><b className="block text-lg leading-tight">Write your own</b><span className="text-sm text-muted-foreground">Type a question, four choices, tick the right one</span></span>
      </button>
    </div>
    <button onClick={() => setView({ k: "compete" })} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-foreground bg-[#1f4d3a] p-4 text-left text-[#fdf8ec] shadow-[0_4px_0_var(--foreground)] transition hover:-translate-y-0.5 active:translate-y-1">
      <Trophy className="size-8 shrink-0 text-[#e8b94a]" /><span className="flex-1"><b className="block text-lg leading-tight">Competitions</b><span className="text-sm opacity-80">Host one from your sets with a start and end time. Live leaderboard, invite card with QR code.</span></span><ChevronRight className="size-5 shrink-0" />
    </button>
    <h2 className="mt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Your sets</h2>
    {!ready ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
      : !sets.length ? <p className="rounded-2xl border-[1.5px] border-dashed border-foreground/40 p-5 text-sm text-muted-foreground">No sets yet. Make one from your class notes, or write your own questions.</p>
      : <ul className="grid gap-3">{sets.map((s) => <li key={s.id} className="rounded-2xl border-[1.5px] border-foreground bg-background p-4 shadow-[0_4px_0_var(--foreground)]">
        <div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block truncate text-lg" data-no-translate>{s.title || "Untitled set"}</b><small className="text-muted-foreground">{s.questions.length} questions{s.secs ? ` · ⏱ ${s.secs}s` : ""} · {s.from === "doc" ? "made from notes" : s.from === "import" ? "uploaded questions" : s.from === "shared" ? `shared${s.by ? ` by ${s.by}` : ""}` : "written by you"} · {new Date(s.at).toLocaleDateString()}</small></span>
          <span className="flex shrink-0 gap-1"><Button size="sm" variant="ghost" aria-label="Edit" onClick={() => setView({ k: "edit", set: s })}><PencilLine /></Button>
            <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => { if (window.confirm(`Delete “${s.title || "this set"}”?${s.shareCode ? " Its shared link will stop working." : ""}`)) { if (s.shareCode) void apiSet({ action: "unshare", code: s.shareCode }).catch(() => {}); void remove(s.id); } }}><Trash2 /></Button></span></div>
        {(() => { const t = topicsOf(s); return t.length > 1 ? <div className="mt-2 flex flex-wrap gap-1.5" data-no-translate>{t.map(([name, n]) => <span key={name} className="rounded-full border border-foreground/40 px-2 py-0.5 text-xs font-semibold">{name} · {n}</span>)}</div> : null; })()}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setView({ k: "play", set: s })}><Play /> Practise</Button>
          {onChallenge && <Button size="sm" variant="outline" onClick={() => onChallenge(setTopic(s))}><Swords /> Challenge a friend</Button>}
          {onHalaqah && <Button size="sm" variant="outline" onClick={() => onHalaqah(setTopic(s))}><Users /> Host Halaqah</Button>}
          {s.from !== "shared" && <Button size="sm" variant="outline" disabled={sharing === s.id} onClick={() => void share(s)}>{sharing === s.id ? <Loader2 className="animate-spin" /> : <Link2 />} {s.shareCode ? "Send link" : "Share"}</Button>}
        </div>
        {s.shareCode && <p className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-[#c9f2dc] px-2 py-0.5 font-bold text-[#2f7352]">🔗 Shared</span><span className="font-mono text-muted-foreground">{shareLink(s.shareCode).replace(/^https?:\/\//, "")}</span>
          <button className="flex items-center gap-1 underline" onClick={() => { void navigator.clipboard?.writeText(shareLink(s.shareCode!)).then(() => toast.success("Link copied")); }}><Copy className="size-3" /> Copy</button>
          <button className="underline" onClick={() => void unshare(s)}>Stop sharing</button>
          <button className="flex items-center gap-1 font-bold underline" onClick={() => setView({ k: "results", set: s })}><BarChart3 className="size-3" /> Results</button></p>}
      </li>)}</ul>}
  </div>;
}

/** Someone's set opened from a link: practise it, or keep a copy. */
function SharedSet({ code, onBack, onSave }: { code: string; onBack: () => void; onSave: (s: QSet) => void }) {
  const [data, setData] = useState<{ title: string; owner: string; questions: MyQ[]; secs?: number; noSave?: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [play, setPlay] = useState(false);
  useEffect(() => { void fetch(`/api/quiz-set?c=${encodeURIComponent(code)}`).then(async (r) => { const j = (await r.json().catch(() => ({}))) as { title?: string; owner?: string; questions?: MyQ[]; secs?: number; noSave?: boolean; error?: string }; if (!r.ok || !j.questions?.length) setErr(j.error ?? "Couldn't open this set."); else setData({ title: j.title ?? "Shared set", owner: j.owner ?? "", questions: j.questions, secs: typeof j.secs === "number" ? j.secs : undefined, noSave: !!j.noSave }); }).catch(() => setErr("Couldn't open this set. Check your connection.")); }, [code]);
  const asSet = (): QSet => ({ id: newId(), title: data!.title, questions: data!.questions, at: Date.now(), from: "shared", by: data!.owner || undefined, srcCode: code, ...(data!.secs !== undefined ? { secs: data!.secs } : {}) });
  if (play && data) return <Practise set={asSet()} onBack={() => setPlay(false)} />;
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-primary p-6 text-[#1c1a17] shadow-[0_4px_0_var(--foreground)]">
      <p className="text-xs font-bold uppercase">Shared quiz</p>
      {err ? <p className="mt-2 font-semibold">{err}</p> : !data ? <p className="mt-2 flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Opening…</p> : <>
        <h2 className="mt-1 font-serif text-4xl leading-tight" dir="auto" data-no-translate>{data.title}</h2>
        <p className="mt-1 text-sm">{data.questions.length} questions{data.secs ? ` · ⏱ ${data.secs}s each` : ""}{data.owner ? ` · from ${data.owner}` : ""}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setPlay(true)}><Play /> Practise</Button>
          {!data.noSave && <Button variant="outline" className="bg-white text-[#1c1a17]" onClick={() => onSave(asSet())}><Save /> Save to my sets</Button>}
        </div>
        <p className="mt-3 text-xs">{data.noSave ? "Take the quiz from this link. Your score goes to the person who shared it." : "Saving keeps your own copy, so you can also use it in Challenge and Halaqah."}</p>
      </>}
    </section>
  </div>;
}

/** A photo made smaller in the browser (max 1600px, JPEG) so several fit in one upload. */
async function shrink(f: File): Promise<{ name: string; type: string; data: string; url: string }> {
  const url = URL.createObjectURL(f);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`Couldn't open ${f.name}.`)); i.src = url; });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
  const data = cv.toDataURL("image/jpeg", 0.78).split(",")[1] ?? "";
  return { name: f.name, type: "image/jpeg", data, url };
}
const MAX_PICS = 10;

function NewSet({ mode, onBack, onMade }: { mode: "make" | "extract"; onBack: () => void; onMade: (s: QSet) => void }) {
  const ex = mode === "extract";
  const [file, setFile] = useState<File | null>(null); // one document (PDF / Word / text)
  const [pics, setPics] = useState<{ name: string; type: string; data: string; url: string }[]>([]); // or several photos / screenshots
  const [text, setText] = useState("");
  const [focus, setFocus] = useState("");
  const [count, setCount] = useState(10);
  const { premium } = usePremium();
  const maxQ = premium ? 60 : 20; // the server checks this too
  const [busy, setBusy] = useState(false);
  const picked = async (list: FileList | null) => {
    if (!list?.length) return;
    const all = [...list];
    const images = all.filter((f) => f.type.startsWith("image/")), docs = all.filter((f) => !f.type.startsWith("image/"));
    if (docs.length) { // a document: just one, and no photos with it
      if (docs.length > 1 || images.length) { toast.error("Choose one document, or several photos — not both."); return; }
      if (docs[0]!.size > MAX) { toast.error("That file is too big. Use one under 3 MB."); return; }
      setFile(docs[0]!); setPics([]); return;
    }
    setFile(null);
    try {
      const room = MAX_PICS - pics.length; if (room <= 0) { toast.error(`Up to ${MAX_PICS} photos.`); return; }
      if (images.length > room) toast(`Only the first ${room} photo${room > 1 ? "s" : ""} were added (up to ${MAX_PICS}).`);
      const add = await Promise.all(images.slice(0, room).map(shrink));
      const next = [...pics, ...add];
      if (next.reduce((t, p) => t + p.data.length, 0) > 4_200_000) { toast.error("Those photos are too big together. Use fewer photos."); return; }
      setPics(next);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't open a photo."); }
  };
  const make = async () => {
    if (!file && !pics.length && text.trim().length < (ex ? 20 : 80)) { toast.error(ex ? "Add the file or photos with your questions, or paste them." : "Add a document or photos, or paste at least a few sentences."); return; }
    const u = auth.currentUser; if (!u) { toast.error("Log in first."); return; }
    setBusy(true);
    try {
      let body: Record<string, unknown> = { count: Math.max(3, count), lang: document.documentElement.lang || "en", mode: ex ? "extract" : "make", focus: focus.trim() };
      if (file) {
        const name = file.name.toLowerCase();
        if (name.endsWith(".docx")) body = { ...body, text: (await readDocx(file)).slice(0, 60000) };
        else if (name.endsWith(".txt") || name.endsWith(".md")) body = { ...body, text: (await file.text()).slice(0, 60000) };
        else body = { ...body, file: { name: file.name, type: file.type || (name.endsWith(".pdf") ? "application/pdf" : ""), data: await b64(file) } };
      }
      if (pics.length) body.files = pics.map(({ name, type, data }) => ({ name, type, data }));
      if (text.trim()) body.text = [body.text, text.trim()].filter(Boolean).join("\n\n");
      const r = await fetch("/api/my-questions", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { title?: string; questions?: MyQ[]; error?: string; limit?: boolean; premium?: boolean };
      if (j.limit) {
        if (j.premium) toast.error(`${j.error} Please come back tomorrow.`);
        else toast.error(`${j.error} Get Premium for more.`, { action: { label: "Go Premium", onClick: () => { window.location.href = "/app?s=rewards"; } }, duration: 8000 });
        setBusy(false); return;
      }
      if (!r.ok || !j.questions?.length) throw new Error(j.error ?? "Couldn't make questions.");
      onMade({ id: newId(), title: j.title || (file?.name.replace(/\.[^.]+$/, "") ?? "My set"), questions: j.questions, at: Date.now(), from: ex ? "import" : "doc" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't make questions."); }
    setBusy(false);
  };
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 shadow-[0_4px_0_var(--foreground)]">
      <h2 className="font-serif text-3xl">{ex ? "Upload your questions" : "Make from notes"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{ex ? "Your questions and choices are copied exactly as written. If the file marks the right answers (an answer key, ticks, “Answer: b”), they're kept — otherwise you tick them before saving." : "Questions come only from what your document says, spread across its topics. You can check and edit every question before saving."}</p>
      <label className={cn("mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed border-foreground p-6 text-center transition hover:bg-muted", (file || pics.length) && "bg-primary/20")}>
        <FileUp className="size-8" />
        <b>{file ? file.name : pics.length ? `${pics.length} photo${pics.length > 1 ? "s" : ""} — tap to add more` : "Choose a file or photos"}</b>
        <span className="text-xs text-muted-foreground">One PDF, Word (.docx) or text file · or up to {MAX_PICS} photos / screenshots of pages</span>
        <input type="file" multiple className="sr-only" accept=".pdf,.docx,.txt,.md,image/*" onChange={(e) => { void picked(e.target.files); e.target.value = ""; }} disabled={busy} />
      </label>
      {file && <button className="mt-2 text-xs underline" onClick={() => setFile(null)} disabled={busy}>Remove file</button>}
      {pics.length > 0 && <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">{pics.map((p, k) => <div key={p.url} className="relative overflow-hidden rounded-lg border-[1.5px] border-foreground">
        <img src={p.url} alt={`Page ${k + 1}`} className="aspect-[3/4] w-full object-cover" />
        <span className="absolute left-1 top-1 rounded bg-foreground px-1 text-[10px] font-bold text-background">{k + 1}</span>
        <button type="button" aria-label="Remove this photo" disabled={busy} onClick={() => setPics((cur) => cur.filter((_, i) => i !== k))} className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-background text-xs font-bold">×</button>
      </div>)}</div>}
      <p className="mt-4 text-sm font-semibold">…or paste text</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} disabled={busy} placeholder={ex ? "1. How many pillars of Islam are there?\na) 3  b) 4  c) 5  d) 6\nAnswer: c" : "Paste your notes, a lesson, a khutbah…"} className="mt-2 w-full rounded-xl border-[1.5px] border-foreground bg-background p-3 text-sm" dir="auto" />
      <p className="mt-4 text-sm font-semibold">Focus on <span className="font-normal text-muted-foreground">(optional)</span></p>
      <input value={focus} onChange={(e) => setFocus(e.target.value)} disabled={busy} dir="auto" placeholder={ex ? "e.g. Section B only" : "e.g. Chapter 3, pages 40–55, or Zakat"} className="mt-2 w-full rounded-xl border-[1.5px] border-foreground bg-background p-2.5 text-sm" />
      {!ex && <><p className="mt-4 text-sm font-semibold">How many questions?</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">{[5, 10, 20, 40, 60].map((n) => <button key={n} onClick={() => (n > maxQ ? toast("Free sets have up to 20 questions. Go Premium for up to 60.", { action: { label: "Go Premium", onClick: () => { window.location.href = "/app?s=rewards"; } } }) : setCount(n))} disabled={busy} className={cn("rounded-full border-[1.5px] border-foreground px-4 py-1.5 text-sm font-bold", n === count ? "bg-primary" : "bg-background", n > maxQ && "opacity-60")}>{n > maxQ ? "🔒 " : ""}{n}</button>)}
        <label className={cn("flex items-center gap-1.5 rounded-full border-[1.5px] border-foreground px-3 py-1 text-sm font-bold", ![5, 10, 20, 40, 60].includes(count) && "bg-primary")}>Other
          <input type="number" min={3} max={maxQ} value={count} disabled={busy} onChange={(e) => setCount(Math.min(maxQ, Math.max(0, Math.round(Number(e.target.value) || 0))))} onBlur={() => setCount((c) => Math.max(3, c))} className="w-14 rounded-md border border-foreground/40 bg-background px-1.5 py-0.5 text-center" aria-label="Number of questions" /></label>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Up to 40. A short document may give fewer — it only asks what the document covers.</p></>}
      <Button className="mt-5 w-full" disabled={busy} onClick={() => void make()}>{busy ? <><Loader2 className="animate-spin" /> Reading your document…</> : ex ? <><ListChecks /> Get my questions</> : <><Wand2 /> Make questions</>}</Button>
    </section>
  </div>;
}

function EditSet({ set, onBack, onSave }: { set: QSet; onBack: () => void; onSave: (s: QSet) => void }) {
  const [title, setTitle] = useState(set.title);
  const [secs, setSecs] = useState<number | undefined>(set.secs);
  const [canSave, setCanSave] = useState(!set.noSave);
  const [qs, setQs] = useState<MyQ[]>(set.questions.map((q) => ({ ...q, options: [...q.options] })));
  const upd = (i: number, f: (q: MyQ) => MyQ) => setQs((cur) => cur.map((q, k) => (k === i ? f({ ...q, options: [...q.options] }) : q)));
  const done = () => {
    const good = qs.filter(okQ);
    if (!title.trim()) { toast.error("Give the set a title."); return; }
    const noAns = qs.filter((q) => q.q.trim() && (q.a < 0 || q.a >= q.options.length)).length;
    if (noAns) { toast.error(`Tick the right answer for ${noAns} question${noAns > 1 ? "s" : ""} (shown in yellow).`); return; }
    if (!good.length) { toast.error("Add at least one full question: the question and at least two different choices."); return; }
    if (good.length < qs.length && !window.confirm(`${qs.length - good.length} question(s) aren't complete and won't be saved. Save the rest?`)) return;
    onSave({ ...set, secs, noSave: !canSave, title: title.trim(), questions: good.map((q) => ({ ...q, q: q.q.trim(), options: q.options.map((o) => o.trim()) })), at: set.at || Date.now() });
  };
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 shadow-[0_4px_0_var(--foreground)]">
      <p className="text-xs font-bold uppercase text-muted-foreground">{set.from === "doc" ? "Check the questions" : "Your questions"}</p>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Set title, e.g. Fiqh class week 3" dir="auto" className="mt-1 w-full border-b-[1.5px] border-foreground bg-transparent py-1 font-serif text-3xl outline-none" />
      {set.from === "doc" && <p className="mt-2 text-sm text-muted-foreground">Made from your document. Read each one: fix anything wrong, delete what you don't want, then save.</p>}
      {set.from === "import" && <p className="mt-2 text-sm text-muted-foreground">Copied from your file. Check them, and tick the right answer where it's missing (yellow).</p>}
      <p className="mt-4 text-sm font-semibold">⏱ Time per question</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {[undefined, 0, 10, 20, 30, 60].map((n) => <button key={String(n)} type="button" onClick={() => setSecs(n)} className={cn("rounded-full border-[1.5px] border-foreground px-3 py-1 text-sm font-bold", secs === n ? "bg-primary" : "bg-background")}>{n === undefined ? "Ask each time" : n === 0 ? "No timer" : `${n}s`}</button>)}
        <label className={cn("flex items-center gap-1.5 rounded-full border-[1.5px] border-foreground px-3 py-1 text-sm font-bold", secs !== undefined && ![0, 10, 20, 30, 60].includes(secs) && "bg-primary")}>Other
          <input type="number" min={5} max={600} value={secs !== undefined && ![0, 10, 20, 30, 60].includes(secs) ? secs : ""} placeholder="45" onChange={(e) => { const v = Math.round(Number(e.target.value) || 0); setSecs(v > 0 ? Math.min(600, v) : undefined); }} onBlur={() => setSecs((v) => (v !== undefined && v > 0 && v < 5 ? 5 : v))} className="w-14 rounded-md border border-foreground/40 bg-background px-1.5 py-0.5 text-center" aria-label="Seconds per question" />s</label>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Used when practising — and by everyone you share the set with.</p>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-foreground p-3">
        <input type="checkbox" checked={canSave} onChange={(e) => setCanSave(e.target.checked)} className="mt-1 size-4 accent-[#2f7352]" />
        <span><b className="block text-sm">Let others save a copy</b><span className="text-xs text-muted-foreground">{canSave ? "People you share it with can save it to their own sets." : "Off: people can only take the quiz from your link. Good for tests and competitions."}</span></span>
      </label>
    </section>
    {qs.map((q, i) => <section key={i} className={cn("rounded-2xl border-[1.5px] border-foreground p-4 shadow-[0_3px_0_var(--foreground)]", q.a < 0 ? "bg-primary/25" : "bg-background")}>
      <div className="flex items-center justify-between"><b className="text-sm">Question {i + 1}</b><Button size="sm" variant="ghost" aria-label="Delete question" onClick={() => setQs((cur) => cur.filter((_, k) => k !== i))}><Trash2 /></Button></div>
      <textarea value={q.q} onChange={(e) => upd(i, (x) => ({ ...x, q: e.target.value }))} rows={2} dir="auto" placeholder="The question" className="mt-1 w-full rounded-xl border-[1.5px] border-foreground bg-background p-2.5 text-sm" />
      <div className="mt-2 grid gap-2">{q.options.map((o, k) => <label key={k} className={cn("flex items-center gap-2 rounded-xl border-[1.5px] border-foreground px-2 py-1.5", q.a === k && "bg-[#c9f2dc] text-[#1c1a17]")}>
        <input type="radio" name={`a${i}`} checked={q.a === k} onChange={() => upd(i, (x) => ({ ...x, a: k }))} aria-label={`Choice ${L[k]} is right`} />
        <b className="w-4 text-sm">{L[k]}</b>
        <input value={o} onChange={(e) => upd(i, (x) => { x.options[k] = e.target.value; return x; })} dir="auto" placeholder={q.a === k ? "The right answer" : "A wrong answer"} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        {q.options.length > 2 && <button type="button" aria-label="Remove this choice" className="text-muted-foreground" onClick={(e) => { e.preventDefault(); upd(i, (x) => { x.options.splice(k, 1); x.a = x.a === k ? -1 : x.a > k ? x.a - 1 : x.a; return x; }); }}><Minus className="size-4" /></button>}
      </label>)}</div>
      {q.a < 0 && <p className="mt-1 text-xs font-semibold">Tick the right answer.</p>}
      {q.options.length < 6 && <button type="button" className="mt-2 flex items-center gap-1 text-xs font-semibold underline" onClick={() => upd(i, (x) => ({ ...x, options: [...x.options, ""] }))}><Plus className="size-3.5" /> Add a choice</button>}
      <div className="mt-2 grid gap-2 sm:grid-cols-[10rem_1fr]">
        <input value={q.topic ?? ""} onChange={(e) => upd(i, (x) => ({ ...x, topic: e.target.value }))} dir="auto" placeholder="Topic (optional)" className="w-full rounded-xl border-[1.5px] border-foreground/50 bg-background p-2 text-xs" />
        <input value={q.why ?? ""} onChange={(e) => upd(i, (x) => ({ ...x, why: e.target.value }))} dir="auto" placeholder="Why (optional, shown after answering)" className="w-full rounded-xl border-[1.5px] border-foreground/50 bg-background p-2 text-xs" />
      </div>
      {q.src && <p className="mt-1 text-xs text-muted-foreground" dir="auto">From your document: “{q.src}”</p>}
    </section>)}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => setQs((cur) => [...cur, blank()])}><Plus /> Add a question</Button>
      <Button onClick={done}>Save set</Button>
    </div>
  </div>;
}

function Practise({ set, onBack }: { set: QSet; onBack: () => void }) {
  const topics = topicsOf(set);
  const [topic, setTopicPick] = useState<string | null>(topics.length > 1 ? null : "");
  const [secs, setSecs] = useState<number | null>(set.secs ?? null); // time per question (0 = no timer): the set's own, or asked first
  if (secs === null) return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> <span data-no-translate>{set.title}</span></button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 shadow-[0_4px_0_var(--foreground)]">
      <h2 className="font-serif text-3xl">Timer?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Time for each question.</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{[0, 10, 20, 30, 60].map((n) => <Button key={n} variant={n === 0 ? "default" : "outline"} onClick={() => setSecs(n)}>{n === 0 ? "No timer" : `${n}s`}</Button>)}</div>
      <form className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold" onSubmit={(e) => { e.preventDefault(); const v = Math.round(Number(new FormData(e.currentTarget).get("s")) || 0); if (v < 5 || v > 600) { toast.error("Choose between 5 and 600 seconds."); return; } setSecs(v); }}>
        Other: <input name="s" type="number" min={5} max={600} placeholder="e.g. 45" className="w-20 rounded-md border-[1.5px] border-foreground bg-background px-2 py-1 text-center" aria-label="Seconds per question" /> seconds
        <Button type="submit" size="sm" variant="outline">Start</Button>
      </form>
    </section>
  </div>;
  if (topic === null) return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> <span data-no-translate>{set.title}</span></button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 shadow-[0_4px_0_var(--foreground)]">
      <h2 className="font-serif text-3xl">Which topic?</h2>
      <div className="mt-4 grid gap-2">
        <Button onClick={() => setTopicPick("")}>All topics · {set.questions.length} questions</Button>
        {topics.map(([t, n]) => <Button key={t} variant="outline" onClick={() => setTopicPick(t)}>{t} · {n}</Button>)}
      </div>
    </section>
  </div>;
  return <PractiseRun secs={secs} set={topic ? { ...set, title: `${set.title} · ${topic}`, questions: set.questions.filter((q) => q.topic?.trim() === topic) } : set} onBack={onBack} />;
}
/** End of a practice: the score; for a teacher's shared set, the score is sent back to them (once per finish). */
function Done({ set, score, total, again, onBack }: { set: QSet; score: number; total: number; again: () => void; onBack: () => void }) {
  const [sent, setSent] = useState(false);
  const { account } = useAuth();
  const myName = account?.username ? `@${account.username}` : (account?.name ?? "").split(" ")[0] || undefined;
  useEffect(() => { if (sent || !set.srcCode || !auth.currentUser) return; setSent(true); void apiSet({ action: "result", code: set.srcCode, score, total }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="rounded-2xl border-[1.5px] border-foreground bg-primary p-6 text-center text-[#1c1a17] shadow-[0_4px_0_var(--foreground)]">
    <p className="text-xs font-bold uppercase" data-no-translate>{set.title}</p>
    <p className="mt-2 font-serif text-6xl">{score} / {total}</p>
    <p className="mt-1 text-sm">{score === total ? "Perfect! Maa shaa Allah." : score >= total / 2 ? "Well done — go again to get them all." : "Keep going — practice makes it stick."}</p>
    {set.srcCode && auth.currentUser && <p className="mt-1 text-xs">Your score was sent to {set.by || "the teacher"}.</p>}
    <div className="mt-5 flex justify-center gap-2"><Button variant="secondary" onClick={again}><Play /> Again</Button><Button variant="outline" className="bg-white text-[#1c1a17]" onClick={onBack}>Done</Button></div>
    <div className="mt-5 border-t-[1.5px] border-dashed border-[#1c1a17]/40 pt-4 text-start">
      <ShareActions card={{ daily: { score, total, streak: 0, name: myName, mine: true, label: set.title.toUpperCase(), by: set.by, xp: false }, eyebrow: set.title, headline: `${score}/${total}`, sub: set.by ? `Quiz by ${set.by}` : "", cta: "Can you beat me?",
        text: `I got ${score}/${total} in “${set.title}” on IlmStation. Can you beat me? 👉${set.srcCode ? ` ${shareLink(set.srcCode)}` : ""}` }} />
    </div>
  </section>;
}

/** The teacher's view of a shared set: who practised it and how they did. */
function Results({ set, onBack }: { set: QSet; onBack: () => void }) {
  type Row = { uid: string; name: string; score: number; total: number; best: number; tries: number; at: number };
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { void (async () => { try { const u = auth.currentUser; if (!u) throw new Error("Log in first."); const r = await fetch("/api/quiz-set", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify({ action: "results", code: set.shareCode }) }); const j = (await r.json()) as { rows?: Row[]; error?: string }; if (!r.ok) throw new Error(j.error ?? "Couldn't load results."); setRows(j.rows ?? []); } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load results."); } })(); }, [set.shareCode]);
  const avg = rows?.length ? Math.round((rows.reduce((t, r) => t + r.best / Math.max(1, r.total), 0) / rows.length) * 100) : 0;
  return <div className="grid gap-4">
    <button onClick={onBack} className="flex w-fit items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> My questions</button>
    <section className="rounded-2xl border-[1.5px] border-foreground bg-background p-5 shadow-[0_4px_0_var(--foreground)]">
      <p className="text-xs font-bold uppercase text-muted-foreground">Results</p>
      <h2 className="font-serif text-3xl" dir="auto" data-no-translate>{set.title}</h2>
      {err ? <p className="mt-3 text-sm font-semibold">{err}</p> : !rows ? <p className="mt-3 flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Loading…</p>
        : !rows.length ? <p className="mt-3 text-sm text-muted-foreground">No one has finished it yet. Send the link to your students — their scores show here when they finish (they need to be logged in).</p>
        : <>
          <div className="mt-4 grid grid-cols-2 gap-2 text-center"><div className="rounded-xl border-[1.5px] border-foreground p-3"><b className="block font-serif text-3xl">{rows.length}</b><small className="text-muted-foreground">students</small></div><div className="rounded-xl border-[1.5px] border-foreground p-3"><b className="block font-serif text-3xl">{avg}%</b><small className="text-muted-foreground">average best score</small></div></div>
          <ul className="mt-4 grid gap-2">{[...rows].sort((a, b) => b.best / b.total - a.best / a.total || a.at - b.at).map((r) => <li key={r.uid} className="flex items-center gap-3 rounded-xl border-[1.5px] border-foreground px-3 py-2">
            <span className="min-w-0 flex-1"><b className="block truncate" data-no-translate>{r.name}</b><small className="text-muted-foreground">{r.tries} {r.tries === 1 ? "try" : "tries"} · last {new Date(r.at).toLocaleDateString()} · latest {r.score}/{r.total}</small></span>
            <b className={cn("rounded-full border-[1.5px] border-foreground px-2.5 py-0.5 font-mono", r.best === r.total ? "bg-[#c9f2dc] text-[#1c1a17]" : r.best / r.total >= 0.5 ? "bg-primary/40" : "bg-[#fdecef] text-[#1c1a17]")}>{r.best}/{r.total}</b>
          </li>)}</ul></>}
    </section>
  </div>;
}

export function PractiseRun({ set, secs = 0, onBack, onFinish }: { set: QSet; secs?: number; onBack: () => void; onFinish?: (score: number, total: number, ms: number) => void }) {
  const [order] = useState(() => [...set.questions].sort(() => Math.random() - 0.5));
  const [t0] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number>();
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(secs);
  const q = order[i];
  // the timer: counts down each question; at 0 the question is shown as missed (-1)
  useEffect(() => { setLeft(secs); }, [i, secs]);
  useEffect(() => {
    if (!secs || picked !== undefined || !q) return;
    if (left <= 0) { setPicked(-1); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(t);
  }, [left, picked, secs, q]);
  if (!q && onFinish) { if (!finished) { setFinished(true); onFinish(score, order.length, Date.now() - t0); } return <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Saving your score…</p>; }
  if (!q) return <Done set={set} score={score} total={order.length} again={() => { setI(0); setScore(0); setPicked(undefined); }} onBack={onBack} />;
  const pick = (k: number) => { if (picked !== undefined) return; setPicked(k); if (k === q.a) setScore((s) => s + 1); };
  return <div className="grid gap-4">
    <div className="flex items-center justify-between text-sm"><button onClick={onBack} className="flex items-center gap-1 font-semibold"><ArrowLeft className="size-4" /> <span data-no-translate>{set.title}</span></button>
      <span className="flex items-center gap-3">{secs > 0 && <b className={cn("rounded-full border-[1.5px] border-foreground px-2.5 py-0.5 font-mono tabular-nums", picked === undefined && left <= 5 && "bg-[#c94653] text-white")}>⏱ {picked === -1 ? 0 : left}s</b>}<b>{i + 1} / {order.length}</b></span></div>
    <QuizProgress value={(i / order.length) * 100} />
    <div data-no-translate><QuizQuestion topic={q.topic || "My questions"} text={q.q} /></div>
    <div className="grid gap-3" data-no-translate>{q.options.map((o, k) => <QuizOption key={k} letter={L[k]!} text={o} disabled={picked !== undefined} onClick={() => pick(k)} state={picked === undefined ? "idle" : k === q.a ? "correct" : k === picked ? "wrong" : "idle"} />)}</div>
    {picked !== undefined && <><QuizFeedback ok={picked === q.a} text={picked === -1 ? `Time's up! The answer is: ${q.options[q.a]}${q.why ? ` — ${q.why}` : ""}` : q.why || (picked === q.a ? undefined : `The answer is: ${q.options[q.a]}`)} source={q.src ? `“${q.src}”` : undefined} />
      <QuizNext label={i + 1 < order.length ? "Next question" : "See your score"} onClick={() => { setI(i + 1); setPicked(undefined); }} /></>}
  </div>;
}
