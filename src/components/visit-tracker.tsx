import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Tells the server a page was opened (once-a-day visitor flag kept in this browser). */
export function VisitTracker() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (typeof window === "undefined" || path.startsWith("/admin")) return;
    const day = new Date().toISOString().slice(0, 10);
    let v = false;
    try { if (localStorage.getItem("ilm:visitDay") !== day) { localStorage.setItem("ilm:visitDay", day); v = true; } } catch { v = true; }
    const body = JSON.stringify({ path, v });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/visit", new Blob([body], { type: "application/json" }));
      else void fetch("/api/visit", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true });
    } catch { /* ignore */ }
  }, [path]);
  return null;
}
