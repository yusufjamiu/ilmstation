import { useEffect, useState } from "react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { inputCls, Page, Panel } from "./ui";

type Book = { n: string; en: string; ar: string; count: number; got?: number; at?: number };
type Meta = { books: Book[]; total: number; lastFull: number; next: number };
type Hadith = { n: string; book: string; chapterEn: string; chapterAr: string; en: string; ar: string; grades: { by: string; grade: string }[] };

async function call<T>(method: "GET" | "POST", body?: unknown, q = ""): Promise<T> {
  const u = auth.currentUser;
  if (!u) throw new Error("Sign in first");
  const r = await fetch(`/api/sunnah${q}`, {
    method, headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
  return j;
}
const when = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "never");

/** Riyad as-Salihin, copied from sunnah.com into our own database. */
export function HadithSection() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [hasKey, setHasKey] = useState(true);
  const [busy, setBusy] = useState("");
  const [num, setNum] = useState("");
  const [one, setOne] = useState<Hadith | null>(null);

  const load = () => call<{ meta: Meta; key: boolean }>("GET").then((j) => { setMeta(j.meta); setHasKey(j.key); }).catch((e: Error) => toast.error(e.message));
  useEffect(() => { void load(); }, []);

  const importAll = async () => {
    try {
      setBusy("Getting the list of books…");
      let m = (await call<{ meta: Meta }>("POST", { action: "books" })).meta;
      setMeta(m);
      for (const [i, b] of m.books.entries()) {
        setBusy(`Copying book ${i + 1} of ${m.books.length}: ${b.en}`);
        m = (await call<{ meta: Meta }>("POST", { action: "import", book: b.n })).meta;
        setMeta(m);
      }
      m = (await call<{ meta: Meta }>("POST", { action: "done" })).meta;
      setMeta(m);
      toast.success(`Done: ${m.total} hadith copied`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't copy"); }
    setBusy("");
  };
  const look = async () => {
    if (!num.trim()) return;
    try { setOne((await call<{ hadith: Hadith }>("GET", undefined, `?n=${encodeURIComponent(num.trim())}`)).hadith); }
    catch (e) { setOne(null); toast.error(e instanceof Error ? e.message : "Not found"); }
  };

  const old = meta && meta.lastFull && Date.now() - meta.lastFull > 30 * 86_400_000;
  return <Page eyebrow="Content" title="Riyad as-Salihin"
    actions={<Button onClick={() => void importAll()} disabled={!!busy || !hasKey}>{meta?.total ? "Refresh from sunnah.com" : "Import from sunnah.com"}</Button>}>
    <div className="grid gap-4">
      {!hasKey && <p className="border-2 border-foreground bg-[#f6b994] p-3 text-sm font-bold">SUNNAH_API_KEY isn't set in Vercel yet.</p>}
      {busy && <p className="border-2 border-foreground bg-[#f2c14e] p-3 text-sm font-bold">{busy} Keep this page open.</p>}
      <Panel title="Our copy" tag={meta ? `${meta.total} hadith · last full refresh ${when(meta.lastFull)}` : "Loading…"}>
        <p className="mb-3 text-sm text-muted-foreground">The app reads hadith from our own copy, never straight from sunnah.com. The daily job refreshes one book a day once the copy is a month old. You can also refresh it here at any time.</p>
        {old ? <p className="mb-3 text-sm font-bold">This copy is over a month old. Tap Refresh.</p> : null}
        {meta?.books.length ? <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {meta.books.map((b) => <li key={b.n} className="flex items-center justify-between gap-2 border-2 border-foreground px-3 py-2">
            <span className="min-w-0 truncate"><b>{b.n}.</b> {b.en}</span>
            <span className={`shrink-0 text-xs font-bold ${b.got && b.got >= b.count ? "text-[#1f4d3a]" : "text-muted-foreground"}`}>{b.got ?? 0}/{b.count}</span>
          </li>)}
        </ul> : <p className="text-sm">Nothing copied yet. Tap Import from sunnah.com.</p>}
      </Panel>
      <Panel title="Check a hadith">
        <div className="flex gap-2">
          <input className={inputCls} value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void look()} placeholder="Hadith number, e.g. 1" />
          <Button variant="outline" onClick={() => void look()}>Show</Button>
        </div>
        {one && <div className="mt-3 grid gap-2 text-sm">
          <p className="text-xs font-bold uppercase text-muted-foreground">Hadith {one.n} · Book {one.book}{one.chapterEn && ` · ${one.chapterEn}`}</p>
          {one.ar && <p dir="rtl" lang="ar" className="font-arabic text-xl leading-loose">{one.ar}</p>}
          <p className="whitespace-pre-line">{one.en}</p>
          {one.grades.length > 0 && <p className="text-xs text-muted-foreground">{one.grades.map((g) => `${g.grade}${g.by ? ` (${g.by})` : ""}`).join(" · ")}</p>}
        </div>}
      </Panel>
    </div>
  </Page>;
}
