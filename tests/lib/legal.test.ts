import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { isRegistrationReady, legalContact } from "../../lib/legal";

afterEach(() => vi.unstubAllEnvs());

describe("registration readiness", () => {
  it("requires a deliberate launch flag, trusted origin and real contact configuration", () => {
    vi.stubEnv("ACCOUNTS_SIGNUP_ENABLED", "false");
    vi.stubEnv("APP_URL", "https://example.com");
    vi.stubEnv("LEGAL_CONTROLLER_NAME", "Example Operator");
    vi.stubEnv("LEGAL_CONTACT_EMAIL", "privacy@example.com");
    expect(isRegistrationReady()).toBe(false);
    vi.stubEnv("ACCOUNTS_SIGNUP_ENABLED", "true");
    expect(isRegistrationReady()).toBe(true);
    vi.stubEnv("LEGAL_CONTACT_EMAIL", "invalid");
    expect(isRegistrationReady()).toBe(false);
    expect(legalContact().email).toBeNull();
    vi.stubEnv("LEGAL_CONTACT_EMAIL", "privacy@example.com");
    vi.stubEnv("LEGAL_CONTROLLER_NAME", " ");
    expect(isRegistrationReady()).toBe(false);
    vi.stubEnv("LEGAL_CONTROLLER_NAME", "Example Operator");
    vi.stubEnv("APP_URL", "http://public.example.com");
    expect(isRegistrationReady()).toBe(false);
  });
});
