import { admin } from "./money-server";
import { esc, layout, sendEmail } from "./email-server";

/** Sunday report to each parent about their children (called by the weekly schedule). */
type Member = { uid: string; name: string; role: string; status: string };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const ago = (t: number) => { if (!t) return "not yet"; const d = Math.floor((Date.now() - t) / 86_400_000); return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };

/** One child's week, from the XP ledger (last 7 days, per day) and their profile. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function childWeek(a: any, k: Member) {
  const [pl, pr, ls, led] = await Promise.all([a.db.doc(`players/${k.uid}`).get(), a.db.doc(`profiles/${k.uid}`).get(), a.db.doc(`libraryState/${k.uid}`).get(), a.db.doc(`xpLedger/${k.uid}`).get()]);
  const days = (led.get("days") as Record<string, Record<string, number>> | undefined) ?? {};
  const last7 = Array.from({ length: 7 }, (_, i) => new Date(Date.now() + 3_600_000 - (6 - i) * 86_400_000).toISOString().slice(0, 10));
  const sum = (k2: string) => last7.reduce((t, d) => t + Number(days[d]?.[k2] ?? 0), 0);
  const active = last7.map((d) => Object.keys(days[d] ?? {}).some((x) => x !== "xp" && x !== "daily" && Number(days[d]![x]) > 0) || Number(days[d]?.daily ?? 0) > 0);
  return {
    name: k.name, xp: Number(pl.get("xp") ?? 50), weekXp: sum("xp"), lastSeen: Number(pl.get("lastSeen") ?? 0),
    streak: Number((pr.get("streak") as { count?: number } | undefined)?.count ?? 0), books: ((ls.get("finished") as string[]) ?? []).length,
    lessons: sum("lesson"), quizzes: sum("quiz") + sum("dchallenge"), ayahs: sum("hifz"), booksWeek: sum("book"), kahf: sum("kahf"), active, hasLedger: Object.keys(days).length > 0,
  };
}
const DOT = (on: boolean) => `<span style="display:inline-block;width:14px;height:14px;margin:0 2px;border-radius:4px;border:2px solid #1c1a17;background:${on ? "#2f7352" : "transparent"}"></span>`;
const stat = (n: number | string, label: string) => `<td style="padding:8px 4px;text-align:center;vertical-align:top"><div style="font-size:22px;font-weight:700">${n}</div><div style="font-size:12px;color:#6b6458">${label}</div></td>`;
/** The email for one family (or null when there are no children). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function familyReport(a: any, fam: { get: (k: string) => unknown }): Promise<{ subject: string; html: string; snap: Record<string, number> } | null> {
  const kids = ((fam.get("members") as Member[]) ?? []).filter((m) => m.role === "child" && m.status === "active");
  if (!kids.length) return null;
  const old = (fam.get("reportSnap") as Record<string, number>) ?? {};
  const snap: Record<string, number> = {}; const blocks: string[] = [];
  for (const k of kids) {
    const w = await childWeek(a, k); snap[k.uid] = w.xp;
    const weekXp = w.hasLedger ? w.weekXp : Math.max(0, w.xp - (old[k.uid] ?? w.xp)); // older accounts: the XP difference since last report
    const days = w.active.filter(Boolean).length;
    const things = [w.lessons && `${w.lessons} lesson${w.lessons > 1 ? "s" : ""}`, w.quizzes && `${w.quizzes} quiz${w.quizzes > 1 ? "zes" : ""}`, w.ayahs && `${w.ayahs} ayah${w.ayahs > 1 ? "s" : ""} of Qur'an`, w.booksWeek && `${w.booksWeek} book${w.booksWeek > 1 ? "s" : ""} finished`, w.kahf && "Surah Al-Kahf on Friday"].filter(Boolean) as string[];
    const note = !days ? `${esc(w.name.split(" ")[0]!)} didn't open IlmStation this week. A short lesson together can help them start again.`
      : days >= 5 ? `Maa shaa Allah — ${esc(w.name.split(" ")[0]!)} learned on ${days} days this week. Well done!`
      : `${esc(w.name.split(" ")[0]!)} learned on ${days} day${days > 1 ? "s" : ""}. A few minutes every day builds a strong habit.`;
    blocks.push(`<div style="border:2px solid #1c1a17;border-radius:14px;padding:14px;margin-top:14px">
      <div style="font-size:18px;font-weight:700">${esc(w.name)}</div>
      <div style="font-size:13px;color:#6b6458">Last active: ${ago(w.lastSeen)}</div>
      <div style="margin-top:10px">${w.active.map(DOT).join("")} <span style="font-size:13px;color:#6b6458;margin-left:6px">${days} of 7 days</span></div>
      <table style="width:100%;border-collapse:collapse;margin-top:8px"><tr>${stat(`+${weekXp}`, "XP this week")}${stat(w.streak, "day streak")}${stat(w.lessons, "lessons")}${stat(w.quizzes, "quizzes")}${stat(w.ayahs, "ayahs")}</tr></table>
      ${things.length ? `<p style="margin:8px 0 0">This week: ${things.join(" · ")}.</p>` : ""}
      <p style="margin:8px 0 0">${note}</p></div>`);
  }
  return { subject: "Your weekly family report", snap,
    html: layout("This week on IlmStation", `<p>Assalamu alaikum. Here's how your ${kids.length > 1 ? "children" : "child"} did in the last 7 days.</p>${blocks.join("")}<p style="font-size:12px;color:#6b6458;margin-top:14px">You can turn this email off in the app: Family hub → Weekly report.</p>`,
      { label: "Open Family hub", url: "https://www.ilmstation.com/app?s=family" }) };
}

export async function handleWeekly(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Not allowed" }, 401);
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  const reportPremium = !!(((await a.db.doc("siteConfig/premium").get()).get("ticks") as Record<string, boolean> | undefined)?.report);
  const fams = await a.db.collection("families").get();
  let sent = 0;
  for (const f of fams.docs) {
    if (f.get("reportOff") === true) continue; // the parent turned it off
    if (reportPremium) {
      const ent = await a.db.doc(`entitlements/${f.id}`).get();
      if (Math.max(Number(ent.get("premiumUntil") ?? 0), Number(ent.get("familyUntil") ?? 0)) <= Date.now()) continue;
    }
    let to = "";
    try { to = (await a.auth.getUser(f.id)).email ?? ""; } catch { continue; }
    if (!to) continue;
    const r = await familyReport(a, f); if (!r) continue;
    const ok = await sendEmail(to, r.subject, r.html);
    await f.ref.set({ reportSnap: r.snap, reportAt: Date.now() }, { merge: true });
    if (ok === true) sent++;
  }
  return json({ ok: true, sent });
}

/** Send a test email (protected by CRON_SECRET) and show exactly what happened. */
export async function handleEmailTest(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Not allowed (check CRON_SECRET)" }, 401);
  const to = new URL(request.url).searchParams.get("to") ?? "";
  const result = await sendEmail(to, "IlmStation test email", layout("It works!", "<p>This is a test email from IlmStation.</p>"));
  return json({ to, result, hasKey: !!process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM ?? "(EMAIL_FROM not set)" });
}

/** Every morning: "trial ends in 2 days" and "Premium ends in 3 days" emails (once each). */
export async function handleDaily(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Not allowed" }, 401);
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  const DAY = 86_400_000, now = Date.now();
  const snap = await a.db.collection("entitlements").where("premiumUntil", ">", now).where("premiumUntil", "<", now + 3 * DAY).get();
  // Riyad as-Salihin: refresh one book a day once our copy is a month old (sunnah.com asks for this).
  let riyad = "";
  try { riyad = await (await import("./sunnah-server")).refreshRiyadStep(a.db); } catch (e) { riyad = e instanceof Error ? e.message : "failed"; }
  let sent = 0;
  for (const d of snap.docs) {
    const until = Number(d.get("premiumUntil") ?? 0);
    const trial = d.get("source") === "trial";
    const flag = trial ? "remindTrial" : "remindEnd";
    if (Number(d.get(flag) ?? 0) === until) continue; // already reminded for this end date
    if (trial && until - now > 2 * DAY) continue;      // trials: 2 days before
    let to = "";
    try { to = (await a.auth.getUser(d.id)).email ?? ""; } catch { continue; }
    if (!to || to.endsWith("@kids.ilmstation.com")) continue;
    const name = String((await a.db.doc(`profiles/${d.id}`).get()).get("name") ?? "").split(" ")[0];
    const date = new Date(until).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    const ok = trial
      ? await sendEmail(to, "Your free trial ends in 2 days", layout("Your free trial ends soon",
          `<p>Assalamu alaikum${name ? ` ${esc(name)}` : ""}. Your free Premium trial ends on <b>${date}</b>.</p><p>Keep enjoying every Premium book, audiobook, lesson and game by choosing a plan. Monthly and yearly options are available.</p>`,
          { label: "Choose a plan", url: "https://www.ilmstation.com/app?s=rewards" }))
      : await sendEmail(to, "Your Premium ends in 3 days", layout("Your Premium ends soon",
          `<p>Assalamu alaikum${name ? ` ${esc(name)}` : ""}. Your IlmStation Premium ends on <b>${date}</b>.</p><p>Renew to keep your Premium books, audio, lessons and games. Your progress is always kept.</p>`,
          { label: "Renew Premium", url: "https://www.ilmstation.com/app?s=rewards" }));
    if (ok === true) { await d.ref.set({ [flag]: until }, { merge: true }); sent++; }
  }
  return json({ ok: true, sent, riyad });
}
