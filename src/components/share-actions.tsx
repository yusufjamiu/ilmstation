import { useState } from "react";
import { Copy, Image as ImageIcon, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";

/** title: big line on the picture (e.g. "I won! 🏆"); cta: line under the card; text: the message sent with the link. */
export type ShareCard = { eyebrow: string; headline: string; sub: string; arabic?: string; meta?: string; title?: string; cta?: string; text?: string; duel?: { me: { name: string; score: number; correct?: number }; them: { name: string; score: number; correct?: number }; topic: string; level: string; rounds: number } };

export function shareText(c: ShareCard) {
  return c.text ?? [c.arabic, c.headline, c.sub, c.eyebrow].filter(Boolean).join("\n");
}

/** The site link, with the sharer's referral code so new sign-ups count as their invites. */
export function shareUrl() {
  if (typeof window === "undefined") return "https://www.ilmstation.com";
  const uid = auth.currentUser?.uid;
  return uid ? `${window.location.origin}/?ref=${uid}` : window.location.origin;
}

type Net = { id: string; label: string; brand: string; path: string; href: (text: string, url: string) => string };

/** Simple Icons brand glyph paths (24x24 viewBox). */
const glyphs = {
  whatsapp: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.83 9.83 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.8 11.8 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.9 11.9 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.82 11.82 0 0 0 20.885 3.6",
  x: "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z",
  facebook: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073",
  telegram: "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0m4.962 7.224c.1-.002.321.023.465.14a.5.5 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024q-.16.036-5.061 3.345-.719.494-1.301.48c-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789q.04-.324.893-.663c3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635",
  linkedin: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065m1.782 13.019H3.555V9h3.564zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z",
  email: "M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.909 1.528-1.146C21.69 2.28 24 3.434 24 5.457",
} as const;

const networks: Net[] = [
  { id: "whatsapp", label: "WhatsApp", brand: "#25D366", path: glyphs.whatsapp, href: (t, u) => `https://wa.me/?text=${encodeURIComponent(`${t}\n${u}`)}` },
  { id: "x", label: "X", brand: "#000000", path: glyphs.x, href: (t, u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}` },
  { id: "facebook", label: "Facebook", brand: "#1877F2", path: glyphs.facebook, href: (t, u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}&quote=${encodeURIComponent(t)}` },
  { id: "telegram", label: "Telegram", brand: "#229ED9", path: glyphs.telegram, href: (t, u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
  { id: "linkedin", label: "LinkedIn", brand: "#0A66C2", path: glyphs.linkedin, href: (_t, u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
  { id: "email", label: "Email", brand: "#6B7280", path: glyphs.email, href: (t, u) => `mailto:?subject=${encodeURIComponent("From IlmStation")}&body=${encodeURIComponent(`${t}\n${u}`)}` },
];

async function copy(text: string, what: string) {
  try { await navigator.clipboard.writeText(text); toast.success(`${what} copied`); }
  catch { toast.error("Could not copy — select the text and copy manually"); }
}

/* ---------- the picture card ---------- */
function rr(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
}
function wrap(x: CanvasRenderingContext2D, text: string, cx: number, y: number, max: number, lh: number) {
  const words = text.split(/\s+/); let line = "";
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (x.measureText(t).width > max && line) { x.fillText(line, cx, y); y += lh; line = w; } else line = t; }
  if (line) { x.fillText(line, cx, y); y += lh; }
  return y;
}
type DuelSide = { name: string; score: number; correct?: number };
export type DuelInfo = { me: DuelSide; them: DuelSide; topic: string; level: string; rounds: number };
const firstName = (n: string) => n.trim().split(/\s+/).slice(0, 2).join(" ") || "Player";
function fitFont(x: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family: string) {
  let s = size;
  for (;;) { x.font = `${weight} ${s}px ${family}`; if (x.measureText(text).width <= maxW || s <= 20) return s; s -= 2; }
}
async function duelImage(d: DuelInfo): Promise<Blob | null> {
  try {
    const W = 1080, H = 1350, SANS = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif", SERIF = "Georgia, 'Times New Roman', serif";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#1f5a43"); g.addColorStop(1, "#0b2219");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // faint 8-point stars
    x.strokeStyle = "rgba(230,184,74,0.08)"; x.lineWidth = 2;
    for (let yy = 60; yy < H; yy += 150) for (let xx = (yy / 150) % 2 ? 0 : 75; xx < W + 75; xx += 150) {
      for (const rot of [0, Math.PI / 4]) { x.save(); x.translate(xx, yy); x.rotate(rot); x.strokeRect(-26, -26, 52, 52); x.restore(); }
    }
    x.textBaseline = "middle";
    // header
    rr(x, 80, 80, 92, 92, 20); x.fillStyle = "#fdf8ec"; x.fill();
    x.fillStyle = "#123528"; x.font = `bold 60px ${SERIF}`; x.textAlign = "center"; x.fillText("I", 126, 128);
    x.textAlign = "left"; x.fillStyle = "#fdf8ec"; x.font = `600 52px ${SERIF}`; x.fillText("IlmStation", 196, 128);
    x.font = `bold 28px ${SANS}`; const pill = "1 VS 1 DUEL"; const pw = x.measureText(pill).width + 48;
    rr(x, W - 80 - pw, 102, pw, 54, 27); x.strokeStyle = "#e6b84a"; x.lineWidth = 3; x.stroke();
    x.fillStyle = "#e6b84a"; x.textAlign = "center"; x.fillText(pill, W - 80 - pw / 2, 129);
    // title
    const byCorrect = d.me.correct != null && d.them.correct != null && d.me.correct !== d.them.correct;
    const win = byCorrect ? (d.me.correct! > d.them.correct! ? d.me : d.them) : d.me.score > d.them.score ? d.me : d.them.score > d.me.score ? d.them : null;
    const title = win ? `${firstName(win.name).split(" ")[0]} wins! 🏆` : "It's a draw! 🤝";
    x.fillStyle = "#fdf8ec"; fitFont(x, title, W - 160, 84, "bold", SANS); x.fillText(title, W / 2, 290);
    x.globalAlpha = 0.85; { const sub = `${win ? `Won by ${Math.abs(d.me.score - d.them.score)} points · ` : ""}${d.topic} · ${d.level} · ${d.rounds} rounds`; fitFont(x, sub, W - 160, 34, "normal", SANS); x.fillText(sub, W / 2, 362); } x.globalAlpha = 1;
    // player cards
    const cardW = 410, cardH = 540, top = 440;
    const side = (p: DuelSide, X: number) => {
      const isWin = win === p;
      x.save(); if (isWin) { x.shadowColor = "rgba(230,184,74,0.75)"; x.shadowBlur = 70; } rr(x, X, top, cardW, cardH, 44); x.fillStyle = isWin ? "#e6b84a" : "#fdf8ec"; x.fill(); x.restore();
      const cx = X + cardW / 2;
      if (isWin) { x.font = `56px ${SANS}`; x.fillText("👑", cx, top + 62); }
      x.beginPath(); x.arc(cx, top + 175, 74, 0, Math.PI * 2); x.fillStyle = "#123528"; x.fill();
      x.fillStyle = "#fdf8ec"; x.font = `bold 72px ${SERIF}`; x.fillText((p.name.trim()[0] ?? "?").toUpperCase(), cx, top + 178);
      const words = p.name.trim().split(/\s+/).filter(Boolean); x.fillStyle = "#2a1c05";
      let lines = [words.join(" ") || "Player"];
      if (fitFont(x, lines[0]!, cardW - 50, 44, "bold", SANS) < 34 && words.length > 1) { const h = Math.ceil(words.length / 2); lines = [words.slice(0, h).join(" "), words.slice(h).join(" ")]; }
      const fs = Math.min(...lines.map((l) => fitFont(x, l, cardW - 50, lines.length > 1 ? 38 : 44, "bold", SANS)));
      x.font = `bold ${fs}px ${SANS}`;
      if (lines.length > 1) { x.fillText(lines[0]!, cx, top + 280); x.fillText(lines[1]!, cx, top + 286 + fs); } else x.fillText(lines[0]!, cx, top + 300);
      const sc = String(p.score); fitFont(x, sc, cardW - 60, lines.length > 1 ? 108 : 128, "normal", SERIF); x.fillText(sc, cx, lines.length > 1 ? top + 420 : top + 410);
      x.font = `bold 26px ${SANS}`; x.globalAlpha = 0.75; x.fillText(p.correct != null ? `${isWin ? "WINNER · " : ""}${p.correct}/${d.rounds} correct` : isWin ? "WINNER" : "POINTS", cx, top + 500); x.globalAlpha = 1;
    };
    side(d.me, 80); side(d.them, W - 80 - cardW);
    x.beginPath(); x.arc(W / 2, top + cardH / 2, 58, 0, Math.PI * 2); x.fillStyle = "#0f2b22"; x.fill(); x.strokeStyle = "#e6b84a"; x.lineWidth = 5; x.stroke();
    x.fillStyle = "#e6b84a"; x.font = `bold 40px ${SANS}`; x.fillText("VS", W / 2, top + cardH / 2 + 2);
    // footer
    x.fillStyle = "#fdf8ec"; x.font = `bold 50px ${SANS}`; x.fillText("Can you beat us?", W / 2, 1090);
    x.fillStyle = "#e6b84a"; x.font = `bold 40px ${SANS}`; x.fillText("Play on ilmstation.com", W / 2, 1160);
    x.globalAlpha = 0.7; x.fillStyle = "#fdf8ec"; x.font = `30px ${SANS}`; x.fillText("Seek · Learn · Grow", W / 2, 1225); x.globalAlpha = 1;
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}
export async function cardImage(c: ShareCard): Promise<Blob | null> {
  if (c.duel) return duelImage(c.duel);
  try {
    const W = 1080, H = 1350;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    const g = x.createRadialGradient(300, 220, 40, 300, 220, 1100); g.addColorStop(0, "#1f5a43"); g.addColorStop(1, "#0f2b22");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.textBaseline = "middle";
    rr(x, 80, 96, 104, 104, 22); x.fillStyle = "#fdf8ec"; x.fill();
    x.fillStyle = "#123528"; x.font = "bold 68px Georgia, serif"; x.textAlign = "center"; x.fillText("I", 132, 150);
    x.textAlign = "left"; x.fillStyle = "#fdf8ec"; x.font = "600 56px Georgia, serif"; x.fillText("IlmStation", 210, 150);
    rr(x, 80, 270, W - 160, 760, 48); x.fillStyle = "#e6b84a"; x.fill();
    x.fillStyle = "#2a1c05"; x.textAlign = "center";
    x.font = "bold 34px system-ui, -apple-system, sans-serif"; x.fillText(c.eyebrow.toUpperCase(), W / 2, 350);
    let y = 450;
    if (c.title) { x.font = "bold 76px system-ui, -apple-system, sans-serif"; y = wrap(x, c.title, W / 2, y, W - 260, 90) + 20; }
    if (c.arabic) { x.font = "64px serif"; y = wrap(x, c.arabic, W / 2, y + 20, W - 260, 84) + 10; }
    const big = c.headline.length <= 14;
    x.font = `${big ? 150 : 84}px Georgia, serif`; y = wrap(x, c.headline, W / 2, y + (big ? 80 : 50), W - 260, big ? 160 : 100);
    x.font = "40px system-ui, -apple-system, sans-serif"; wrap(x, c.sub, W / 2, Math.min(y + 30, 960), W - 280, 54);
    x.fillStyle = "#fdf8ec"; x.font = "bold 46px system-ui, -apple-system, sans-serif"; x.fillText(c.cta ?? "Learn with me on IlmStation", W / 2, 1120);
    x.fillStyle = "#e6b84a"; x.font = "bold 40px system-ui, -apple-system, sans-serif"; x.fillText("ilmstation.com", W / 2, 1190);
    x.globalAlpha = 0.7; x.fillStyle = "#fdf8ec"; x.font = "30px system-ui, -apple-system, sans-serif"; x.fillText("Seek · Learn · Grow", W / 2, 1250); x.globalAlpha = 1;
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}

export function ShareActions({ card, onDone }: { card: ShareCard; onDone?: () => void }) {
  const text = shareText(card);
  const url = shareUrl();
  const [busy, setBusy] = useState(false);
  const open = (n: Net) => {
    window.open(n.href(text, url), "_blank", "noopener,noreferrer,width=640,height=640");
    toast.success(`Opening ${n.label}`);
  };
  const native = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) { try { await nav.share({ title: "IlmStation", text, url }); onDone?.(); } catch { /* dismissed */ } }
    else await copy(`${text}\n${url}`, "Share card");
  };
  const picture = async () => {
    setBusy(true);
    const blob = await cardImage(card);
    setBusy(false);
    if (!blob) { await native(); return; }
    const file = new File([blob], "ilmstation.png", { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void> };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try { await nav.share({ files: [file], text: `${text}\n${url}`, title: "IlmStation" }); onDone?.(); } catch { /* dismissed */ }
      return;
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ilmstation.png"; a.click();
    void copy(`${text}\n${url}`, "Picture saved. Text and link");
  };
  return <div className="space-y-3">
    <Button className="h-12 w-full text-base" disabled={busy} onClick={() => void picture()}><ImageIcon /> {busy ? "Making the picture…" : "📸 Share as picture"}</Button>
    <p className="text-xs font-bold uppercase text-muted-foreground">Or share as text</p>
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {networks.map(n => <button key={n.id} type="button" aria-label={`Share on ${n.label}`} onClick={() => open(n)}
        className="flex flex-col items-center gap-1 border-2 border-foreground bg-background p-2 text-[10px] font-bold shadow-brutal-sm transition hover:-translate-y-0.5">
        <span className="grid size-8 place-items-center border-2 border-foreground" style={{ background: n.brand }}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="#fff"><path d={n.path} /></svg></span>
        {n.label}
      </button>)}
    </div>
    <div className="grid gap-2 sm:grid-cols-3">
      <Button variant="outline" onClick={() => copy(text, "Share card")}><Copy /> Copy text</Button>
      <Button variant="outline" onClick={() => copy(url, "Link")}><Link2 /> Copy link</Button>
      <Button variant="outline" onClick={native}><Share2 /> More apps</Button>
    </div>
  </div>;
}
