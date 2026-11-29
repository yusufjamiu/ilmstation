/* Waitlist mode: while the platform is being tested, visitors who open any page of the site
   are sent to /waitlist. Turn it on with WAITLIST_MODE=1 in the host's environment variables
   (off = delete the variable or set it to 0, then redeploy).
   Testers keep full access: open  https://ilmstation.com/?preview=<PREVIEW_KEY>  once
   (PREVIEW_KEY is another environment variable) and a cookie remembers them for 30 days.
   Only page loads are redirected, so /api/* (payments, cron, etc.) keeps working. */
import { admin } from "./money-server";

const reply = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const OPEN_PATHS = ["/waitlist", "/privacy", "/terms"];

export function waitlistGate(request: Request, url: URL): Response | null {
  if (process.env.WAITLIST_MODE !== "1") return null;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (!(request.headers.get("accept") ?? "").includes("text/html")) return null; // only page loads
  if (OPEN_PATHS.includes(url.pathname)) return null;

  const key = process.env.PREVIEW_KEY ?? "";
  if (key) {
    const hasCookie = (request.headers.get("cookie") ?? "").split(/;\s*/).includes(`ilm_preview=${key}`);
    if (hasCookie) return null;
    if (url.searchParams.get("preview") === key) {
      url.searchParams.delete("preview");
      return new Response(null, {
        status: 302,
        headers: {
          location: url.pathname + url.search,
          "set-cookie": `ilm_preview=${key}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
          "cache-control": "no-store",
        },
      });
    }
  }
  return new Response(null, { status: 302, headers: { location: "/waitlist", "cache-control": "no-store" } });
}

/** POST /api/waitlist { email, name?, website? }  ("website" is a hidden trap field for bots) */
export async function handleWaitlist(request: Request): Promise<Response> {
  if (request.method !== "POST") return reply(405, { error: "method" });
  let body: { email?: unknown; name?: unknown; website?: unknown };
  try { body = await request.json(); } catch { return reply(400, { error: "bad-request" }); }
  if (typeof body.website === "string" && body.website) return reply(200, { ok: true }); // bot: pretend success
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply(400, { error: "bad-email" });

  const a = await admin();
  if (!a) return reply(500, { error: "server-not-set-up" });
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
  const id = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  const ref = a.db.doc(`waitlist/${id}`);
  if (!(await ref.get()).exists) await ref.set({ email, name, at: Date.now(), source: request.headers.get("referer") ?? "" });
  return reply(200, { ok: true });
}

/** GET /api/waitlist-list — admins only: everyone on the waitlist, newest first. */
export async function handleWaitlistList(request: Request): Promise<Response> {
  const a = await admin();
  if (!a) return reply(500, { error: "Server not set up" });
  try {
    const uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid;
    if (!(await a.db.doc(`admins/${uid}`).get()).exists) return reply(403, { error: "Admins only" });
  } catch {
    return reply(401, { error: "Not signed in" });
  }
  const snap = await a.db.collection("waitlist").orderBy("at", "desc").limit(20000).get();
  const rows = snap.docs.map((d) => ({ email: String(d.get("email") ?? ""), name: String(d.get("name") ?? ""), at: Number(d.get("at") ?? 0) }));
  return reply(200, { rows });
}
