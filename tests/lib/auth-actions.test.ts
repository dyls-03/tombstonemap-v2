import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(), signUp: vi.fn(), getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(), rpc: vi.fn(),
  requireAccount: vi.fn(), allowAttempt: vi.fn(), isReady: vi.fn(), hasRecovery: vi.fn(), consumeRecovery: vi.fn(),
  factors: vi.fn(), verify: vi.fn(), enroll: vi.fn(), redirect: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/auth", () => ({ createSupabaseAuthClient: async () => ({
  auth: { signInWithPassword: mocks.signIn, signUp: mocks.signUp, getUser: mocks.getUser, updateUser: mocks.updateUser, signOut: mocks.signOut, mfa: { listFactors: mocks.factors, challengeAndVerify: mocks.verify, enroll: mocks.enroll } },
  rpc: mocks.rpc,
}) }));
vi.mock("@/lib/auth", () => ({ requireAccount: mocks.requireAccount }));
vi.mock("@/lib/auth-rate-limit", () => ({ allowAuthAttempt: mocks.allowAttempt }));
vi.mock("@/lib/legal", () => ({ LEGAL_VERSION: "2026-12-05", isRegistrationReady: mocks.isReady }));
vi.mock("@/lib/password-recovery", () => ({ hasRecoveryGrant: mocks.hasRecovery, consumeRecoveryGrant: mocks.consumeRecovery }));
vi.mock("@/lib/auth-validation", async () => await import("../../lib/auth-validation"));

import { changePassword, deleteAccount, enrollMfa, resetPassword, signUp } from "../../app/auth/actions";

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}

beforeEach(() => {
  vi.stubEnv("APP_URL", "https://tombstonemap.example");
  mocks.allowAttempt.mockResolvedValue(true);
  mocks.requireAccount.mockResolvedValue({ user: { id: "owner", email: "owner@example.com" }, profile: { role: "member" } });
  mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
  mocks.factors.mockResolvedValue({ data: { totp: [] } });
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

describe("sensitive account mutations", () => {
  it("never invokes deletion when password reauthentication fails", async () => {
    mocks.signIn.mockResolvedValue({ error: { message: "invalid login" } });
    const state = await deleteAccount({}, form({ current_password: "wrong-password", confirmation: "DELETE" }));
    expect(state.error).toContain("could not be verified");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("never invokes deletion without the explicit DELETE confirmation", async () => {
    const state = await deleteAccount({}, form({ current_password: "a long passphrase", confirmation: "delete" }));
    expect(state.error).toBeDefined();
    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("requires a fresh MFA code in addition to the administrator password", async () => {
    mocks.requireAccount.mockResolvedValue({ user: { id: "owner", email: "owner@example.com" }, profile: { role: "admin" } });
    mocks.signIn.mockResolvedValue({ error: null });
    const state = await deleteAccount({}, form({ current_password: "a long passphrase", confirmation: "DELETE" }));
    expect(state.error).toContain("authenticator code");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not treat an ordinary signed-in session as email recovery authorization", async () => {
    mocks.hasRecovery.mockResolvedValue(false);
    const state = await resetPassword({}, form({ password: "a new long passphrase" }));
    expect(state.error).toContain("fresh password reset link");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("does not change a password if another request already consumed the recovery grant", async () => {
    mocks.hasRecovery.mockResolvedValue(true);
    mocks.consumeRecovery.mockResolvedValue(false);
    const state = await resetPassword({}, form({ password: "a new long passphrase" }));
    expect(state.error).toContain("already been used");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("fails closed when the authenticator factor lookup is unavailable", async () => {
    mocks.hasRecovery.mockResolvedValue(true);
    mocks.factors.mockResolvedValue({ data: null, error: { message: "network failure" } });
    const state = await resetPassword({}, form({ password: "a new long passphrase" }));
    expect(state.error).toBeDefined();
    expect(mocks.consumeRecovery).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("requires password reauthentication before creating an administrator MFA factor", async () => {
    mocks.requireAccount.mockResolvedValue({ user: { id: "owner", email: "owner@example.com" }, profile: { role: "admin" } });
    const state = await enrollMfa({}, form({}));
    expect(state.error).toContain("current password");
    expect(mocks.enroll).not.toHaveBeenCalled();
    mocks.signIn.mockResolvedValue({ error: { message: "invalid password" } });
    const failed = await enrollMfa({}, form({ current_password: "wrong-password" }));
    expect(failed.error).toContain("could not be verified");
    expect(mocks.enroll).not.toHaveBeenCalled();
  });

  it("supplies the verified current password so provider-side password-change enforcement can be enabled", async () => {
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.updateUser.mockResolvedValue({ error: { message: "provider unavailable" } });
    await changePassword({}, form({ current_password: "my old long passphrase", password: "my new long passphrase" }));
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "my new long passphrase", current_password: "my old long passphrase" });
  });
});

describe("registration", () => {
  it("refuses registration while the legal/setup gate is closed", async () => {
    mocks.isReady.mockReturnValue(false);
    const state = await signUp({}, form({ email: "person@example.com", password: "a long passphrase", display_name: "Person", accept_terms: "on" }));
    expect(state.error).toContain("not open");
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("records explicit versioned acceptance and excludes attacker-supplied privilege fields", async () => {
    mocks.isReady.mockReturnValue(true);
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    await signUp({}, form({ email: "person@example.com", password: "a long passphrase", display_name: "Person", accept_terms: "on", role: "admin", points: "1000", tier: "3" }));
    const [request] = mocks.signUp.mock.calls[0];
    expect(request.options.data).toMatchObject({ adult_confirmed: true, terms_version: "2026-12-05", privacy_version: "2026-12-05" });
    expect(request.options.data).not.toHaveProperty("role");
    expect(request.options.data).not.toHaveProperty("points");
    expect(request.options.data).not.toHaveProperty("tier");
    expect(request.options.emailRedirectTo).toBe("https://tombstonemap.example/auth/callback");
  });

  it("shows safe password guidance without exposing provider messages or account existence", async () => {
    mocks.isReady.mockReturnValue(true);
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: { code: "weak_password", status: 422, message: "Provider details that must stay private" } });
    const state = await signUp({}, form({ email: "person@example.com", password: "a long passphrase", display_name: "Person", accept_terms: "on" }));
    expect(state.error).toContain("stronger password");
    expect(state.error).not.toContain("Provider details");
    expect(state.message).toBeUndefined();
  });
});
