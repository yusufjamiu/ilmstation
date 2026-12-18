import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Page } from "./ui";
import { cn } from "@/lib/utils";

type Item = { id: string; text: string; kind: string; screen: string; url: string; ua: string; size: string; lang: string; tester?: boolean; name: string; username: string; email: string; at: number; status: string; shots?: number; question?: string };
const EMO: Record<string, string> = { bug: "🐞", idea: "💡", other: "💬" };
function device(ua: string) {
  const m = /Android [\d.]+; ([^;)]+)/.exec(ua)?.[1] ?? (/iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "");
  const b = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /Firefox/.test(ua) ? "Firefox" : "";
  return [m.trim(), b].filter(Boolean).join(" · ") || "Unknown device";
}
async function call(method: "GET" | "POST", body?: unknown) {
  const tok = await auth.currentUser?.getIdToken();
  const r = await fetch("/api/feedback", { method, headers: { "content-type": "application/json", authorization: `Bearer ${tok ?? ""}` }, body: body ? JSON.stringify(body) : undefined });
  const j = (await r.json().catch(() => ({}))) as { items?: Item[]; error?: string };
  if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
  return j;
}

/** Loads a message's screenshots when the admin taps "Show". Tap a picture to open it full size. */
function Shots({ id, n }: { id: string; n: number }) {
  const [imgs, setImgs] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      const tok = await auth.currentUser?.getIdToken();
      const r = await fetch(`/api/feedback?images=${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${tok ?? ""}` } });
      const j = (await r.json()) as { images?: string[]; error?: string };
      if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
      setImgs(j.images ?? []);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  const view = (d: string) => { const w = window.open(); if (w) w.document.write(`<img src="${d}" style="max-width:100%">`); };
  if (!imgs) return <Button size="sm" variant="outline" className="mt-3" disabled={busy} onClick={() => void load()}>{busy ? "Loading…" : `🖼️ Show ${n} screenshot${n > 1 ? "s" : ""}`}</Button>;
  return <div className="mt-3 flex flex-wrap gap-2">{imgs.map((d, k) => <button key={k} onClick={() => view(d)}><img src={d} alt="" className="h-40 border-2 border-foreground object-contain" /></button>)}</div>;
}

/** What beta testers sent from the Feedback button. */
export function FeedbackSection() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [show, setShow] = useState<"new" | "all">("new");
  const load = () => call("GET").then((j) => setItems(j.items ?? [])).catch((e: Error) => toast.error(e.message));
  useEffect(() => { void load(); }, []);
  const list = useMemo(() => (items ?? []).filter((i) => show === "all" || i.status !== "done"), [items, show]);
  const mark = async (id: string, done: boolean) => {
    setItems((xs) => xs?.map((x) => (x.id === id ? { ...x, status: done ? "done" : "new" } : x)) ?? null);
    try { await call("POST", { action: done ? "done" : "open", id }); } catch (e) { toast.error((e as Error).message); }
  };
  const open = (items ?? []).filter((i) => i.status !== "done").length;
  return <Page eyebrow="Beta" title="Feedback" actions={<Button variant="outline" onClick={() => void load()}>Refresh</Button>}>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {(["new", "all"] as const).map((s) => <button key={s} onClick={() => setShow(s)} className={cn("border-2 border-foreground px-3 py-1.5 text-sm font-bold", show === s ? "bg-primary" : "bg-background")}>{s === "new" ? `To look at (${open})` : `All (${items?.length ?? 0})`}</button>)}
    </div>
    {!items ? <p className="text-sm text-muted-foreground">Loading…</p> : !list.length ? <p className="text-sm">Nothing here yet.</p> :
      <ul className="grid gap-3">{list.map((i) => <li key={i.id} className={cn("border-2 border-foreground bg-card p-4", i.status === "done" && "opacity-60")}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-xs font-bold uppercase text-muted-foreground">{EMO[i.kind] ?? "💬"} {i.kind} · {new Date(i.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
          <Button size="sm" variant={i.status === "done" ? "outline" : "default"} onClick={() => void mark(i.id, i.status !== "done")}>{i.status === "done" ? "Reopen" : "Done ✓"}</Button>
        </div>
        <p className="mt-2 whitespace-pre-line text-base">{i.text}</p>
        {!!i.question && <p className="mt-2 rounded-lg border-2 border-foreground/20 bg-muted px-3 py-2 text-sm"><b>Question on screen:</b> {i.question}</p>}
        {!!i.shots && <Shots id={i.id} n={i.shots} />}
        <p className="mt-3 text-xs text-muted-foreground">
          {i.tester && <span className="mr-1 border border-foreground bg-[#a8e6c1] px-1.5 py-0.5 font-bold text-[#1c1a17]">🧪 Tester</span>}
          {i.name || i.username ? <b>{i.name}{i.username ? ` @${i.username}` : ""}</b> : "Not signed in"}{i.email ? ` · ${i.email}` : ""}
          {" · "}Screen: <b>{i.screen || "?"}</b> · {device(i.ua)} · {i.size} · {i.lang?.toUpperCase()}
        </p>
      </li>)}</ul>}
  </Page>;
}
