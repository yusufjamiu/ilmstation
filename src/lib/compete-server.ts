import { admin } from "./money-server";
import { cleanQs, newCode } from "./myquiz-server";

/** Competitions from My questions. A host picks a set, a start and an end; players take it once (or best of tries)
    from the link, and a leaderboard ranks score, then time.
    GET  /api/compete?c=CODE            → details, status, leaderboard (questions only once it has started)
    POST /api/compete {action:"create"|"submit"|"mine"|"end"|"delete", ...} with the user's ID token */
type Entry = { name: string; fullName?: string; score: number; total: number; ms: number; at: number; tries: number }; // fullName: only the host sees it
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const okCode = (c: string) => /^[A-Z0-9]{6}$/.test(c);
const DAY = 86_400_000;
// the host's invite bonus: points per friend who joins and plays, and the most bonus points anyone can get
// the prize the host announces (IlmStation doesn't hold or pay it)
const CURS = ["NGN", "USD", "GBP", "EUR", "SAR", "AED", "QAR", "KWD", "GHS", "KES", "ZAR", "CAD", "PKR", "INR", "MYR", "IDR"];
const prizeOf = (v: unknown) => { const o = v as { amount?: number; cur?: string; note?: string } | null; if (!o) return null; const amount = Math.round(Number(o.amount)); const cur = String(o.cur ?? ""); const note = String(o.note ?? "").trim().slice(0, 80);
  return amount > 0 && amount < 1e10 && CURS.includes(cur) ? { amount, cur, ...(note ? { note } : {}) } : null; };
const inviteOf = (v: unknown): Invite => { const o = v as { per?: number; max?: number } | null; if (!o) return null; const per = Math.round(Number(o.per)); const max = Math.round(Number(o.max)); return per >= 1 && per <= 3 && max >= 1 && max <= 10 ? { per, max } : null; };

type Invite = { per: number; max: number } | null;
/** Everyone ranked: quiz score plus any invite bonus (capped by the host), then fastest time. */
async function board(db: FirebaseFirestore.Firestore, code: string, invite: Invite = null) {
  const [s, r] = await Promise.all([db.collection(`competitions/${code}/entries`).get(), invite ? db.collection(`competitions/${code}/refs`).get() : Promise.resolve(null)]);
  const refs: Record<string, number> = {}; r?.docs.forEach((d) => { refs[d.id] = ((d.get("uids") as string[] | undefined) ?? []).length; });
  return s.docs.map((d) => { const e = d.data() as Entry; const invites = refs[d.id] ?? 0; const bonus = invite ? Math.min(invite.max, invites * invite.per) : 0; return { uid: d.id, ...e, invites, bonus }; })
    .sort((a, b) => b.score + b.bonus - (a.score + a.bonus) || a.ms - b.ms || a.at - b.at);
}

export async function handleCompete(request: Request): Promise<Response> {
  const a = await admin(); if (!a) return json({ error: "Not available right now." }, 503);
  const db = a.db;

  if (request.method === "GET") {
    const u = new URL(request.url); const code = (u.searchParams.get("c") ?? "").toUpperCase();
    if (!okCode(code)) return json({ error: "That link isn't right." }, 400);
    const snap = await db.doc(`competitions/${code}`).get();
    if (!snap.exists) return json({ error: "This competition doesn't exist any more." }, 404);
    const c = snap.data()!; const now = Date.now();
    const status = now < c.startAt ? "soon" : now >= c.endAt ? "ended" : "live";
    // with "show real names" on, everyone sees the name people signed up with (players are told before they play)
    const rows = (await board(db, code, c.invite ?? null)).slice(0, 100).map(({ uid, name, fullName, score, total, ms, bonus }) => ({ uid, name: c.realNames && fullName ? fullName : name, user: c.realNames ? name : undefined, score, total, ms, bonus }));
    return json({ code, owner: c.owner, title: c.title, host: c.ownerName ?? "", count: (c.questions ?? []).length, secs: c.secs ?? 0, oneTry: !!c.oneTry, realNames: !!c.realNames, invite: c.invite ?? null, prize: c.prize ?? null, startAt: c.startAt, endAt: c.endAt, status, players: rows.length, rows,
      questions: status === "soon" ? [] : c.questions ?? [] });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  let uid = "", tokenName = "";
  try { const t = await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, "")); uid = t.uid; tokenName = String(t.name ?? ""); } catch { return json({ error: "Please log in first." }, 401); }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code ?? "").toUpperCase();
  const fullName = async () => { try { return String((await db.doc(`profiles/${uid}`).get()).get("name") ?? tokenName ?? "").slice(0, 80); } catch { return tokenName.slice(0, 80); } };
  const myName = async () => { try { const p = await db.doc(`profiles/${uid}`).get(); const un = String(p.get("username") ?? ""); return (un ? `@${un}` : String(p.get("name") ?? tokenName ?? "Player")).slice(0, 40); } catch { return (tokenName || "Player").slice(0, 40); } };

  if (body.action === "create") {
    const set = (body.set ?? {}) as { title?: string; questions?: unknown; secs?: number };
    const title = String(set.title ?? "").trim().slice(0, 80); const questions = cleanQs(set.questions);
    if (!title || questions.length < 3) return json({ error: "The set needs a title and at least 3 questions." }, 400);
    const now = Date.now();
    const startAt = Math.max(now - 60_000, Number(body.startAt) || now);
    const endAt = Number(body.endAt) || startAt + 2 * DAY;
    if (endAt <= startAt + 5 * 60_000) return json({ error: "The end must be at least 5 minutes after the start." }, 400);
    if (endAt > startAt + 31 * DAY) return json({ error: "A competition can run for up to 31 days." }, 400);
    const mine = await db.collection("competitions").where("owner", "==", uid).get();
    if (mine.docs.filter((d) => Number(d.get("endAt")) > now).length >= 10) return json({ error: "You have 10 competitions running already." }, 400);
    { // free: 1 competition a day (set in Admin → Premium); Premium: unlimited
      const { useFeature } = await import("./premium-server");
      const u = await useFeature(a, uid, "compete");
      if (!u.ok) return json({ error: u.premium ? `${u.error} Try again tomorrow.` : `${u.error} Go Premium to host more.`, limit: true }, 429);
    }
    const secs = Number(set.secs);
    for (let i = 0; i < 5; i++) {
      const c = newCode(); const ref = db.doc(`competitions/${c}`);
      if ((await ref.get()).exists) continue;
      await ref.set({ owner: uid, ownerName: (await fullName()) || (await myName()), title, questions, secs: Number.isFinite(secs) && secs >= 5 && secs <= 600 ? Math.round(secs) : 20, oneTry: body.oneTry !== false, realNames: body.realNames === true, invite: inviteOf(body.invite), prize: prizeOf(body.prize), startAt, endAt, createdAt: now });
      return json({ code: c });
    }
    return json({ error: "Couldn't make a code. Try again." }, 500);
  }

  if (body.action === "mine") {
    const s = await db.collection("competitions").where("owner", "==", uid).get();
    const list = s.docs.map((d) => { const c = d.data(); return { code: d.id, title: c.title, startAt: c.startAt, endAt: c.endAt, count: (c.questions ?? []).length }; }).sort((x, y) => y.startAt - x.startAt).slice(0, 30);
    return json({ list });
  }

  if (!okCode(code)) return json({ error: "That link isn't right." }, 400);
  const ref = db.doc(`competitions/${code}`); const snap = await ref.get();
  if (!snap.exists) return json({ error: "This competition doesn't exist any more." }, 404);
  const c = snap.data()!;

  if (body.action === "submit") {
    const now = Date.now();
    if (now < c.startAt) return json({ error: "It hasn't started yet." }, 400);
    if (now >= c.endAt + 2 * 60_000) return json({ error: "This competition has ended." }, 400); // 2 min grace for someone mid-quiz
    const total = (c.questions ?? []).length;
    const score = Math.max(0, Math.min(total, Math.round(Number(body.score) || 0)));
    const ms = Math.max(1000, Math.min(6 * 3_600_000, Math.round(Number(body.ms) || 0)));
    const eref = ref.collection("entries").doc(uid);
    const res = await db.runTransaction(async (tx) => {
      const e = await tx.get(eref);
      if (e.exists && c.oneTry) return { ok: false, error: "You've already played. One try only." };
      const old = e.exists ? (e.data() as Entry) : null;
      const better = !old || score > old.score || (score === old.score && ms < old.ms);
      const first = !e.exists;
      tx.set(eref, better ? { name: await myName(), fullName: await fullName(), score, total, ms, at: now, tries: (old?.tries ?? 0) + 1 } : { ...old, tries: (old?.tries ?? 0) + 1 });
      return { ok: true, first };
    });
    if (!res.ok) return json(res, 400);
    const by = String(body.ref ?? "");
    if (c.invite && res.first && by && by !== uid && /^[A-Za-z0-9]{10,40}$/.test(by)) {
      const rref = ref.collection("refs").doc(by);
      await db.runTransaction(async (tx) => { const d = await tx.get(rref); const uids = ((d.exists ? d.get("uids") : []) as string[]) ?? []; if (!uids.includes(uid)) tx.set(rref, { uids: [...uids, uid].slice(0, 200) }); });
    }
    const rows = await board(db, code, c.invite ?? null);
    return json({ ok: true, rank: rows.findIndex((r) => r.uid === uid) + 1, players: rows.length });
  }

  if (c.owner !== uid) return json({ error: "Only the host can do that." }, 403);
  if (body.action === "results") { // the host's full list with real names, for prizes
    const rows = (await board(db, code, c.invite ?? null)).map((r, i) => ({ rank: i + 1, uid: r.uid, name: r.name, fullName: r.fullName ?? "", score: r.score, total: r.total, bonus: r.bonus, invites: r.invites, ms: r.ms, at: r.at, tries: r.tries }));
    return json({ rows });
  }
  if (body.action === "end") { await ref.update({ endAt: Math.min(c.endAt, Date.now()) }); return json({ ok: true }); }
  if (body.action === "delete") {
    const [es, rs] = await Promise.all([ref.collection("entries").get(), ref.collection("refs").get()]); const b = db.batch(); [...es.docs, ...rs.docs].forEach((d) => b.delete(d.ref)); b.delete(ref); await b.commit();
    return json({ ok: true });
  }
  return json({ error: "Unknown action" }, 400);
}
