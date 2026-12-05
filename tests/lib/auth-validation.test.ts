import { describe, expect, it } from "vitest";
import { configuredAppOrigin, formText, safeAuthDestination, validEmail, validPassword } from "../../lib/auth-validation";

describe("account input boundaries", () => {
  it("rejects file values and oversized form fields instead of coercing them", () => {
    const form = new FormData();
    form.set("email", "a".repeat(255));
    form.set("password", new Blob(["secret"]), "password.txt");
    expect(formText(form, "email", 254)).toBe("");
    expect(formText(form, "password")).toBe("");
  });

  it("accepts long passphrases and preserves spaces in passwords", () => {
    expect(validPassword(" a passphrase ")).toBe(true);
    const form = new FormData();
    form.set("password", " a passphrase ");
    expect(formText(form, "password")).toBe(" a passphrase ");
    expect(validPassword("a".repeat(11))).toBe(false);
    expect(validPassword("a".repeat(128))).toBe(true);
    expect(validPassword("a".repeat(129))).toBe(false);
  });

  it("rejects whitespace and oversized email addresses", () => {
    expect(validEmail("hello@example.com")).toBe(true);
    expect(validEmail("hello example.com")).toBe(false);
    expect(validEmail("hello\n@example.com")).toBe(false);
    expect(validEmail(`${"a".repeat(245)}@example.com`)).toBe(false);
  });
});

describe("email link and redirect boundaries", () => {
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/auth/callback?next=https://evil.test", "/admin/../../evil", "/%2f%2fevil.test", null, undefined])("rejects a non-allowlisted destination %s", (value) => {
    expect(safeAuthDestination(value)).toBe("/account");
  });

  it.each(["/account/settings", "/admin", "/spots/new"])("allows the intended local destination %s", (value) => {
    expect(safeAuthDestination(value)).toBe(value);
  });

  it("accepts HTTPS origins and explicit local development origins", () => {
    expect(configuredAppOrigin("https://tombstonemap.example/")).toBe("https://tombstonemap.example");
    expect(configuredAppOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(configuredAppOrigin("http://127.0.0.1:3000/")).toBe("http://127.0.0.1:3000");
  });

  it.each(["http://example.com", "javascript:alert(1)", "https://user:pass@example.com", "https://example.com/callback", "https://example.com?host=evil", "https://example.com/#fragment", "garbage", undefined])("rejects an unsafe configured origin %s", (value) => {
    expect(configuredAppOrigin(value)).toBeNull();
  });
});
