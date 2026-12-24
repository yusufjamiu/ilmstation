import { useEffect, useState } from "react";
import { ANDROID_NO_PAY, appPlatform } from "@/lib/android";
import { buyOnPlay, playSku, usePlayPrices } from "@/lib/play-billing";
import { callPremium } from "@/components/premium";
import { createPortal } from "react-dom";

const post = (action: string, data: Record<string, unknown>) =>
  fetch("/api/premium", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, data }) })
    .then((r) => r.json()).catch(() => ({ ok: false, error: "Something went wrong. Try again." }));
const naira = (n: number) => `₦${n.toLocaleString()}`;

/** Kids: free limit reached → "Show your mum or dad" → grown-up check → pay the child plan here. */
export function AskGrownUp() {
  const [uid, setUid] = useState<string | null>(null);
  const [step, setStep] = useState<"kid" | "gate" | "pay">("kid");
  const [q, setQ] = useState({ a: 7, b: 8 });
  const [ans, setAns] = useState("");
  const [info, setInfo] = useState<{ month: number; year: number; points: string[] } | null>(null);
  const [email, setEmail] = useState("");
  const [period, setPeriod] = useState<"month" | "year">("month");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const plat = appPlatform();
  const play = usePlayPrices(plat === "android" ? ["child"] : []);

  useEffect(() => {
    const h = (e: Event) => { setUid(((e as CustomEvent).detail?.uid as string) || ""); setStep("kid"); setAns(""); setErr(""); setInfo(null); };
    window.addEventListener("ilm:askGrownup", h);
    return () => window.removeEventListener("ilm:askGrownup", h);
  }, []);
  if (uid === null || typeof document === "undefined") return null;
  const close = () => setUid(null);
  const toGate = () => { setQ({ a: 6 + Math.floor(Math.random() * 4), b: 3 + Math.floor(Math.random() * 7) }); setAns(""); setErr(""); setStep("gate"); };
  const checkGate = () => {
    if (Number(ans) !== q.a * q.b) { setErr("That's not right. Please ask a grown-up."); return; }
    setErr(""); setStep("pay");
    void post("guestInfo", { child: uid }).then((r) => { if (r.ok) setInfo(r); else setErr(r.error ?? "Not available right now."); });
  };
  const pay = async () => {
    if (plat === "ios") { setErr(ANDROID_NO_PAY); return; }
    if (plat === "android") {
      // Google Play: the payment goes to this child's own account (it is signed in here)
      setErr(""); setBusy(true);
      const r = await buyOnPlay(playSku("child", period), callPremium);
      setBusy(false);
      if (r.ok) close(); else if (!r.cancelled) setErr(r.error ?? "The payment didn't go through.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr("Enter a valid email for your receipt."); return; }
    setErr(""); setBusy(true);
    const r = await post("guestCheckout", { child: uid, email: email.trim(), period });
    setBusy(false);
    if (r.ok && r.url) window.location.href = r.url; else setErr(r.error ?? "Couldn't start the payment.");
  };
  const btn = "h-12 w-full rounded-2xl text-base font-bold";

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/40 p-3 sm:items-center" onClick={close}>
      <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl border-2 border-foreground bg-background p-5 text-center" onClick={(e) => e.stopPropagation()}>
        {step === "kid" && <>
          <div className="text-5xl">🌟</div>
          <h3 className="mt-2 font-serif text-2xl">That's all for free today!</h3>
          <p className="mt-1 text-sm text-muted-foreground">Show your mum or dad to unlock more.</p>
          {!uid ? <p className="mt-3 text-sm">Please log in again.</p> : <button type="button" onClick={toGate} className={`${btn} mt-4 bg-primary`}>👪 I'm a grown-up</button>}
          <button type="button" onClick={close} className="mt-3 text-sm font-bold underline">Maybe later</button>
        </>}
        {step === "gate" && <>
          <h3 className="font-serif text-2xl">For grown-ups</h3>
          <p className="mt-1 text-sm text-muted-foreground">What is {q.a} × {q.b}?</p>
          <input inputMode="numeric" value={ans} onChange={(e) => setAns(e.target.value.replace(/\D/g, ""))} className="mx-auto mt-3 block h-12 w-32 rounded-xl border-2 border-foreground bg-background text-center text-xl" />
          {err && <p className="mt-2 text-sm font-semibold text-destructive">{err}</p>}
          <button type="button" onClick={checkGate} className={`${btn} mt-4 bg-primary`}>Continue</button>
          <button type="button" onClick={close} className="mt-3 text-sm font-bold underline">Cancel</button>
        </>}
        {step === "pay" && <div className="text-left">
          <h3 className="text-center font-serif text-2xl">Premium for your child</h3>
          {!info && !err && <p className="mt-3 text-center text-sm">Loading…</p>}
          {info && <>
            <ul className="mt-3 space-y-1 text-sm">{info.points.map((p) => <li key={p}>✓ {p}</li>)}</ul>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(info.month > 0 || !!play?.[playSku("child", "month")]) && <button type="button" onClick={() => setPeriod("month")} className={`rounded-2xl border-2 border-foreground p-3 text-left ${period === "month" ? "bg-primary" : ""}`}><small className="block text-xs font-bold uppercase">Monthly</small><b className="text-lg">{play?.[playSku("child", "month")] ?? naira(info.month)}</b></button>}
              {(info.year > 0 || !!play?.[playSku("child", "year")]) && <button type="button" onClick={() => setPeriod("year")} className={`rounded-2xl border-2 border-foreground p-3 text-left ${period === "year" ? "bg-primary" : ""}`}><small className="block text-xs font-bold uppercase">Yearly</small><b className="text-lg">{play?.[playSku("child", "year")] ?? naira(info.year)}</b></button>}
            </div>
            {plat !== "android" && <label className="mt-4 block text-xs font-bold uppercase">Your email (for the receipt)
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1 block h-12 w-full rounded-xl border-2 border-foreground bg-background px-3 text-base normal-case" />
            </label>}
          </>}
          {err && <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{err}</p>}
          {info && <button type="button" disabled={busy} onClick={pay} className={`${btn} mt-4 bg-foreground text-background disabled:opacity-60`}>{plat === "android" ? (busy ? "Opening Google Play…" : "Continue with Google Play") : busy ? "Opening Paystack…" : `Pay ${naira(period === "year" ? info.year : info.month)} with Paystack`}</button>}
          <button type="button" onClick={close} className="mt-3 block w-full text-center text-sm font-bold underline">Cancel</button>
        </div>}
      </div>
    </div>, document.body);
}
