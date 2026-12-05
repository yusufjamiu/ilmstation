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
/* Duel card words in every app language (the picture follows the language the app is in). */
const DT: Record<string, Record<string, string>> = {
  duel: { en: "1 VS 1 DUEL", ar: "تحدٍّ ١ ضد ١", fr: "DUEL 1 CONTRE 1", ur: "1 بمقابلہ 1 مقابلہ", ha: "GASAR 1 DA 1", id: "DUEL 1 LAWAN 1", tl: "1 LABAN 1", bn: "১ বনাম ১ লড়াই", ms: "DUEL 1 LAWAN 1", yo: "ÌDÍJE 1 SÍ 1", ig: "ASỌMPI 1 NA 1" },
  wins: { en: "{name} wins!", ar: "{name} يفوز!", fr: "{name} gagne !", ur: "{name} جیت گئے!", ha: "{name} ya ci!", id: "{name} menang!", tl: "Panalo si {name}!", bn: "{name} জিতেছে!", ms: "{name} menang!", yo: "{name} borí!", ig: "{name} meriri!" },
  draw: { en: "It's a draw!", ar: "تعادل!", fr: "Égalité !", ur: "مقابلہ برابر!", ha: "Kunnen doki!", id: "Seri!", tl: "Tabla!", bn: "ড্র হয়েছে!", ms: "Seri!", yo: "Ọ̀mì ni!", ig: "Ọ dị nhata!" },
  by: { en: "Won by {n} points", ar: "بفارق {n} نقطة", fr: "Gagné de {n} points", ur: "{n} پوائنٹس سے جیت", ha: "Ya ci da maki {n}", id: "Menang {n} poin", tl: "Panalo ng {n} puntos", bn: "{n} পয়েন্টে জয়", ms: "Menang {n} mata", yo: "Ó borí pẹ̀lú àmì {n}", ig: "O meriri na akara {n}" },
  rounds: { en: "{n} rounds", ar: "{n} جولات", fr: "{n} manches", ur: "{n} راؤنڈ", ha: "zagaye {n}", id: "{n} ronde", tl: "{n} round", bn: "{n} রাউন্ড", ms: "{n} pusingan", yo: "ìpele {n}", ig: "agba {n}" },
  winner: { en: "WINNER", ar: "الفائز", fr: "GAGNANT", ur: "فاتح", ha: "WANDA YA CI", id: "PEMENANG", tl: "PANALO", bn: "বিজয়ী", ms: "PEMENANG", yo: "ẸNI TÓ BORÍ", ig: "ONYE MERIRI" },
  correct: { en: "{c}/{n} correct", ar: "{c}/{n} صحيحة", fr: "{c}/{n} justes", ur: "{c}/{n} درست", ha: "{c}/{n} daidai", id: "{c}/{n} benar", tl: "{c}/{n} tama", bn: "{c}/{n} সঠিক", ms: "{c}/{n} betul", yo: "{c}/{n} tọ̀nà", ig: "{c}/{n} ziri ezi" },
  points: { en: "POINTS", ar: "نقاط", fr: "POINTS", ur: "پوائنٹس", ha: "MAKI", id: "POIN", tl: "PUNTOS", bn: "পয়েন্ট", ms: "MATA", yo: "ÀMÌ", ig: "AKARA" },
  beat: { en: "Can you beat us?", ar: "هل تستطيع هزيمتنا؟", fr: "Pouvez-vous nous battre ?", ur: "کیا آپ ہمیں ہرا سکتے ہیں؟", ha: "Za ka iya doke mu?", id: "Bisakah kamu kalahkan kami?", tl: "Kaya mo ba kaming talunin?", bn: "আমাদের হারাতে পারবে?", ms: "Boleh kalahkan kami?", yo: "Ṣé o lè borí wa?", ig: "Ị nwere ike imeri anyị?" },
  play: { en: "Play on ilmstation.com", ar: "العب على ilmstation.com", fr: "Jouez sur ilmstation.com", ur: "ilmstation.com پر کھیلیں", ha: "Yi wasa a ilmstation.com", id: "Main di ilmstation.com", tl: "Maglaro sa ilmstation.com", bn: "ilmstation.com-এ খেলো", ms: "Main di ilmstation.com", yo: "Ṣeré lórí ilmstation.com", ig: "Kpọọ na ilmstation.com" },
  tag: { en: "Seek · Learn · Grow", ar: "اطلب · تعلّم · انمُ", fr: "Chercher · Apprendre · Grandir", ur: "تلاش · سیکھیں · بڑھیں", ha: "Nema · Koya · Girma", id: "Cari · Belajar · Tumbuh", tl: "Maghanap · Matuto · Lumago", bn: "খোঁজো · শেখো · বাড়ো", ms: "Cari · Belajar · Berkembang", yo: "Wá · Kọ́ · Dàgbà", ig: "Chọọ · Mụta · Too" },
  Beginner: { ar: "مبتدئ", fr: "Débutant", ur: "ابتدائی", ha: "Mafari", id: "Pemula", tl: "Baguhan", bn: "শুরু", ms: "Permulaan", yo: "Olùbẹ̀rẹ̀", ig: "Mbido" },
  Intermediate: { ar: "متوسط", fr: "Intermédiaire", ur: "درمیانہ", ha: "Matsakaici", id: "Menengah", tl: "Katamtaman", bn: "মাঝারি", ms: "Pertengahan", yo: "Àárín", ig: "Etiti" },
  Advanced: { ar: "متقدم", fr: "Avancé", ur: "ماہر", ha: "Gwani", id: "Mahir", tl: "Bihasa", bn: "উন্নত", ms: "Lanjutan", yo: "Ọ̀jọ̀gbọ́n", ig: "Ọkachamara" },
  "Qur’an": { ar: "القرآن", fr: "Coran", ur: "قرآن", ha: "Alƙur'ani", id: "Al-Qur'an", bn: "কুরআন", ms: "Al-Quran", yo: "Kùránì", ig: "Kur'an" },
  Hadith: { ar: "الحديث", ur: "حدیث", ha: "Hadisi", id: "Hadis", bn: "হাদিস", ms: "Hadis" },
  "Qira’ah": { ar: "القراءة", fr: "Lecture", ur: "قراءت", ha: "Karatu", id: "Qiraah", bn: "কিরাআত", ms: "Qiraah", yo: "Kíkà", ig: "Ọgụgụ" },
  Arabiyyah: { ar: "العربية", fr: "Arabe", ur: "عربی", ha: "Larabci", id: "Bahasa Arab", tl: "Arabe", bn: "আরবি", ms: "Bahasa Arab", yo: "Lárúbáwá", ig: "Arabik" },
  Seerah: { ar: "السيرة", fr: "Sîra", ur: "سیرت", ha: "Sira", id: "Sirah", bn: "সীরাত", ms: "Sirah" },
  Fiqh: { ar: "الفقه", ur: "فقہ", ha: "Fiƙhu", id: "Fikih", bn: "ফিকহ" },
  "Duʿa & Adhkar": { ar: "الأدعية والأذكار", fr: "Douâs & Adhkar", ur: "دعائیں و اذکار", ha: "Addu'o'i & Azkar", id: "Doa & Zikir", tl: "Du'a at Adhkar", bn: "দোয়া ও যিকির", ms: "Doa & Zikir", yo: "Àdúà & Adhkar", ig: "Ekpere & Azkar" },
};
const duelLang = () => { try { return (document.documentElement.lang || "en").slice(0, 2); } catch { return "en"; } };
const dt = (k: string, lang: string, v: Record<string, string | number> = {}) => (DT[k]?.[lang] ?? DT[k]?.en ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? ""));
/** an 8-point star (two squares) */
function star8(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.beginPath();
  for (let i = 0; i < 16; i++) { const a = (Math.PI / 8) * i - Math.PI / 2; const rr2 = i % 2 ? r * 0.72 : r; x.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); }
  x.closePath();
}
async function duelImage(d: DuelInfo): Promise<Blob | null> {
  try {
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const SANS = rtl ? "'Noto Naskh Arabic', Amiri, Tahoma, sans-serif" : lang === "bn" ? "'Noto Sans Bengali', 'Hind Siliguri', system-ui, sans-serif" : "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    const SERIF = "Georgia, 'Times New Roman', serif";
    const GOLD = "#e6b84a", CREAM = "#fdf8ec", INK = "#2a1c05";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    x.direction = rtl ? "rtl" : "ltr";
    // winner first (most correct answers, then points)
    const byCorrect = d.me.correct != null && d.them.correct != null && d.me.correct !== d.them.correct;
    const win = byCorrect ? (d.me.correct! > d.them.correct! ? d.me : d.them) : d.me.score > d.them.score ? d.me : d.them.score > d.me.score ? d.them : null;

    // background: deep emerald, a soft gold glow, a geometric star lattice and a big rosette
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#1d5c44"); g.addColorStop(0.55, "#123d2e"); g.addColorStop(1, "#08180f");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(W / 2, 700, 40, W / 2, 700, 620); glow.addColorStop(0, "rgba(230,184,74,0.28)"); glow.addColorStop(1, "rgba(230,184,74,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(230,184,74,0.10)"; x.lineWidth = 2;
    for (let yy = 0; yy < H + 120; yy += 120) for (let xx = (yy / 120) % 2 ? 60 : 0; xx < W + 120; xx += 120) { star8(x, xx, yy, 34); x.stroke(); }
    x.save(); x.translate(W / 2, 700); x.strokeStyle = "rgba(230,184,74,0.13)"; x.lineWidth = 2.5;
    for (let k = 0; k < 12; k++) { x.rotate(Math.PI / 12); star8(x, 0, 0, 470); x.stroke(); }
    x.restore();
    // gold double frame with corner stars
    x.strokeStyle = GOLD; x.lineWidth = 4; rr(x, 30, 30, W - 60, H - 60, 38); x.stroke();
    x.strokeStyle = "rgba(230,184,74,0.45)"; x.lineWidth = 2; rr(x, 44, 44, W - 88, H - 88, 30); x.stroke();
    for (const [cx, cy] of [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]] as const) { star8(x, cx, cy, 20); x.fillStyle = GOLD; x.fill(); star8(x, cx, cy, 9); x.fillStyle = "#123d2e"; x.fill(); }
    x.textBaseline = "middle"; x.textAlign = "center";

    // header: logo and the duel pill
    rr(x, 90, 90, 92, 92, 22); x.fillStyle = CREAM; x.fill();
    x.fillStyle = "#123528"; x.font = `bold 60px ${SERIF}`; x.fillText("I", 136, 138);
    x.textAlign = "left"; x.direction = "ltr"; x.fillStyle = CREAM; x.font = `600 50px ${SERIF}`; x.fillText("IlmStation", 202, 138); x.direction = rtl ? "rtl" : "ltr";
    x.textAlign = "center"; x.font = `bold 26px ${SANS}`; const pill = dt("duel", lang); const pw = x.measureText(pill).width + 52;
    rr(x, W - 90 - pw, 112, pw, 52, 26); x.fillStyle = "rgba(230,184,74,0.14)"; x.fill(); x.strokeStyle = GOLD; x.lineWidth = 3; x.stroke();
    x.fillStyle = GOLD; x.fillText(pill, W - 90 - pw / 2, 139);

    // title in gold, with sparkles
    const title = win ? dt("wins", lang, { name: firstName(win.name).split(" ")[0]! }) : dt("draw", lang);
    const fsT = fitFont(x, title, W - 260, 92, "800", SANS);
    const tg = x.createLinearGradient(0, 240, 0, 320); tg.addColorStop(0, "#fff3c4"); tg.addColorStop(0.5, GOLD); tg.addColorStop(1, "#b8861f");
    x.save(); x.shadowColor = "rgba(0,0,0,0.45)"; x.shadowBlur = 18; x.shadowOffsetY = 6; x.fillStyle = tg; x.font = `800 ${fsT}px ${SANS}`; x.fillText(title, W / 2, 285); x.restore();
    const tw = x.measureText(title).width; x.font = `${Math.round(fsT * 0.8)}px ${SANS}`;
    x.fillText(win ? "🏆" : "🤝", W / 2 + (rtl ? -1 : 1) * (tw / 2 + fsT * 0.6), 285);
    for (const [sx, sy, sr] of [[W / 2 - tw / 2 - 40, 240, 9], [W / 2 + tw / 2 + 90, 236, 7], [W / 2 - tw / 2 - 10, 330, 6]] as const) { star8(x, sx, sy, sr); x.fillStyle = "#fff3c4"; x.fill(); }
    const meta = [win ? dt("by", lang, { n: Math.abs(d.me.score - d.them.score) }) : "", DT[d.topic]?.[lang] ?? d.topic, DT[d.level]?.[lang] ?? d.level, dt("rounds", lang, { n: d.rounds })].filter(Boolean).join("  ·  ");
    x.fillStyle = "rgba(253,248,236,0.85)"; fitFont(x, meta, W - 200, 32, "500", SANS); x.fillText(meta, W / 2, 362);

    // the two players
    const cardW = 412, cardH = 560, top = 432;
    const side = (p: DuelSide, X: number) => {
      const isWin = win === p; const cx = X + cardW / 2;
      x.save();
      if (isWin) { x.shadowColor = "rgba(230,184,74,0.85)"; x.shadowBlur = 80; }
      else { x.shadowColor = "rgba(0,0,0,0.35)"; x.shadowBlur = 30; x.shadowOffsetY = 10; }
      rr(x, X, top, cardW, cardH, 46);
      if (isWin) { const cg = x.createLinearGradient(X, top, X + cardW, top + cardH); cg.addColorStop(0, "#f7d77a"); cg.addColorStop(0.5, GOLD); cg.addColorStop(1, "#c9952a"); x.fillStyle = cg; }
      else x.fillStyle = CREAM;
      x.fill(); x.restore();
      // shine and an inner line
      x.save(); rr(x, X, top, cardW, cardH, 46); x.clip();
      const sh = x.createLinearGradient(X, top, X + cardW * 0.7, top + cardH * 0.5); sh.addColorStop(0, "rgba(255,255,255,0.35)"); sh.addColorStop(0.45, "rgba(255,255,255,0)"); x.fillStyle = sh; x.fillRect(X, top, cardW, cardH);
      x.restore();
      x.strokeStyle = isWin ? "rgba(42,28,5,0.35)" : "rgba(201,162,39,0.6)"; x.lineWidth = 2; rr(x, X + 12, top + 12, cardW - 24, cardH - 24, 36); x.stroke();
      if (isWin) { x.font = `62px ${SANS}`; x.fillText("👑", cx, top + 58); }
      // avatar with a gold ring
      x.beginPath(); x.arc(cx, top + 178, 82, 0, Math.PI * 2); x.fillStyle = isWin ? INK : GOLD; x.fill();
      x.beginPath(); x.arc(cx, top + 178, 72, 0, Math.PI * 2); x.fillStyle = "#123528"; x.fill();
      x.fillStyle = CREAM; x.font = `bold 74px ${SERIF}`; x.fillText((p.name.trim()[0] ?? "?").toUpperCase(), cx, top + 182);
      // name (two lines when long)
      const words = p.name.trim().split(/\s+/).filter(Boolean); x.fillStyle = INK;
      let lines = [words.join(" ") || "Player"];
      if (fitFont(x, lines[0]!, cardW - 60, 42, "bold", SANS) < 32 && words.length > 1) { const h = Math.ceil(words.length / 2); lines = [words.slice(0, h).join(" "), words.slice(h).join(" ")]; }
      const fs = Math.min(...lines.map((l) => fitFont(x, l, cardW - 60, lines.length > 1 ? 36 : 42, "bold", SANS)));
      x.font = `bold ${fs}px ${SANS}`;
      if (lines.length > 1) { x.fillText(lines[0]!, cx, top + 292); x.fillText(lines[1]!, cx, top + 298 + fs); } else x.fillText(lines[0]!, cx, top + 305);
      // score
      const sc = String(p.score); const fsS = fitFont(x, sc, cardW - 70, lines.length > 1 ? 112 : 132, "normal", SERIF);
      x.font = `${fsS}px ${SERIF}`; x.fillStyle = INK; x.fillText(sc, cx, lines.length > 1 ? top + 425 : top + 418);
      // correct answers as dots
      if (p.correct != null && d.rounds <= 12) {
        const r = 11, gap = 30, w0 = (d.rounds - 1) * gap;
        for (let i = 0; i < d.rounds; i++) { x.beginPath(); x.arc(cx - w0 / 2 + i * gap, top + 490, r, 0, Math.PI * 2); x.fillStyle = i < p.correct ? (isWin ? "#123528" : "#2f7352") : "rgba(42,28,5,0.15)"; x.fill(); }
      }
      x.font = `bold 23px ${SANS}`; x.fillStyle = "rgba(42,28,5,0.75)";
      x.fillText(p.correct != null ? `${isWin ? `${dt("winner", lang)} · ` : ""}${dt("correct", lang, { c: p.correct, n: d.rounds })}` : isWin ? dt("winner", lang) : dt("points", lang), cx, top + 528);
    };
    const [left, right] = rtl ? [d.them, d.me] : [d.me, d.them];
    side(left, 90); side(right, W - 90 - cardW);
    // VS medallion: gold star with a dark core
    const my = top + cardH / 2;
    x.save(); x.shadowColor = "rgba(0,0,0,0.5)"; x.shadowBlur = 20; star8(x, W / 2, my, 74); x.fillStyle = GOLD; x.fill(); x.restore();
    x.beginPath(); x.arc(W / 2, my, 50, 0, Math.PI * 2); x.fillStyle = "#0f2b22"; x.fill(); x.strokeStyle = "#fff3c4"; x.lineWidth = 3; x.stroke();
    x.fillStyle = GOLD; x.font = `900 38px ${"system-ui, sans-serif"}`; x.fillText("VS", W / 2, my + 2);

    // footer: the question, a gold button, the tagline
    x.fillStyle = CREAM; const beat = dt("beat", lang); fitFont(x, beat, W - 220, 52, "800", SANS); x.fillText(beat, W / 2, 1082);
    const play = dt("play", lang); x.font = `bold 36px ${SANS}`; const bw = Math.min(W - 200, x.measureText(play).width + 90);
    x.save(); x.shadowColor = "rgba(230,184,74,0.55)"; x.shadowBlur = 30; rr(x, W / 2 - bw / 2, 1132, bw, 78, 39);
    const bg = x.createLinearGradient(0, 1132, 0, 1210); bg.addColorStop(0, "#f7d77a"); bg.addColorStop(1, "#c9952a"); x.fillStyle = bg; x.fill(); x.restore();
    x.fillStyle = INK; fitFont(x, play, bw - 50, 36, "bold", SANS); x.fillText(play, W / 2, 1172);
    x.fillStyle = "rgba(253,248,236,0.7)"; x.font = `28px ${SANS}`; x.fillText(dt("tag", lang), W / 2, 1258);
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
