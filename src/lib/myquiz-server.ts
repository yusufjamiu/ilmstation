import { admin } from "./money-server";

/** "My questions": turn a user's own document (pasted text, PDF or a photo of notes) into multiple-choice questions.
    Questions come only from what the document says. POST { text?, file?: { name, type, data(base64) }, count, lang } with the user's ID token. */
const LANGS: Record<string, string> = { en: "English", ar: "Arabic", fr: "French", ur: "Urdu", ha: "Hausa", id: "Indonesian", tl: "Filipino", yo: "Yoruba", ig: "Igbo", ms: "Malay", bn: "Bengali" };

const SYSTEM = (n: number, lang: string) => `You write quiz questions for IlmStation, an Islamic learning app, from a document the user gives you (class notes, a book chapter, a khutbah, a worksheet).
Rules:
- Use ONLY what the document says. Never add facts, verses, hadith, rulings or numbers that are not in it. If the document does not say it, do not ask it.
- Write up to ${n} multiple-choice questions that test understanding of the main points, not trivia like page numbers. Fewer is fine if the document is short.
- Each question has exactly 4 short options, one correct. Wrong options must be plausible (same kind of answer) but clearly wrong according to the document.
- Write the questions in the language the document is written in. If the document mixes languages, use ${lang}. Keep Qur'an and hadith text in Arabic exactly as written in the document.
- Be respectful: write "Prophet Muhammad ﷺ", "Allah", and use the honorifics the document uses.
- "why": one short sentence explaining the answer from the document. "src": a short quote (under 20 words) from the document that supports the answer.
- "title": a short title for the set (under 6 words) from the document's topic.
- If the document has no usable content (blank, unreadable, or not study material), return {"title":"","questions":[]}.
Reply with JSON only: {"title":"...","questions":[{"q":"...","options":["...","...","...","..."],"a":0,"why":"...","src":"..."}]}`;

type OutQ = { q: string; options: string[]; a: number; why?: string; src?: string };

export async function handleMyQuiz(request: Request): Promise<Response> {
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  const key = process.env.OPENAI_API_KEY; if (!key) return json({ error: "This isn't set up yet." }, 503);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a: any = await Promise.resolve((admin as any)());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fbAuth: any = typeof a.auth === "function" ? a.auth() : a.auth;
  try { await fbAuth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, "")); } catch { return json({ error: "Please log in again." }, 401); }

  const body = (await request.json().catch(() => ({}))) as { text?: string; file?: { name?: string; type?: string; data?: string }; count?: number; lang?: string };
  const n = Math.max(3, Math.min(20, Math.round(Number(body.count) || 10)));
  const lang = LANGS[String(body.lang ?? "en").slice(0, 2)] ?? "English";
  const text = String(body.text ?? "").trim().slice(0, 60_000);
  const f = body.file;
  if (!text && !f?.data) return json({ error: "Add a document or paste some text." }, 400);
  if (f?.data && f.data.length > 4_300_000) return json({ error: "That file is too big. Use one under 3 MB." }, 413);

  // the document: text, a PDF, or a picture of notes
  const parts: unknown[] = [];
  if (text) parts.push({ type: "text", text: `Document:\n"""\n${text}\n"""` });
  if (f?.data) {
    const type = String(f.type ?? "");
    if (type === "application/pdf") parts.push({ type: "file", file: { filename: String(f.name ?? "document.pdf").slice(0, 80), file_data: `data:application/pdf;base64,${f.data}` } });
    else if (/^image\/(png|jpe?g|webp|gif)$/.test(type)) parts.push({ type: "image_url", image_url: { url: `data:${type};base64,${f.data}` } });
    else return json({ error: "Use a PDF, a Word file, a photo, or paste the text." }, 400);
  }
  parts.push({ type: "text", text: `Write up to ${n} questions from this document.` });

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0.3, response_format: { type: "json_object" }, messages: [{ role: "system", content: SYSTEM(n, lang) }, { role: "user", content: parts }] }),
    });
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
    if (!r.ok) return json({ error: j.error?.message?.slice(0, 200) ?? "Couldn't read the document." }, 502);
    const got = JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as { title?: string; questions?: OutQ[] };
    // keep only well-formed questions: 4 different options, a valid answer
    const qs = (got.questions ?? []).map((q) => ({ q: String(q.q ?? "").trim(), options: (q.options ?? []).map((o) => String(o ?? "").trim()), a: Number(q.a), why: String(q.why ?? "").trim(), src: String(q.src ?? "").trim() }))
      .filter((q) => q.q && q.options.length === 4 && q.options.every(Boolean) && new Set(q.options).size === 4 && Number.isInteger(q.a) && q.a >= 0 && q.a < 4)
      .slice(0, n);
    if (!qs.length) return json({ error: "I couldn't find enough to ask about in that document. Try a clearer file or more text." }, 422);
    return json({ title: String(got.title ?? "").trim().slice(0, 60), questions: qs });
  } catch { return json({ error: "Couldn't make questions right now. Try again." }, 502); }
}
