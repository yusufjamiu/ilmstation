/* Microsoft Clarity (session recordings and heatmaps) for grown-ups only.
   Never for kids' accounts or the Kids zone (children's privacy, Google Play Families policy).
   Clarity masks what people type by default. */
export const CLARITY_ID = "zrd689k3zi";

type ClarityFn = ((...a: unknown[]) => void) & { q?: unknown[][] };
let loaded = false;
let running = false;

function load() {
  if (loaded || !CLARITY_ID || typeof document === "undefined") return;
  loaded = true;
  const w = window as unknown as { clarity?: ClarityFn };
  w.clarity = w.clarity || (Object.assign((...a: unknown[]) => { (w.clarity!.q = w.clarity!.q || []).push(a); }, {}) as ClarityFn);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
  document.head.appendChild(s);
}

/** Turn recording on (grown-ups) or off (kids, Kids zone). */
export function clarity(on: boolean) {
  if (!CLARITY_ID || typeof window === "undefined") return;
  let kid = false; try { kid = localStorage.getItem("ilm:kid") === "1"; } catch { /* ignore */ }
  const want = on && !kid;
  const c = () => (window as unknown as { clarity?: ClarityFn }).clarity;
  if (want && !running) { load(); if (loaded) c()?.("start"); running = true; }
  else if (!want && running) { c()?.("stop"); running = false; }
}
