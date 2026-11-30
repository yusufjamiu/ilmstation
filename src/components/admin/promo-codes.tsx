import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { toast } from "sonner";
import { db } from "@/lib/firebase";

type Code = { id: string; days: number; max: number; used?: number; ends?: number; active: boolean; note?: string; createdAt?: number };
const clean = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

/** Admin: free-Premium codes for influencers. */
export function PromoCodesAdmin() {
  const [rows, setRows] = useState<Code[]>([]);
  const [f, setF] = useState({ code: "", days: 30, max: 1000, ends: "", note: "" });
  useEffect(() => onSnapshot(collection(db, "promoCodes"), (s) => setRows(s.docs.map((d) => ({ ...(d.data() as Omit<Code, "id">), id: d.id })).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))), () => setRows([])), []);
  const save = async () => {
    const id = clean(f.code); if (id.length < 3) return toast.error("Code needs at least 3 letters or numbers.");
    if (rows.some((r) => r.id === id)) return toast.error("That code already exists.");
    try {
      await setDoc(doc(db, "promoCodes", id), { days: Math.max(1, Number(f.days) || 30), max: Math.max(0, Number(f.max) || 0), used: 0, ends: f.ends ? new Date(`${f.ends}T23:59:59`).getTime() : 0, active: true, note: f.note.slice(0, 80), createdAt: Date.now() });
      toast.success(`Code ${id} created`); setF({ code: "", days: 30, max: 1000, ends: "", note: "" });
    } catch (e) { toast.error((e as Error).message || "Couldn't save."); }
  };
  const input = "h-10 w-full border-2 border-foreground bg-background px-2 text-sm";
  return <section className="mt-8 border-2 border-foreground bg-background p-5 shadow-brutal">
    <h2 className="font-serif text-3xl">Influencer codes</h2>
    <p className="mt-1 text-sm text-muted-foreground">Free Premium days. Each person can use a code once. Share as a code, or as a link: ilmstation.com/app?code=YOURCODE</p>
    <div className="mt-4 grid gap-2 sm:grid-cols-5">
      <label className="text-xs font-bold uppercase">Code<input className={input} value={f.code} onChange={(e) => setF({ ...f, code: clean(e.target.value) })} placeholder="USTADH30" /></label>
      <label className="text-xs font-bold uppercase">Days<input type="number" min={1} className={input} value={f.days} onChange={(e) => setF({ ...f, days: Number(e.target.value) })} /></label>
      <label className="text-xs font-bold uppercase">Max people (0 = no limit)<input type="number" min={0} className={input} value={f.max} onChange={(e) => setF({ ...f, max: Number(e.target.value) })} /></label>
      <label className="text-xs font-bold uppercase">Ends (optional)<input type="date" className={input} value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
      <label className="text-xs font-bold uppercase">Note<input className={input} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Influencer name" /></label>
    </div>
    <button type="button" onClick={() => void save()} className="mt-3 border-2 border-foreground bg-primary px-4 py-2 text-sm font-bold">Create code</button>
    <div className="mt-5 grid gap-2">{rows.length ? rows.map((r) => {
      const ended = !!r.ends && r.ends < Date.now(); const full = r.max > 0 && (r.used ?? 0) >= r.max;
      return <div key={r.id} className={`flex flex-wrap items-center gap-3 border-2 border-foreground p-3 ${!r.active || ended || full ? "opacity-60" : ""}`}>
        <b className="font-mono text-lg">{r.id}</b>
        <span className="text-sm">{r.days} days · used <b>{(r.used ?? 0).toLocaleString()}</b>{r.max ? ` / ${r.max.toLocaleString()}` : ""}{r.ends ? ` · ends ${new Date(r.ends).toLocaleDateString()}` : ""}{r.note ? ` · ${r.note}` : ""}{ended ? " · ENDED" : full ? " · FULL" : ""}</span>
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={() => void navigator.clipboard?.writeText(`https://www.ilmstation.com/app?code=${r.id}`).then(() => toast.success("Link copied"))} className="border-2 border-foreground px-2 py-1 text-xs font-bold">Copy link</button>
          <button type="button" onClick={() => void setDoc(doc(db, "promoCodes", r.id), { active: !r.active }, { merge: true })} className="border-2 border-foreground px-2 py-1 text-xs font-bold">{r.active ? "Turn off" : "Turn on"}</button>
          <button type="button" onClick={() => { if (window.confirm(`Delete code ${r.id}?`)) void deleteDoc(doc(db, "promoCodes", r.id)); }} className="border-2 border-[#d11a2a] px-2 py-1 text-xs font-bold text-[#d11a2a]">Delete</button>
        </span>
      </div>; }) : <p className="text-sm text-muted-foreground">No codes yet.</p>}</div>
  </section>;
}
