import { useEffect, useRef, useState } from "react";
import { ImagePlus, MessageSquarePlus, X } from "lucide-react";
import { toast } from "sonner";
import { onAuthStateChanged } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useLanguage } from "@/components/language";
import { cn } from "@/lib/utils";
import { appPlatform } from "@/lib/android";
import { lastQuestion } from "@/lib/now-question";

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
    // anyone using the Android or iPhone app during the beta is a tester too (they joined through the stores)
    const app = appPlatform();
    try { if (betaOn && (new URLSearchParams(location.search).get("beta") === "1" || app)) localStorage.setItem("iq_beta", "1"); } catch { /* ignore */ }
    return onAuthStateChanged(auth, (u) => {
      let tagged = false; try { tagged = localStorage.getItem("iq_beta") === "1" && localStorage.getItem(`iq_beta_done_${u?.uid}`) !== "1"; } catch { /* ignore */ }
      if (!u || !tagged) return;
      void setDoc(doc(db, "profiles", u.uid), { betaTester: true, betaAt: Date.now(), ...(app ? { betaApp: app } : {}) }, { merge: true })
        .then(() => { try { localStorage.setItem(`iq_beta_done_${u.uid}`, "1"); } catch { /* ignore */ } }).catch(() => {});
    });
  }, []);
}

/** Shrinks a photo on the phone (longest side 1280px, JPEG) so it uploads fast and fits in storage. */
function shrink(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      for (const [side, q] of [[1280, 0.7], [1000, 0.6], [800, 0.5]] as const) {
        const k = Math.min(1, side / Math.max(img.width, img.height)); const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        const d = c.toDataURL("image/jpeg", q); if (d.length < 850_000) return res(d);
      }
      rej(new Error("That picture is too big."));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Couldn't read that picture.")); };
    img.src = url;
  });
}

export function FeedbackButton({ screen }: { screen: string }) {
  useBetaTag();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("bug");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pics, setPics] = useState<string[]>([]);
  const pick = async (files: FileList | null) => {
    for (const f of Array.from(files ?? []).slice(0, 3 - pics.length)) {
      try { const d = await shrink(f); setPics((p) => (p.length < 3 ? [...p, d] : p)); } catch (e) { toast.error((e as Error).message); }
    }
  };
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
        body: JSON.stringify({ text, kind, screen, url: location.pathname + location.search, ua: navigator.userAgent, w: innerWidth, h: innerHeight, lang, images: pics, question: lastQuestion() }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't send");
      toast.success("Jazakallahu khayran! We got your feedback.");
      setText(""); setPics([]); setOpen(false);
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
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {pics.map((d, i) => <div key={i} className="relative">
            <img src={d} alt="" className="size-16 rounded-xl border-2 border-foreground object-cover" />
            <button onClick={() => setPics((p) => p.filter((_, j) => j !== i))} aria-label="Remove picture" className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border-2 border-foreground bg-background"><X className="size-3" /></button>
          </div>)}
          {pics.length < 3 && <label className="flex h-16 cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-foreground px-3 text-sm font-bold">
            <ImagePlus className="size-5" /> {pics.length ? "Add more" : "Add screenshot"}
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
          </label>}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">We also send the screen you're on and your phone type, so we can find the problem.</p>
        <button disabled={busy} onClick={() => void send()} className="mt-4 w-full rounded-2xl border-2 border-foreground bg-[#1f4d3a] py-3 text-lg font-extrabold text-white shadow-brutal-sm disabled:opacity-60">{busy ? "Sending…" : "Send"}</button>
      </div>
    </div>}
  </>;
}
