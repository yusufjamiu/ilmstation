/* Short recitation clips (one verse) from the Qur'an audio servers, served from our own address so the
   Reel maker can mix them into a video (browsers only allow that for audio from the same site).
   GET /api/audio?u=<https url of one verse mp3> — only known Qur'an audio hosts, small files only. */
const HOSTS = new Set(["verses.quran.com", "mirrors.quranicaudio.com", "download.quranicaudio.com", "audio.qurancdn.com", "cdn.islamic.network", "everyayah.com"]);

export async function handleAudio(request: Request): Promise<Response> {
  const bad = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json" } });
  let target: URL;
  try { target = new URL(new URL(request.url).searchParams.get("u") ?? ""); } catch { return bad(400, "bad-url"); }
  // also the admin's own recordings for reels (our Firebase Storage, reel-audio folder only)
  const ours = target.hostname === "firebasestorage.googleapis.com" && decodeURIComponent(target.pathname).includes("/library/reel-audio/");
  if (target.protocol !== "https:" || !(HOSTS.has(target.hostname) || target.hostname.endsWith(".mp3quran.net") || ours)) return bad(400, "host-not-allowed");
  const r = await fetch(target).catch(() => null);
  if (!r?.ok || !r.body) return bad(502, "source-failed");
  if (Number(r.headers.get("content-length") ?? 0) > (ours ? 60 : 8) * 1024 * 1024) return bad(413, "too-big");
  return new Response(r.body, { headers: { "content-type": r.headers.get("content-type") ?? "audio/mpeg", "cache-control": "public, max-age=31536000, immutable" } });
}
