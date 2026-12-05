export const PRIVACY_STORAGE_KEY = "tombstone-privacy-v1";
const MAX_AGE = 180 * 24 * 60 * 60 * 1000;

export function readPrivacyPreference(raw: string | null, now = Date.now()): { analytics: boolean } | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value.version !== 1 || typeof value.analytics !== "boolean"
      || typeof value.savedAt !== "number" || !Number.isFinite(value.savedAt)
      || value.savedAt > now || now - value.savedAt > MAX_AGE) return null;
    return { analytics: value.analytics };
  } catch {
    return null;
  }
}

export function publicAnalyticsUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!(url.pathname === "/" || url.pathname === "/spots" || url.pathname === "/support"
      || url.pathname === "/guides" || url.pathname.startsWith("/guides/")
      || url.pathname === "/about" || url.pathname.startsWith("/about/"))) return null;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
