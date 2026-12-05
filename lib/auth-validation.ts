export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export function formText(form: FormData, name: string, maxLength = 500): string {
  const value = form.get(name);
  return typeof value === "string" && value.length <= maxLength ? value : "";
}

export function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validPassword(value: string): boolean {
  // Do not trim passwords: spaces can be part of a passphrase.
  return value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
}

export function safeAuthDestination(value: string | null | undefined): string {
  // Deliberately restrict post-auth destinations instead of accepting arbitrary URLs.
  return value === "/account/settings" || value === "/admin" || value === "/spots/new"
    ? value
    : "/account";
}

export function configuredAppOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    return url.origin;
  } catch {
    return null;
  }
}
