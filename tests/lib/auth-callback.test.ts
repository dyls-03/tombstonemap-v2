import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ exchange: vi.fn(), verifyOtp: vi.fn(), getUser: vi.fn(), recovery: vi.fn() }));
vi.mock("@/lib/supabase/auth", () => ({ createSupabaseAuthClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange, verifyOtp: mocks.verifyOtp, getUser: mocks.getUser } }) }));
vi.mock("@/lib/password-recovery", () => ({ createRecoveryGrant: mocks.recovery }));
vi.mock("@/lib/auth-validation", async () => await import("../../lib/auth-validation"));

import { GET } from "../../app/auth/callback/route";

beforeEach(() => {
  vi.stubEnv("APP_URL", "https://tombstonemap.example");
  mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
  mocks.recovery.mockResolvedValue(true);
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

describe("email callback authorization", () => {
  it("never upgrades an ordinary PKCE signup code into password recovery using a query parameter", async () => {
    mocks.exchange.mockResolvedValue({ data: { redirectType: null }, error: null });
    const response = await GET(new NextRequest("https://untrusted-host.example/auth/callback?code=signup-code&next=/account/settings"));
    expect(response.headers.get("location")).toBe("https://tombstonemap.example/account/settings");
    expect(mocks.recovery).not.toHaveBeenCalled();
  });

  it("grants recovery only when the verified PKCE flow was initiated as recovery", async () => {
    mocks.exchange.mockResolvedValue({ data: { redirectType: "recovery" }, error: null });
    const response = await GET(new NextRequest("https://untrusted-host.example/auth/callback?code=recovery-code&next=https://evil.test"));
    expect(response.headers.get("location")).toBe("https://tombstonemap.example/auth/reset-password");
    expect(mocks.recovery).toHaveBeenCalledWith("owner");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("does not grant recovery when email verification fails", async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const response = await GET(new NextRequest("https://tombstonemap.example/auth/callback?token_hash=expired&type=recovery"));
    expect(response.headers.get("location")).toContain("message=link-invalid");
    expect(mocks.recovery).not.toHaveBeenCalled();
  });

  it("fails closed when the one-time recovery store is unavailable", async () => {
    mocks.verifyOtp.mockResolvedValue({ error: null });
    mocks.recovery.mockResolvedValue(false);
    const response = await GET(new NextRequest("https://tombstonemap.example/auth/callback?token_hash=valid&type=recovery"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
