import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Riyad as-Salihin in the Library: books → hadith, Arabic with the English meaning.
   Text comes from our own copy of sunnah.com (see sunnah-server.ts). It is never machine-translated. */
type Book = { n: string; en: string; ar: string; count: number };
type H = { n: string; num: number; book: string; chapterEn: string; chapterAr: string; en: string; ar: string; grades: { by: string; grade: string }[] };

const cache = new Map<string, unknown>();
async function get<T>(q: string): Promise<T> {
  if (cache.has(q)) return cache.get(q) as T;
  const r = await fetch(`/api/riyad${q}`);
  if (!r.ok) throw new Error("load");
  const j = (await r.json()) as T;
  cache.set(q, j);
  return j;
}
const bookLabel = (b: Book) => (/^\d+$/.test(b.n) ? `Book ${b.n}` : "Introduction");

function HadithCard({ h }: { h: H }) {
  return <article className="border-2 border-foreground bg-card p-4 shadow-brutal-sm" data-no-translate>
    <p className="text-xs font-bold uppercase text-muted-foreground">Hadith {h.n}</p>
    {h.ar && <p dir="rtl" lang="ar" className="mt-3 font-arabic text-2xl leading-[2.1]">{h.ar}</p>}
    {h.en && <p className="mt-3 whitespace-pre-line leading-7">{h.en}</p>}
    {h.grades.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{h.grades.map((g) => `${g.grade}${g.by ? ` (${g.by})` : ""}`).join(" · ")}</p>}
  </article>;
}

export function RiyadReader({ startBook, onBook }: { startBook?: number; onBook: (index: number, total: number) => void }) {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [list, setList] = useState<H[] | null>(null);
  const [err, setErr] = useState(false);
  const [find, setFind] = useState("");
  const [found, setFound] = useState<H | null>(null);

  useEffect(() => { get<{ books: Book[] }>("").then((j) => setBooks(j.books)).catch(() => setErr(true)); }, []);
  useEffect(() => {
    if (open === null || !books?.[open]) return;
    setList(null);
    onBook(open, books.length);
    get<{ hadith: H[] }>(`?book=${encodeURIComponent(books[open].n)}`).then((j) => setList(j.hadith)).catch(() => setErr(true));
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, books]);

  const look = async () => {
    const n = find.trim();
    if (!n) return;
    try { setFound((await get<{ hadith: H }>(`?n=${encodeURIComponent(n)}`)).hadith); } catch { setFound(null); setErr(false); }
  };
  // group a book's hadith under their chapter titles
  const groups = useMemo(() => {
    const out: { en: string; ar: string; items: H[] }[] = [];
    for (const h of list ?? []) {
      const last = out[out.length - 1];
      if (last && last.en === h.chapterEn) last.items.push(h); else out.push({ en: h.chapterEn, ar: h.chapterAr, items: [h] });
    }
    return out;
  }, [list]);

  if (err) return <p className="leading-7">Couldn't load Riyad as-Salihin. Check your connection and try again.</p>;
  if (!books) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!books.length) return <p className="leading-7">This book is being added. Please check back soon.</p>;

  if (open !== null && books[open]) {
    const b = books[open];
    return <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" onClick={() => setOpen(null)}><ChevronLeft /> All books</Button>
        <span className="text-xs font-bold uppercase text-muted-foreground">{open + 1} of {books.length}</span>
      </div>
      <div className="mt-5" data-no-translate>
        <h2 className="font-serif text-3xl leading-tight">{b.en}</h2>
        {b.ar && <p dir="rtl" lang="ar" className="mt-1 font-arabic text-2xl">{b.ar}</p>}
      </div>
      {!list ? <p className="mt-6 text-sm text-muted-foreground">Loading…</p> : <div className="mt-6 grid gap-6">
        {groups.map((g, i) => <section key={i} className="grid gap-3">
          {g.en && <div className="border-b-2 border-foreground pb-2" data-no-translate>
            <h3 className="font-bold">{g.en}</h3>
            {g.ar && <p dir="rtl" lang="ar" className="font-arabic text-lg">{g.ar}</p>}
          </div>}
          {g.items.map((h) => <HadithCard key={h.n} h={h} />)}
        </section>)}
      </div>}
      <div className="mt-8 flex flex-wrap justify-between gap-2">
        {open > 0 ? <Button variant="outline" onClick={() => setOpen(open - 1)}><ChevronLeft /> {bookLabel(books[open - 1]!)}</Button> : <span />}
        {open < books.length - 1 && <Button onClick={() => setOpen(open + 1)}>{bookLabel(books[open + 1]!)} <ChevronRight /></Button>}
      </div>
    </div>;
  }

  return <div className="min-w-0">
    <p className="max-w-2xl leading-7">Imam an-Nawawi's collection of hadith on good character, worship and daily life. Each hadith is in Arabic with its English meaning.</p>
    <div className="mt-4 flex max-w-md gap-2">
      <input value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void look()} inputMode="numeric"
        placeholder="Find a hadith by number" className="h-11 min-w-0 flex-1 border-2 border-foreground bg-background px-3" />
      <Button variant="outline" onClick={() => void look()}><Search /> Find</Button>
    </div>
    {found && <div className="mt-4"><HadithCard h={found} /></div>}
    {startBook !== undefined && startBook > 0 && books[startBook] && <Button className="mt-4" onClick={() => setOpen(startBook)}>Continue: {books[startBook].en} <ChevronRight /></Button>}
    <ul className="mt-5 grid gap-2 sm:grid-cols-2">
      {books.map((b, i) => <li key={b.n}>
        <button onClick={() => setOpen(i)} className="flex w-full items-center justify-between gap-3 border-2 border-foreground bg-card px-4 py-3 text-left shadow-brutal-sm transition-transform hover:-translate-y-0.5">
          <span className="min-w-0"><span className="block text-xs font-bold uppercase text-muted-foreground">{bookLabel(b)} · {b.count} hadith</span><span className="block font-bold" data-no-translate>{b.en}</span></span>
          <ChevronRight className="size-5 shrink-0" />
        </button>
      </li>)}
    </ul>
    <p className="mt-6 text-xs text-muted-foreground">Text: sunnah.com</p>
  </div>;
}
