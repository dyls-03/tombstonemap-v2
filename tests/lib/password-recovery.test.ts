import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(), setCookie: vi.fn(), deleteCookie: vi.fn(),
  get: vi.fn(), getdel: vi.fn(), set: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: mocks.getCookie, set: mocks.setCookie, delete: mocks.deleteCookie })) }));
vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({ get: mocks.get, getdel: mocks.getdel, set: mocks.set }) } }));

import { consumeRecoveryGrant, createRecoveryGrant, hasRecoveryGrant } from "../../lib/password-recovery";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe("email recovery capabilities", () => {
  it("issues a short-lived HttpOnly capability and stores only its hash", async () => {
    mocks.set.mockResolvedValueOnce("OK");
    expect(await createRecoveryGrant("user-a")).toBe(true);
    const [cookieName, token, options] = mocks.setCookie.mock.calls[0];
    expect(cookieName).toBe("tombstone-password-recovery");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 600 });
    const [key, value, expiry] = mocks.set.mock.calls[0];
    expect(key).not.toContain(token);
    expect(value).toBe("user-a");
    expect(expiry).toEqual({ ex: 600 });
  });

  it("binds a capability to its original account", async () => {
    mocks.getCookie.mockReturnValue({ value: "random-recovery-token" });
    mocks.get.mockResolvedValue("user-a");
    expect(await hasRecoveryGrant("user-a")).toBe(true);
    expect(await hasRecoveryGrant("user-b")).toBe(false);
  });

  it("consumes the stored capability atomically, then deletes the cookie", async () => {
    mocks.getCookie.mockReturnValue({ value: "random-recovery-token" });
    mocks.getdel.mockResolvedValueOnce("user-a").mockResolvedValueOnce(null);
    expect(await consumeRecoveryGrant("user-a")).toBe(true);
    expect(await consumeRecoveryGrant("user-a")).toBe(false);
    expect(mocks.getdel).toHaveBeenCalledTimes(2);
    expect(mocks.deleteCookie).toHaveBeenCalledWith("tombstone-password-recovery");
  });

  it("denies missing, expired, or unavailable capabilities", async () => {
    mocks.getCookie.mockReturnValue(undefined);
    expect(await hasRecoveryGrant("user-a")).toBe(false);
    mocks.getCookie.mockReturnValue({ value: "random-recovery-token" });
    mocks.get.mockResolvedValueOnce(null);
    expect(await hasRecoveryGrant("user-a")).toBe(false);
    mocks.get.mockRejectedValueOnce(new Error("network unavailable"));
    expect(await hasRecoveryGrant("user-a")).toBe(false);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    expect(await createRecoveryGrant("user-a")).toBe(false);
    expect(await consumeRecoveryGrant("user-a")).toBe(false);
  });
});
