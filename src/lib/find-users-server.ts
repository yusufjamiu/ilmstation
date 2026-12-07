import { admin } from "./money-server";

/** Find friends: GET /api/find-users?q=abc
    Empty q = people to browse (newest first); q = usernames starting with q. Kids are never listed, and kids get no list. */
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// names can't be prefix-searched in Firestore, so a light list of people is kept for a minute and searched here
type Lite = { uid: string; name: string; username: string; zone: string };
let cache: { at: number; list: Lite[] } | null = null;
async function people(db: import("firebase-admin/firestore").Firestore): Promise<Lite[]> {
  if (cache && Date.now() - cache.at < 60_000) return cache.list;
  const s = await db.collection("profiles").select("name", "username", "zone").limit(3000).get();
  const list = s.docs.map((d) => ({ uid: d.id, name: String(d.get("name") ?? ""), username: String(d.get("username") ?? ""), zone: String(d.get("zone") ?? "") }));
  cache = { at: Date.now(), list };
  return list;
}

export async function handleFindUsers(request: Request): Promise<Response> {
  const a = await admin(); if (!a) return json({ users: [] });
  let uid = "";
  try { uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""))).uid; } catch { return json({ error: "Please log in again." }, 401); }
  const me = await a.db.doc(`profiles/${uid}`).get();
  if (me.get("zone") === "kids") return json({ users: [] });
  const raw = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 40);
  const q = raw.replace(/^@/, "").replace(/[^a-z0-9._]/g, "").slice(0, 30);

  let uids: string[] = [];
  if (raw) {
    const s = q ? await a.db.collection("usernames").orderBy("__name__").startAt(q).endAt(`${q}\uf8ff`).limit(40).get() : { docs: [] as FirebaseFirestore.QueryDocumentSnapshot[] };
    uids = s.docs.map((d) => String(d.get("uid") ?? "")).filter(Boolean);
    // and names: any word of the name starting with what was typed (or the whole name containing it)
    const words = raw.replace(/^@/, "").split(/\s+/).filter(Boolean);
    const byName = (await people(a.db)).filter((p) => { if (!p.username || p.zone === "kids") return false; const n = p.name.toLowerCase(); return words.every((w) => n.split(/\s+/).some((x) => x.startsWith(w)) || n.includes(w)); });
    uids = [...uids, ...byName.slice(0, 40).map((p) => p.uid)];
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
