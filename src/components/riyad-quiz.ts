/* Riyad as-Salihin quiz (Imam an-Nawawi).
   Every question is built from our own copy of the book (sunnah.com, served by /api/riyad):
   the English text, its chapter, its book, the narrator named at the start and the collection
   named at the end in [brackets]. Nothing is invented. Hadith graded weak (da'if) are left out. */

export type RiyadBook = { n: string; en: string; ar: string; count: number };
export type RiyadHadith = { n: string; num: number; book: string; chapterEn: string; chapterAr: string; en: string; ar: string; grades: { by: string; grade: string }[] };
/** A hadith made ready for questions. */
export type RItem = { n: string; book: string; bookEn: string; chapter: string; narrator?: string; body: string; source?: string; words: string[] };

let booksCache: Promise<RiyadBook[]> | null = null;
const bookCache = new Map<string, Promise<RItem[]>>();

export function riyadBooks(): Promise<RiyadBook[]> {
  if (!booksCache) booksCache = fetch("/api/riyad").then((r) => (r.ok ? r.json() : Promise.reject(new Error("books")))).then((d: { books?: RiyadBook[] }) => (d.books ?? []).filter((b) => b.count > 0))
    .catch((e) => { booksCache = null; throw e; });
  return booksCache;
}

const WEAK = /da['’ʿ]?[iī]f|weak|ضعيف|maw?d[uū]['’ʿ]|موضوع|munkar|منكر/i;
const NARR = /^\s*["'‘’ʿ`]?(.{2,70}?)\s*\(\s*(?:may\s+)?allah\s+(?:be\s+pleased|have\s+mercy)\s+(?:with|on|upon)\s+[^)]{1,40}\)/i;

/** Turn one hadith from our copy into a question item (or nothing if it can't be used safely). */
export function prepare(h: RiyadHadith, bookEn: string): RItem | null {
  if (!h.en || !h.chapterEn) return null;
  if ((h.grades ?? []).some((g) => WEAK.test(g.grade))) return null;
  let text = h.en.replace(/\s+/g, " ").trim();
  // the collection at the end, e.g. "[Al-Bukhari and Muslim]."
  let source: string | undefined;
  // (the last [ ] in the text; any note after it, like "The narration is from Al-Bukhari.", is dropped)
  const all = [...text.matchAll(/\[([^\]]{3,60})\]/g)];
  const src = all[all.length - 1];
  if (src && src.index! > text.length * 0.5) { source = src[1]!.replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim(); text = text.slice(0, src.index).trim(); }
  // the narrator at the start, e.g. "Abu Hurairah (May Allah be pleased with him) reported:"
  let narrator: string | undefined;
  const nm = NARR.exec(text);
  if (nm && nm[1] && nm[1].split(" ").length <= 7 && /^[A-Z'‘’ʿ]/.test(nm[1].trim()) && !/messenger|prophet|allah/i.test(nm[1])) {
    narrator = nm[1].trim().replace(/^["'‘’`]+/, "");
    if (narrator.includes(",")) narrator = narrator.slice(narrator.lastIndexOf(",") + 1).trim(); // "Mother of the Believers, Umm 'Abdullah 'Aishah" → the name
    const rest = text.slice(nm[0].length);
    const colon = rest.indexOf(":");
    text = (colon >= 0 && colon < 40 ? rest.slice(colon + 1) : rest.replace(/^\s*(reported|narrated|said)\s*/i, "")).trim();
  }
  const words = text.split(" ").filter(Boolean);
  if (words.length < 6) return null;
  return { n: h.n, book: h.book, bookEn, chapter: h.chapterEn.replace(/\s+/g, " ").trim(), narrator, body: text, source, words };
}

/** The hadith of one book, ready for questions (fetched once, kept). */
export function riyadBook(b: RiyadBook): Promise<RItem[]> {
  let p = bookCache.get(b.n);
  if (!p) {
    p = fetch(`/api/riyad?book=${encodeURIComponent(b.n)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("book"))))
      .then((d: { hadith?: RiyadHadith[] }) => (d.hadith ?? []).map((h) => prepare(h, b.en)).filter((x): x is RItem => !!x))
      .catch((e) => { bookCache.delete(b.n); throw e; });
    bookCache.set(b.n, p);
  }
  return p;
}

/** Short text to show: the whole hadith if short, else its first (or last) part. */
export const excerpt = (w: string[], max = 55, fromEnd = false) =>
  w.length <= max ? w.join(" ") : fromEnd ? `… ${w.slice(-max).join(" ")}` : `${w.slice(0, max).join(" ")} …`;
/** Compare names and titles without case, marks or punctuation. */
export const key = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
/** An ending to show as an answer: no quote marks, no full stop. */
export const tidy = (s: string) => s.replace(/["“”]+/g, "").replace(/[\s.,;:]+$/, "").trim();
