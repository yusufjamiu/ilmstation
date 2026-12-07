import { cardWords } from "@/components/language";
import { useState } from "react";
import { Copy, Image as ImageIcon, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";

/** title: big line on the picture (e.g. "I won! 🏆"); cta: line under the card; text: the message sent with the link. */
export type ShareCard = { invite?: InviteInfo; board?: BoardInfo; daily?: DailyInfo; group?: GroupInfo; eyebrow: string; headline: string; sub: string; arabic?: string; meta?: string; title?: string; cta?: string; text?: string; duel?: { me: { name: string; score: number; correct?: number }; them: { name: string; score: number; correct?: number }; topic: string; level: string; rounds: number } };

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
    // IlmStation's own look: cream paper, ink outlines, flat colours and hard offset shadows (like the app's cards)
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const { sans: SANS } = await cardFonts(lang);
    const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";
    const INK = "#1c1a17", PAPER = "#f6efe2", CREAM = "#fdf8ec", GOLD = "#e8b94a", GREEN = "#2f7352", DEEP = "#123528";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    x.direction = rtl ? "rtl" : "ltr";
    const byCorrect = d.me.correct != null && d.them.correct != null && d.me.correct !== d.them.correct;
    const win = byCorrect ? (d.me.correct! > d.them.correct! ? d.me : d.them) : d.me.score > d.them.score ? d.me : d.them.score > d.me.score ? d.them : null;
    /** a box with an ink outline and a hard shadow */
    const box = (X: number, Y: number, w: number, h: number, r: number, fill: string, sh = 12) => {
      rr(x, X + sh, Y + sh, w, h, r); x.fillStyle = INK; x.fill();
      rr(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    };

    // paper with a faint dot grid
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(28,26,23,0.09)";
    for (let yy = 24; yy < H; yy += 36) for (let xx = 24; xx < W; xx += 36) { x.beginPath(); x.arc(xx, yy, 2.2, 0, Math.PI * 2); x.fill(); }
    x.textBaseline = "middle"; x.textAlign = "center";

    // header: logo tile + name, and a sticker for the mode
    box(70, 70, 96, 96, 18, INK, 0);
    x.fillStyle = CREAM; x.font = `bold 62px ${SERIF}`; x.fillText("I", 118, 120);
    x.fillStyle = GOLD; x.fillRect(100, 146, 36, 6);
    x.direction = "ltr"; x.textAlign = "left"; x.fillStyle = INK; x.font = `52px ${SERIF}`; x.fillText("IlmStation", 188, 118); x.direction = rtl ? "rtl" : "ltr";
    x.textAlign = "center"; x.font = `bold 26px ${SANS}`; const pill = dt("duel", lang); const pw = x.measureText(pill).width + 50;
    x.save(); x.translate(W - 70 - pw / 2, 118); x.rotate(-0.04); box(-pw / 2, -30, pw, 60, 30, GOLD, 6); x.fillStyle = INK; x.fillText(pill, 0, 1); x.restore();

    // big title, ink on paper, underlined in gold
    const title = win ? dt("wins", lang, { name: firstName(win.name).split(" ")[0]! }) : dt("draw", lang);
    const fsT = fitFont(x, title, W - 200, 104, "normal", rtl ? SANS : SERIF);
    x.fillStyle = INK; x.font = `${rtl ? "bold " : ""}${fsT}px ${rtl ? SANS : SERIF}`; x.fillText(title, W / 2, 290);
    const tw = Math.min(W - 200, x.measureText(title).width); x.fillStyle = GOLD; x.fillRect(W / 2 - tw / 2, 345, tw, 10);
    const meta = [win ? dt("by", lang, { n: Math.abs(d.me.score - d.them.score) }) : "", DT[d.topic]?.[lang] ?? d.topic, DT[d.level]?.[lang] ?? d.level, dt("rounds", lang, { n: d.rounds })].filter(Boolean).join("  ·  ");
    x.fillStyle = "rgba(28,26,23,0.72)"; fitFont(x, meta, W - 180, 32, "600", SANS); x.fillText(meta, W / 2, 400);

    // the two players
    const cardW = 420, cardH = 560, top = 470;
    const side = (p: DuelSide, X: number) => {
      const isWin = win === p; const cx = X + cardW / 2;
      box(X, top, cardW, cardH, 34, isWin ? GOLD : CREAM, 14);
      if (isWin) { // a "winner" ribbon across the top
        x.font = `bold 24px ${SANS}`; const lw = x.measureText(dt("winner", lang)).width + 44;
        x.save(); x.translate(cx, top); box(-lw / 2, -24, lw, 48, 24, INK, 0); x.fillStyle = GOLD; x.fillText(dt("winner", lang), 0, 1); x.restore();
      }
      // avatar
      x.beginPath(); x.arc(cx, top + 150, 78, 0, Math.PI * 2); x.fillStyle = DEEP; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
      x.fillStyle = CREAM; x.font = `76px ${SERIF}`; x.fillText((p.name.trim()[0] ?? "?").toUpperCase(), cx, top + 154);
      // name
      const words = p.name.trim().split(/\s+/).filter(Boolean); x.fillStyle = INK;
      let lines = [words.join(" ") || "Player"];
      if (fitFont(x, lines[0]!, cardW - 60, 40, "bold", SANS) < 32 && words.length > 1) { const h = Math.ceil(words.length / 2); lines = [words.slice(0, h).join(" "), words.slice(h).join(" ")]; }
      const fs = Math.min(...lines.map((l) => fitFont(x, l, cardW - 60, lines.length > 1 ? 34 : 40, "bold", SANS)));
      x.font = `bold ${fs}px ${SANS}`;
      if (lines.length > 1) { x.fillText(lines[0]!, cx, top + 266); x.fillText(lines[1]!, cx, top + 272 + fs); } else x.fillText(lines[0]!, cx, top + 280);
      // score
      const sc = String(p.score); const fsS = fitFont(x, sc, cardW - 70, lines.length > 1 ? 126 : 144, "normal", SERIF);
      x.font = `${fsS}px ${SERIF}`; x.fillText(sc, cx, lines.length > 1 ? top + 400 : top + 392);
      // a thin rule, then the correct answers as squares
      x.fillStyle = "rgba(28,26,23,0.25)"; x.fillRect(X + 50, top + 462, cardW - 100, 2);
      if (p.correct != null && d.rounds <= 12) {
        const s = 22, gap = 32, w0 = (d.rounds - 1) * gap;
        for (let i = 0; i < d.rounds; i++) { const bx = cx - w0 / 2 + i * gap - s / 2; rr(x, bx, top + 482, s, s, 5); x.fillStyle = i < p.correct ? (isWin ? INK : GREEN) : "transparent"; x.fill(); x.lineWidth = 2.5; x.strokeStyle = INK; x.stroke(); }
        x.fillStyle = INK; x.font = `600 24px ${SANS}`; x.fillText(dt("correct", lang, { c: p.correct, n: d.rounds }), cx, top + 532);
      } else { x.fillStyle = INK; x.font = `600 24px ${SANS}`; x.fillText(dt("points", lang), cx, top + 505); }
    };
    const [left, right] = rtl ? [d.them, d.me] : [d.me, d.them];
    side(left, 70); side(right, W - 70 - cardW - 14);
    // VS badge
    const my = top + cardH / 2;
    x.beginPath(); x.arc(W / 2 + 6, my + 6, 52, 0, Math.PI * 2); x.fillStyle = INK; x.fill();
    x.beginPath(); x.arc(W / 2, my, 52, 0, Math.PI * 2); x.fillStyle = CREAM; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    x.fillStyle = INK; x.font = `italic 46px ${SERIF}`; x.fillText("vs", W / 2, my - 2);

    // footer: the challenge and a button in the app's style
    x.fillStyle = INK; const beat = dt("beat", lang); fitFont(x, beat, W - 200, 58, "normal", rtl ? SANS : SERIF); x.fillText(beat, W / 2, 1125);
    const play = dt("play", lang); x.font = `bold 34px ${SANS}`; const bw = Math.min(W - 200, x.measureText(play).width + 90);
    box(W / 2 - bw / 2, 1170, bw, 80, 40, GOLD, 8); x.fillStyle = INK; fitFont(x, play, bw - 50, 34, "bold", SANS); x.fillText(play, W / 2, 1211);
    x.fillStyle = "rgba(28,26,23,0.6)"; x.font = `600 24px ${SANS}`; x.fillText(dt("tag", lang).toUpperCase(), W / 2, 1300);
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}
/* Family Halaqah results card: podium for the top three, then everyone else (same look as the duel card). */
export type GroupInfo = { players: { name: string; score: number }[]; topic: string; total: number };
const GT: Record<string, Record<string, string>> = {
  halaqah: { en: "FAMILY HALAQAH", ar: "حلقة العائلة", fr: "HALAQA EN FAMILLE", ur: "خاندانی حلقہ", ha: "HALƘAR IYALI", id: "HALAQAH KELUARGA", tl: "HALAQAH NG PAMILYA", bn: "পারিবারিক হালাকা", ms: "HALAQAH KELUARGA", yo: "HALAQA ÌDÍLÉ", ig: "HALAQA EZINAỤLỌ" },
  tie: { en: "It's a tie!", ar: "تعادل!", fr: "Égalité !", ur: "برابری!", ha: "Kunnen doki!", id: "Seri!", tl: "Tabla!", bn: "সমান সমান!", ms: "Seri!", yo: "Ọ̀mì ni!", ig: "Ọ dị nhata!" },
  players: { en: "{n} players", ar: "{n} لاعبين", fr: "{n} joueurs", ur: "{n} کھلاڑی", ha: "'yan wasa {n}", id: "{n} pemain", tl: "{n} manlalaro", bn: "{n} জন খেলোয়াড়", ms: "{n} pemain", yo: "òṣèré {n}", ig: "ndị egwuregwu {n}" },
  questions: { en: "{n} questions", ar: "{n} أسئلة", fr: "{n} questions", ur: "{n} سوالات", ha: "tambayoyi {n}", id: "{n} soal", tl: "{n} tanong", bn: "{n}টি প্রশ্ন", ms: "{n} soalan", yo: "ìbéèrè {n}", ig: "ajụjụ {n}" },
  more: { en: "+{n} more", ar: "+{n} آخرون", fr: "+{n} autres", ur: "+{n} مزید", ha: "+{n} ƙari", id: "+{n} lainnya", tl: "+{n} pa", bn: "+আরও {n}", ms: "+{n} lagi", yo: "+{n} míràn", ig: "+{n} ọzọ" },
  join: { en: "Play with your family on ilmstation.com", ar: "العب مع عائلتك على ilmstation.com", fr: "Jouez en famille sur ilmstation.com", ur: "ilmstation.com پر خاندان کے ساتھ کھیلیں", ha: "Yi wasa da iyalinka a ilmstation.com", id: "Main bersama keluarga di ilmstation.com", tl: "Maglaro kasama ang pamilya sa ilmstation.com", bn: "ilmstation.com-এ পরিবারের সাথে খেলো", ms: "Main bersama keluarga di ilmstation.com", yo: "Ṣeré pẹ̀lú ìdílé rẹ lórí ilmstation.com", ig: "Soro ezinaụlọ gị kpọọ na ilmstation.com" },
};
const gt = (k: string, lang: string, v: Record<string, string | number> = {}) => (GT[k]?.[lang] ?? GT[k]?.en ?? dt(k, lang, v)).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? ""));
async function groupImage(gi: GroupInfo): Promise<Blob | null> {
  try {
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const { sans: SANS } = await cardFonts(lang);
    const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";
    const INK = "#1c1a17", PAPER = "#f6efe2", CREAM = "#fdf8ec", GOLD = "#e8b94a", SILVER = "#d9dde3", BRONZE = "#e2a574", DEEP = "#123528";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    x.direction = rtl ? "rtl" : "ltr";
    const box = (X: number, Y: number, w: number, h: number, r: number, fill: string, sh = 10) => {
      if (sh) { rr(x, X + sh, Y + sh, w, h, r); x.fillStyle = INK; x.fill(); }
      rr(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    };
    const ps = [...gi.players].sort((a, b) => b.score - a.score);
    // ranks with ties (1, 1, 3…)
    const rank = ps.map((p, i) => ps.findIndex((q) => q.score === p.score) + 1);
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(28,26,23,0.09)";
    for (let yy = 24; yy < H; yy += 36) for (let xx = 24; xx < W; xx += 36) { x.beginPath(); x.arc(xx, yy, 2.2, 0, Math.PI * 2); x.fill(); }
    x.textBaseline = "middle"; x.textAlign = "center";
    // header
    box(70, 70, 96, 96, 18, INK, 0);
    x.fillStyle = CREAM; x.font = `bold 62px ${SERIF}`; x.fillText("I", 118, 120); x.fillStyle = GOLD; x.fillRect(100, 146, 36, 6);
    x.direction = "ltr"; x.textAlign = "left"; x.fillStyle = INK; x.font = `52px ${SERIF}`; x.fillText("IlmStation", 188, 118); x.direction = rtl ? "rtl" : "ltr";
    x.textAlign = "center"; x.font = `bold 26px ${SANS}`; const pill = gt("halaqah", lang); const pw = x.measureText(pill).width + 50;
    x.save(); x.translate(W - 70 - pw / 2, 118); x.rotate(-0.04); box(-pw / 2, -30, pw, 60, 30, GOLD, 6); x.fillStyle = INK; x.fillText(pill, 0, 1); x.restore();
    // title
    const tie = ps.length > 1 && ps[0]!.score === ps[1]!.score;
    const title = tie || !ps.length ? gt("tie", lang) : dt("wins", lang, { name: firstName(ps[0]!.name).split(" ")[0]! });
    const fsT = fitFont(x, title, W - 200, 100, "normal", rtl ? SANS : SERIF);
    x.fillStyle = INK; x.font = `${rtl ? "bold " : ""}${fsT}px ${rtl ? SANS : SERIF}`; x.fillText(title, W / 2, 280);
    const tw = Math.min(W - 200, x.measureText(title).width); x.fillStyle = GOLD; x.fillRect(W / 2 - tw / 2, 334, tw, 10);
    const meta = [DT[gi.topic]?.[lang] ?? gi.topic, gt("questions", lang, { n: gi.total }), gt("players", lang, { n: ps.length })].join("  ·  ");
    x.fillStyle = "rgba(28,26,23,0.72)"; fitFont(x, meta, W - 180, 32, "600", SANS); x.fillText(meta, W / 2, 388);
    // podium: 2nd · 1st · 3rd (mirrored for right-to-left)
    const base = 960, colW = 270, gap = 26;
    const slots = [{ i: 1, h: 170, fill: SILVER }, { i: 0, h: 230, fill: GOLD }, { i: 2, h: 120, fill: BRONZE }];
    const order = rtl ? [...slots].reverse() : slots;
    const x0 = W / 2 - (colW * 3 + gap * 2) / 2;
    order.forEach((s, k) => {
      const p = ps[s.i]; if (!p) return;
      const X = x0 + k * (colW + gap), cx = X + colW / 2, top = base - s.h;
      box(X, top, colW, s.h, 18, s.fill, 10);
      x.fillStyle = INK; x.font = `${s.i === 0 ? 96 : 76}px ${SERIF}`; x.fillText(String(rank[s.i]), cx, top + s.h / 2 + 4);
      // avatar, name and score above the block
      const ay = top - (s.i === 0 ? 205 : 185), ar = s.i === 0 ? 66 : 56;
      x.beginPath(); x.arc(cx, ay, ar, 0, Math.PI * 2); x.fillStyle = DEEP; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
      x.fillStyle = CREAM; x.font = `${s.i === 0 ? 66 : 56}px ${SERIF}`; x.fillText((p.name.trim()[0] ?? "?").toUpperCase(), cx, ay + 3);
      if (rank[s.i] === 1) { x.font = `bold 22px ${SANS}`; const lw = x.measureText(dt("winner", lang)).width + 36; box(cx - lw / 2, ay - ar - 30, lw, 40, 20, INK, 0); x.fillStyle = GOLD; x.fillText(dt("winner", lang), cx, ay - ar - 10); }
      x.fillStyle = INK; const nm = firstName(p.name); fitFont(x, nm, colW - 10, 34, "bold", SANS); x.fillText(nm, cx, ay + ar + 36);
      x.fillStyle = "rgba(28,26,23,0.75)"; x.font = `600 26px ${SANS}`; x.fillText(dt("correct", lang, { c: p.score, n: gi.total }), cx, ay + ar + 74);
    });
    // floor line
    x.fillStyle = INK; x.fillRect(x0 - 30, base + 10, colW * 3 + gap * 2 + 70, 6);
    // everyone else
    const rest = ps.slice(3);
    // up to 4 in two columns; more players: three columns of smaller rows (up to 9 more), then "+N more"
    const cols = rest.length <= 2 ? 1 : rest.length <= 4 ? 2 : 3; const shown = rest.slice(0, cols === 3 ? 9 : 4);
    let y = base + 52;
    if (shown.length) {
      const gapX = 18, cw = cols === 1 ? 620 : cols === 2 ? 440 : 300, ch = cols === 3 ? 46 : 60, fsR = cols === 3 ? 22 : 28;
      const total = cols * cw + (cols - 1) * gapX; const left0 = W / 2 - total / 2;
      shown.forEach((p, k) => {
        const c = k % cols, r0 = Math.floor(k / cols);
        const col = rtl ? cols - 1 - c : c; const X = left0 + col * (cw + gapX), Y = y + r0 * (ch + 12);
        box(X, Y, cw, ch, 14, CREAM, 5);
        x.textAlign = rtl ? "right" : "left"; x.fillStyle = INK;
        const label = `${rank[3 + k]}. ${firstName(p.name)}`; fitFont(x, label, cw - (cols === 3 ? 92 : 130), fsR, "bold", SANS); x.fillText(label, rtl ? X + cw - 16 : X + 16, Y + ch / 2 + 1);
        x.textAlign = rtl ? "left" : "right"; x.font = `600 ${fsR - 2}px ${SANS}`; x.fillText(`${p.score}/${gi.total}`, rtl ? X + 16 : X + cw - 16, Y + ch / 2 + 1);
        x.textAlign = "center";
      });
      y += Math.ceil(shown.length / cols) * (ch + 12);
      if (rest.length > shown.length) { x.fillStyle = "rgba(28,26,23,0.65)"; x.font = `600 24px ${SANS}`; x.fillText(gt("more", lang, { n: rest.length - shown.length }), W / 2, y + 8); }
    }
    // footer button
    const play = gt("join", lang); x.font = `bold 32px ${SANS}`; const bw = Math.min(W - 160, x.measureText(play).width + 80);
    box(W / 2 - bw / 2, 1232, bw, 74, 37, GOLD, 8); x.fillStyle = INK; fitFont(x, play, bw - 50, 32, "bold", SANS); x.fillText(play, W / 2, 1270);
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}
/* Daily challenge card: same IlmStation look as the duel card (paper, ink outlines, hard shadows). */
export type DailyInfo = { score: number; total: number; streak: number; name?: string; rank?: number; mine?: boolean; label?: string; note?: string; xp?: boolean; by?: string }; // label/note/xp: reuse the card for other quizzes (My questions)
const DCT: Record<string, Record<string, string>> = {
  daily: { en: "DAILY CHALLENGE", ar: "تحدي اليوم", fr: "DÉFI DU JOUR", ur: "آج کا چیلنج", ha: "ƘALUBALEN YAU", id: "TANTANGAN HARIAN", tl: "HAMON NGAYON", bn: "আজকের চ্যালেঞ্জ", ms: "CABARAN HARIAN", yo: "ÌPÈNIJÀ ÒNÍ", ig: "IHE ỊMA AKA TAA" },
  got: { en: "I got", ar: "نتيجتي", fr: "J'ai eu", ur: "میرا اسکور", ha: "Na samu", id: "Skorku", tl: "Nakuha ko", bn: "আমি পেয়েছি", ms: "Skor saya", yo: "Mo gba", ig: "Enwetara m" },
  streak: { en: "{n}-day streak", ar: "{n} أيام متتالية", fr: "{n} jours d'affilée", ur: "{n} دن مسلسل", ha: "Kwana {n} a jere", id: "{n} hari beruntun", tl: "{n} araw sunod-sunod", bn: "টানা {n} দিন", ms: "{n} hari berturut", yo: "Ọjọ́ {n} léraléra", ig: "Ụbọchị {n} n'usoro" },
  mixed: { en: "Qur'an · Hadith · Seerah · Fiqh · Arabiyyah", ar: "القرآن · الحديث · السيرة · الفقه · العربية" },
  rank: { en: "#{n} today", ar: "المركز {n} اليوم", fr: "{n}e aujourd'hui", ur: "آج نمبر {n}", ha: "Na {n} a yau", id: "Peringkat {n} hari ini", tl: "Ika-{n} ngayon", bn: "আজ #{n}", ms: "Kedudukan {n} hari ini", yo: "Ipò {n} lónìí", ig: "Nke {n} taa" },
  them: { en: "Can you beat {name}?", ar: "هل تستطيع هزيمة {name}؟", fr: "Peux-tu battre {name} ?", ur: "کیا آپ {name} کو ہرا سکتے ہیں؟", ha: "Za ka iya doke {name}?", id: "Bisakah kamu kalahkan {name}?", tl: "Kaya mo bang talunin si {name}?", bn: "{name}-কে হারাতে পারবে?", ms: "Boleh kalahkan {name}?", yo: "Ṣé o lè borí {name}?", ig: "Ị nwere ike imeri {name}?" },
  me: { en: "Can you beat me?", ar: "هل تستطيع هزيمتي؟", fr: "Peux-tu me battre ?", ur: "کیا آپ مجھے ہرا سکتے ہیں؟", ha: "Za ka iya doke ni?", id: "Bisakah kamu mengalahkanku?", tl: "Kaya mo ba akong talunin?", bn: "আমাকে হারাতে পারবে?", ms: "Boleh kalahkan saya?", yo: "Ṣé o lè borí mi?", ig: "Ị nwere ike imeri m?" },
  perfect: { en: "Perfect score!", ar: "علامة كاملة!", fr: "Score parfait !", ur: "مکمل اسکور!", ha: "Cikakken maki!", id: "Skor sempurna!", tl: "Perpektong iskor!", bn: "পুরো নম্বর!", ms: "Markah penuh!", yo: "Àmì kíkún!", ig: "Akara zuru oke!" },
};
const dct = (k: string, lang: string, v: Record<string, string | number> = {}) => (DCT[k]?.[lang] ?? DCT[k]?.en ?? dt(k, lang, v)).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? ""));
async function dailyImage(d: DailyInfo): Promise<Blob | null> {
  try {
    const qt = d.label ? await cardWords(["Quiz by {name}", "My questions"]) : (x: string) => x;
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const { sans: SANS } = await cardFonts(lang);
    const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";
    const INK = "#1c1a17", PAPER = "#f6efe2", CREAM = "#fdf8ec", GOLD = "#e8b94a", GREEN = "#2f7352", DEEP = "#123528", RED = "#e2553d";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    x.direction = rtl ? "rtl" : "ltr";
    const box = (X: number, Y: number, w: number, h: number, r: number, fill: string, sh = 12) => {
      rr(x, X + sh, Y + sh, w, h, r); x.fillStyle = INK; x.fill();
      rr(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke();
    };
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(28,26,23,0.09)";
    for (let yy = 24; yy < H; yy += 36) for (let xx = 24; xx < W; xx += 36) { x.beginPath(); x.arc(xx, yy, 2.2, 0, Math.PI * 2); x.fill(); }
    x.textBaseline = "middle"; x.textAlign = "center";

    // header: logo + name, and a "×2 XP" sticker
    box(70, 70, 96, 96, 18, INK, 0);
    x.fillStyle = CREAM; x.font = `bold 62px ${SERIF}`; x.fillText("I", 118, 120);
    x.fillStyle = GOLD; x.fillRect(100, 146, 36, 6);
    x.direction = "ltr"; x.textAlign = "left"; x.fillStyle = INK; x.font = `52px ${SERIF}`; x.fillText("IlmStation", 188, 118); x.direction = rtl ? "rtl" : "ltr";
    x.textAlign = "center"; x.font = `bold 28px ${SANS}`; const pill = d.xp === false ? "" : "×2 XP"; const pw = x.measureText(pill).width + 50;
    if (pill) { x.save(); x.translate(W - 70 - pw / 2, 118); x.rotate(0.05); box(-pw / 2, -30, pw, 60, 30, GOLD, 6); x.fillStyle = INK; x.fillText(pill, 0, 1); x.restore(); }

    // title + date
    const title = d.label || dct("daily", lang); const fsT = fitFont(x, title, W - 180, 70, "bold", SANS);
    x.fillStyle = INK; x.font = `bold ${fsT}px ${SANS}`; x.fillText(title, W / 2, 270);
    let date = ""; try { date = new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" }); } catch { date = new Date().toDateString(); }
    x.fillStyle = "rgba(28,26,23,0.65)"; x.font = `600 32px ${SANS}`; x.fillText(date, W / 2, 330);

    // the score card: big gold box, "I got", score, then a square per question
    const top = 400, bw = W - 180, bh = 560;
    box(90, top, bw, bh, 40, GOLD, 16);
    const head = [d.name || (d.score === d.total ? dct("perfect", lang) : dct("got", lang)), d.rank ? dct("rank", lang, { n: d.rank }) : ""].filter(Boolean).join("  ·  ");
    x.fillStyle = INK; fitFont(x, head, bw - 80, 40, "bold", SANS); x.fillText(head, W / 2, top + 80);
    const sc = `${d.score}/${d.total}`; x.direction = "ltr"; x.font = `250px ${SERIF}`; x.fillText(sc, W / 2, top + 250); x.direction = rtl ? "rtl" : "ltr";
    const n = Math.min(d.total, 12), s = 46, gap = 62, w0 = (n - 1) * gap;
    for (let i = 0; i < n; i++) { const bx = W / 2 - w0 / 2 + i * gap - s / 2; const by = top + 410; rr(x, bx + 4, by + 4, s, s, 10); x.fillStyle = INK; x.fill(); rr(x, bx, by, s, s, 10); x.fillStyle = i < d.score ? DEEP : CREAM; x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      if (i < d.score) { x.strokeStyle = CREAM; x.lineWidth = 5; x.beginPath(); x.moveTo(bx + 12, by + 24); x.lineTo(bx + 20, by + 32); x.lineTo(bx + 34, by + 15); x.stroke(); } }
    x.fillStyle = "rgba(28,26,23,0.75)"; const sub = d.label ? (d.by ? qt("Quiz by {name}", { name: d.by }) : qt("My questions")) : d.note || dct("mixed", lang); fitFont(x, sub, bw - 80, 26, "600", SANS); x.fillText(sub, W / 2, top + 505);

    // streak badge hanging off the bottom of the box
    if (d.streak > 0) {
    const st = `🔥 ${dct("streak", lang, { n: d.streak })}`; x.font = `bold 38px ${SANS}`; const sw = x.measureText(st).width + 70;
    x.save(); x.translate(W / 2, top + bh); x.rotate(-0.03); box(-sw / 2, -38, sw, 76, 38, d.streak >= 7 ? RED : CREAM, 7); x.fillStyle = d.streak >= 7 ? CREAM : INK; x.fillText(st, 0, 2); x.restore();
    }

    // footer
    x.fillStyle = INK; const beat = d.name && !d.mine ? dct("them", lang, { name: d.name }) : dct("me", lang); fitFont(x, beat, W - 200, 66, "normal", rtl ? SANS : SERIF); x.fillText(beat, W / 2, 1110);
    const play = dt("play", lang); x.font = `bold 34px ${SANS}`; const pbw = Math.min(W - 200, x.measureText(play).width + 90);
    box(W / 2 - pbw / 2, 1160, pbw, 80, 40, GREEN, 8); x.fillStyle = CREAM; fitFont(x, play, pbw - 50, 34, "bold", SANS); x.fillText(play, W / 2, 1201);
    x.fillStyle = "rgba(28,26,23,0.6)"; x.font = `600 24px ${SANS}`; x.fillText(dt("tag", lang).toUpperCase(), W / 2, 1295);
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}

/* Nice fonts for cards in Arabic/Urdu and Bengali: loaded only when needed, before drawing. */
async function cardFonts(lang: string): Promise<{ sans: string; serif: string }> {
  const rtl = lang === "ar" || lang === "ur", bn = lang === "bn";
  if (!rtl && !bn) return { sans: "'Work Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", serif: "'Instrument Serif', Georgia, 'Times New Roman', serif" };
  const fam = rtl ? "Noto+Sans+Arabic:wght@400;500;600;700" : "Noto+Sans+Bengali:wght@400;600;700";
  try {
    if (!document.getElementById(`card-font-${fam}`)) { const l = document.createElement("link"); l.id = `card-font-${fam}`; l.rel = "stylesheet"; l.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`; document.head.appendChild(l); await new Promise((r) => { l.onload = r; l.onerror = r; setTimeout(r, 3000); }); }
    const name = rtl ? "Noto Sans Arabic" : "Noto Sans Bengali";
    await Promise.race([Promise.all(["400", "600", "700"].map((w) => document.fonts.load(`${w} 40px '${name}'`, rtl ? "مرحبا" : "নমস্কার"))), new Promise((r) => setTimeout(r, 3000))]);
    if (rtl) await Promise.race([document.fonts.load("400 60px 'Amiri'", "مرحبا"), new Promise((r) => setTimeout(r, 2000))]);
  } catch { /* fall back to system fonts */ }
  return rtl ? { sans: "'Noto Sans Arabic', 'Work Sans', Tahoma, sans-serif", serif: "'Amiri', 'Noto Sans Arabic', serif" } : { sans: "'Noto Sans Bengali', 'Work Sans', sans-serif", serif: "'Noto Sans Bengali', 'Instrument Serif', serif" };
}

/* Competition leaderboard card: same IlmStation look; top 3 on a podium, then the rest of the top 10. */
export type BoardInfo = { title: string; host?: string; ended: boolean; players: number; rows: { name: string; score: number; total: number; ms: number; bonus?: number }[]; from?: number; prize?: string }; // from: a later page (e.g. 11 = places 11–20), list only
async function boardImage(d: BoardInfo): Promise<Blob | null> {
  try {
    const t = await cardWords(["Final results", "Live leaderboard", "Competition", "Hosted by {name}", "{n} players", "1 player", "Places {a}–{b}", "No players yet"]);
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const { sans: SANS, serif: SERIF } = await cardFonts(lang);
    const INK = "#1c1a17", PAPER = "#f6efe2", CREAM = "#fdf8ec", GOLD = "#e8b94a", GREEN = "#2f7352", SILVER = "#d9d4c7", BRONZE = "#e3a97a";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    const box = (X: number, Y: number, w: number, h: number, r: number, fill: string, sh = 10) => { rr(x, X + sh, Y + sh, w, h, r); x.fillStyle = INK; x.fill(); rr(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke(); };
    // one list row; mirrored for Arabic/Urdu (number on the right, score on the left)
    const row = (r: BoardInfo["rows"][number], n: number, yy: number, fs: number, ss: number, xNum: number, xName: number) => {
      const L = (px: number) => (rtl ? W - px : px);
      x.direction = rtl ? "rtl" : "ltr";
      x.textAlign = rtl ? "right" : "left"; x.fillStyle = INK; x.font = `bold ${fs}px ${SANS}`; x.direction = "ltr"; x.textAlign = rtl ? "right" : "left"; x.fillText(String(n), L(xNum), yy);
      x.direction = rtl ? "rtl" : "ltr"; fitFont(x, r.name, 500, fs, "600", SANS); x.textAlign = rtl ? "right" : "left"; x.fillText(r.name, L(xName), yy);
      x.direction = "ltr"; x.textAlign = rtl ? "left" : "right"; x.font = `500 24px ${SANS}`; x.fillStyle = "rgba(28,26,23,0.6)"; x.fillText((r.bonus ? `+${r.bonus}🎁  ` : "") + time(r.ms), L(W - 270), yy);
      x.fillStyle = INK; x.font = `bold ${ss}px ${SANS}`; x.fillText(`${r.score}/${r.total}`, L(W - xNum), yy);
    };
    const time = (ms: number) => { const s = Math.round(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`; };
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(28,26,23,0.09)"; for (let yy = 24; yy < H; yy += 36) for (let xx = 24; xx < W; xx += 36) { x.beginPath(); x.arc(xx, yy, 2.2, 0, Math.PI * 2); x.fill(); }
    x.textBaseline = "middle";
    box(70, 60, 86, 86, 16, INK, 0); x.textAlign = "center"; x.fillStyle = CREAM; x.font = `bold 56px ${SERIF}`; x.fillText("I", 113, 105); x.fillStyle = GOLD; x.fillRect(96, 128, 34, 5);
    x.textAlign = "left"; x.fillStyle = INK; x.font = `48px ${SERIF}`; x.fillText("IlmStation", 176, 104);
    const tag = (d.ended ? t("Final results") : t("Live leaderboard")).toLocaleUpperCase(lang); x.font = `bold 26px ${SANS}`; const tw = x.measureText(tag).width + 44;
    x.save(); x.translate(W - 70 - tw / 2, 104); x.rotate(0.04); box(-tw / 2, -28, tw, 56, 28, d.ended ? GOLD : CREAM, 5); x.textAlign = "center"; x.fillStyle = INK; x.fillText(tag, 0, 1); x.restore();
    x.textAlign = "center"; x.fillStyle = INK; x.font = `bold 30px ${SANS}`; x.direction = rtl ? "rtl" : "ltr"; x.fillText(`🏆 ${t("Competition").toLocaleUpperCase(lang)}`, W / 2, 210);
    fitFont(x, d.title, W - 160, 76, "normal", SERIF); x.fillText(d.title, W / 2, 275);
    x.fillStyle = "rgba(28,26,23,0.65)"; const hl = [d.host ? t("Hosted by {name}", { name: d.host }) : "", d.players === 1 ? t("1 player") : t("{n} players", { n: d.players }), d.prize ? `💰 ${d.prize}` : ""].filter(Boolean).join("  ·  "); fitFont(x, hl, W - 120, 28, "600", SANS); x.fillText(hl, W / 2, 330);
    if (d.from && d.from > 1) { // a later page: places from…from+9 as a list
      x.fillStyle = INK; x.font = `bold 40px ${SANS}`; x.fillText(t("Places {a}–{b}", { a: d.from, b: d.from + d.rows.length - 1 }), W / 2, 410);
      x.direction = "ltr"; let yy = 470; box(90, yy, W - 180, d.rows.length * 64 + 30, 24, CREAM, 8); yy += 47;
      d.rows.forEach((r, k) => { row(r, d.from! + k, yy, 32, 34, 125, 205); yy += 64; });
      x.textAlign = "center"; const cta2 = dt("play", lang); x.font = `bold 34px ${SANS}`; const cw2 = x.measureText(cta2).width + 90;
      box(W / 2 - cw2 / 2, H - 150, cw2, 80, 40, GREEN, 8); x.fillStyle = CREAM; x.fillText(cta2, W / 2, H - 109);
      x.fillStyle = "rgba(28,26,23,0.6)"; x.font = `600 24px ${SANS}`; x.fillText(dt("tag", lang).toLocaleUpperCase(lang), W / 2, H - 40);
      return await new Promise<Blob | null>((res) => cv.toBlob((b) => res(b), "image/png"));
    }
    // podium: 2nd, 1st, 3rd
    const pod = [{ i: 1, h: 150, c: SILVER, m: "🥈" }, { i: 0, h: 200, c: GOLD, m: "🥇" }, { i: 2, h: 120, c: BRONZE, m: "🥉" }];
    const pw = 270, gap = 24, base = 740, left = W / 2 - (pw * 3 + gap * 2) / 2;
    pod.forEach((p, k) => { const r = d.rows[p.i]; const X = left + k * (pw + gap);
      box(X, base - p.h, pw, p.h, 18, p.c, 8);
      x.fillStyle = INK; x.font = `60px ${SANS}`; x.fillText(r ? p.m : "", X + pw / 2, base - p.h - 130);
      if (r) { fitFont(x, r.name, pw - 20, 34, "bold", SANS); x.fillText(r.name, X + pw / 2, base - p.h - 72); x.font = `600 24px ${SANS}`; x.fillStyle = "rgba(28,26,23,0.7)"; x.fillText((r.bonus ? `+${r.bonus}🎁 · ` : "") + time(r.ms), X + pw / 2, base - p.h - 36); }
      x.fillStyle = INK; x.font = `${p.i === 0 ? 90 : 72}px ${SERIF}`; x.fillText(r ? `${r.score}/${r.total}` : "—", X + pw / 2, base - p.h / 2 + 4); });
    // 4th–10th
    x.direction = "ltr"; const rest = d.rows.slice(3, 10); let y = base + 40;
    if (rest.length) { box(90, y, W - 180, rest.length * 52 + 26, 24, CREAM, 8); y += 39;
      rest.forEach((r, k) => { row(r, k + 4, y, 30, 32, 130, 190); y += 52; }); }
    else if (!d.rows.length) { x.textAlign = "center"; x.fillStyle = INK; x.font = `600 32px ${SANS}`; x.fillText(t("No players yet"), W / 2, base + 90); }
    x.direction = rtl ? "rtl" : "ltr"; x.textAlign = "center"; const cta = dt("play", lang); x.font = `bold 34px ${SANS}`; const cw = x.measureText(cta).width + 90;
    box(W / 2 - cw / 2, H - 150, cw, 80, 40, GREEN, 8); x.fillStyle = CREAM; x.fillText(cta, W / 2, H - 109);
    x.fillStyle = "rgba(28,26,23,0.6)"; x.font = `600 24px ${SANS}`; x.fillText(dt("tag", lang).toLocaleUpperCase(lang), W / 2, H - 40);
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}

/* Competition invite card: what it is, when, and the code to join. */
export type InviteInfo = { url: string; title: string; host?: string; code: string; count: number; secs: number; startAt: number; endAt: number; bonusPer?: number; players?: number; prize?: string };
async function inviteImage(d: InviteInfo): Promise<Blob | null> {
  try {
    const t = await cardWords(["You're invited", "Quiz competition", "Hosted by {name}", "{n} questions", "{n}s each", "+{n} per friend", "Prize", "Starts {when}", "Ends {when}", "Live now!", "Live now · ends {when}", "Starts {start} · ends {end}", "Scan to join", "with your phone,", "or tap the link", "in the post"]);
    const lang = duelLang(); const rtl = lang === "ar" || lang === "ur";
    const W = 1080, H = 1350;
    const { sans: SANS, serif: SERIF } = await cardFonts(lang);
    const INK = "#1c1a17", PAPER = "#f6efe2", CREAM = "#fdf8ec", GOLD = "#e8b94a", GREEN = "#2f7352", DEEP = "#1f4d3a";
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); if (!x) return null;
    try { await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready; } catch { /* ignore */ }
    const box = (X: number, Y: number, w: number, h: number, r: number, fill: string, sh = 10) => { rr(x, X + sh, Y + sh, w, h, r); x.fillStyle = INK; x.fill(); rr(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke(); };
    const when = (ms: number) => { try { return new Date(ms).toLocaleString(lang, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return new Date(ms).toLocaleString(); } };
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(28,26,23,0.09)"; for (let yy = 24; yy < H; yy += 36) for (let xx = 24; xx < W; xx += 36) { x.beginPath(); x.arc(xx, yy, 2.2, 0, Math.PI * 2); x.fill(); }
    x.textBaseline = "middle";
    box(70, 60, 86, 86, 16, INK, 0); x.textAlign = "center"; x.fillStyle = CREAM; x.font = `bold 56px ${SERIF}`; x.fillText("I", 113, 105); x.fillStyle = GOLD; x.fillRect(96, 128, 34, 5);
    x.textAlign = "left"; x.fillStyle = INK; x.font = `48px ${SERIF}`; x.fillText("IlmStation", 176, 104);
    const tag = t("You're invited").toLocaleUpperCase(lang); x.font = `bold 26px ${SANS}`; const tw = x.measureText(tag).width + 44;
    x.save(); x.translate(W - 70 - tw / 2, 104); x.rotate(0.04); box(-tw / 2, -28, tw, 56, 28, GOLD, 5); x.textAlign = "center"; x.fillStyle = INK; x.fillText(tag, 0, 1); x.restore();
    // big green card
    box(80, 200, W - 160, 640, 40, DEEP, 14);
    x.textAlign = "center"; x.fillStyle = GOLD; x.font = `bold 32px ${SANS}`; x.direction = rtl ? "rtl" : "ltr"; x.fillText(`🏆 ${t("Quiz competition").toLocaleUpperCase(lang)}`, W / 2, 270);
    x.fillStyle = CREAM; const lines = (() => { x.font = `92px ${SERIF}`; const words = d.title.split(/\s+/); const out: string[] = []; let cur = ""; for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (x.measureText(t).width > W - 260 && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out.slice(0, 2); })();
    lines.forEach((l, i) => { fitFont(x, l, W - 260, 92, "normal", SERIF); x.fillText(l, W / 2, (lines.length > 1 ? 365 : 400) + i * 92); });
    x.font = `600 30px ${SANS}`; x.fillStyle = "rgba(253,248,236,0.8)"; if (d.host) x.fillText(t("Hosted by {name}", { name: d.host }), W / 2, 530);
    const chips = [t("{n} questions", { n: d.count }), t("{n}s each", { n: d.secs }), ...(d.bonusPer ? [`🎁 ${t("+{n} per friend", { n: d.bonusPer })}`] : [])];
    x.font = `bold 28px ${SANS}`; const cw = chips.map((c) => x.measureText(c).width + 44); const tot = cw.reduce((a, b) => a + b, 0) + (chips.length - 1) * 16; let cx = W / 2 - tot / 2;
    chips.forEach((c, i) => { rr(x, cx, 580, cw[i]!, 56, 28); x.strokeStyle = CREAM; x.lineWidth = 3; x.stroke(); x.fillStyle = CREAM; x.fillText(c, cx + cw[i]! / 2, 609); cx += cw[i]! + 16; });
    if (d.prize) { // prize ribbon
      x.font = `bold 40px ${SANS}`; const pt = `💰 ${t("Prize")}: ${d.prize}`; fitFont(x, pt, W - 340, 40, "bold", SANS); const pw2 = Math.min(W - 270, x.measureText(pt).width + 60);
      x.save(); x.translate(W / 2, 690); x.rotate(-0.02); box(-pw2 / 2, -36, pw2, 72, 36, GOLD, 6); x.fillStyle = INK; x.fillText(pt, 0, 2); x.restore();
      x.fillStyle = CREAM; x.font = `600 28px ${SANS}`; x.fillText(Date.now() < d.startAt ? t("Starts {start} · ends {end}", { start: when(d.startAt), end: when(d.endAt) }) : t("Live now · ends {when}", { when: when(d.endAt) }), W / 2, 775);
    } else {
    x.fillStyle = GOLD; x.font = `bold 34px ${SANS}`; x.fillText(Date.now() < d.startAt ? t("Starts {when}", { when: when(d.startAt) }) : t("Live now!"), W / 2, 700);
    x.fillStyle = CREAM; x.font = `600 28px ${SANS}`; x.fillText(t("Ends {when}", { when: when(d.endAt) }), W / 2, 755);
    }
    // QR code: scan with the phone camera to open the competition
    const QR = 250, qy = 872;
    const qx = W / 2 - 200; box(qx - 22, qy, QR + 44, QR + 44, 26, "#ffffff", 10);
    try {
      const { toCanvas } = await import("qrcode");
      const q = document.createElement("canvas"); await toCanvas(q, d.url, { width: QR, margin: 0, color: { dark: INK, light: "#ffffff" }, errorCorrectionLevel: "M" });
      x.drawImage(q, qx, qy + 22, QR, QR);
    } catch { x.fillStyle = INK; x.font = `bold 60px ${SANS}`; x.fillText(d.code, qx + QR / 2, qy + 22 + QR / 2); }
    x.textAlign = "left"; x.fillStyle = INK; x.font = `bold 34px ${SANS}`; x.direction = "ltr"; const sj = [t("Scan to join"), t("with your phone,"), t("or tap the link"), t("in the post")]; fitFont(x, sj[0]!, W - (qx + QR + 60) - 40, 34, "bold", SANS); x.fillText(sj[0]!, qx + QR + 60, qy + 115);
    x.fillStyle = "rgba(28,26,23,0.65)"; [sj[1]!, sj[2]!, sj[3]!].forEach((l, k) => { fitFont(x, l, W - (qx + QR + 60) - 40, 26, "600", SANS); x.fillText(l, qx + QR + 60, qy + 157 + k * 40); }); 
    x.textAlign = "center";
    x.direction = rtl ? "rtl" : "ltr"; const cta = dt("play", lang); x.font = `bold 34px ${SANS}`; const bw = x.measureText(cta).width + 90;
    box(W / 2 - bw / 2, H - 125, bw, 70, 35, GREEN, 7); x.fillStyle = CREAM; x.fillText(cta, W / 2, H - 89);
    x.fillStyle = "rgba(28,26,23,0.6)"; x.font = `600 22px ${SANS}`; x.fillText(dt("tag", lang).toLocaleUpperCase(lang), W / 2, H - 28);
    return await new Promise<Blob | null>((r) => cv.toBlob((b) => r(b), "image/png"));
  } catch { return null; }
}

export async function cardImage(c: ShareCard): Promise<Blob | null> {
  if (c.duel) return duelImage(c.duel);
  if (c.group) return groupImage(c.group);
  if (c.daily) return dailyImage(c.daily);
  if (c.board) return boardImage(c.board);
  if (c.invite) return inviteImage(c.invite);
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
