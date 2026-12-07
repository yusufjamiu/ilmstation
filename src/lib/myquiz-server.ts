import { admin } from "./money-server";

/** "My questions": turn a user's own document (pasted text, PDF or a photo of notes) into multiple-choice questions.
    Questions come only from what the document says. POST { text?, file?: { name, type, data(base64) }, count, lang } with the user's ID token. */
const LANGS: Record<string, string> = { en: "English", ar: "Arabic", fr: "French", ur: "Urdu", ha: "Hausa", id: "Indonesian", tl: "Filipino", yo: "Yoruba", ig: "Igbo", ms: "Malay", bn: "Bengali" };

const SYSTEM = (n: number, lang: string) => `You write quiz questions for IlmStation, an Islamic learning app, from a document the user gives you (class notes, a book chapter, a khutbah, a worksheet).
Rules:
- Use ONLY what the document says. Never add facts, verses, hadith, rulings or numbers that are not in it. If the document does not say it, do not ask it.
- Write up to ${n} multiple-choice questions that test understanding of the main points, not trivia like page numbers. Fewer is fine if the document is short.
- If the document covers several topics or chapters, spread the questions across them fairly (not all from the start), and give each question a short "topic" (1–3 words, e.g. "Wudu", "Zakat", "Battle of Badr"), using the document's own headings where it has them. If it is all one topic, use that one topic for every question.
- If the user names a FOCUS (a chapter, pages, or a subject), ask only about that part of the document.
- Each question has exactly 4 short options, one correct. Wrong options must be plausible (same kind of answer) but clearly wrong according to the document.
- Write the questions in the language the document is written in. If the document mixes languages, use ${lang}. Keep Qur'an and hadith text in Arabic exactly as written in the document.
- Be respectful: write "Prophet Muhammad ﷺ", "Allah", and use the honorifics the document uses.
- "why": one short sentence explaining the answer from the document. "src": a short quote (under 20 words) from the document that supports the answer.
- "title": a short title for the set (under 6 words) from the document's topic.
- If the document has no usable content (blank, unreadable, or not study material), return {"title":"","questions":[]}.
Reply with JSON only: {"title":"...","questions":[{"q":"...","options":["...","...","...","..."],"a":0,"why":"...","src":"...","topic":"..."}]}`;

/** "Upload your questions": the document already has the questions and choices — copy them as they are, invent nothing. */
const EXTRACT = (lang: string) => `You read a document that ALREADY contains multiple-choice questions (a worksheet, an exam, a teacher's question list) and copy them out for IlmStation, an Islamic learning app.
Rules:
- Copy each question and its choices exactly as written (fix only obvious typing spacing). Do not write new questions, do not change wording, do not add or remove choices.
- Keep questions that have 2 to 6 choices. Skip anything that is not a multiple-choice question.
- "a" is the index of the correct choice ONLY if the document marks it (an answer key, a tick, bold, "Answer: b", etc.). If the document does not show the answer, set "a" to -1. Never guess.
- Keep Arabic text exactly. If the document gives an explanation, put it in "why" (short); otherwise leave "why" empty.
- "topic": the section heading the question sits under in the document (1–3 words), or "" if there are no sections.
- If the user names a FOCUS (a section, pages, or a subject), copy only the questions from that part.
- "title": a short title for the set from the document (under 6 words), in the document's language (or ${lang}).
Reply with JSON only: {"title":"...","questions":[{"q":"...","options":["...","..."],"a":0,"why":"","topic":""}]}`;

type OutQ = { q: string; options: string[]; a: number; why?: string; src?: string; topic?: string };
type InFile = { name?: string; type?: string; data?: string };

export async function handleMyQuiz(request: Request): Promise<Response> {
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  const key = process.env.OPENAI_API_KEY; if (!key) return json({ error: "This isn't set up yet." }, 503);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a: any = await Promise.resolve((admin as any)());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fbAuth: any = typeof a.auth === "function" ? a.auth() : a.auth;
  let uid = "";
  try { uid = (await fbAuth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""))).uid; } catch { return json({ error: "Please log in again." }, 401); }
  { // the daily free limit is counted here, on the server, so it can't be skipped
    const { useFeature } = await import("./premium-server");
    const u = await useFeature(a, uid, "myquiz");
    if (!u.ok) return json({ error: u.error, limit: true, premium: !!u.premium }, 429);
  }

  const body = (await request.json().catch(() => ({}))) as { text?: string; file?: InFile; files?: InFile[]; count?: number; lang?: string; mode?: string; focus?: string };
  const focus = String(body.focus ?? "").trim().slice(0, 200);
  const extract = body.mode === "extract";
  // how many questions: free up to 20, Premium up to 60
  let prem = false;
  try { const db = typeof a.db === "function" ? a.db() : a.db; const e = await db.doc(`entitlements/${uid}`).get(); prem = Math.max(Number(e.get("premiumUntil") ?? 0), Number(e.get("familyUntil") ?? 0)) > Date.now(); } catch { /* treat as free */ }
  const n = Math.max(3, Math.min(prem ? 60 : 20, Math.round(Number(body.count) || 10)));
  const lang = LANGS[String(body.lang ?? "en").slice(0, 2)] ?? "English";
  const text = String(body.text ?? "").trim().slice(0, 60_000);
  // one document, or several pictures (screenshots / photos of pages, in order)
  const files = [...(body.file?.data ? [body.file] : []), ...(Array.isArray(body.files) ? body.files : [])].filter((x) => x?.data).slice(0, 12);
  if (!text && !files.length) return json({ error: "Add a document or paste some text." }, 400);
  if (files.reduce((t, x) => t + String(x.data).length, 0) > 4_300_000) return json({ error: "That's too big. Use files under 3 MB in total." }, 413);

  // the document: text, a PDF, or a picture of notes
  const parts: unknown[] = [];
  if (text) parts.push({ type: "text", text: `Document:\n"""\n${text}\n"""` });
  if (files.length > 1) parts.push({ type: "text", text: `The document is ${files.length} pictures, in page order.` });
  for (const f of files) {
    const type = String(f.type ?? "");
    if (type === "application/pdf") parts.push({ type: "file", file: { filename: String(f.name ?? "document.pdf").slice(0, 80), file_data: `data:application/pdf;base64,${f.data}` } });
    else if (/^image\/(png|jpe?g|webp|gif)$/.test(type)) parts.push({ type: "image_url", image_url: { url: `data:${type};base64,${f.data}`, detail: "high" } });
    else return json({ error: "Use a PDF, a Word file, photos, or paste the text." }, 400);
  }
  // big sets are made in parts of up to 20 at the same time (one long answer would take too long), each from its own part of the document
  const K = extract ? 1 : Math.ceil(n / 20);
  const ask = async (k: number, m: number) => {
    const where = K > 1 ? ` This is part ${k + 1} of ${K}: take these questions only from the ${["first", "second", "third"][k]} ${K === 2 ? "half" : "third"} of the document (or of the FOCUS part), so the parts don't repeat each other.` : "";
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0.3, response_format: { type: "json_object" }, messages: [{ role: "system", content: extract ? EXTRACT(lang) : SYSTEM(m, lang) }, { role: "user", content: [...parts, { type: "text", text: (extract ? "Copy out the multiple-choice questions in this document." : `Write up to ${m} questions from this document.${where}`) + (focus ? ` FOCUS: ${focus}` : "") }] }] }),
    });
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
    if (!r.ok) throw new Error(j.error?.message?.slice(0, 200) ?? "Couldn't read the document.");
    return JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as { title?: string; questions?: OutQ[] };
  };

  try {
    const sizes = Array.from({ length: K }, (_, k) => Math.round(((k + 1) * n) / K) - Math.round((k * n) / K));
    const outs = await Promise.allSettled(sizes.map((m, k) => ask(k, m)));
    const ok = outs.flatMap((o) => (o.status === "fulfilled" ? [o.value] : []));
    if (!ok.length) { const e = outs.find((o) => o.status === "rejected") as PromiseRejectedResult | undefined; return json({ error: e?.reason instanceof Error ? e.reason.message : "Couldn't read the document." }, 502); }
    const seen = new Set<string>();
    const got = { title: ok.find((x) => x.title)?.title, questions: ok.flatMap((x) => x.questions ?? []).filter((q) => { const t = String(q.q ?? "").trim().toLowerCase(); if (seen.has(t)) return false; seen.add(t); return true; }) };
    // keep only well-formed questions: 4 different options, a valid answer
    const qs = (got.questions ?? []).map((q) => ({ q: String(q.q ?? "").trim(), options: (q.options ?? []).map((o) => String(o ?? "").trim()), a: Number(q.a), why: String(q.why ?? "").trim(), src: String(q.src ?? "").trim(), topic: String(q.topic ?? "").trim().slice(0, 40) }))
      .filter((q) => extract
        // copied questions: 2–6 choices; the answer may be unknown (-1) — the user ticks it before saving
        ? q.q && q.options.length >= 2 && q.options.length <= 6 && q.options.every(Boolean) && new Set(q.options).size === q.options.length && Number.isInteger(q.a) && q.a >= -1 && q.a < q.options.length
        : q.q && q.options.length === 4 && q.options.every(Boolean) && new Set(q.options).size === 4 && Number.isInteger(q.a) && q.a >= 0 && q.a < 4)
      .slice(0, extract ? 60 : n);
    if (!qs.length) return json({ error: extract ? "I couldn't find multiple-choice questions in that document. Check the file, or use “From a document” to make new ones." : "I couldn't find enough to ask about in that document. Try a clearer file or more text." }, 422);
    return json({ title: String(got.title ?? "").trim().slice(0, 60), questions: qs });
  } catch { return json({ error: "Couldn't make questions right now. Try again." }, 502); }
}

/* ---------- sharing a set by link ---------- */
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
type SharedQ = { q: string; options: string[]; a: number; why?: string; topic?: string };
export const cleanQs = (list: unknown): SharedQ[] => (Array.isArray(list) ? list : []).slice(0, 80).map((x) => {
  const q = x as SharedQ;
  return { q: String(q.q ?? "").slice(0, 600), options: (Array.isArray(q.options) ? q.options : []).slice(0, 6).map((o) => String(o ?? "").slice(0, 300)), a: Number(q.a), why: String(q.why ?? "").slice(0, 600), topic: String(q.topic ?? "").slice(0, 40) };
}).filter((q) => q.q && q.options.length >= 2 && q.options.every(Boolean) && Number.isInteger(q.a) && q.a >= 0 && q.a < q.options.length);

/** GET /api/quiz-set?c=CODE → a shared set (anyone with the link).
    POST { action: "share", set: { title, questions }, code? } → { code } (owner only; same code to update)
    POST { action: "unshare", code } → stops the link. */
export async function handleQuizSet(request: Request): Promise<Response> {
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a: any = await Promise.resolve((admin as any)());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = typeof a.db === "function" ? a.db() : a.db;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fbAuth: any = typeof a.auth === "function" ? a.auth() : a.auth;
  if (request.method === "GET") {
    const c = (new URL(request.url).searchParams.get("c") ?? "").toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) return json({ error: "That link isn't right." }, 400);
    const snap = await db.doc(`sharedSets/${c}`).get();
    if (!snap.exists) return json({ error: "This set isn't shared any more." }, 404);
    const d = snap.data();
    return json({ code: c, title: d.title, owner: d.ownerName ?? "", questions: d.questions ?? [], secs: typeof d.secs === "number" ? d.secs : undefined, noSave: !!d.noSave, updatedAt: d.updatedAt ?? 0 });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  let uid = "", name = "";
  try { const t = await fbAuth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, "")); uid = t.uid; name = String(t.name ?? ""); } catch { return json({ error: "Please log in again." }, 401); }
  const body = (await request.json().catch(() => ({}))) as { action?: string; code?: string; set?: { title?: string; questions?: unknown; secs?: number; noSave?: boolean } };
  const code = String(body.code ?? "").toUpperCase();
  if (body.action === "result") { // a student finished a shared set: keep their best and latest score for the teacher
    if (!/^[A-Z0-9]{6}$/.test(code)) return json({ ok: true });
    const sref = db.doc(`sharedSets/${code}`); if (!(await sref.get()).exists) return json({ ok: true });
    const r = body as { score?: number; total?: number };
    const total = Math.max(1, Math.min(100, Math.round(Number(r.total) || 1))), score = Math.max(0, Math.min(total, Math.round(Number(r.score) || 0)));
    if (!name) { try { name = String((await db.doc(`profiles/${uid}`).get()).get("name") ?? ""); } catch { /* ignore */ } }
    const rref = sref.collection("results").doc(uid); const old = (await rref.get()).data() ?? {};
    await rref.set({ name: name.slice(0, 60) || String(old.name ?? "Student"), score, total, best: Math.max(Number(old.best ?? 0), score), tries: Number(old.tries ?? 0) + 1, at: Date.now() });
    return json({ ok: true });
  }
  if (body.action === "results") { // the teacher's view
    const sref = db.doc(`sharedSets/${code}`); const snap = await sref.get();
    if (!snap.exists) return json({ rows: [] });
    if (snap.get("owner") !== uid) return json({ error: "Not your set." }, 403);
    const rows = (await sref.collection("results").orderBy("at", "desc").limit(200).get()).docs.map((d: { id: string; data: () => Record<string, unknown> }) => ({ uid: d.id, ...d.data() }));
    return json({ rows });
  }
  if (body.action === "unshare") {
    if (!/^[A-Z0-9]{6}$/.test(code)) return json({ ok: true });
    const ref = db.doc(`sharedSets/${code}`); const snap = await ref.get();
    if (snap.exists && snap.get("owner") !== uid) return json({ error: "Not your set." }, 403);
    if (snap.exists) await ref.delete();
    return json({ ok: true });
  }
  if (body.action === "share") {
    const title = String(body.set?.title ?? "").trim().slice(0, 80); const questions = cleanQs(body.set?.questions);
    if (!title || !questions.length) return json({ error: "The set needs a title and at least one question." }, 400);
    if (!name) { try { name = String((await db.doc(`profiles/${uid}`).get()).get("name") ?? ""); } catch { /* ignore */ } }
    let ref = /^[A-Z0-9]{6}$/.test(code) ? db.doc(`sharedSets/${code}`) : null;
    if (ref) { const snap = await ref.get(); if (snap.exists && snap.get("owner") !== uid) ref = null; } // someone else's code: make a new one
    if (!ref) { for (let i = 0; i < 5; i++) { const c = newCode(); const r = db.doc(`sharedSets/${c}`); if (!(await r.get()).exists) { ref = r; break; } } }
    if (!ref) return json({ error: "Couldn't make a link. Try again." }, 500);
    const secs = Number(body.set?.secs); // the maker's time per question (missing: students choose)
    await ref.set({ owner: uid, ownerName: name.slice(0, 60), title, questions, secs: Number.isFinite(secs) && secs >= 0 && secs <= 600 ? Math.round(secs) : null, noSave: !!body.set?.noSave, updatedAt: Date.now() }, { merge: true });
    return json({ code: ref.id });
  }
  return json({ error: "Unknown action" }, 400);
}

/* ---------- the daily challenge: one set for everyone each day ---------- */
const lagosToday = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
/** GET /api/daily → today's set (or {questions: []} if nobody has made it yet).
    POST { questions } → the first player of the day saves the set they made; everyone after gets that one. */
export async function handleDaily(request: Request): Promise<Response> {
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a: any = await Promise.resolve((admin as any)());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = typeof a.db === "function" ? a.db() : a.db;
  const day = lagosToday(); const ref = db.doc(`dailyChallenge/${day}`);
  if (request.method === "GET") {
    if (new URL(request.url).searchParams.get("board")) { // today's top scores (more right answers first, then faster)
      const rows = (await ref.collection("scores").orderBy("rank", "desc").limit(50).get()).docs.map((d: { id: string; data: () => Record<string, unknown> }) => ({ uid: d.id, ...d.data() }));
      return json({ day, rows: rows.map((r: Record<string, unknown>) => ({ uid: r.uid, name: r.name, score: r.score, total: r.total, ms: r.ms })) });
    }
    const snap = await ref.get(); return json({ day, questions: snap.exists ? snap.get("questions") ?? [] : [] });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fbAuth: any = typeof a.auth === "function" ? a.auth() : a.auth;
  let uidOf = "";
  try { uidOf = (await fbAuth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""))).uid; } catch { return json({ error: "Please log in again." }, 401); }
  const body = (await request.json().catch(() => ({}))) as { questions?: unknown; score?: number; total?: number; ms?: number; name?: string };
  if (typeof body.score === "number") { // a finished challenge: first try of the day counts for the board
    const total = Math.max(1, Math.min(20, Math.round(Number(body.total) || 10))), score = Math.max(0, Math.min(total, Math.round(body.score))), ms = Math.max(0, Math.min(3_600_000, Math.round(Number(body.ms) || 0)));
    const sref = ref.collection("scores").doc(uidOf);
    if (!(await sref.get()).exists) await sref.set({ name: String(body.name ?? "").trim().slice(0, 40) || "Learner", score, total, ms, rank: score * 10_000_000 - Math.min(ms, 9_999_999), at: Date.now() });
    return json({ ok: true });
  }
  const qs = cleanQs(body.questions).slice(0, 10).map((q) => ({ ...q, topic: q.topic || "" }));
  if (qs.length < 5) return json({ error: "Not enough questions." }, 400);
  const out = await db.runTransaction(async (tx: { get: (r: unknown) => Promise<{ exists: boolean; get: (k: string) => unknown }>; set: (r: unknown, v: unknown) => void }) => {
    const snap = await tx.get(ref);
    if (snap.exists) return snap.get("questions"); // someone was first: theirs stands
    tx.set(ref, { questions: qs, at: Date.now() }); return qs;
  });
  return json({ day, questions: out });
}
