import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

/** People a user has blocked (uid → name). Stored on memberships/{uid}.blocked, with a local copy. */
export function readBlocked(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem("iq_blocked") || "{}"); } catch { return {}; }
}

export async function blockUser(myId: string, uid: string, name: string) {
  let cur = readBlocked();
  try { const s = await getDoc(doc(db, "memberships", myId)); const b = (s.data() as { blocked?: Record<string, string> } | undefined)?.blocked; if (b) cur = b; } catch { /* use local */ }
  const next = { ...cur, [uid]: name };
  try { localStorage.setItem("iq_blocked", JSON.stringify(next)); } catch { /* ignore */ }
  await setDoc(doc(db, "memberships", myId), { blocked: next }, { mergeFields: ["blocked"] }).catch(() => {});
  return next;
}
