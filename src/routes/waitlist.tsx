import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/waitlist")({
  head: () => ({
    meta: [
      { title: "IlmStation — Launching soon" },
      { name: "description", content: "Daily Islamic learning: Quran, Hadith, Qira'ah, Arabic and more. Join the waitlist and be first in." },
      { property: "og:title", content: "IlmStation — Launching soon" },
      { property: "og:description", content: "Seek · Learn · Grow. Join the waitlist." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Waitlist,
});

const SOCIALS = [
  { name: "Instagram", href: "https://instagram.com/ilmstation_hq" },
  { name: "TikTok", href: "https://www.tiktok.com/@ilmstation_hq" },
  { name: "YouTube", href: "https://www.youtube.com/@ilmstation_hq" },
  { name: "X", href: "https://x.com/ilmstation_hq" },
];
type Lang = "en" | "ar";
const T = {
  en: {
    title: "We’re getting ready to launch.",
    sub: "Daily Islamic learning for the whole family. Join the waitlist and we’ll email you the day we open.",
    topics: ["Qur'an", "Hadith", "Qira'ah", "Arabiyyah", "Seerah", "Fiqh", "Kids"],
    email: "Your email", join: "Join the waitlist", joining: "Joining…",
    done: "JazakAllahu khayran! You’re on the list. 🌙",
    err: "Something went wrong. Please check your email and try again.",
    follow: "Follow us while you wait", tester: "Tester access", key: "Tester key", enter: "Enter",
    privacy: "Privacy", terms: "Terms",
  },
  ar: {
    title: "نستعد للإطلاق.",
    sub: "تعلّم إسلامي يومي لكل العائلة. انضم إلى قائمة الانتظار وسنراسلك في يوم الافتتاح.",
    topics: ["القرآن", "الحديث", "القراءة", "العربية", "السيرة", "الفقه", "الأطفال"],
    email: "بريدك الإلكتروني", join: "انضم إلى قائمة الانتظار", joining: "جارٍ الانضمام…",
    done: "جزاك الله خيرًا! أنت الآن في القائمة. 🌙",
    err: "حدث خطأ. تحقق من بريدك الإلكتروني وحاول مرة أخرى.",
    follow: "تابعنا أثناء الانتظار", tester: "دخول المختبرين", key: "مفتاح المختبر", enter: "دخول",
    privacy: "الخصوصية", terms: "الشروط",
  },
} as const;

function Waitlist() {
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ilm_wl_lang");
      if (saved === "ar" || saved === "en") return setLang(saved);
    } catch { /* storage blocked */ }
    if ((navigator.languages?.[0] ?? navigator.language ?? "").toLowerCase().startsWith("ar")) setLang("ar");
  }, []);
  const pick = (l: Lang) => { setLang(l); try { localStorage.setItem("ilm_wl_lang", l); } catch { /* ignore */ } };
  const t = T[lang];
  const [tester, setTester] = useState(false);
  const [key, setKey] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, website: trap, lang }),
      });
      setState(r.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  const gold = "#d6aa3c";
  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} style={{ minHeight: "100vh", background: "#1b1a17", color: "#f4efe4", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "72px 20px 40px", textAlign: "center" }}>
      <div style={{ position: "absolute", top: 16, insetInlineEnd: 16, display: "flex", gap: 6, fontSize: 13 }}>
        {(["en", "ar"] as const).map((l) => (
          <button key={l} onClick={() => pick(l)} aria-pressed={lang === l}
            style={{ padding: "6px 12px", borderRadius: 999, border: "1px solid #4a463d", background: lang === l ? "#d6aa3c" : "transparent", color: lang === l ? "#1b1a17" : "#f4efe4", fontWeight: lang === l ? 700 : 400, cursor: "pointer" }}>
            {l === "en" ? "EN" : "العربية"}
          </button>
        ))}
      </div>
      <div style={{ width: "100%", maxWidth: 520 }}>
        <p style={{ fontFamily: "var(--font-serif)", fontSize: 44, lineHeight: 1 }}>IlmStation</p>
        <p style={{ marginTop: 6, fontSize: 12, letterSpacing: "0.3em", color: gold }}>SEEK · LEARN · GROW</p>

        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 40, lineHeight: 1.1, marginTop: 40 }}>
          {t.title}
        </h1>
        <p style={{ marginTop: 14, color: "#cfc8b8", lineHeight: 1.6 }}>
          {t.sub}
        </p>

        <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {t.topics.map((x) => (
            <span key={x} style={{ border: "1px solid #3e9d5d", color: "#7fd09a", borderRadius: 999, padding: "4px 12px", fontSize: 13 }}>{x}</span>
          ))}
        </div>

        {state === "done" ? (
          <p style={{ marginTop: 32, padding: 16, border: `2px solid ${gold}`, borderRadius: 12, color: gold, fontWeight: 600 }}>
            {t.done}
          </p>
        ) : (
          <form onSubmit={submit} style={{ marginTop: 32, display: "flex", flexDirection: "column", gap: 10 }}>
            <input
              type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)}
              tabIndex={-1} autoComplete="off" aria-hidden="true"
              style={{ position: "absolute", top: 0, left: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
            />
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder={t.email} aria-label={t.email} autoComplete="email"
              style={{ padding: "14px 16px", borderRadius: 12, border: "2px solid #4a463d", background: "#25231f", color: "#f4efe4", fontSize: 16 }}
            />
            <button
              type="submit" disabled={state === "sending"}
              style={{ padding: "14px 16px", borderRadius: 12, border: "none", background: gold, color: "#1b1a17", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
            >
              {state === "sending" ? t.joining : t.join}
            </button>
            {state === "error" && <p style={{ color: "#f08a8a", fontSize: 14 }}>Something went wrong. Please check your email and try again.</p>}
          </form>
        )}

        <p style={{ marginTop: 40, fontSize: 13, color: "#9a9384" }}>{t.follow}</p>
        <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          {SOCIALS.map((s) => (
            <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer"
              style={{ border: "1px solid #4a463d", borderRadius: 999, padding: "8px 16px", color: "#f4efe4", textDecoration: "none", fontSize: 14 }}>
              {s.name}
            </a>
          ))}
        </div>
        <p dir="ltr" style={{ marginTop: 6, fontSize: 12, color: "#9a9384" }}>@ilmstation_hq</p>

        {tester ? (
          <form
            onSubmit={(e) => { e.preventDefault(); if (key.trim()) window.location.href = "/app?preview=" + encodeURIComponent(key.trim()); }}
            style={{ marginTop: 28, display: "flex", gap: 8, justifyContent: "center" }}
          >
            <input
              type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={t.key} aria-label={t.key}
              style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #4a463d", background: "#25231f", color: "#f4efe4", fontSize: 14, minWidth: 0 }}
            />
            <button type="submit" style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #4a463d", background: "transparent", color: "#f4efe4", fontSize: 14 }}>{t.enter}</button>
          </form>
        ) : (
          <button onClick={() => setTester(true)} style={{ marginTop: 28, background: "none", border: "none", color: "#7d776a", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>
            {t.tester}
          </button>
        )}

        <p style={{ marginTop: 24, fontSize: 12, color: "#7d776a" }}>
          <a href="/privacy" style={{ color: "inherit" }}>{t.privacy}</a> · <a href="/terms" style={{ color: "inherit" }}>{t.terms}</a> · <span dir="ltr">© {new Date().getFullYear()} IlmStation Limited</span>
        </p>
      </div>
    </main>
  );
}
