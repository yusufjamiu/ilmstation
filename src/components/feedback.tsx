import { useEffect, useRef, useState } from "react";
import { MessageSquarePlus, X } from "lucide-react";
import { toast } from "sonner";
import { onAuthStateChanged } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useLanguage } from "@/components/language";
import { cn } from "@/lib/utils";

/* Feedback: a floating button on every screen during the beta; after that, You → Send feedback
   opens the same form (any code can open it with openFeedback()). */
export const openFeedback = () => window.dispatchEvent(new Event("ilm:feedback"));
import { BETA_END } from "@/lib/beta"; // the button hides itself from this day (Lagos time)
const KINDS = [
  { id: "bug", label: "Something's wrong", emoji: "🐞" },
  { id: "idea", label: "An idea", emoji: "💡" },
  { id: "other", label: "Other", emoji: "💬" },
] as const;

/** Beta testers open the app with ?beta=1 (the link shared in the testers group). Their profile is tagged
    betaTester: true, so admins can tell testers apart (Users filter, Feedback tag) and reward them later. */
function useBetaTag() {
  useEffect(() => {
    // the tester link only marks people while the beta runs; after that ?beta=1 does nothing
    const betaOn = new Date(Date.now() + 3600_000).toISOString().slice(0, 10) < BETA_END;
    try { if (betaOn && new URLSearchParams(location.search).get("beta") === "1") localStorage.setItem("iq_beta", "1"); } catch { /* ignore */ }
    return onAuthStateChanged(auth, (u) => {
      let tagged = false; try { tagged = localStorage.getItem("iq_beta") === "1" && localStorage.getItem(`iq_beta_done_${u?.uid}`) !== "1"; } catch { /* ignore */ }
      if (!u || !tagged) return;
      void setDoc(doc(db, "profiles", u.uid), { betaTester: true, betaAt: Date.now() }, { merge: true })
        .then(() => { try { localStorage.setItem(`iq_beta_done_${u.uid}`, "1"); } catch { /* ignore */ } }).catch(() => {});
    });
  }, []);
}

export function FeedbackButton({ screen }: { screen: string }) {
  useBetaTag();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("bug");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // screenshot mode: open the app once with ?shots=1 to hide this button (and ?shots=0 to bring it back)
  const [shots, setShots] = useState(false);
  useEffect(() => { try { const q = new URLSearchParams(location.search).get("shots"); if (q === "1") localStorage.setItem("iq_shots", "1"); if (q === "0") localStorage.removeItem("iq_shots"); setShots(localStorage.getItem("iq_shots") === "1"); } catch { /* ignore */ } }, []);
  const beta = !shots && new Date(Date.now() + 3600_000).toISOString().slice(0, 10) < BETA_END;
  // You → Send feedback opens the form and brings the button back if it was hidden
  useEffect(() => { const f = () => { setOpen(true); setShots(false); try { localStorage.removeItem("iq_shots"); } catch { /* ignore */ } }; window.addEventListener("ilm:feedback", f); return () => window.removeEventListener("ilm:feedback", f); }, []);
  // press and hold the button for 2 seconds to hide it (for store screenshots)
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null); const held = useRef(false);
  const press = () => { held.current = false; hold.current = setTimeout(() => { held.current = true; setShots(true); try { localStorage.setItem("iq_shots", "1"); } catch { /* ignore */ } toast("Feedback button hidden. To bring it back: You → Send feedback."); }, 2000); };
  const release = () => { if (hold.current) clearTimeout(hold.current); hold.current = null; };

  const send = async () => {
    if (text.trim().length < 3) { toast.error("Please write a little more."); return; }
    setBusy(true);
    try {
      const tok = await auth.currentUser?.getIdToken().catch(() => "");
      const r = await fetch("/api/feedback", {
        method: "POST", headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
        body: JSON.stringify({ text, kind, screen, url: location.pathname + location.search, ua: navigator.userAgent, w: innerWidth, h: innerHeight, lang }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't send");
      toast.success("Jazakallahu khayran! We got your feedback.");
      setText(""); setOpen(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send. Please try again."); }
    setBusy(false);
  };

  return <>
    {beta && <button onClick={() => { if (!held.current) setOpen(true); held.current = false; }} onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()} aria-label="Send feedback"
      className="fixed bottom-24 right-3 z-40 flex items-center gap-2 rounded-full border-2 border-foreground bg-[#ffd966] px-4 py-2 text-sm font-extrabold text-[#1c1a17] shadow-brutal-sm lg:bottom-6 lg:right-6">
      <MessageSquarePlus className="size-4" /> Feedback
    </button>}
    {open && <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-3 sm:place-items-center" onClick={() => !busy && setOpen(false)}>
      <div className="iq-rise w-full max-w-md rounded-[24px] border-2 border-foreground bg-background p-5 shadow-brutal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="font-serif text-2xl">Send feedback</p><p className="text-sm text-muted-foreground">Tell us what happened or what you'd love to see. We read every message.</p></div>
          <button onClick={() => setOpen(false)} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-foreground"><X className="size-4" /></button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {KINDS.map((k) => <button key={k.id} onClick={() => setKind(k.id)} className={cn("rounded-full border-2 border-foreground px-3 py-1.5 text-sm font-bold", kind === k.id ? "bg-[#ffd966] text-[#1c1a17]" : "bg-background")}>{k.emoji} {k.label}</button>)}
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={2000} autoFocus
          placeholder={kind === "bug" ? "What did you tap, and what went wrong?" : kind === "idea" ? "What would make IlmStation better for you?" : "Write your message"}
          className="mt-3 w-full rounded-2xl border-2 border-foreground bg-background p-3 text-base" />
        <p className="mt-1 text-xs text-muted-foreground">We also send the screen you're on and your phone type, so we can find the problem.</p>
        <button disabled={busy} onClick={() => void send()} className="mt-4 w-full rounded-2xl border-2 border-foreground bg-[#1f4d3a] py-3 text-lg font-extrabold text-white shadow-brutal-sm disabled:opacity-60">{busy ? "Sending…" : "Send"}</button>
      </div>
    </div>}
  </>;
}
