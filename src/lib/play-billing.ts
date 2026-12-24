/* Google Play Billing inside the Android app (a Trusted Web Activity built with Play Billing switched on).
   Each Premium plan is a Play subscription named <plan>_<monthly|yearly>, e.g. individual_monthly.
   The server checks every purchase with Google before giving Premium (play-server.ts). */
import { useEffect, useState } from "react";
import { appPlatform } from "./android";

const PLAY = "https://play.google.com/billing";
type Item = { itemId: string; title?: string; price: { currency: string; value: string } };
type Purchase = { itemId: string; purchaseToken: string };
type Service = { getDetails(ids: string[]): Promise<Item[]>; listPurchases(): Promise<Purchase[]> };
type Call = (action: string, data: Record<string, unknown>) => Promise<{ ok?: boolean; error?: string; until?: number }>;

export const playSku = (planId: string, period: "month" | "year" | string) => `${planId}_${period === "year" ? "yearly" : "monthly"}`;

let svc: Promise<Service | null> | null = null;
/** The Play Billing service, or null outside the Android app (or on an old build without billing). */
export function playService(): Promise<Service | null> {
  if (!svc) svc = (async () => {
    if (appPlatform() !== "android") return null;
    const get = (window as unknown as { getDigitalGoodsService?: (m: string) => Promise<Service> }).getDigitalGoodsService;
    if (!get) return null;
    try { return await get(PLAY); } catch { return null; }
  })();
  return svc;
}

/** Play's own prices (in the buyer's currency) for these subscriptions. */
/** Play prices as numbers (for "Save 17%" and "≈ ₦313 / month"), filled by playPrices. */
export const playAmounts: Record<string, { value: number; currency: string }> = {};
export async function playPrices(ids: string[]): Promise<Record<string, string>> {
  const s = await playService();
  if (!s || !ids.length) return {};
  try {
    const items = await s.getDetails(ids);
    items.forEach((i) => { playAmounts[i.itemId] = { value: Number(i.price.value), currency: i.price.currency }; });
    return Object.fromEntries(items.map((i) => [i.itemId, new Intl.NumberFormat(undefined, { style: "currency", currency: i.price.currency }).format(Number(i.price.value))]));
  } catch { return {}; }
}

/** Prices for every plan and period that exists on Play; null outside the Android app. */
export function usePlayPrices(planIds: string[]): Record<string, string> | null {
  const [prices, setPrices] = useState<Record<string, string> | null>(null);
  const key = planIds.join(",");
  useEffect(() => {
    let live = true;
    void playService().then(async (s) => {
      if (!s) return;
      const p = await playPrices(planIds.flatMap((id) => [playSku(id, "month"), playSku(id, "year")]));
      if (live) setPrices(p);
    });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return prices;
}

/** Opens Google Play's payment sheet, then asks our server to check the purchase and give Premium. */
export async function buyOnPlay(sku: string, call: Call): Promise<{ ok?: boolean; error?: string; until?: number; cancelled?: boolean }> {
  const s = await playService();
  if (!s) return { ok: false, error: "Google Play payments aren't available. Update the app from Play Store." };
  let res: PaymentResponse;
  try {
    const req = new PaymentRequest([{ supportedMethods: PLAY, data: { sku } }], { total: { label: "Total", amount: { currency: "USD", value: "0" } } });
    res = await req.show();
  } catch { return { ok: false, cancelled: true }; }
  const token = (res.details as { purchaseToken?: string } | undefined)?.purchaseToken ?? "";
  const r = token ? await call("play", { token, sku }) : { ok: false, error: "Google Play didn't return the purchase. Try again." };
  try { await res.complete(r.ok ? "success" : "fail"); } catch { /* sheet already closed */ }
  return r;
}

/** On each open: send Play subscriptions to the server so renewals (and purchases made on another phone) count. */
export async function restorePlay(call: Call): Promise<number> {
  const s = await playService();
  if (!s) return 0;
  let best = 0;
  try {
    for (const p of await s.listPurchases()) {
      const r = await call("play", { token: p.purchaseToken, sku: p.itemId, restore: true });
      if (r.ok && r.until) best = Math.max(best, r.until);
    }
  } catch { /* offline: try next time */ }
  return best;
}
