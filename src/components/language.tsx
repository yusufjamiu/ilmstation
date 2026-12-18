import { useEffect, useRef, useSyncExternalStore } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { DICT } from "@/lib/i18n-dict";
import { doc as lDoc, setDoc as lSet, getDoc as lGet, onSnapshot as lSnap } from "firebase/firestore";
import { onAuthStateChanged as lOnAuth } from "firebase/auth";
import { auth as lAuth, db as lDb } from "@/lib/firebase";

export const languages = [
  { code: "en", label: "English", native: "English", dir: "ltr" },
  { code: "ar", label: "Arabic", native: "العربية", dir: "rtl" },
  { code: "fr", label: "French", native: "Français", dir: "ltr" },
  { code: "ur", label: "Urdu", native: "اردو", dir: "rtl" },
  { code: "ha", label: "Hausa", native: "Hausa", dir: "ltr" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia", dir: "ltr" },
  { code: "tl", label: "Filipino", native: "Filipino", dir: "ltr" },
  { code: "yo", label: "Yoruba", native: "Yorùbá", dir: "ltr" },
  { code: "ig", label: "Igbo", native: "Asụsụ Igbo", dir: "ltr" },
  { code: "bn", label: "Bengali", native: "বাংলা", dir: "ltr" },
  { code: "ms", label: "Malay", native: "Bahasa Melayu", dir: "ltr" },
] as const;
export type Lang = (typeof languages)[number]["code"];

const dict: Record<string, Partial<Record<Lang, string>>> = {
  Home: { ar: "الرئيسية", ha: "Gida", fr: "Accueil", ur: "ہوم" },
  Events: { ar: "الفعاليات", ha: "Taruka", fr: "Événements", ur: "تقریبات" },
  Centres: { ar: "المراكز", ha: "Cibiyoyi", fr: "Centres", ur: "مراکز" },
  Chatrooms: { ar: "الغرف", ha: "Dakunan hira", fr: "Salons", ur: "چیٹ روم" },
  Sponsor: { ar: "ادعم", ha: "Tallafa", fr: "Parrainer", ur: "سرپرستی" },
  "Open dashboard": { ar: "لوحة التحكم", ha: "Buɗe dashboard", fr: "Tableau de bord", ur: "ڈیش بورڈ" },
  "Log in": { ar: "تسجيل الدخول", ha: "Shiga", fr: "Se connecter", ur: "لاگ ان" },
  "Get started": { ar: "ابدأ الآن", ha: "Fara yanzu", fr: "Commencer", ur: "شروع کریں" },
};

const KEY = "iq_lang";
const subs = new Set<() => void>();
const detect = (): Lang => { try { for (const n of navigator.languages ?? [navigator.language]) { const low = n.toLowerCase(); const c = low.startsWith("fil") || low.startsWith("tl") ? "tl" : low.slice(0, 2) === "in" ? "id" : low.slice(0, 2); if (languages.some((l) => l.code === c)) return c as Lang; } } catch { /* ignore */ } return "en"; };
/** The user's own choice wins; until they choose, follow the phone's language (English if we don't have it). */
const MANUAL = "iq_lang_manual";
const read = (): Lang => {
  try {
    const v = localStorage.getItem(KEY);
    if (localStorage.getItem(MANUAL) === "1" && languages.some((l) => l.code === v)) return v as Lang;
    const d = detect(); if (v !== d) localStorage.setItem(KEY, d); return d;
  } catch { return "en"; }
};

/** On a new phone or browser, use the language saved on the user's IlmStation profile. */
let profileSynced = false;
function syncFromProfile() {
  if (profileSynced || typeof window === "undefined") return; profileSynced = true;
  try {
    lOnAuth(lAuth, (u) => {
      if (!u) return;
      void lGet(lDoc(lDb, "profiles", u.uid)).then((s) => {
        const l = s.data()?.language as string | undefined;
        if (!l || !languages.some((x) => x.code === l) || l === read()) return;
        try { localStorage.setItem(KEY, l); localStorage.setItem(MANUAL, "1"); } catch { /* ignore */ }
        subs.forEach((f) => f());
      }).catch(() => {});
    });
  } catch { /* ignore */ }
}

export function useLanguage() {
  useEffect(() => { syncFromProfile(); }, []);
  const lang = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, read, () => "en" as Lang);
  const set = (l: Lang, auto = false) => { localStorage.setItem(KEY, l); if (!auto) localStorage.setItem(MANUAL, "1"); subs.forEach((f) => f()); const u = lAuth.currentUser; if (u) void lSet(lDoc(lDb, "profiles", u.uid), { language: l }, { merge: true }).catch(() => {}); };
  const t = (s: string) => (lang === "en" ? s : (DICT[s] as Record<string, string> | undefined)?.[lang] ?? dict[s]?.[lang] ?? s);
  return { lang, set, t };
}

export function LanguageSelect({ className }: { className?: string }) {
  const { lang, set } = useLanguage();
  const liveLangs = useLiveLanguages();
  const current = languages.find((l) => l.code === lang)!;
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" className={cn("gap-1.5", className)} aria-label={`Language: ${current.label}`}>
        <Globe /><span className="font-bold uppercase">{current.code}</span><ChevronDown className="size-3 opacity-70" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="max-h-[70vh] w-56 overflow-y-auto rounded-none border-2 border-foreground p-1 shadow-brutal max-sm:w-64 max-sm:rounded-2xl max-sm:border-[1.5px] max-sm:p-2 max-sm:shadow-[0_4px_0_var(--foreground)]">
      <DropdownMenuLabel className="text-xs uppercase text-muted-foreground">Choose language</DropdownMenuLabel>
      <DropdownMenuSeparator className="bg-foreground max-sm:bg-foreground/15" />
      {liveLangs.map((l) => <DropdownMenuItem key={l.code} onSelect={() => { set(l.code); toast.success(`✓ ${l.native}`); }} className={cn("flex cursor-pointer items-center justify-between rounded-none px-3 py-2 max-sm:mb-0.5 max-sm:rounded-xl max-sm:py-2.5", l.code === lang && "bg-primary text-foreground focus:bg-primary")}>
        <span><span className="block font-semibold" dir={l.dir}>{l.native}</span><span className="text-xs text-muted-foreground">{l.label}</span></span>
        {l.code === lang && <Check className="size-4" />}
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}

/* ---------- whole-app translator: swaps known phrases on screen, flips Arabic/Urdu to right-to-left ---------- */
const orig = new WeakMap<Text, string>();
const SKIP = "script,style,textarea,code,pre,[data-no-translate],[lang='ar']:not(html),.font-arabic";
function trWord(key: string, lang: Lang): string | undefined { return lang === "en" ? undefined : (DICT[key] as Record<string, string> | undefined)?.[lang]; }
const RTL_FIX = "[dir=rtl] .ml-auto{margin-left:0!important;margin-right:auto!important}[dir=rtl] .mr-auto{margin-right:0!important;margin-left:auto!important}[dir=rtl] [class*='space-x-']>:not([hidden])~:not([hidden]){--tw-space-x-reverse:1}" +
  [["1", ".25rem"], ["1.5", ".375rem"], ["2", ".5rem"], ["3", ".75rem"], ["4", "1rem"]].map(([k, v]) => { const c = k.replace(".", "\\."); return `[dir=rtl] .ml-${c}{margin-left:0!important;margin-right:${v}!important}[dir=rtl] .mr-${c}{margin-right:0!important;margin-left:${v}!important}`; }).join("");
function trAny(s: string, lang: Lang, deep = 0): string | undefined {
  if (lang === "en") return undefined;
  const d = (DICT[s] as Record<string, string> | undefined)?.[lang]; if (d) return d;
  const nn = s.match(/\d+/g);
  if (nn) { const t = (DICT[s.replace(/\d+/g, "{n}")] as Record<string, string> | undefined)?.[lang]; if (t) { let k = 0; return t.replace(/\{n\}/g, () => nn[k++] ?? ""); } }
  if (deep < 3 && /: | · /.test(s)) { // titles like "The Alphabet: أ – خ" or "Continue · 1 of 27 done": translate piece by piece
    const bits = s.split(/(: | · )/); let hit = false;
    const out = bits.map((b, i) => { if (i % 2 || !/[A-Za-z]/.test(b)) return b; const t = trAny(b.trim(), lang, deep + 1); if (t) { hit = true; return t; } return b; });
    if (hit) return out.join("");
  }
  const nums = s.match(/\d+/g); if (!nums) return undefined;
  const t = (DICT[s.replace(/\d+/g, "{n}")] as Record<string, string> | undefined)?.[lang]; if (!t) return undefined;
  let k = 0; return t.replace(/\{n\}/g, () => nums[k++] ?? "");
}
const isKey = (s: string): boolean => !!DICT[s] || (/\d/.test(s) && !!DICT[s.replace(/\d+/g, "{n}")]) || (/: | · /.test(s) && s.split(/: | · /).some((b) => isKey(b.trim())));
function fixText(n: Text, lang: Lang) {
  const raw = n.nodeValue ?? ""; const cur = raw.trim(); if (!cur) return;
  const el = n.parentElement; if (!el || el.closest(SKIP)) return;
  const was = orig.get(n);
  const known = !!was && (cur === was || (languages.map((l) => l.code).filter((c) => c !== "en") as Lang[]).some((l) => trAny(was, l) === cur));
  const key = known ? was : (isKey(cur) ? cur : undefined);
  if (!key) return;
  orig.set(n, key);
  const want = trAny(key, lang) ?? key;
  if (cur !== want) n.nodeValue = raw.replace(cur, want);
}
function fixAttrs(el: Element, lang: Lang) {
  for (const a of ["placeholder", "aria-label", "title"]) {
    const v = el.getAttribute(a); if (!v) continue;
    const store = `data-i18n-${a}`; const base = el.getAttribute(store) ?? (DICT[v] ? v : null); if (!base) continue;
    el.setAttribute(store, base); const want = trWord(base, lang) ?? base; if (v !== want) el.setAttribute(a, want);
  }
}
function sweep(root: Node, lang: Lang) {
  if (root.nodeType === 3) { fixText(root as Text, lang); return; }
  if (root.nodeType !== 1) return;
  const el = root as Element; if (el.closest(SKIP)) return;
  fixAttrs(el, lang); el.querySelectorAll("[placeholder],[aria-label],[title]").forEach((x) => fixAttrs(x, lang));
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t: Node | null; while ((t = w.nextNode())) fixText(t as Text, lang);
}
let obs: MutationObserver | null = null;
/** Put once near the top of the app: applies language, direction and the translator. */
export function LanguageBoot() {
  const { lang, set } = useLanguage();
  useWholeAppTranslate(lang);
  const liveL = useLiveLanguages();
  useEffect(() => { if (liveReady && !liveL.some((l) => l.code === lang)) set("en", true); }, [lang, liveL]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const dir = languages.find((l) => l.code === lang)?.dir ?? "ltr";
    document.documentElement.lang = lang; document.documentElement.dir = dir;
    document.getElementById("i18n-bidi")?.remove(); { const st = document.createElement("style"); st.id = "i18n-bidi"; st.textContent = ["p", "li", "h1", "h2", "h3", "span", "b", "small", "label"].map((t) => `[dir=rtl] ${t}:not([dir]):not([lang='ar']):not([lang='ar'] *):not([dir] *)`).join(",") + "{unicode-bidi:plaintext}" + RTL_FIX; document.head.appendChild(st); }
    obs?.disconnect();
    sweep(document.body, lang);
    obs = new MutationObserver((list) => { for (const m of list) { if (m.type === "characterData") fixText(m.target as Text, lang); else m.addedNodes.forEach((n) => sweep(n, lang)); } });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => obs?.disconnect();
  }, [lang]);
  return null;
}
/** Settings card: choose the app language. */
export function LanguageCard() {
  return <div className="mt-6 border-2 border-foreground p-5">
    <p className="font-serif text-2xl">🌍 Language</p>
    <p className="mt-1 text-sm text-muted-foreground">English · العربية · Français · اردو · Hausa · Yorùbá · Igbo · বাংলা · Melayu</p>
    <div className="mt-3"><LanguageSelect /></div>
  </div>;
}

/** Qur'an meaning in the user's language (trusted published translations). */
const QURAN_EDITIONS: Record<string, string> = { en: "en.sahih", ar: "ar.muyassar", fr: "fr.hamidullah", ur: "ur.jalandhry", ha: "ha.gumi", id: "id.indonesian", tl: "en.sahih", bn: "bn.bengali", ms: "ms.basmeih", yo: "en.sahih", ig: "en.sahih" };
/** The Qur'an translation for a language (the app's language when none is given). */
export function quranEdition(lang?: string): string {
  try { return QURAN_EDITIONS[lang ?? localStorage.getItem("iq_lang") ?? "en"] ?? "en.sahih"; } catch { return "en.sahih"; }
}
/** True when a language has its own Qur'an translation (not the English fallback). */
export const hasQuranTranslation = (lang: string) => lang === "en" || (QURAN_EDITIONS[lang] ?? "en.sahih") !== "en.sahih";

/** Languages the admin has switched on (Admin → Languages). English is always on. */
export const DEFAULT_LIVE = ["en", "ar", "fr", "ur", "ha"];
let live: string[] = DEFAULT_LIVE; let liveReady = false; let liveStarted = false;
const liveSubs = new Set<() => void>();
function startLive() {
  if (liveStarted) return; liveStarted = true;
  lSnap(lDoc(lDb, "siteConfig", "languages"), (snap) => {
    const e = snap.data()?.enabled; live = Array.isArray(e) ? ["en", ...e.filter((x: string) => x !== "en")] : DEFAULT_LIVE; liveReady = true; liveSubs.forEach((f) => f());
  }, () => { liveReady = true; });
}
export function useLiveLanguages() {
  const v = useSyncExternalStore((cb) => { startLive(); liveSubs.add(cb); return () => liveSubs.delete(cb); }, () => live, () => DEFAULT_LIVE);
  return languages.filter((l) => v.includes(l.code));
}

/** Adds a translation at runtime (e.g. an auto-translated Daily Wisdom) and refreshes the screen. */
/** Adds many translations at once (one screen refresh). */
export function addPhrases(lang: string, pairs: Record<string, string>) {
  const D = DICT as Record<string, Record<string, string>>;
  for (const [en, text] of Object.entries(pairs)) { const k = en.trim(); if (k && text) D[k] = { ...(D[k] ?? {}), [lang]: text }; }
  try { sweep(document.body, read()); } catch { /* ignore */ }
}
export function addPhrase(en: string, lang: string, text: string) {
  const k = en.trim(); if (!k || !text) return;
  (DICT as Record<string, Record<string, string>>)[k] = { ...((DICT as Record<string, Record<string, string>>)[k] ?? {}), [lang]: text };
  try { sweep(document.body, read()); } catch { /* ignore */ }
}

/* phones: flat look, no shadows (except the floating bottom bar and pop-ups) */
if (typeof document !== "undefined" && !document.getElementById("flat-style")) {
  const st = document.createElement("style"); st.id = "flat-style";
  const R = ":root:root:root:root:root:root:root:root";
  st.textContent = "@media (max-width:639px){" + R + " *:not(nav):not(nav *):not([role=dialog]):not([role=dialog] *):not([role=menu]):not([role=menu] *):not([data-drawer] > *){box-shadow:none!important}}";
  document.head.appendChild(st);
}

/* remember a Family Halaqah invite link (?halaqah=IQ-XXXX), even across login */
if (typeof window !== "undefined") {
  try { const c = new URLSearchParams(window.location.search).get("halaqah")?.toUpperCase() ?? ""; if (/^IQ-[A-Z0-9]{4}$/.test(c)) localStorage.setItem("iq_halaqah_invite", c); } catch { /* ignore */ }
}

/* remember a shared "My questions" set link (?set=AB12CD), even across login */
if (typeof window !== "undefined") {
  try { const c = new URLSearchParams(window.location.search).get("set")?.toUpperCase() ?? ""; if (/^[A-Z0-9]{6}$/.test(c)) localStorage.setItem("iq_shared_set", c); } catch { /* ignore */ }
  try { const c = new URLSearchParams(window.location.search).get("comp")?.toUpperCase() ?? ""; if (/^[A-Z0-9]{6}$/.test(c)) { localStorage.setItem("iq_comp", c); const r = new URLSearchParams(window.location.search).get("ref") ?? ""; if (/^[A-Za-z0-9]{10,40}$/.test(r) && !localStorage.getItem(`iq_comp_ref_${c}`)) localStorage.setItem(`iq_comp_ref_${c}`, r); } } catch { /* ignore */ }
}

/* remember a promo code from a link (?code=USTADH30), even across sign-up */
if (typeof window !== "undefined") {
  try { const c = (new URLSearchParams(window.location.search).get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20); if (c.length >= 3) localStorage.setItem("iq_promo_code", c); } catch { /* ignore */ }
}

/* remember who invited this person (?ref=username), first invite wins */
if (typeof window !== "undefined") {
  try { const r = (new URLSearchParams(window.location.search).get("ref") ?? "").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 30); if (r && !localStorage.getItem("iq_ref")) localStorage.setItem("iq_ref", r); } catch { /* ignore */ }
}

/* ---------- auto-translate for newer screens (My questions, Competitions) ----------
   English text on these screens that isn't in the dictionary yet is translated once by the server (cached),
   saved on the phone, and added to the dictionary so the normal translator swaps it in.
   People's own words (titles, questions, names) are marked data-no-translate and left alone. */
const AT_SKIP = SKIP + ",input,select,option";
const atOut = new Set<string>();
const atAsked = new Set<string>();
let atQueue = new Set<string>(); let atTimer: ReturnType<typeof setTimeout> | undefined;
const atKey = (s: string) => s.trim().replace(/\d+/g, "{n}");
function atLoad(lang: string) {
  try { const c = JSON.parse(localStorage.getItem(`iq_ui_tr_${lang}`) ?? "{}") as Record<string, string>; if (Object.keys(c).length) { Object.values(c).forEach((v) => atOut.add(v)); addPhrases(lang, c); } } catch { /* ignore */ }
}
function atWant(t: string, lang: string): boolean {
  const s = t.trim(); if (!s || s.length > 300 || !/[A-Za-z]{2}/.test(s) || /^https?:|@\w|^[\w.]+@/.test(s)) return false;
  const k = atKey(s); if (atOut.has(s) || atOut.has(k) || atAsked.has(`${lang}|${k}`)) return false;
  return !isKey(s);
}
async function atFlush(lang: string) {
  const list = [...atQueue].slice(0, 60); atQueue = new Set([...atQueue].slice(60));
  if (!list.length) return;
  list.forEach((k) => atAsked.add(`${lang}|${k}`));
  for (let i = 0; i < list.length; i += 30) {
    try {
      const r = await fetch("/api/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts: list.slice(i, i + 30), lang, ui: true }) });
      const j = (await r.json()) as { t?: Record<string, string> };
      const got = j.t ?? {}; if (!Object.keys(got).length) continue;
      Object.values(got).forEach((v) => atOut.add(v));
      try { const c = JSON.parse(localStorage.getItem(`iq_ui_tr_${lang}`) ?? "{}") as Record<string, string>; localStorage.setItem(`iq_ui_tr_${lang}`, JSON.stringify({ ...c, ...got })); } catch { /* ignore */ }
      addPhrases(lang, got);
    } catch { /* try again next visit */ }
  }
  if (atQueue.size) atTimer = setTimeout(() => void atFlush(lang), 300);
}
function atScan(root: Element, lang: string, allow?: Set<string>) {
  const add = (t: string) => { if (allow && !allow.has(atKey(t.replace(/\s+/g, " ")))) return; if (atWant(t, lang)) atQueue.add(atKey(t)); };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n: Node | null;
  while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest(AT_SKIP)) continue; add(n.nodeValue ?? ""); }
  root.querySelectorAll("[placeholder],[aria-label]").forEach((el) => { if (el.closest("[data-no-translate]")) return; ["placeholder", "aria-label"].forEach((a) => { const v = el.getAttribute(a); if (v) add(v); }); });
  if (atQueue.size) { clearTimeout(atTimer); atTimer = setTimeout(() => void atFlush(lang), 400); }
}
/* ---------- the whole app: screens' own English text that the dictionary doesn't have yet ----------
   Only text written in the app's code is translated (src/lib/ui-strings.json, made by scripts/ui-strings.mjs),
   so names, chats, questions people wrote, Qur'an and hadith text are never machine-translated. Not on /admin. */
let uiAllow: Set<string> | null = null;
function useWholeAppTranslate(lang: string) {
  useEffect(() => {
    if (lang === "en" || typeof window === "undefined" || location.pathname.startsWith("/admin")) return undefined;
    let o: MutationObserver | null = null; let t: ReturnType<typeof setTimeout> | undefined; let dead = false;
    void (async () => {
      if (!uiAllow) { try { uiAllow = new Set(((await import("@/lib/ui-strings.json")).default as string[])); } catch { return; } }
      if (dead) return;
      atLoad(lang);
      const run = () => { if (!location.pathname.startsWith("/admin")) atScan(document.body, lang, uiAllow!); };
      run();
      o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 400); });
      o.observe(document.body, { subtree: true, childList: true, characterData: true });
    })();
    return () => { dead = true; o?.disconnect(); clearTimeout(t); };
  }, [lang]);
}

/** Wrap a screen: its English text is auto-translated into the app language. */
export function AutoTranslate({ children }: { children: React.ReactNode }) {
  const { lang } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (lang === "en" || !ref.current) return undefined;
    atLoad(lang);
    const el = ref.current; atScan(el, lang);
    const o = new MutationObserver(() => { clearTimeout(atTimer); atTimer = setTimeout(() => atScan(el, lang), 250); });
    o.observe(el, { subtree: true, childList: true, characterData: true });
    return () => o.disconnect();
  }, [lang]);
  return <div ref={ref}>{children}</div>;
}

/** For share cards drawn on a canvas: translate a list of English phrases into the app language (dictionary, then the server). */
export async function cardWords(list: string[]): Promise<(s: string, v?: Record<string, string | number>) => string> {
  const lang = read();
  const fill = (s: string, v: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
  if (lang === "en") return fill;
  atLoad(lang);
  const D = DICT as Record<string, Record<string, string>>;
  const miss = list.filter((s) => !D[s]?.[lang]);
  if (miss.length) {
    try {
      const r = await fetch("/api/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts: miss, lang, ui: true }) });
      const got = ((await r.json()) as { t?: Record<string, string> }).t ?? {};
      if (Object.keys(got).length) { addPhrases(lang, got); try { const c = JSON.parse(localStorage.getItem(`iq_ui_tr_${lang}`) ?? "{}") as Record<string, string>; localStorage.setItem(`iq_ui_tr_${lang}`, JSON.stringify({ ...c, ...got })); } catch { /* ignore */ } }
    } catch { /* English then */ }
  }
  return (s, v) => fill(D[s]?.[lang] ?? s, v);
}
