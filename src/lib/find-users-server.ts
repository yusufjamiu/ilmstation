import { admin } from "./money-server";

/** Find friends: GET /api/find-users?q=abc
    Empty q = people to browse (newest first); q = usernames starting with q. Kids are never listed, and kids get no list. */
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function handleFindUsers(request: Request): Promise<Response> {
  const a = await admin(); if (!a) return json({ users: [] });
  let uid = "";
  try { uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""))).uid; } catch { return json({ error: "Please log in again." }, 401); }
  const me = await a.db.doc(`profiles/${uid}`).get();
  if (me.get("zone") === "kids") return json({ users: [] });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9._]/g, "").slice(0, 30);

  let uids: string[] = [];
  if (q) {
    const s = await a.db.collection("usernames").orderBy("__name__").startAt(q).endAt(`${q}`).limit(40).get();
    uids = s.docs.map((d) => String(d.get("uid") ?? "")).filter(Boolean);
  } else {
    const s = await a.db.collection("profiles").orderBy("createdAt", "desc").limit(80).get();
    uids = s.docs.map((d) => d.id);
  }
  uids = [...new Set(uids)].filter((x) => x !== uid);
  if (!uids.length) return json({ users: [] });
  const [profs, plays] = await Promise.all([a.db.getAll(...uids.map((x) => a.db.doc(`profiles/${x}`))), a.db.getAll(...uids.map((x) => a.db.doc(`players/${x}`)))]);
  const users = profs.flatMap((p, i) => {
    if (!p.exists || p.get("zone") === "kids" || !p.get("username")) return [];
    const pl = plays[i];
    return [{ uid: p.id, name: String(p.get("name") ?? p.get("username")).slice(0, 60), username: String(p.get("username")), level: String((pl?.exists ? pl.get("level") : undefined) ?? p.get("level") ?? "Beginner") }];
  }).slice(0, 40);
  return json({ users });
}
