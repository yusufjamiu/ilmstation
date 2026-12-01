import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

type Row = { id: string; until: number; at?: number; days?: number; name?: string; email?: string };

/** Admin: everyone given Premium from "Give Premium". */
export function GrantedList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    void getDocs(query(collection(db, "entitlements"), where("source", "==", "admin"))).then(async (s) => {
      const list = await Promise.all(s.docs.map(async (d) => {
        const p = (await getDoc(doc(db, "profiles", d.id)).catch(() => null))?.data() ?? {};
        return { id: d.id, until: Number(d.get("premiumUntil") ?? 0), at: Number(d.get("grantedAt") ?? 0) || undefined, days: Number(d.get("grantedDays") ?? 0) || undefined,
          name: String((p as Record<string, unknown>).name ?? ""), email: String((p as Record<string, unknown>).email ?? "") };
      }));
      setRows(list.sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || b.until - a.until));
    }).catch(() => setRows([]));
  }, []);
  const now = Date.now();
  return <section className="mt-8 border-2 border-foreground bg-background p-5 shadow-brutal">
    <h2 className="font-serif text-3xl">Premium you’ve given</h2>
    {!rows ? <p className="mt-2 text-sm text-muted-foreground">Loading…</p> : !rows.length ? <p className="mt-2 text-sm text-muted-foreground">No one yet.</p> :
      <div className="mt-4 grid gap-2">{rows.map((r) => <div key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-2 border-foreground p-3 text-sm ${r.until > now ? "" : "opacity-60"}`}>
        <b className="text-base">{r.name || "Unknown"}</b>
        <span className="text-muted-foreground">{r.email}</span>
        {r.days ? <span>{r.days} days</span> : null}
        {r.at ? <span className="text-muted-foreground">given {new Date(r.at).toLocaleDateString()}</span> : null}
        <span className={`ml-auto font-bold ${r.until > now ? "text-[#2f7352]" : ""}`}>{r.until > now ? `Active until ${new Date(r.until).toLocaleDateString()}` : "Ended"}</span>
      </div>)}</div>}
  </section>;
}
