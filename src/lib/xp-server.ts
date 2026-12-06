import { FieldValue } from "firebase-admin/firestore";
import { admin } from "./money-server";
import { cleanLevels, mergeXp, type XpAction } from "./xp-config";
import { mergePremium } from "./premium-config";

/** XP is only given here, using the amounts the admin set, with daily limits. */
const MULT: Record<string, number> = { Beginner: 1, Intermediate: 1.5, Advanced: 2 };
const int = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const lagosDay = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
const ONCE_A_DAY: XpAction[] = ["daily", "wisdom"];

export async function handleXp(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  let uid: string;
  try { uid = (await a.auth.verifyIdToken((request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""))).uid; } catch { return json({ error: "Not signed in" }, 401); }
  const body = (await request.json().catch(() => ({}))) as { action?: string; data?: Record<string, unknown> };
  const action = String(body.action) as XpAction;
  const d = body.data ?? {};

  const cfg = mergeXp((await a.db.doc("siteConfig/xp").get()).data());
  const ppx = mergePremium((await a.db.doc("siteConfig/premium").get()).data()).pointsPerXp;
  const levels = cleanLevels((await a.db.doc("siteConfig/levels").get()).get("list"));
  const r = cfg[action];
  if (!r) return json({ error: "Unknown action" }, 400);
  if (!r.on) return json({ ok: true, gained: 0 });

  // how much this action is worth
  let amount = 0;
  let onceKey: string | null = null;
  if (action === "quiz") { const total = int(d.total, 1, 50); amount = Math.round(int(d.correct, 0, total) * r.amount * (MULT[String(d.difficulty)] ?? 1)); }
  else if (action === "daily") {
    const p = await a.db.doc(`profiles/${uid}`).get();
    const streak = Number((p.get("streak") as { count?: number } | undefined)?.count ?? 0);
    amount = r.amount + (streak > 0 && streak % 30 === 0 ? (r.bonus30 ?? 0) : streak > 0 && streak % 7 === 0 ? (r.bonus7 ?? 0) : 0);
  }
  else if (action === "duel") amount = Math.min(int(d.xp, 0, 10_000), r.amount);
  else if (action === "dchallenge") { const total = int(d.total, 1, 20); amount = int(d.correct, 0, total) * r.amount; onceKey = `dch:${lagosDay()}`; } // once a day
  else if (action === "book") { amount = r.amount; onceKey = d.id ? `book:${String(d.id).slice(0, 80)}` : null; }
  else if (action === "lesson") { amount = r.amount; onceKey = d.id ? `lesson:${String(d.id).slice(0, 80)}` : null; if (!onceKey) return json({ error: "Missing lesson" }, 400); }
  else if (action === "kahf") { amount = r.amount; onceKey = `kahf:${String(d.date ?? "").slice(0, 10)}`; }
  else if (action === "ramadan") { amount = d.all ? (r.bonus ?? 0) : r.amount; onceKey = `rmd:${int(d.year, 0, 9999)}:${int(d.day, 0, 30)}:${d.all ? "all" : String(d.step ?? "").slice(0, 20)}`; }
  else amount = r.amount;

  if (action === "quiz") {
    const topic = String(d.topic ?? "Other").replace(/[\/\[\]*`~]/g, "").slice(0, 40) || "Other";
    await a.db.doc(`statsDaily/${lagosDay()}`).set({ quiz: { [topic]: FieldValue.increment(1) } }, { merge: true }).catch(() => {});
  }
  // referrals: the first lesson or quiz of an invited friend rewards both (inviter capped at 20 a month)
  if (action === "lesson" || (action === "quiz" && Number(d.correct ?? 0) > 0)) {
    const rref = a.db.doc(`referrals/${uid}`);
    await a.db.runTransaction(async (tx) => {
      const rs = await tx.get(rref);
      if (!rs.exists || rs.get("rewarded")) return;
      const by = String(rs.get("by") ?? ""); if (!by || by === uid) return;
      const month = new Date().toISOString().slice(0, 7);
      const sref = a.db.doc(`refStats/${by}`);
      const st = await tx.get(sref);
      const give = Number(st.get(`m${month}`) ?? 0) < 20;
      tx.set(rref, { rewarded: true, rewardedAt: Date.now() }, { merge: true });
      tx.set(a.db.doc(`entitlements/${uid}`), { points: FieldValue.increment(50) }, { merge: true });
      if (give) tx.set(a.db.doc(`entitlements/${by}`), { points: FieldValue.increment(100) }, { merge: true });
      tx.set(sref, { joined: FieldValue.increment(1), points: FieldValue.increment(give ? 100 : 0), [`m${month}`]: FieldValue.increment(1) }, { merge: true });
      if (give) tx.set(a.db.collection(`notifs/${by}/items`).doc(), { key: "referral", title: "A friend joined IlmStation!", body: "You earned 100 points for inviting them. Swap points for Premium days.", url: "/app?s=rewards", at: Date.now(), read: false });
    }).catch(() => {});
  }
  const ledgerRef = a.db.doc(`xpLedger/${uid}`);
  const playerRef = a.db.doc(`players/${uid}`);
  const today = lagosDay();
  const result = await a.db.runTransaction(async (tx) => {
    const [ledger, player] = await Promise.all([tx.get(ledgerRef), tx.get(playerRef)]);
    const base = Number(player.get("xp") ?? 50);
    const used: Record<string, number> = ledger.get("day") === today ? ((ledger.get("today") as Record<string, number>) ?? {}) : {};
    const once: Record<string, boolean> = (ledger.get("once") as Record<string, boolean>) ?? {};
    if (onceKey && once[onceKey]) return { gained: 0, xp: base };
    if (ONCE_A_DAY.includes(action) && (used[action] ?? 0) > 0) return { gained: 0, xp: base };
    const gained = Math.max(0, Math.min(amount, r.cap - (used[action] ?? 0)));
    const xp = base + gained;
    const crossed = levels.filter((l) => l.xp > base && l.xp <= xp);
    const bonus = crossed.reduce((n, l) => n + (l.bonus ?? 0), 0);
    if (gained > 0) { tx.set(playerRef, { xp }, { merge: true }); tx.set(a.db.doc(`profiles/${uid}`), { xp }, { merge: true }); }
    if (bonus > 0) tx.set(a.db.doc(`entitlements/${uid}`), { points: FieldValue.increment(bonus) }, { merge: true });
    // the last 14 days, per day: how many times each action happened and the XP (for the weekly parent report)
    const days = { ...((ledger.get("days") as Record<string, Record<string, number>>) ?? {}) };
    const dd = { ...(days[today] ?? {}) }; dd[action] = (dd[action] ?? 0) + 1; dd.xp = (dd.xp ?? 0) + gained; days[today] = dd;
    for (const k of Object.keys(days).sort().slice(0, -14)) delete days[k];
    tx.set(ledgerRef, { day: today, today: { ...used, [action]: (used[action] ?? 0) + gained }, once: onceKey ? { ...once, [onceKey]: true } : once, days });
    return { gained, xp, levelUp: crossed.length ? crossed[crossed.length - 1]!.name : null, bonus };
  });
  return json({ ok: true, ...result });
}
