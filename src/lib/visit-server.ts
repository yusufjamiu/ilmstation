import { admin } from "./money-server";
import { FieldValue } from "firebase-admin/firestore";

/** Counts a page view (and a daily visitor with their country). No personal data is stored. */
export async function handleVisit(request: Request): Promise<Response> {
  const done = () => new Response(null, { status: 204 });
  if (request.method !== "POST") return done();
  try {
    const ua = request.headers.get("user-agent") ?? "";
    if (/bot|crawl|spider|preview|facebookexternalhit|whatsapp|slurp/i.test(ua)) return done();
    const b = (await request.json().catch(() => ({}))) as { path?: string; v?: boolean };
    const path = String(b.path ?? "/").split("?")[0].slice(0, 60) || "/";
    if (path.startsWith("/admin") || path.startsWith("/api")) return done();
    const key = path === "/" ? "home" : path.replace(/^\//, "").replace(/[./#$[\]]/g, "_");
    const country = (request.headers.get("x-vercel-ip-country") || "XX").toUpperCase().slice(0, 2);
    const day = new Date().toISOString().slice(0, 10);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const a: any = await Promise.resolve((admin as any)());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = typeof a.db === "function" ? a.db() : a.db;
    const inc = FieldValue.increment(1);
    await db.doc(`visitStats/${day}`).set({ day, views: inc, pages: { [key]: inc }, ...(b.v ? { visitors: inc, countries: { [country]: inc } } : {}) }, { merge: true });
  } catch { /* never break the page for stats */ }
  return done();
}
