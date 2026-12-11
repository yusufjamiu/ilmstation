import { useEffect as useFxEffect } from "react";
import { ANDROID_NO_PAY, appPlatform } from "@/lib/android";
import { buyOnPlay, playSku, restorePlay } from "@/lib/play-billing";
import { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } from "firebase/auth";
import { useState as useLocalState } from "react";
import { signOut as fbSignOut } from "firebase/auth";
import { useSyncExternalStore } from "react";
import { Crown, LockKeyhole, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { basePrice, DEFAULT_PREMIUM, finalPrice, isQuote, mergePremium, type Period, type PlanDef, type PremiumConfig } from "@/lib/premium-config";

export type PlanId = string;
export type Tier = "free" | "premium";
export type Member = { id: string; name: string; email: string; status: "invited" | "active" };
/** Kept for older screens; the real plans come from the admin (config.plans). */
export const plans = DEFAULT_PREMIUM.plans.map((p) => ({ ...p, price: p.price ? `₦${p.price.toLocaleString()} / ${p.period}` : "Custom pricing" }));

/** Ask the Premium server to do something. */
export async function callPremium(action: string, data: Record<string, unknown> = {}): Promise<{ ok?: boolean; error?: string; until?: number; url?: string; country?: string; paid?: number; pending?: boolean }> {
  const u = auth.currentUser;
  if (!u) return { ok: false, error: "Log in first." };
  try {
    const r = await fetch("/api/premium", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await u.getIdToken()}` }, body: JSON.stringify({ action, data }) });
    return (await r.json().catch(() => ({ ok: false, error: "Something went wrong." }))) as { ok?: boolean; error?: string; until?: number; url?: string; country?: string; paid?: number; pending?: boolean };
  } catch { return { ok: false, error: "Check your connection and try again." }; }
}

type Ent = { premiumUntil: number; plan?: string; source?: string; points: number; unlocked: string[]; unlockUntil?: Record<string, number> };
type Family = { plan?: string; kids?: number; adults?: number; members: Member[] };
type Snap = { ent: Ent; cfg: PremiumConfig; fam: Family; country: string };
const EMPTY: Ent = { premiumUntil: 0, points: 0, unlocked: [] };
const SERVER_SNAP: Snap = { ent: EMPTY, cfg: DEFAULT_PREMIUM, fam: { members: [] }, country: "" };
let snap: Snap = SERVER_SNAP;
let started = false;
const listeners = new Set<() => void>();
const emit = (p: Partial<Snap>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  onSnapshot(doc(db, "siteConfig", "premium"), (s) => emit({ cfg: mergePremium(s.data()) }), () => {});
  let unsub: (() => void) | null = null;
  onAuthStateChanged(auth, (u) => {
    unsub?.(); unsub = null;
    emit({ ent: EMPTY });
    if (!u) return;
    unsub = onSnapshot(doc(db, "entitlements", u.uid), (s) => {
      const d = s.data() ?? {};
      emit({ ent: { premiumUntil: Math.max(Number(d.premiumUntil ?? 0), Number(d.familyUntil ?? 0)), plan: d.plan as string | undefined, source: d.source as string | undefined, points: Number(d.points ?? 0), unlocked: Array.isArray(d.unlocked) ? (d.unlocked as string[]) : [], unlockUntil: (d.unlockUntil as Record<string, number> | undefined) ?? {} } });
    }, () => {});
    // starts the free trial the first time, and finishes a payment left open
    void restorePlay(callPremium); // Android app: count Play renewals and purchases made on another phone
    void callPremium("status").then((r) => {
      if (r.country) emit({ country: r.country });
      if (r.paid) toast.success(`Payment received. Premium until ${new Date(r.paid).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`);
    });
    // just back from Paystack?
    const ref = new URLSearchParams(window.location.search).get("reference");
    if (ref) void callPremium("confirm", { reference: ref }).then((r) => {
      if (r.ok && r.until) toast.success(`Payment received. Premium until ${new Date(r.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`);
      else if (r.pending) toast("We’re still waiting for Paystack to confirm your payment. It will show here soon.");
    });
  });
}
function subscribe(l: () => void) { start(); listeners.add(l); return () => { listeners.delete(l); }; }

/** Premium, points and settings, all from the server. */
export function usePremium() {
  const s = useSyncExternalStore(subscribe, () => snap, () => SERVER_SNAP);
  const premium = s.ent.premiumUntil > Date.now();
  const fam = s.fam;
  return {
    premium,
    premiumUntil: s.ent.premiumUntil,
    plan: s.ent.plan,
    trial: premium && s.ent.source === "trial",
    points: s.ent.points,
    unlocked: s.ent.unlocked,
    config: s.cfg,
    kids: fam.kids, adults: fam.adults, members: fam.members,
    canAccess: (id: string, tier: Tier) => tier === "free" || premium || (s.ent.unlocked.includes(id) && (!s.ent.unlockUntil?.[id] || s.ent.unlockUntil[id] > Date.now())),
    /** Paystack checkout comes in the next step. */
    country: s.country,
    /** Opens Paystack for the chosen plan. */
    activatePremium: (planId?: string, period?: unknown, code?: unknown) => {
      const id = planId ?? s.cfg.plans.find((p) => p.visible && !isQuote(p))?.id;
      if (!id) { toast("No plans are available right now."); return; }
      const plat = appPlatform();
      if (plat === "ios") { toast(ANDROID_NO_PAY); return; }
      if (plat === "android") {
        const plan = s.cfg.plans.find((p) => p.id === id);
        if (plan && isQuote(plan)) { toast("Custom plans are arranged on ilmstation.com."); return; }
        void buyOnPlay(playSku(id, period === "year" ? "year" : "month"), callPremium).then((r) => {
          if (r.ok && r.until) toast.success(`Premium is active until ${new Date(r.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`);
          else if (!r.cancelled) toast.error(r.error ?? "The payment didn't go through.");
        });
        return;
      }
      toast("Opening Paystack…");
      void callPremium("checkout", { planId: id, period: period === "year" ? "year" : "month", code: typeof code === "string" ? code : "" })
        .then((r) => { if (r.ok && r.url) window.location.href = r.url; else toast.error(r.error ?? "Couldn't start the payment."); });
    },
    cancelPremium: () => { toast("Nothing to cancel yet: Premium ends by itself on its end date."); },
    // family seats: still a preview until family plans are paid for
    inviteAdult: (name: string, email: string) => {
      const m = fam.members;
      if (m.length >= (fam.adults ?? 1) - 1) return "full" as const;
      if (m.some((x) => x.email.toLowerCase() === email.toLowerCase())) return "duplicate" as const;
      emit({ fam: { ...fam, members: [...m, { id: `m-${Date.now()}`, name, email, status: "invited" }] } }); return "ok" as const;
    },
    acceptInvite: (id: string) => emit({ fam: { ...fam, members: fam.members.map((x) => (x.id === id ? { ...x, status: "active" as const } : x)) } }),
    removeAdult: (id: string) => emit({ fam: { ...fam, members: fam.members.filter((x) => x.id !== id) } }),
    /** Points now come from the server with XP; kept so older code still runs. */
    addPoints: (_n: number) => {},
    unlockWithPoints: async (id: string, _cost?: number) => {
      const r = await callPremium("unlock", { id });
      if (!r.ok) { toast.error(r.error ?? "Couldn't unlock."); return false; }
      return true;
    },
    redeem: async (i: number) => {
      const r = await callPremium("redeem", { i });
      if (!r.ok) { toast.error(r.error ?? "Couldn't redeem."); return false; }
      return true;
    },
  };
}

export function PremiumTag({ className }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1 border-2 border-foreground bg-primary px-2 py-0.5 text-[10px] font-bold uppercase ${className ?? ""}`}><Crown className="size-3" /> Premium</span>;
}

export function LockedTag({ cost }: { cost: number }) {
  return <span className="inline-flex items-center gap-1 border-2 border-foreground bg-muted px-2 py-0.5 text-[10px] font-bold uppercase"><LockKeyhole className="size-3" /> {cost ? `${cost} pts or Premium` : "Premium"}</span>;
}

/** Two ways in: Premium, or spend points on this one item. */
export function UnlockDialog({ item, onOpenChange }: { item?: { id: string; title: string; cost: number } | undefined; onOpenChange: (open: boolean) => void }) {
  const { points, unlockWithPoints, activatePremium, config } = usePremium();
  const kidMode = (() => { try { return localStorage.getItem("ilm:kid") === "1"; } catch { return false; } })();
  useFxEffect(() => { if (kidMode && item) { window.dispatchEvent(new CustomEvent("ilm:askGrownup", { detail: { uid: auth.currentUser?.uid ?? "" } })); onOpenChange(false); } }, [kidMode, item]); // eslint-disable-line react-hooks/exhaustive-deps
  if (kidMode) return null;
  const cheapest = config.redeem.filter((o) => o.on).sort((a, b) => a.points - b.points)[0];
  const cost = item?.cost ?? 0;
  const row = "flex w-full items-center gap-3 rounded-2xl border-[1.5px] border-foreground p-4 text-left disabled:opacity-50";
  const tile = "grid size-11 shrink-0 place-items-center rounded-xl";
  return <Dialog open={!!item} onOpenChange={onOpenChange}>
    <DialogContent className="border-2 border-foreground bg-background shadow-brutal sm:rounded-none max-sm:w-[calc(100%-2rem)] max-sm:rounded-3xl max-sm:border-[1.5px] [&>button.absolute]:grid [&>button.absolute]:size-9 [&>button.absolute]:place-items-center [&>button.absolute]:rounded-full [&>button.absolute]:border-[1.5px] [&>button.absolute]:border-foreground [&>button.absolute]:opacity-100">
      <DialogHeader className="pr-10 text-left">
        <p className="text-xs font-bold uppercase text-muted-foreground">Premium {item?.id === "premium" ? "" : "reading"}</p>
        <DialogTitle className="font-serif text-3xl leading-tight">{item?.title}</DialogTitle>
        <DialogDescription>Get Premium to open everything, or use your points.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3">
        <button onClick={() => { onOpenChange(false); const go = (window as unknown as { __ilmGo?: (s: string) => void }).__ilmGo; if (go) { try { sessionStorage.setItem("iq_rewards_tab", "Premium"); } catch { /* */ } go("rewards"); } else activatePremium(); }} className={`${row} bg-primary text-[#1c1a17]`}>
          <span className={`${tile} bg-white`}><Crown className="size-5" /></span>
          <span className="min-w-0 flex-1"><b className="block">Get Premium</b><span className="text-sm opacity-80">Every Premium book, lesson and topic</span></span>
          <span className="text-2xl leading-none">›</span>
        </button>
        {cost > 0 ? <button disabled={points < cost} onClick={() => {
            void unlockWithPoints(item!.id, cost).then((ok) => { if (ok) { onOpenChange(false); toast.success(`Unlocked with ${cost} points`); } });
          }} className={row}>
          <span className={`${tile} bg-muted`}><Sparkles className="size-5" /></span>
          <span className="min-w-0 flex-1"><b className="block">{points < cost ? `Need ${(cost - points).toLocaleString()} more points` : `Unlock with ${cost.toLocaleString()} points`}</b><span className="text-sm text-muted-foreground">Just this one · you have {points.toLocaleString()}</span></span>
        </button>
        : cheapest ? <button onClick={() => { try { sessionStorage.setItem("iq_rewards_tab", "Redeem"); } catch { /* */ } onOpenChange(false); const go = (window as unknown as { __ilmGo?: (s: string) => void }).__ilmGo; if (go) go("rewards"); else window.location.href = "/app?s=rewards"; }} className={row}>
          <span className={`${tile} bg-muted`}><Sparkles className="size-5" /></span>
          <span className="min-w-0 flex-1"><b className="block">Swap points for Premium days</b><span className="text-sm text-muted-foreground">{cheapest.points.toLocaleString()} points = {cheapest.days} days · you have {points.toLocaleString()}</span></span>
          <span className="text-2xl leading-none">›</span>
        </button> : null}
      </div>
    </DialogContent>
  </Dialog>;
}

/** The price to show for a plan, billing period and country (with any promotion). */
export function priceFor(p: PlanDef, period: Period, country: string, cfg: PremiumConfig, code?: string) {
  const usd = cfg.usdAbroad && !!country && country !== "NG" && basePrice(p, period, true) > 0;
  const pr = finalPrice(cfg, p, period, usd, code);
  const fmt = (n: number) => (usd ? `$${n.toLocaleString()}` : `₦${n.toLocaleString()}`);
  return { available: pr.base > 0, text: fmt(pr.final), was: pr.promo ? fmt(pr.base) : undefined, promo: pr.promo, base: pr.base, final: pr.final, usd };
}
export function priceLabel(p: PlanDef, country: string, cfg: PremiumConfig) {
  const m = priceFor(p, "month", country, cfg);
  if (m.available) return `${m.text} / month`;
  const y = priceFor(p, "year", country, cfg);
  return y.available ? `${y.text} / year` : "Custom pricing";
}

/** Use one of a daily-limited feature. Returns false (and explains) when the limit is reached. */
export async function consumeFeature(feature: string): Promise<boolean> {
  const r = (await callPremium("use", { feature })) as { ok?: boolean; error?: string; premium?: boolean };
  if (r.ok !== false || !r.error) return true;
  let kidMode = false; try { kidMode = localStorage.getItem("ilm:kid") === "1"; } catch { /* ignore */ }
  if (kidMode && !r.premium) { window.dispatchEvent(new CustomEvent("ilm:askGrownup", { detail: { uid: auth.currentUser?.uid ?? "" } })); return false; }
  if (r.premium) toast.error(`${r.error} Please come back tomorrow.`);
  else toast.error(`${r.error} Get Premium for more.`, { action: { label: "Go Premium", onClick: () => { window.location.href = "/app?s=rewards"; } }, duration: 8000 });
  return false;
}
/** Whether a tick-box feature is Premium-only. */
export const premiumOnly = (cfg: PremiumConfig, id: string) => !!cfg.ticks?.[id];

/** A reciter dropdown that free users can't change when "Choice of reciter" is Premium. */
export function LockableSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { premium, config } = usePremium();
  const locked = !!config.ticks?.reciters && !premium;
  return <>
    <select {...props} disabled={locked || props.disabled} />
    {locked && <span className="mt-1 block text-xs font-normal normal-case text-muted-foreground">👑 Choosing a reciter is a Premium feature.</span>}
  </>;
}
/** A worksheet link that shows a Premium note to free users when worksheets are Premium. */
export function WorksheetLink({ url, className }: { url: string; className?: string }) {
  const { premium, config } = usePremium();
  if (config.ticks?.worksheets && !premium) return <p className={className ?? "mt-1 text-sm font-semibold text-muted-foreground"}>📄 Worksheet: Premium</p>;
  return <a href={url} target="_blank" rel="noreferrer" className={className ?? "mt-1 inline-block text-sm font-semibold underline"}>Download the worksheet</a>;
}

const qBox = "h-10 w-full border-2 border-foreground bg-background px-3 text-sm";

/** "Ask for a quote": a short form, then a thank-you message (and emails). */
export function QuoteButton({ className }: { className?: string }) {
  const [open, setOpen] = useLocalState(false);
  const [sent, setSent] = useLocalState(false);
  const [busy, setBusy] = useLocalState(false);
  const [f, setF] = useLocalState({ org: "", adults: 1, kids: 0, phone: "", note: "" });
  const submit = async () => {
    setBusy(true);
    const r = await callPremium("requestQuote", f);
    setBusy(false);
    if (r.ok) setSent(true); else toast.error(r.error ?? "Couldn't send. Try again.");
  };
  return <>
    <button className={className ?? "mt-5 w-full border-2 border-foreground bg-background px-4 py-2 font-semibold"} onClick={() => { setOpen(true); setSent(false); }}>Ask for a quote</button>
    {open && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-md border-2 border-foreground bg-background p-5 shadow-brutal" onClick={(e) => e.stopPropagation()}>
        {sent ? <>
          <p className="text-4xl">✅</p>
          <h2 className="mt-2 font-serif text-3xl">Thank you!</h2>
          <p className="mt-2 text-sm">We’ve received your request. Our team will review it and email you a payment link, usually within 1–2 working days. We’ve also sent you a confirmation email.</p>
          <button className="mt-5 w-full border-2 border-foreground bg-primary px-4 py-2 font-bold" onClick={() => setOpen(false)}>Done</button>
        </> : <>
          <h2 className="font-serif text-3xl">Ask for a quote</h2>
          <p className="mt-1 text-sm text-muted-foreground">For schools, madrasahs and large families. Tell us what you need.</p>
          <div className="mt-4 grid gap-3">
            <label className="text-xs font-bold uppercase">School, madrasah or family name<input className={qBox} value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold uppercase">Adults<input type="number" min={1} className={qBox} value={f.adults} onChange={(e) => setF({ ...f, adults: Math.max(1, Number(e.target.value) || 1) })} /></label>
              <label className="text-xs font-bold uppercase">Children<input type="number" min={0} className={qBox} value={f.kids} onChange={(e) => setF({ ...f, kids: Math.max(0, Number(e.target.value) || 0) })} /></label>
            </div>
            <label className="text-xs font-bold uppercase">Phone (optional)<input className={qBox} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
            <label className="text-xs font-bold uppercase">Anything else (optional)<textarea className="min-h-20 w-full border-2 border-foreground bg-background p-2 text-sm" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          </div>
          <div className="mt-5 flex gap-2">
            <button className="flex-1 border-2 border-foreground px-4 py-2 font-semibold" onClick={() => setOpen(false)}>Cancel</button>
            <button className="flex-1 border-2 border-foreground bg-primary px-4 py-2 font-bold disabled:opacity-50" disabled={busy} onClick={() => void submit()}>{busy ? "Sending…" : "Send request"}</button>
          </div>
        </>}
      </div>
    </div>}
  </>;
}

/** Private plans an admin approved for this user. */
export function MyCustomPlans() {
  const { config, activatePremium } = usePremium();
  const me = auth.currentUser?.uid;
  const mine = config.plans.filter((p) => !p.visible && p.forUid && p.forUid === me);
  if (!mine.length) return null;
  return <div className="grid gap-3">{mine.map((p) => { const year = (p.priceYearly ?? 0) > 0; const price = year ? p.priceYearly ?? 0 : p.priceMonthly ?? 0; return <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-2 border-foreground bg-secondary p-5 text-secondary-foreground shadow-brutal">
    <div><small className="text-xs font-bold uppercase">Your custom plan</small><p className="font-serif text-2xl">{p.name}</p><p className="text-sm">₦{price.toLocaleString()} per {year ? "year" : "month"} · {p.seats}</p></div>
    <button className="border-2 border-foreground bg-primary px-4 py-2 font-bold text-foreground" onClick={() => activatePremium(p.id, year ? "year" : "month")}>Pay now</button>
  </div>; })}</div>;
}

/** Settings: delete my account (type DELETE + confirm password, or Google). */
export function DeleteMyAccount() {
  const [open, setOpen] = useLocalState(false);
  const [word, setWord] = useLocalState("");
  const [pw, setPw] = useLocalState("");
  const [busy, setBusy] = useLocalState(false);
  const [err, setErr] = useLocalState("");
  const user = auth.currentUser;
  const google = !!user?.providerData.some((p) => p.providerId === "google.com") && !user?.providerData.some((p) => p.providerId === "password");
  const del = async () => {
    if (!user) return;
    if (word !== "DELETE") { setErr("Type DELETE in capital letters."); return; }
    setBusy(true); setErr("");
    try {
      if (google) await reauthenticateWithPopup(user, new GoogleAuthProvider());
      else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? "", pw));
      await user.getIdToken(true);
    } catch { setBusy(false); setErr(google ? "Google confirmation didn’t complete." : "That password isn’t right."); return; }
    const r = await callPremium("deleteMe", { confirm: "DELETE" });
    if (!r.ok) { setBusy(false); setErr(r.error ?? "Couldn't delete your account."); return; }
    await fbSignOut(auth).catch(() => {});
    window.location.href = "/app";
  };
  return <div className="mt-6 border-2 border-destructive p-5">
    <p className="font-serif text-2xl">Delete my account</p>
    <p className="mt-1 text-sm text-muted-foreground">Permanently removes your account and everything in it: progress, XP, points, Premium and saved books. Payment records are kept for our accounts.</p>
    <button onClick={() => { setOpen(true); setWord(""); setPw(""); setErr(""); }} className="mt-4 border-2 border-destructive px-4 py-2 text-sm font-bold text-destructive">Delete my account</button>
    <p className="mt-4 flex flex-wrap gap-4 text-sm font-semibold"><a href="/privacy" target="_blank" rel="noreferrer" className="underline">Privacy Policy</a><a href="/terms" target="_blank" rel="noreferrer" className="underline">Terms of Use</a><a href="/prize-rules" target="_blank" rel="noreferrer" className="underline">Prize Rules</a></p>
    {open && <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => !busy && setOpen(false)}>
      <div className="w-full max-w-md border-2 border-foreground bg-background p-5 shadow-brutal" onClick={(e) => e.stopPropagation()}>
        <p className="font-serif text-3xl">Delete your account?</p>
        <p className="mt-2 text-sm">This can’t be undone. Your progress, XP, points and Premium will be gone.</p>
        <label className="mt-4 block text-xs font-bold uppercase">Type DELETE<input className="mt-1 h-11 w-full border-2 border-foreground bg-background px-3 text-sm" value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="characters" /></label>
        {!google && <label className="mt-3 block text-xs font-bold uppercase">Your password<input type="password" autoComplete="current-password" className="mt-1 h-11 w-full border-2 border-foreground bg-background px-3 text-sm" value={pw} onChange={(e) => setPw(e.target.value)} /></label>}
        {err && <p role="alert" className="mt-3 text-sm font-semibold text-destructive">{err}</p>}
        <div className="mt-5 flex gap-2">
          <button disabled={busy} onClick={() => setOpen(false)} className="flex-1 border-2 border-foreground px-4 py-2 font-semibold">Cancel</button>
          <button disabled={busy || word !== "DELETE" || (!google && !pw)} onClick={() => void del()} className="flex-1 border-2 border-destructive bg-destructive px-4 py-2 font-bold text-white disabled:opacity-50">{busy ? "Deleting…" : google ? "Confirm with Google" : "Delete permanently"}</button>
        </div>
      </div>
    </div>}
  </div>;
}

/** Country → its currency, for "≈ SAR 19" estimates (display only). */
const COUNTRY_CUR: Record<string, string> = {
  SA: "SAR", AE: "AED", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", JO: "JOD", EG: "EGP", MA: "MAD", DZ: "DZD", TN: "TND", TR: "TRY",
  GB: "GBP", US: "USD", CA: "CAD", AU: "AUD", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR", BE: "EUR", IE: "EUR", AT: "EUR", PT: "EUR", FI: "EUR", GR: "EUR",
  GH: "GHS", KE: "KES", ZA: "ZAR", TZ: "TZS", UG: "UGX", SN: "XOF", NE: "XOF", ML: "XOF", BF: "XOF", CI: "XOF", BJ: "XOF", TG: "XOF", CM: "XAF", TD: "XAF", GM: "GMD", SL: "SLE", LR: "LRD", GN: "GNF", SD: "SDG",
  PK: "PKR", IN: "INR", BD: "BDT", MY: "MYR", ID: "IDR", SG: "SGD",
};
export function useFx(country: string) {
  const cur = COUNTRY_CUR[country] ?? "";
  const [rates, setRates] = useLocalState<Record<string, number> | null>(null);
  useFxEffect(() => { if (!cur || country === "NG") return; fetch("/api/fx").then((r) => r.json()).then((j: { rates?: Record<string, number> }) => setRates(j.rates ?? null)).catch(() => {}); }, [cur, country]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur || country === "NG" || !rates?.[cur]) return null;
  return {
    cur,
    fmt: (amount: number, from: "USD" | "NGN") => {
      const usd = from === "USD" ? amount : amount / (rates.NGN || 1);
      return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: ["KWD", "BHD", "OMR", "JOD"].includes(cur) ? 1 : 0 }).format(usd * rates[cur]);
    },
  };
}

/** Kids: open "Show your mum or dad". */
export function askGrownUp() { window.dispatchEvent(new CustomEvent("ilm:askGrownup", { detail: { uid: auth.currentUser?.uid ?? "" } })); }
