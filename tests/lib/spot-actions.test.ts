import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAccount: vi.fn(), requireAdmin: vi.fn(), rpc: vi.fn(), createClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); } }));
vi.mock("@/lib/auth", () => ({ requireAccount: mocks.requireAccount, requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/auth", () => ({ createSupabaseAuthClient: mocks.createClient }));
vi.mock("@/components/account/spot-validation", async () => await import("../../components/account/spot-validation"));

import { submitSpot } from "../../app/spots/new/actions";
import { deleteAdminSpot, moderateSpot, updateAdminSpot } from "../../app/admin/actions";

function form(values: Record<string, string>) {
  const result = new FormData();
  Object.entries(values).forEach(([key, value]) => result.set(key, value));
  return result;
}

const validSpot = { name: "Coastal spot", region: "Cornwall", country: "UK", type: "cliff", lat: "50", lng: "-5", visibility: "private" };
const spotId = "92f85481-07ca-4972-8b45-e8b77762af89";

beforeEach(() => {
  mocks.requireAccount.mockResolvedValue({ user: { id: "owner" } });
  mocks.requireAdmin.mockResolvedValue({ user: { id: "admin" } });
  mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue({ error: null });
});
afterEach(() => vi.resetAllMocks());

describe("spot mutation authorization", () => {
  it("never submits a spot when the account guard rejects the request", async () => {
    mocks.requireAccount.mockRejectedValue(new Error("AUTH_REQUIRED"));
    await expect(submitSpot({ error: null }, form(validSpot))).rejects.toThrow("AUTH_REQUIRED");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("never invokes moderation when the administrator guard rejects the request", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("ADMIN_MFA_REQUIRED"));
    await expect(moderateSpot({ error: null, success: null }, form({ spot_id: spotId, decision: "approve" }))).rejects.toThrow("ADMIN_MFA_REQUIRED");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not pass forged publication or ownership fields to the submission RPC", async () => {
    await expect(submitSpot({ error: null }, form({ ...validSpot, created_by: "victim", status: "published", points: "500" }))).rejects.toThrow("REDIRECT:/account?submitted=1");
    const [procedure, { payload }] = mocks.rpc.mock.calls[0];
    expect(procedure).toBe("submit_spot");
    expect(payload).not.toHaveProperty("created_by");
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("points");
    expect(payload.country).toBe("United Kingdom");
  });

  it.each([submitSpot, updateAdminSpot])("rejects arbitrary countries before a submission or edit reaches the database", async (action) => {
    const state = await action({ error: null }, form({ ...validSpot, spot_id: spotId, country: "Engalnd" }));
    expect(state.error).toBe("Choose a country from the list.");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects unsupported moderation decisions before any database request", async () => {
    const state = await moderateSpot({ error: null, success: null }, form({ spot_id: spotId, decision: "delete_everything" }));
    expect(state.error).toBeDefined();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("keeps private database error details out of submission responses", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "P0001", message: "Hidden location at 51.0001,-5.0002 owned by victim@example.com" } });
    const state = await submitSpot({ error: null }, form(validSpot));
    expect(state.error).toBeDefined();
    expect(state.error).not.toContain("51.0001");
    expect(state.error).not.toContain("victim@example.com");
  });

  it("keeps raw moderation errors out of administrator action responses", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "XX000", message: "Internal connection credentials" } });
    const state = await moderateSpot({ error: null, success: null }, form({ spot_id: spotId, decision: "approve" }));
    expect(state.error).toBeDefined();
    expect(state.error).not.toContain("credentials");
  });

  it.each([updateAdminSpot, deleteAdminSpot])("checks administrator authorization before editing or deleting a spot", async (action) => {
    mocks.requireAdmin.mockRejectedValue(new Error("ADMIN_MFA_REQUIRED"));
    await expect(action({ error: null }, form({ ...validSpot, spot_id: spotId, confirmation: "DELETE" }))).rejects.toThrow("ADMIN_MFA_REQUIRED");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("excludes forged permanent identity, attribution and status from administrator edits", async () => {
    await expect(updateAdminSpot({ error: null }, form({ ...validSpot, spot_id: spotId, id: "new-id", slug: "new-slug", created_by: "victim", status: "published", points: "1000" }))).rejects.toThrow(`REDIRECT:/admin/spots/${spotId}/edit?saved=1`);
    const [procedure, args] = mocks.rpc.mock.calls[0];
    expect(procedure).toBe("admin_update_spot");
    expect(args.spot_id).toBe(spotId);
    expect(args.payload).not.toHaveProperty("id");
    expect(args.payload).not.toHaveProperty("slug");
    expect(args.payload).not.toHaveProperty("created_by");
    expect(args.payload).not.toHaveProperty("status");
    expect(args.payload).not.toHaveProperty("points");
  });

  it("does not delete a spot without exact confirmation", async () => {
    const state = await deleteAdminSpot({ error: null }, form({ spot_id: spotId, confirmation: "delete" }));
    expect(state.error).toContain("Type DELETE");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("deletes only the selected valid spot after confirmation", async () => {
    await expect(deleteAdminSpot({ error: null }, form({ spot_id: spotId, confirmation: "DELETE", created_by: "victim" }))).rejects.toThrow("REDIRECT:/admin?status=all&deleted=1");
    expect(mocks.rpc).toHaveBeenCalledWith("admin_delete_spot", { spot_id: spotId });
  });
});
