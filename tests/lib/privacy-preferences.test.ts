import { describe, expect, it } from "vitest";
import { publicAnalyticsUrl, readPrivacyPreference } from "../../lib/privacy-preferences";

describe("privacy choices", () => {
  const now = 1_800_000_000_000;
  it("requires a valid unexpired explicit choice", () => {
    expect(readPrivacyPreference(null, now)).toBeNull();
    expect(readPrivacyPreference("invalid", now)).toBeNull();
    expect(readPrivacyPreference(JSON.stringify({ version: 1, analytics: true, savedAt: now }), now)).toEqual({ analytics: true });
    expect(readPrivacyPreference(JSON.stringify({ version: 1, analytics: false, savedAt: now }), now)).toEqual({ analytics: false });
    for (const change of [{ version: 2 }, { analytics: "true" }, { savedAt: now + 1 }, { savedAt: now - 181 * 86400000 }]) {
      expect(readPrivacyPreference(JSON.stringify({ version: 1, analytics: true, savedAt: now, ...change }), now)).toBeNull();
    }
  });
  it("excludes account, callback, private spot and unknown paths", () => {
    for (const path of ["/auth/callback?code=secret", "/account", "/account/settings", "/admin", "/spots/new", "/spots/private-slug", "/api/account/export", "/unknown"]) {
      expect(publicAnalyticsUrl(`https://example.com${path}`)).toBeNull();
    }
  });
  it("strips query strings and fragments from public events", () => {
    expect(publicAnalyticsUrl("https://example.com/guides?email=private@example.com#private")).toBe("https://example.com/guides");
    expect(publicAnalyticsUrl("https://example.com/")).toBe("https://example.com/");
  });
});
