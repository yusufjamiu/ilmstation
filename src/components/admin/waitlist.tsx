import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Download, RefreshCw } from "lucide-react";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Kpi, Page, Panel } from "./ui";

type Row = { email: string; name: string; at: number };
const fmt = (t: number) => (t ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/** Everyone who joined the waitlist on the public page while the site was in waitlist mode. */
export function WaitlistSection() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const u = auth.currentUser;
    if (!u) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/waitlist-list", { headers: { authorization: `Bearer ${await u.getIdToken()}` } });
      const j = (await r.json()) as { rows?: Row[]; error?: string };
      if (j.rows) setRows(j.rows); else setErr(j.error ?? "Couldn't load the list.");
    } catch { setErr("Couldn't load the list. Check your connection."); }
    setBusy(false);
  };
  useEffect(() => onAuthStateChanged(auth, (u) => { if (u) void load(); }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    const csv = ["email,name,joined", ...(rows ?? []).map((r) => [r.email, r.name, r.at ? new Date(r.at).toISOString() : ""].map((v) => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `ilmstation-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const today = new Date().toDateString();
  const actions = <>
    <Button variant="outline" disabled={busy} onClick={() => void load()}><RefreshCw className={busy ? "animate-spin" : ""} /> Refresh</Button>
    <Button disabled={!rows?.length} onClick={download}><Download /> Download CSV</Button>
  </>;

  return <Page eyebrow="Platform · Launch" title="Waitlist" actions={actions}>
    {!rows ? <p className="text-sm text-muted-foreground">{err || "Loading the list…"}</p> : <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="On the waitlist" value={rows.length.toLocaleString()} tone="primary" />
        <Kpi label="Joined today" value={rows.filter((r) => new Date(r.at).toDateString() === today).length.toLocaleString()} />
      </div>
      <div className="mt-6">
        <Panel title="Emails" tag="newest first">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">No one has joined yet.</p> : (
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b-2 border-foreground text-xs uppercase text-muted-foreground"><th className="py-2 pr-3">Email</th><th className="py-2">Joined</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.email} className="border-b border-border"><td className="py-2 pr-3 break-all">{r.email}</td><td className="py-2 whitespace-nowrap text-muted-foreground">{fmt(r.at)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>}
  </Page>;
}
