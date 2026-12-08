/* Riyad as-Salihin from sunnah.com, kept in our own database.
   sunnah.com asks apps not to call their API for each user: we copy the book into Firestore
   (hadith_riyad/{number}) and refresh it about once a month to pick up their corrections.
   The key lives only on the server as SUNNAH_API_KEY. */
import { admin } from "./money-server";

type Db = import("firebase-admin/firestore").Firestore;
const BASE = "https://api.sunnah.com/v1";
const COLL = "riyadussalihin";
const MONTH = 30 * 86_400_000;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

type Lang = { lang?: string; name?: string; body?: string; chapterTitle?: string; chapterNumber?: string; urn?: number | string; grades?: { graded_by?: string; grade?: string }[] };
type ApiHadith = { bookNumber?: string; chapterId?: string; hadithNumber?: string; hadith?: Lang[] };
type ApiBook = { bookNumber?: string; book?: Lang[]; numberOfHadith?: number; hadithStartNumber?: number; hadithEndNumber?: number };
export type BookMeta = { n: string; en: string; ar: string; count: number; got?: number; at?: number };
export type Meta = { books: BookMeta[]; total: number; lastFull: number; next: number; startedAt?: number };

async function api<T>(path: string): Promise<T> {
  const key = process.env.SUNNAH_API_KEY;
  if (!key) throw new Error("SUNNAH_API_KEY is not set on the server");
  const r = await fetch(`${BASE}${path}`, { headers: { "X-API-Key": key, accept: "application/json" } });
  if (!r.ok) throw new Error(`sunnah.com said ${r.status}: ${(await r.text().catch(() => "")).slice(0, 160)}`);
  return (await r.json()) as T;
}

/** Their text has a little HTML in it; keep the words only. */
export function clean(s = ""): string {
  return s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();
}
const of = (list: Lang[] | undefined, lang: string) => (list ?? []).find((x) => x.lang === lang);
const docId = (n: string) => n.replace(/[^\w-]/g, "_");

async function getMeta(db: Db): Promise<Meta> {
  const d = await db.doc("hadith_meta/riyad").get();
  return (d.data() as Meta | undefined) ?? { books: [], total: 0, lastFull: 0, next: 0 };
}

/** The list of books (chapters of the collection). */
async function loadBooks(db: Db): Promise<Meta> {
  const meta = await getMeta(db);
  const r = await api<{ data?: ApiBook[] }>(`/collections/${COLL}/books?limit=100`);
  const old = new Map(meta.books.map((b) => [b.n, b]));
  meta.books = (r.data ?? []).filter((b) => b.bookNumber).map((b) => {
    const n = String(b.bookNumber);
    return { ...old.get(n), n, en: of(b.book, "en")?.name ?? `Book ${n}`, ar: of(b.book, "ar")?.name ?? "", count: Number(b.numberOfHadith ?? 0) };
  }).sort((x, y) => (/^\d+$/.test(x.n) ? Number(x.n) : -1) - (/^\d+$/.test(y.n) ? Number(y.n) : -1));
  await db.doc("hadith_meta/riyad").set(meta);
  return meta;
}

/** Copy one book into our database. */
async function importBook(db: Db, n: string): Promise<number> {
  const rows: ApiHadith[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const r = await api<{ data?: ApiHadith[]; next?: number | null; total?: number }>(`/collections/${COLL}/books/${encodeURIComponent(n)}/hadiths?limit=100&page=${page}`);
    rows.push(...(r.data ?? []));
    if (!r.data?.length || r.data.length < 100 || !r.next) break;
  }
  const now = Date.now();
  for (let i = 0; i < rows.length; i += 400) {
    const batch = db.batch();
    for (const h of rows.slice(i, i + 400)) {
      if (!h.hadithNumber) continue;
      const en = of(h.hadith, "en"), ar = of(h.hadith, "ar");
      const grades = [...(en?.grades ?? []), ...(ar?.grades ?? [])].map((g) => ({ by: clean(g.graded_by), grade: clean(g.grade) })).filter((g) => g.grade);
      batch.set(db.doc(`hadith_riyad/${docId(h.hadithNumber)}`), {
        n: h.hadithNumber, num: parseInt(h.hadithNumber, 10) || 0, book: n, chapter: h.chapterId ?? en?.chapterNumber ?? "",
        chapterEn: clean(en?.chapterTitle), chapterAr: clean(ar?.chapterTitle),
        en: clean(en?.body), ar: clean(ar?.body), grades, urn: String(en?.urn ?? ""), at: now,
      });
    }
    await batch.commit();
  }
  const meta = await getMeta(db);
  meta.books = meta.books.map((b) => (b.n === n ? { ...b, got: rows.length, at: now } : b));
  meta.total = meta.books.reduce((s, b) => s + (b.got ?? 0), 0);
  await db.doc("hadith_meta/riyad").set(meta);
  return rows.length;
}

/** Called by the daily job: refreshes one book a day once the copy is a month old. */
export async function refreshRiyadStep(db: Db): Promise<string> {
  if (!process.env.SUNNAH_API_KEY) return "no key";
  let meta = await getMeta(db);
  if (!meta.books.length) return "not imported yet";
  if (meta.next === 0 && Date.now() - meta.lastFull < MONTH) return "fresh";
  if (meta.next === 0) { meta = await loadBooks(db); meta.startedAt = Date.now(); }
  const b = meta.books[meta.next];
  if (b) await importBook(db, b.n);
  const after = await getMeta(db);
  after.next = meta.next + 1 >= meta.books.length ? 0 : meta.next + 1;
  if (after.next === 0) after.lastFull = Date.now();
  await db.doc("hadith_meta/riyad").set(after);
  return `refreshed book ${b?.n ?? "?"}`;
}

async function isAdmin(request: Request, a: NonNullable<Awaited<ReturnType<typeof admin>>>) {
  try {
    const uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid;
    return (await a.db.collection("admins").doc(uid).get()).exists;
  } catch { return false; }
}

/** /api/sunnah (admins only)
    GET              → where the copy stands
    GET ?n=12        → one hadith from our copy
    POST {action:"books"}            → fetch the list of books
    POST {action:"import", book:"1"} → copy one book
    POST {action:"done"}             → mark a full refresh finished */
export async function handleSunnah(request: Request): Promise<Response> {
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  if (!(await isAdmin(request, a))) return json({ error: "Admins only" }, 403);
  const { db } = a;
  try {
    if (request.method === "GET") {
      const n = new URL(request.url).searchParams.get("n");
      if (n) {
        const d = await db.doc(`hadith_riyad/${docId(n)}`).get();
        return d.exists ? json({ hadith: d.data() }) : json({ error: "Not found" }, 404);
      }
      return json({ meta: await getMeta(db), key: Boolean(process.env.SUNNAH_API_KEY) });
    }
    const body = (await request.json().catch(() => ({}))) as { action?: string; book?: string };
    if (body.action === "books") return json({ meta: await loadBooks(db) });
    if (body.action === "import" && body.book) return json({ got: await importBook(db, String(body.book)), meta: await getMeta(db) });
    if (body.action === "done") {
      const meta = await getMeta(db);
      meta.lastFull = Date.now(); meta.next = 0;
      await db.doc("hadith_meta/riyad").set(meta);
      return json({ meta });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Something went wrong" }, 502);
  }
}

/* Public reading of our copy for the Library (no key, no sunnah.com call).
   GET /api/riyad            → the books
   GET /api/riyad?book=1     → the hadith of one book, in order
   GET /api/riyad?n=12       → one hadith */
const bookOrder = (n: string) => (/^\d+$/.test(n) ? Number(n) : -1);
export async function handleRiyad(request: Request): Promise<Response> {
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  const cache = { "content-type": "application/json", "cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" };
  const p = new URL(request.url).searchParams;
  const pick = (d: Record<string, any>) => ({ n: d.n, num: d.num, book: d.book, chapterEn: d.chapterEn, chapterAr: d.chapterAr, en: d.en, ar: d.ar, grades: d.grades ?? [] });
  try {
    const n = p.get("n");
    if (n) {
      const d = await a.db.doc(`hadith_riyad/${docId(n)}`).get();
      return d.exists ? new Response(JSON.stringify({ hadith: pick(d.data()!) }), { headers: cache }) : json({ error: "Not found" }, 404);
    }
    const book = p.get("book");
    if (book) {
      const s = await a.db.collection("hadith_riyad").where("book", "==", book).get();
      const list = s.docs.map((d) => pick(d.data())).sort((x, y) => x.num - y.num || String(x.n).localeCompare(String(y.n)));
      return new Response(JSON.stringify({ hadith: list }), { headers: cache });
    }
    const meta = await getMeta(a.db);
    const books = [...meta.books].sort((x, y) => bookOrder(x.n) - bookOrder(y.n)).map(({ n: id, en, ar, got, count }) => ({ n: id, en, ar, count: got ?? count }));
    return new Response(JSON.stringify({ books, total: meta.total }), { headers: cache });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Something went wrong" }, 502);
  }
}
