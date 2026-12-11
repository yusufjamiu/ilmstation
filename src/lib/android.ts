/* The Android (Play Store) version opens the web app at /app?src=android.
   Google Play only allows Premium to be bought there with Google Play Billing, so until that is added
   the Android version sells nothing: payments are switched off, and Premium bought on the web still works. */
const KEY = "iq_android";
export function isAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const src = new URLSearchParams(window.location.search).get("src");
    // The iPhone app (?src=ios) follows the same rule: Apple also requires its own in-app purchase for digital items.
    if (src === "android" || src === "ios" || document.referrer.startsWith("android-app://")) localStorage.setItem(KEY, "1");
    return localStorage.getItem(KEY) === "1";
  } catch { return false; }
}
export const ANDROID_NO_PAY = "Premium can't be bought in the app yet.";
