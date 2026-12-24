/* Choosing a Premium plan: Monthly / Yearly switch, plan cards, what you get, one Continue button.
   Used on the Premium tab and as a pop-up (openPlans()) wherever someone taps "Get Premium".
   In the Android app the prices come from Google Play; on the web from Admin → Premium. */
import { useEffect, useState } from "react";
import { Check, Crown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { askGrownUp, priceFor, QuoteButton, usePremium } from "@/components/premium";
import { FEATURE_LIMITS, FEATURE_TICKS, isQuote, type PlanDef, type PremiumConfig } from "@/lib/premium-config";
import { playAmounts, playSku, usePlayPrices } from "@/lib/play-billing";
import { appPlatform } from "@/lib/android";
import { cn } from "@/lib/utils";

type Per = "month" | "year";
type Price = { text: string; value?: number; currency?: string; was?: string };

/** Opens the plan picker pop-up from anywhere. */
export function openPlans() {
  try { if (localStorage.getItem("ilm:kid") === "1") { askGrownUp(); return; } } catch { /* ignore */ }
  window.dispatchEvent(new Event("ilm:plans"));
}

/** What Premium really gives, from the limits and ticks in Admin → Premium (so it never goes out of date). */
const PERK: Record<string, [string, string]> = { // id → [Premium line, what free users get]
  ilmbot: ["IlmBot questions", "questions"], bot: ["IlmBot questions", "questions"], quickquiz: ["Quick Quiz rounds", "rounds"], duels: ["live duels", "duels"],
  halaqah: ["Family Halaqah games", "games"], myquiz: ["quiz sets made from your notes", "sets"], compete: ["competitions to host", "competitions"],
  voice: ["Hifz voice checking", "minutes"], lessons: ["study lessons", "lessons"], cards: ["cards to create and share", "cards"],
};
const TICK: Record<string, string> = { worksheets: "Download study worksheets (PDF)", reciters: "Choose your reciter for Hifz and Al-Kahf", report: "Weekly progress report by email" };
function perks(cfg: PremiumConfig): { text: string; free?: string }[] {
  const seen = new Set<string>(); const out: { text: string; free?: string }[] = [];
  for (const f of FEATURE_LIMITS) {
    const c = cfg.features[f.id]; const k = PERK[f.id]; if (!c?.on || !k || !(c.free > 0) || seen.has(k[0])) continue; seen.add(k[0]);
    if (c.premium && c.premium <= c.free) continue;
    out.push({ text: c.premium ? `${c.premium} ${k[0]} a day` : `Unlimited ${k[0]}`, free: `Free: ${c.free} ${c.free === 1 ? k[1].replace(/s$/, "") : k[1]} a day` });
  }
  for (const t of FEATURE_TICKS) if (cfg.ticks[t.id] && TICK[t.id]) out.push({ text: TICK[t.id] });
  return out;
}

const money = (v: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: v >= 100 ? 0 : 2 }).format(v);

export function PlanPicker({ onChosen }: { onChosen?: () => void }) {
  const { config, activatePremium, country } = usePremium();
  const plans = config.plans.filter((p) => p.visible && !isQuote(p));
  const quotes = config.plans.some((p) => p.visible && isQuote(p));
  const play = usePlayPrices(plans.map((p) => p.id));
  const plat = appPlatform();

  const priceOf = (p: PlanDef, per: Per): Price | null => {
    if (play) { const sku = playSku(p.id, per); const t = play[sku]; return t ? { text: t, value: playAmounts[sku]?.value, currency: playAmounts[sku]?.currency } : null; }
    const pr = priceFor(p, per, country, config);
    return pr.available ? { text: pr.text, value: pr.final, currency: pr.usd ? "USD" : "NGN", was: pr.was } : null;
  };
  const saveOf = (p: PlanDef) => { const m = priceOf(p, "month")?.value; const y = priceOf(p, "year")?.value; return m && y && y < m * 12 ? Math.round((1 - y / (m * 12)) * 100) : 0; };

  const hasYear = plans.some((p) => priceOf(p, "year"));
  const hasMonth = plans.some((p) => priceOf(p, "month"));
  const [per, setPer] = useState<Per>("month");
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (!touched) setPer(hasYear ? "year" : "month"); }, [hasYear, touched]); // best value first, until they choose
  const list = plans.filter((p) => priceOf(p, per));
  const [pick, setPick] = useState<string>("");
  const chosen = list.find((p) => p.id === pick) ?? list[0];
  const bestSave = Math.max(0, ...plans.map(saveOf));
  const cp = chosen ? priceOf(chosen, per) : null;

  if (!plans.length) return <p className="text-sm text-muted-foreground">No plans are available right now.</p>;
  return <div className="grid gap-4">
    {hasYear && hasMonth && <div className="grid grid-cols-2 rounded-full border-2 border-foreground bg-muted p-1">
      {(["month", "year"] as const).map((x) => <button key={x} type="button" onClick={() => { setPer(x); setTouched(true); }}
        className={cn("relative flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-bold transition-colors", per === x ? "bg-foreground text-background" : "text-foreground")}>
        {x === "month" ? "Monthly" : "Yearly"}
        {x === "year" && bestSave > 0 && <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase", per === x ? "bg-primary text-[#1c1a17]" : "bg-primary text-[#1c1a17]")}>Save {bestSave}%</span>}
      </button>)}
    </div>}

    <div className="grid gap-3" role="radiogroup">
      {list.map((p, i) => {
        const pr = priceOf(p, per)!; const on = chosen?.id === p.id; const save = per === "year" ? saveOf(p) : 0;
        const perMonth = per === "year" && pr.value && pr.currency ? money(pr.value / 12, pr.currency) : "";
        return <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setPick(p.id)}
          className={cn("relative flex w-full items-center gap-3 rounded-3xl border-2 p-4 text-left transition-all", on ? "border-foreground bg-primary/15 shadow-brutal-sm" : "border-foreground/25 bg-background")}>
          {i === 0 && list.length > 1 && <span className="absolute -top-2.5 right-4 rounded-full border-2 border-foreground bg-primary px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#1c1a17]">Most popular</span>}
          <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 border-foreground", on && "bg-primary")}>{on && <span className="size-2.5 rounded-full bg-[#1c1a17]" />}</span>
          <span className="min-w-0 flex-1">
            <b className="block font-serif text-2xl font-normal leading-tight">{p.name}</b>
            <span className="block text-xs text-muted-foreground">{p.seats}</span>
            {save > 0 && <span className="mt-1 inline-block rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold uppercase text-background">Save {save}%</span>}
          </span>
          <span className="shrink-0 text-right">
            {pr.was && <span className="block text-xs text-muted-foreground line-through">{pr.was}</span>}
            <b className="block text-lg leading-tight">{pr.text}</b>
            <span className="block text-xs text-muted-foreground">{per === "year" ? "per year" : "per month"}</span>
            {perMonth && <span className="block text-[11px] font-semibold">≈ {perMonth} / month</span>}
          </span>
        </button>;
      })}
    </div>

    {chosen && <div className="rounded-3xl border-2 border-foreground/15 bg-muted/60 p-4">
      <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">What you get</p>
      <ul className="grid gap-2 text-sm">
        {[...chosen.points.map((x) => ({ text: x, free: "" })), ...perks(config)].map((x) => <li key={x.text} className="flex gap-2.5">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[#1c1a17]"><Check className="size-3" strokeWidth={3} /></span>
          <span className="min-w-0">{x.text}{x.free && <span className="block text-xs text-muted-foreground">{x.free}</span>}</span>
        </li>)}
      </ul>
    </div>}

    <button type="button" disabled={!chosen || !cp} onClick={() => { if (!chosen) return; activatePremium(chosen.id, per); onChosen?.(); }}
      className="w-full rounded-full border-2 border-foreground bg-primary px-5 py-4 text-base font-extrabold text-[#1c1a17] shadow-brutal-sm transition-transform active:translate-y-0.5 disabled:opacity-50">
      {cp ? `Continue · ${cp.text} / ${per === "year" ? "year" : "month"}` : "Continue"}
    </button>
    <p className="-mt-1 text-center text-xs text-muted-foreground">
      {plat === "android" ? "Billed through Google Play. Cancel anytime in Play Store › Subscriptions." : plat === "ios" ? "Premium can't be bought in the iPhone app yet." : "Secure payment with Paystack. Premium starts as soon as you've paid."}
    </p>
    {quotes && plat !== "android" && <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-foreground/30 p-3 text-sm">
      <span>Schools, madrasahs or big families?</span>
      <QuoteButton className="shrink-0 rounded-full border-2 border-foreground px-3 py-1.5 text-xs font-bold" />
    </div>}
  </div>;
}

/** The pop-up. Put once near the top of the app; open it with openPlans(). */
export function PlanSheet() {
  const [open, setOpen] = useState(false);
  const { premium } = usePremium();
  useEffect(() => { const f = () => setOpen(true); window.addEventListener("ilm:plans", f); return () => window.removeEventListener("ilm:plans", f); }, []);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogContent className="max-h-[92dvh] overflow-y-auto border-2 border-foreground bg-background p-5 shadow-brutal sm:max-w-md sm:rounded-3xl max-sm:!bottom-0 max-sm:!top-auto max-sm:!max-w-none max-sm:!translate-y-0 max-sm:w-full max-sm:rounded-b-none max-sm:rounded-t-[28px] max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] [&>button.absolute]:grid [&>button.absolute]:size-9 [&>button.absolute]:place-items-center [&>button.absolute]:rounded-full [&>button.absolute]:border-2 [&>button.absolute]:border-foreground [&>button.absolute]:opacity-100">
      <span aria-hidden className="mx-auto -mt-2 mb-1 block h-1.5 w-12 rounded-full bg-foreground/20 sm:hidden" />
      <DialogHeader className="items-center pr-0 text-center sm:text-center">
        <span className="grid size-14 place-items-center rounded-2xl border-2 border-foreground bg-primary text-[#1c1a17] shadow-brutal-sm"><Crown className="size-7" /></span>
        <p className="mt-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">IlmStation Premium</p>
        <DialogTitle className="font-serif text-4xl font-normal leading-none">{premium ? "Change your plan" : "Unlock everything"}</DialogTitle>
        <DialogDescription>Every Premium book, lesson and quiz topic.</DialogDescription>
      </DialogHeader>
      <PlanPicker onChosen={() => setOpen(false)} />
    </DialogContent>
  </Dialog>;
}
