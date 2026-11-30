import { useState } from "react";
import { Ticket } from "lucide-react";
import { toast } from "sonner";
import { callPremium } from "@/components/premium";

/** "Have a code?" on the Premium tab (also filled in from a ?code= link). */
export function PromoBox() {
  const [code, setCode] = useState(() => { try { return localStorage.getItem("iq_promo_code") ?? ""; } catch { return ""; } });
  const [busy, setBusy] = useState(false);
  const apply = async () => {
    const c = code.trim().toUpperCase(); if (!c) return;
    setBusy(true);
    const r = (await callPremium("redeemCode", { code: c })) as { ok?: boolean; error?: string; days?: number };
    setBusy(false);
    if (r.ok) { toast.success(`Premium added: ${r.days ?? ""} days. Enjoy!`); setCode(""); try { localStorage.removeItem("iq_promo_code"); } catch { /* */ } }
    else toast.error(r.error ?? "That code didn't work.");
  };
  return <div className="mb-5 rounded-2xl border-[1.5px] border-foreground bg-card p-4">
    <p className="flex items-center gap-2 font-bold"><Ticket className="size-5" /> Have a code?</p>
    <div className="mt-2 flex gap-2">
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="Enter code" aria-label="Promo code"
        className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-foreground bg-background px-3 font-mono uppercase tracking-wider" />
      <button type="button" disabled={busy || !code} onClick={() => void apply()} className="h-11 shrink-0 rounded-xl bg-[#1c1a17] px-5 text-sm font-bold text-white disabled:opacity-40">{busy ? "Checking…" : "Apply"}</button>
    </div>
  </div>;
}
