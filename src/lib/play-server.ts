/* Checks a Google Play subscription with Google, then gives Premium until it ends.
   Needs GOOGLE_PLAY_SA in the server settings: the JSON key of a Google Cloud service account
   that has access to the app in Play Console (Users and permissions). */
import { createHash, createSign } from "node:crypto";
import type { admin } from "./money-server";
import type { PremiumConfig } from "./premium-config";

type Admin = NonNullable<Awaited<ReturnType<typeof admin>>>;
const PKG = "com.ilmstation.android";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}/purchases`;
const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

let cached: { token: string; exp: number } | null = null;
async function googleToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = JSON.parse(process.env.GOOGLE_PLAY_SA ?? "{}") as { client_email?: string; private_key?: string };
  if (!sa.client_email || !sa.private_key) throw new Error("not-set-up");
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }))}`;
  const sig = createSign("RSA-SHA256").update(body).sign(sa.private_key.replace(/\\n/g, "\n"));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${b64(sig)}` }) });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("google-auth");
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

type SubV2 = { subscriptionState?: string; acknowledgementState?: string; lineItems?: { productId?: string; expiryTime?: string }[] };
const LIVE = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"];

/** Gives Premium for a Play subscription. Safe to call again (renewals, restore on another phone). */
export async function verifyPlay(a: Admin, uid: string, token: string, sku: string, cfg: PremiumConfig): Promise<{ ok: boolean; until?: number; error?: string }> {
  const m = /^([a-z0-9-]+)_(monthly|yearly)$/.exec(sku);
  const plan = m ? cfg.plans.find((p) => p.id === m[1]) : undefined;
  if (!plan || !/^[\w.\-:]{20,4000}$/.test(token)) return { ok: false, error: "This purchase isn't recognised." };
  let g: string;
  try { g = await googleToken(); } catch { return { ok: false, error: "Google Play payments aren't set up on our side yet. Contact support@ilmstation.com." }; }
  const r = await fetch(`${API}/subscriptionsv2/tokens/${encodeURIComponent(token)}`, { headers: { authorization: `Bearer ${g}` } });
  if (!r.ok) return { ok: false, error: "Google Play couldn't confirm this purchase." };
  const s = (await r.json()) as SubV2;
  const line = (s.lineItems ?? []).find((l) => l.productId === sku);
  const until = line?.expiryTime ? Date.parse(line.expiryTime) : 0;
  if (!line || !LIVE.includes(s.subscriptionState ?? "") || !(until > Date.now())) return { ok: false, error: "This subscription isn't active." };

  // one Play purchase belongs to one IlmStation account
  const id = createHash("sha256").update(token).digest("hex").slice(0, 40);
  const tokRef = a.db.doc(`playTokens/${id}`);
  const entRef = a.db.doc(`entitlements/${uid}`);
  const res = await a.db.runTransaction(async (tx) => {
    const [t, e] = await Promise.all([tx.get(tokRef), tx.get(entRef)]);
    if (t.exists && t.get("uid") !== uid) return { ok: false as const, error: "This Google Play subscription is linked to another IlmStation account." };
    const fresh = !t.exists || Number(t.get("until") ?? 0) < until;
    const u = Math.max(Number(e.get("premiumUntil") ?? 0), until);
    tx.set(entRef, { premiumUntil: u, plan: plan.id, source: "play" }, { merge: true });
    tx.set(tokRef, { uid, sku, until, state: s.subscriptionState, at: Date.now() }, { merge: true });
    if (fresh) tx.set(a.db.doc(`payments/play_${id}_${until}`), { uid, beneficiary: null, kind: "premium", source: "play", planId: plan.id, sku, days: m?.[2] === "yearly" ? 365 : 30, amount: 0, currency: "PLAY", at: Date.now() });
    return { ok: true as const, until: u };
  });
  if (!res.ok) return res;

  // Google refunds purchases that aren't acknowledged within 3 days
  if (s.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    await fetch(`${API}/subscriptions/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(token)}:acknowledge`, { method: "POST", headers: { authorization: `Bearer ${g}`, "content-type": "application/json" }, body: "{}" }).catch(() => {});
  }
  // family plans: the family's members get Premium too (same as a Paystack payment)
  const fam = await a.db.doc(`families/${uid}`).get();
  if (fam.exists) await Promise.all(((fam.get("memberUids") as string[]) ?? []).map((x) => a.db.doc(`entitlements/${x}`).set({ familyUntil: res.until }, { merge: true })));
  return res;
}
