/* Beta feedback: testers send what's wrong or what they'd like; admins read it in Admin → Feedback.
   POST {text, kind, screen, ua, w, h, lang}   (anyone; signed-in users are named)
   GET                                          (admins) → latest 300
   POST {action:"done"|"open", id}              (admins) */
import { admin } from "./money-server";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const cut = (v: unknown, n: number) => String(v ?? "").slice(0, n);

export async function handleFeedback(request: Request): Promise<Response> {
  const a = await admin();
  if (!a) return json({ error: "Server not set up" }, 500);
  let uid = "", email = "", name = "";
  const tok = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (tok) try { const t = await a.auth.verifyIdToken(tok); uid = t.uid; email = t.email ?? ""; name = (t.name as string | undefined) ?? ""; } catch { /* anonymous */ }
  const isAdmin = uid ? (await a.db.collection("admins").doc(uid).get()).exists : false;

  if (request.method === "GET") {
    if (!isAdmin) return json({ error: "Admins only" }, 403);
    // ?images=<feedback id> → that message's screenshots (kept in their own docs so the list stays light)
    const want = new URL(request.url).searchParams.get("images");
    if (want) {
      const s = await a.db.collection("feedbackImages").where("fid", "==", cut(want, 60)).get();
      return json({ images: s.docs.sort((x, y) => Number(x.get("n")) - Number(y.get("n"))).map((d) => String(d.get("data") ?? "")) });
    }
    const s = await a.db.collection("feedback").orderBy("at", "desc").limit(300).get();
    return json({ items: s.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (b.action === "done" || b.action === "open") {
    if (!isAdmin) return json({ error: "Admins only" }, 403);
    await a.db.doc(`feedback/${cut(b.id, 60)}`).set({ status: b.action === "done" ? "done" : "new" }, { merge: true });
    return json({ ok: true });
  }
  const text = cut(b.text, 2000).trim();
  if (text.length < 3) return json({ error: "Please write a little more." }, 400);
  let username = "", tester = false;
  if (uid) try { const p = await a.db.doc(`profiles/${uid}`).get(); username = String(p.get("username") ?? ""); tester = p.get("betaTester") === true; name = name || String(p.get("name") ?? p.get("displayName") ?? ""); } catch { /* ignore */ }
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 3).map(String)
    .filter((d) => /^data:image\/(jpeg|png|webp);base64,/.test(d) && d.length < 900_000);
  const ref = await a.db.collection("feedback").add({
    text, kind: ["bug", "idea", "other"].includes(String(b.kind)) ? b.kind : "other",
    screen: cut(b.screen, 60), url: cut(b.url, 200), ua: cut(b.ua, 300), size: `${Number(b.w) || 0}×${Number(b.h) || 0}`, lang: cut(b.lang, 10),
    uid, email, name: cut(name, 80), username: cut(username, 40), tester, at: Date.now(), status: "new", shots: images.length, question: cut(b.question, 400),
  });
  await Promise.all(images.map((data, n) => a.db.doc(`feedbackImages/${ref.id}_${n}`).set({ fid: ref.id, n, data, at: Date.now() })));
  return json({ ok: true });
}
