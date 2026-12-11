/* The Android (Play Store) version opens the web app at /app?src=android, the iPhone version at /app?src=ios.
   Stores only allow Premium to be bought with their own billing. Android uses Google Play Billing
   (see play-billing.ts); the iPhone app sells nothing yet. Premium bought on the web works everywhere. */
const KEY = "iq_android";
const PLATFORM = "iq_platform";
export type AppPlatform = "android" | "ios" | null;

/** Which store app we are running inside (remembered after the first open). */
export function appPlatform(): AppPlatform {
  if (typeof window === "undefined") return null;
  try {
    const src = new URLSearchParams(window.location.search).get("src");
    const seen = src === "android" || document.referrer.startsWith("android-app://") ? "android" : src === "ios" ? "ios" : null;
    if (seen) { localStorage.setItem(PLATFORM, seen); localStorage.setItem(KEY, "1"); }
    const p = localStorage.getItem(PLATFORM);
    if (p === "android" || p === "ios") return p;
    return localStorage.getItem(KEY) === "1" ? "android" : null; // older installs only stored the Android flag
  } catch { return null; }
}
/** True inside either store app (Android or iPhone). */
export function isAndroidApp(): boolean { return appPlatform() !== null; }
export const ANDROID_NO_PAY = "Premium can't be bought in the app yet.";
