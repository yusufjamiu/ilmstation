import { useEffect, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";

type D = { day: string; views?: number; visitors?: number; countries?: Record<string, number>; pages?: Record<string, number> };
const flag = (c: string) => (/^[A-Z]{2}$/.test(c) && c !== "XX" ? String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0))) : "🌐");
const cname = (c: string) => { if (c === "XX") return "Unknown"; try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };
const pname = (p: string) => (p === "home" ? "Homepage" : `/${p.replace(/_/g, "/")}`);

export function VisitorsPanel() {
  const [rows, setRows] = useState<D[] | null>(null);
  const [range, setRange] = useState(7);
  useEffect(() => {
    void getDocs(query(collection(db, "visitStats"), orderBy("day", "desc"), limit(30)))
      .then((s) => setRows(s.docs.map((d) => d.data() as D))).catch(() => setRows([]));
  }, []);
  const box = "mb-6 border-2 border-foreground bg-background p-5 shadow-brutal";
  if (!rows) return <section className={box}><p className="text-sm text-muted-foreground">Loading visitors…</p></section>;
  const today = new Date().toISOString().slice(0, 10);
  const ago = (d: string) => Math.round((Date.parse(today) - Date.parse(d)) / 864e5);
  const inRange = rows.filter((r) => ago(r.day) < range);
  const sum = (k: "views" | "visitors") => inRange.reduce((n, r) => n + (r[k] ?? 0), 0);
  const top = (k: "countries" | "pages") => {
    const m: Record<string, number> = {};
    inRange.forEach((r) => Object.entries(r[k] ?? {}).forEach(([key, v]) => { m[key] = (m[key] ?? 0) + v; }));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8);
  };
  const days = Array.from({ length: range }, (_, i) => { const d = new Date(Date.parse(today) - (range - 1 - i) * 864e5).toISOString().slice(0, 10); return { d, r: rows.find((x) => x.day === d) }; });
  const max = Math.max(1, ...days.map((x) => x.r?.visitors ?? 0));
  const countries = top("countries"), pages = top("pages");
  return <section className={box}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-serif text-3xl">Visitors</h2>
      <div className="flex gap-1">{[1, 7, 30].map((n) => <button key={n} type="button" onClick={() => setRange(n)} className={`border-2 border-foreground px-3 py-1 text-sm font-bold ${range === n ? "bg-primary" : "bg-background"}`}>{n === 1 ? "Today" : `${n} days`}</button>)}</div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="border-2 border-foreground p-3"><p className="text-xs font-bold uppercase text-muted-foreground">Visitors</p><p className="font-serif text-4xl">{sum("visitors").toLocaleString()}</p></div>
      <div className="border-2 border-foreground p-3"><p className="text-xs font-bold uppercase text-muted-foreground">Page views</p><p className="font-serif text-4xl">{sum("views").toLocaleString()}</p></div>
    </div>
    {range > 1 && <div className="mt-4 flex h-28 items-end gap-1">{days.map(({ d, r }) => <div key={d} title={`${d}: ${r?.visitors ?? 0} visitors`} className="flex-1 bg-primary" style={{ height: `${Math.max(3, ((r?.visitors ?? 0) / max) * 100)}%` }} />)}</div>}
    <div className="mt-5 grid gap-5 md:grid-cols-2">
      <div><p className="text-sm font-bold">Top countries</p>
        {countries.length ? <ul className="mt-2 grid gap-1 text-sm">{countries.map(([c, n]) => <li key={c} className="flex justify-between border-b border-foreground/15 py-1"><span>{flag(c)} {cname(c)}</span><b>{n.toLocaleString()}</b></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No visitors yet.</p>}</div>
      <div><p className="text-sm font-bold">Top pages</p>
        {pages.length ? <ul className="mt-2 grid gap-1 text-sm">{pages.map(([p, n]) => <li key={p} className="flex justify-between border-b border-foreground/15 py-1"><span className="truncate">{pname(p)}</span><b>{n.toLocaleString()}</b></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No page views yet.</p>}</div>
    </div>
  </section>;
}
