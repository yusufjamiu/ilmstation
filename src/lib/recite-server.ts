/* Verse timings for quiz reciters, so one verse can be played (and its words lit up) from a full-surah recording.
   GET /api/recite?r=<reciter key>&s=<surah>  →  { url, verses: { [ayah]: { from, to, words?: [word, start, end][] } } }  (ms)
   Sources: Quran.com (QDC: word timings), mp3quran.net (verse timings) and islamic.network (one file per verse).
   Word timings we make ourselves (POST /api/recite-align, admins, ElevenLabs forced alignment) are kept in
   Firestore reciteWords/{reciter}_{surah} and added here. */
import { admin } from "./money-server";
import { surahList } from "../components/quran-data";

const QDC: Record<string, number> = { alafasy: 7, sudais: 3, husary: 6, minshawi: 9, abdulbasit: 2, dosari: 97, shuraim: 10, shatri: 4 };
const MP3Q: Record<string, number> = { raad: 221, juhani: 62, alijaber: 76, hudhaify: 74, jalil: 20, ghamdi: 30, baleela: 217 };
const CDN: Record<string, [string, number]> = { maher: ["ar.mahermuaiqly", 128], ayyub: ["ar.muhammadayyoub", 128] };
/** Whole-surah files with no verse times at all: the verse times come from the word times we make (Admin → Quiz reciters). */
const FULL: Record<string, string> = { qarafi: "https://cdn.mp3quran.net/audio/abdullah-qarafi/r1/", dibirov: "https://cdn.mp3quran.net/audio/muhammad-dibirov/r1/" };
/** Reciters who recorded only some surahs (others: a backup reads). */
const ONLY: Record<string, number[]> = { dibirov: [2, 12, 13, 17, 18, 19, 20, 24, 26, 27, 31, 32, 36, 37, 41, 44, 53, 55, 56, 67, 70, 72, 76, 79] };
const LETTER = /[\u0621-\u064A\u0671-\u06D3]/;

type Verses = Record<number, { from: number; to: number; words?: number[][]; url?: string }>;
const mem = new Map<string, Promise<{ url: string; verses: Verses }>>();
let folders: Promise<Record<number, string>> | null = null;

// short CDN cache: new word timings show up within the hour
const json = (status: number, body: object, cache = false) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": cache ? "public, max-age=3600, s-maxage=3600" : "no-store" } });

/** Word timings made with ElevenLabs, if any: { ayah: [[word, start, end], …] } */
async function storedWords(r: string, s: number): Promise<Record<number, number[][]>> {
  const a = await admin(); if (!a) return {};
  const d = (await a.db.doc(`reciteWords/${r}_${s}`).get()).data() ?? {};
  const out: Record<number, number[][]> = {};
  for (const [k, v] of Object.entries(d)) if (/^a\d+$/.test(k) && typeof v === "string") { try { out[Number(k.slice(1))] = JSON.parse(v); } catch { /* skip */ } }
  return out;
}

/** mp3quran reciter id → folder of its surah files. */
function mp3qFolders() {
  if (!folders) {
    folders = fetch("https://www.mp3quran.net/api/v3/ayat_timing/reads").then((r) => r.json()).then((j: unknown) => {
      const list = (Array.isArray(j) ? j : ((j as { reads?: unknown[] }).reads ?? [])) as Record<string, unknown>[];
      const out: Record<number, string> = {};
      for (const x of list) {
        const url = Object.values(x).find((v) => typeof v === "string" && /^https?:\/\//.test(v)) as string | undefined;
        if (x.id && url) out[Number(x.id)] = url.endsWith("/") ? url : `${url}/`;
      }
      return out;
    });
    folders.catch(() => { folders = null; });
  }
  return folders;
}

async function build(r: string, s: number): Promise<{ url: string; verses: Verses }> {
  const base = await source(r, s);
  if (!QDC[r]) {
    const w = await storedWords(r, s).catch(() => ({} as Record<number, number[][]>));
    if (FULL[r]) { // verse = from just before its first word to just after its last word (never into the next verse)
      const ns = Object.keys(w).map(Number).sort((a, b) => a - b);
      ns.forEach((n, i) => { const list = w[n]!; if (!list.length) return; const next = w[ns[i + 1]!]?.[0]?.[1];
        base.verses[n] = { from: Math.max(0, list[0]![1]! - 150), to: next !== undefined ? Math.min(list.at(-1)![2]! + 400, next - 50) : list.at(-1)![2]! + 600, words: list }; });
    } else for (const [n, list] of Object.entries(w)) if (base.verses[+n]) base.verses[+n]!.words = list;
  }
  return base;
}

async function source(r: string, s: number): Promise<{ url: string; verses: Verses }> {
  const verses: Verses = {};
  if (CDN[r]) {
    const [id, kb] = CDN[r]; const m = surahList.find((x) => x.n === s)!;
    for (let n = 1; n <= m.ayahs; n++) verses[n] = { from: 0, to: 0, url: `https://cdn.islamic.network/quran/audio/${kb}/${id}/${m.start + n - 1}.mp3` };
    return { url: "", verses };
  }
  if (ONLY[r] && !ONLY[r].includes(s)) throw new Error("not recorded");
  if (FULL[r]) return { url: `${FULL[r]}${String(s).padStart(3, "0")}.mp3`, verses };
  if (QDC[r]) {
    const j = (await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${QDC[r]}/audio_files?chapter=${s}&segments=true`).then((x) => x.json())) as {
      audio_files?: { audio_url: string; verse_timings?: { verse_key: string; timestamp_from: number; timestamp_to: number; segments?: number[][] }[] }[];
    };
    const f = j.audio_files?.[0];
    if (!f?.audio_url) throw new Error("no audio");
    for (const v of f.verse_timings ?? []) {
      const ayah = Number(v.verse_key.split(":")[1]);
      verses[ayah] = { from: v.timestamp_from, to: v.timestamp_to, words: (v.segments ?? []).filter((x) => x.length >= 3).map((x) => [x[0]!, x[1]!, x[2]!]) };
    }
    return { url: f.audio_url.replace(/([^:])\/\//g, "$1/"), verses };
  }
  const id = MP3Q[r]!;
  const [dir, t] = await Promise.all([
    mp3qFolders().then((m) => m[id]),
    fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${s}&read=${id}`).then((x) => x.json()) as Promise<{ ayah: number; start_time: number; end_time: number }[]>,
  ]);
  if (!dir || !Array.isArray(t)) throw new Error("no audio");
  for (const v of t) if (v.ayah > 0) verses[v.ayah] = { from: v.start_time, to: v.end_time };
  return { url: `${dir}${String(s).padStart(3, "0")}.mp3`, verses };
}

export async function handleRecite(request: Request): Promise<Response> {
  const u = new URL(request.url);
  const r = u.searchParams.get("r") ?? "";
  const s = Number(u.searchParams.get("s"));
  if ((!QDC[r] && !MP3Q[r] && !CDN[r] && !FULL[r]) || !Number.isInteger(s) || s < 1 || s > 114) return json(400, { error: "bad-request" });
  const key = `${r}:${s}`;
  if (!mem.has(key)) { const p = build(r, s); p.catch(() => mem.delete(key)); mem.set(key, p); }
  try { return json(200, await mem.get(key)!, true); } catch { return json(502, { error: "source-failed" }); }
}

/* ---------------- Making word timings (admins) ---------------- */
const BASMALAH = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ", "ٱلرَّحِيمِ"];
async function surahWords(s: number): Promise<string[][]> {
  const j = (await fetch(`https://api.alquran.cloud/v1/surah/${s}/quran-uthmani`).then((x) => x.json())) as { data: { ayahs: { numberInSurah: number; text: string }[] } };
  return j.data.ayahs.map((a) => {
    let w = a.text.replace(/^\uFEFF/, "").trim().split(/\s+/);
    if (a.numberInSurah === 1 && s !== 1 && s !== 9 && w[0]?.startsWith("بِسْمِ")) w = w.slice(4);
    return w.filter((x) => LETTER.test(x));
  });
}
async function align(audio: ArrayBuffer, text: string, key: string) {
  const fd = new FormData();
  fd.append("file", new Blob([audio], { type: "audio/mpeg" }), "recitation.mp3");
  fd.append("text", text);
  const r = await fetch("https://api.elevenlabs.io/v1/forced-alignment", { method: "POST", headers: { "xi-api-key": key }, body: fd });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const j = (await r.json()) as { words?: { text: string; start: number; end: number }[] };
  return (j.words ?? []).filter((w) => LETTER.test(w.text));
}
const ms = (sec: number) => Math.round(sec * 1000);

/** POST /api/recite-align { r, s, from?, to? } — makes word timings for one surah (or a few verses of it). */
export async function handleReciteAlign(request: Request): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "method" });
  const a = await admin(); if (!a) return json(500, { error: "server-not-set-up" });
  try {
    const uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid;
    if (!(await a.db.doc(`admins/${uid}`).get()).exists) return json(403, { error: "admins-only" });
  } catch { return json(401, { error: "signed-out" }); }
  const key = process.env.ELEVENLABS_API_KEY; if (!key) return json(503, { error: "ElevenLabs key not set" });
  const body = (await request.json().catch(() => ({}))) as { r?: string; s?: number; from?: number; to?: number };
  const r = String(body.r ?? ""), s = Number(body.s);
  if ((!MP3Q[r] && !CDN[r] && !FULL[r]) || !Number.isInteger(s) || s < 1 || s > 114) return json(400, { error: "bad-request" });

  try {
    const words = await surahWords(s);
    const out: Record<string, string> = {};
    let inWindow = 0, total = 0;
    if (CDN[r]) {
      // one short file per verse: align each verse on its own (a few at a time, so it fits in a minute)
      const src = await source(r, s);
      const from = Math.max(1, Number(body.from) || 1), to = Math.min(words.length, Number(body.to) || from + 9);
      for (let n = from; n <= to; n++) {
        const audio = await fetch(src.verses[n]!.url!).then((x) => x.arrayBuffer());
        const got = await align(audio, words[n - 1]!.join(" "), key);
        if (got.length !== words[n - 1]!.length) throw new Error(`Ayah ${n}: ${got.length} words heard, ${words[n - 1]!.length} expected`);
        out[`a${n}`] = JSON.stringify(got.map((w, i) => [i + 1, ms(w.start), ms(w.end)]));
        total += got.length; inWindow += got.length;
      }
      await a.db.doc(`reciteWords/${r}_${s}`).set({ ...out, at: Date.now() }, { merge: true });
      mem.delete(`${r}:${s}`);
      return json(200, { ok: true, verses: to - from + 1, next: to < words.length ? to + 1 : null, match: 100 });
    }
    // one file for the whole surah
    const src = await source(r, s);
    const audio = await fetch(src.url).then((x) => x.arrayBuffer());
    if (audio.byteLength > 150 * 1024 * 1024) return json(413, { error: "Surah file too big for now" });
    const lead = s !== 1 && s !== 9 ? BASMALAH : [];
    const got = await align(audio, [...lead, ...words.flat()].join(" "), key);
    if (got.length !== lead.length + words.flat().length) throw new Error(`${got.length} words heard, ${lead.length + words.flat().length} expected`);
    let k = lead.length;
    words.forEach((list, i) => {
      const n = i + 1; const v = src.verses[n];
      const seg = list.map((_, j) => { const w = got[k++]!; if (v && w.start * 1000 >= v.from - 700 && w.start * 1000 <= v.to + 700) inWindow++; total++; return [j + 1, ms(w.start), ms(w.end)]; });
      out[`a${n}`] = JSON.stringify(seg);
    });
    const match = FULL[r] ? 100 : Math.round((inWindow / Math.max(1, total)) * 100); // no verse times to check against: the word count must match exactly (checked above)
    // mp3quran's verse times are a check: if most words land outside their verse, the alignment went wrong
    if (match < 85) return json(422, { error: `Only ${match}% of words matched their verse. Not saved.`, match });
    await a.db.doc(`reciteWords/${r}_${s}`).set({ ...out, at: Date.now() }, { merge: true });
    mem.delete(`${r}:${s}`);
    return json(200, { ok: true, verses: words.length, next: null, match });
  } catch (e) {
    return json(502, { error: e instanceof Error ? e.message : "failed" });
  }
}

/* ---------------- Admin's own recording, for reels ---------------- */
/** POST /api/recite-align-upload { url, s, from, to, bismillah? } — word times for a recording the admin uploaded
    (Firebase Storage), covering surah s verses from–to. Returns { verses: { [ayah]: [[word, start, end], …] } } (ms). */
export async function handleUploadAlign(request: Request): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "method" });
  const a = await admin(); if (!a) return json(500, { error: "server-not-set-up" });
  try {
    const uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid;
    if (!(await a.db.doc(`admins/${uid}`).get()).exists) return json(403, { error: "admins-only" });
  } catch { return json(401, { error: "signed-out" }); }
  const key = process.env.ELEVENLABS_API_KEY; if (!key) return json(503, { error: "ElevenLabs key not set" });
  const body = (await request.json().catch(() => ({}))) as { url?: string; s?: number; from?: number; to?: number; bismillah?: boolean; fromWord?: number; toWord?: number };
  const s = Number(body.s), from = Number(body.from), to = Number(body.to);
  let u: URL; try { u = new URL(String(body.url)); } catch { return json(400, { error: "bad-url" }); }
  if (u.protocol !== "https:" || !(u.hostname === "firebasestorage.googleapis.com" || u.hostname.endsWith(".firebasestorage.app"))) return json(400, { error: "bad-url" });
  if (!Number.isInteger(s) || s < 1 || s > 114 || !(from >= 1) || !(to >= from)) return json(400, { error: "bad-request" });
  try {
    const all = await surahWords(s);
    if (to > all.length) return json(400, { error: "bad-range" });
    const audio = await fetch(u).then((x) => { if (!x.ok) throw new Error("Couldn't read the recording"); return x.arrayBuffer(); });
    if (audio.byteLength > 150 * 1024 * 1024) return json(413, { error: "Recording too big (150 MB max)" });
    const lead = body.bismillah ? BASMALAH : [];
    // a recording may start or stop inside a verse: fromWord / toWord (0-based, inclusive) cut the first / last verse
    const fw = Math.max(0, Number(body.fromWord) || 0), tw = body.toWord === undefined || body.toWord === null ? Infinity : Number(body.toWord);
    const list = all.slice(from - 1, to).map((ws, i, arr) => { const a0 = i === 0 ? Math.min(fw, ws.length - 1) : 0; const b0 = i === arr.length - 1 && Number.isFinite(tw) ? Math.min(ws.length, tw + 1) : ws.length; return { a0, ws: ws.slice(a0, Math.max(a0 + 1, b0)) }; });
    const flat = list.flatMap((x) => x.ws);
    const lead2 = fw > 0 ? [] : lead;
    const got = await align(audio, [...lead2, ...flat].join(" "), key);
    if (got.length !== lead2.length + flat.length) throw new Error(`${got.length} words heard, ${lead2.length + flat.length} expected`);
    let k = lead2.length; const verses: Record<number, number[][]> = {};
    list.forEach((x, i) => { verses[from + i] = x.ws.map((_, j) => { const w = got[k++]!; return [x.a0 + j + 1, ms(w.start), ms(w.end)]; }); });
    return json(200, { verses });
  } catch (e) {
    return json(502, { error: e instanceof Error ? e.message : "failed" });
  }
}

/* ---------- Which verses are in a recording? (speech-to-text, then find it in the Qur'an) ---------- */
const norm = (w: string) => w.normalize("NFC").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
  .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647").replace(/\u0624/g, "\u0648").replace(/\u0626/g, "\u064A").replace(/[^\u0621-\u064A]/g, "");
type QW = { s: number; a: number; i: number; n: number }; // surah, ayah, word index, words in that ayah
let QURAN: { w: string[]; at: QW[] } | null = null;
async function quranFlat() {
  if (QURAN) return QURAN;
  const j = (await fetch("https://api.alquran.cloud/v1/quran/quran-simple-clean").then((x) => x.json())) as { data: { surahs: { number: number; ayahs: { numberInSurah: number; text: string }[] }[] } };
  const w: string[] = [], at: QW[] = [];
  for (const su of j.data.surahs) for (const a of su.ayahs) {
    let t = a.text.replace(/^\uFEFF/, "").trim().split(/\s+/).map(norm).filter(Boolean);
    if (a.numberInSurah === 1 && su.number !== 1 && su.number !== 9 && t[0] === "بسم" && t[1] === "الله") t = t.slice(4);
    t.forEach((x, i) => { w.push(x); at.push({ s: su.number, a: a.numberInSurah, i, n: t.length }); });
  }
  return (QURAN = { w, at });
}
async function transcribe(audio: ArrayBuffer, key: string): Promise<string[]> {
  for (const model of ["scribe_v1", "scribe_v2"]) {
    const fd = new FormData();
    fd.append("file", new Blob([audio], { type: "audio/mpeg" }), "recitation.mp3"); fd.append("model_id", model); fd.append("language_code", "ara");
    const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: fd });
    if (r.ok) { const j = (await r.json()) as { text?: string }; return (j.text ?? "").split(/\s+/).map(norm).filter(Boolean); }
    if (model === "scribe_v2") throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 160)}`);
  }
  return [];
}
/** POST /api/recite-detect { url } → { s, from, to, bismillah, startsMid, endsMid } — which surah and verses a recording holds. */
export async function handleReciteDetect(request: Request): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "method" });
  const a = await admin(); if (!a) return json(500, { error: "server-not-set-up" });
  try {
    const uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid;
    if (!(await a.db.doc(`admins/${uid}`).get()).exists) return json(403, { error: "admins-only" });
  } catch { return json(401, { error: "signed-out" }); }
  const key = process.env.ELEVENLABS_API_KEY; if (!key) return json(503, { error: "ElevenLabs key not set" });
  const body = (await request.json().catch(() => ({}))) as { url?: string };
  let u: URL; try { u = new URL(String(body.url)); } catch { return json(400, { error: "bad-url" }); }
  if (u.protocol !== "https:" || !(u.hostname === "firebasestorage.googleapis.com" || u.hostname.endsWith(".firebasestorage.app"))) return json(400, { error: "bad-url" });
  try {
    const [audio, q] = await Promise.all([fetch(u).then((x) => { if (!x.ok) throw new Error("Couldn't read the recording"); return x.arrayBuffer(); }), quranFlat()]);
    let t = await transcribe(audio, key);
    if (t.length < 3) return json(422, { error: "Couldn’t hear enough words in the recording." });
    // isti'adha / basmalah at the start are not part of the verses
    if (t[0]?.startsWith("اعوذ")) { const k = t.findIndex((x, i) => i < 8 && x.endsWith("رجيم")); if (k >= 0) t = t.slice(k + 1); }
    let bismillah = false;
    if (t[0] === "بسم" && t[1] === "الله") { bismillah = true; t = t.slice(4); }
    // every 3 words heard vote for where they are in the Qur'an (position − place in the recording)
    const tri = new Map<string, number[]>();
    for (let i = 0; i + 2 < q.w.length; i++) { const k = `${q.w[i]} ${q.w[i + 1]} ${q.w[i + 2]}`; const l = tri.get(k); if (l) { if (l.length < 60) l.push(i); } else tri.set(k, [i]); }
    const votes = new Map<number, number>(); const hits: [number, number][] = [];
    for (let i = 0; i + 2 < t.length; i++) for (const p of tri.get(`${t[i]} ${t[i + 1]} ${t[i + 2]}`) ?? []) { votes.set(p - i, (votes.get(p - i) ?? 0) + 1); hits.push([i, p]); }
    let best = 0, bestV = 0;
    for (const [off, v] of votes) { let sum = 0; for (let d = -12; d <= 12; d++) sum += votes.get(off + d) ?? 0; if (sum > bestV) { bestV = sum; best = off; } }
    if (bestV < 2) return json(422, { error: "Couldn’t find these words in the Qur’an. Is the recording clear?" });
    const mine = hits.filter(([i, p]) => Math.abs(p - i - best) <= 12).map(([, p]) => p);
    const lo = Math.min(...mine), hi = Math.max(...mine) + 2;
    const A = q.at[lo]!, B = q.at[Math.min(hi, q.at.length - 1)]!;
    const to = B.s === A.s ? B.a : A.a; // a recording that runs into the next surah: up to this surah's last verse heard
    // the exact first and last word, in the Qur'an text the reels use (Uthmani): the same voting, inside this surah only
    let fine: { from: number; fromWord: number; to: number; toWord: number } | null = null;
    try {
      const uth = await surahWords(A.s); const fw: { a: number; i: number; w: string }[] = [];
      uth.forEach((ws, ai) => ws.forEach((w, i) => fw.push({ a: ai + 1, i, w: norm(w) })));
      const tri2 = new Map<string, number[]>();
      for (let i = 0; i + 2 < fw.length; i++) { const k = `${fw[i]!.w} ${fw[i + 1]!.w} ${fw[i + 2]!.w}`; (tri2.get(k) ?? tri2.set(k, []).get(k)!).push(i); }
      const v2 = new Map<number, number>(); const h2: [number, number][] = [];
      for (let i = 0; i + 2 < t.length; i++) for (const p of tri2.get(`${t[i]} ${t[i + 1]} ${t[i + 2]}`) ?? []) { v2.set(p - i, (v2.get(p - i) ?? 0) + 1); h2.push([i, p]); }
      let b2 = 0, bv2 = 0; for (const [off] of v2) { let sum = 0; for (let d = -12; d <= 12; d++) sum += v2.get(off + d) ?? 0; if (sum > bv2) { bv2 = sum; b2 = off; } }
      if (bv2 >= 2) {
        const ps = h2.filter(([i, p]) => Math.abs(p - i - b2) <= 12);
        // stretch to the words heard before the first / after the last matched group (same offset)
        // from the earliest / latest group heard, count the words heard before / after it
        const e = ps.reduce((m, x) => (x[0] < m[0] ? x : m)), l = ps.reduce((m, x) => (x[0] > m[0] ? x : m));
        const lo2 = Math.max(0, e[1] - e[0]), hi2 = Math.min(fw.length - 1, l[1] + 2 + (t.length - 1 - (l[0] + 2)));
        const F = fw[lo2]!, L = fw[hi2]!;
        // close to a verse edge (1–2 words): treat it as the whole verse
        const fromWord = F.i <= 1 ? 0 : F.i; const lastLen = uth[L.a - 1]!.length; const toWord = L.i >= lastLen - 2 ? lastLen - 1 : L.i;
        fine = { from: F.a, fromWord, to: L.a, toWord };
      }
    } catch { /* keep the verse-level answer */ }
    if (fine) return json(200, { s: A.s, from: fine.from, to: fine.to, fromWord: fine.fromWord, toWord: fine.toWord, bismillah: bismillah && fine.fromWord === 0, startsMid: fine.fromWord > 0, endsMid: fine.toWord < (await surahWords(A.s))[fine.to - 1]!.length - 1, heard: bestV });
    return json(200, { s: A.s, from: A.a, to, bismillah, startsMid: A.i > 1, endsMid: B.s === A.s && B.i < B.n - 2, heard: bestV });
  } catch (e) {
    return json(502, { error: e instanceof Error ? e.message : "failed" });
  }
}
