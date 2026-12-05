"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { parseSpotSubmission } from "@/components/account/spot-validation";
import type { SubmissionState } from "@/app/spots/new/actions";

export type ModerationState = { error: string | null; success: string | null };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function moderateSpot(_previous: ModerationState, formData: FormData): Promise<ModerationState> {
  await requireAdmin();
  const spotId = formData.get("spot_id");
  const decision = formData.get("decision");
  const reasonValue = formData.get("reason");
  const reason = typeof reasonValue === "string" ? reasonValue.trim() : "";
  if (typeof spotId !== "string" || !uuidPattern.test(spotId) || typeof decision !== "string" || !["approve", "reject", "archive"].includes(decision) || reason.length > 1000) {
    return { error: "Choose a valid spot and decision; keep the reason under 1,000 characters.", success: null };
  }
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("moderate_spot", { spot_id: spotId, decision, reason: reason || null });
  if (error) return { error: error.code === "P0001" || error.code === "23505" ? "This spot could not be approved. Check for a nearby shared spot or a change in submission status." : "The moderation decision could not be saved. Refresh and try again.", success: null };
  revalidatePath("/admin");
  revalidatePath("/account");
  revalidatePath("/");
  revalidatePath("/spots");
  return { error: null, success: decision === "approve" ? "Spot approved." : decision === "reject" ? "Submission declined." : "Spot archived." };
}

export async function updateAdminSpot(_previous: SubmissionState, formData: FormData): Promise<SubmissionState> {
  await requireAdmin();
  const spotId = formData.get("spot_id");
  if (typeof spotId !== "string" || !uuidPattern.test(spotId)) return { error: "Choose a valid spot to edit." };
  const parsed = parseSpotSubmission(formData);
  if (parsed.error) return { error: parsed.error };
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("admin_update_spot", { spot_id: spotId, payload: parsed.data });
  if (error) return { error: error.code === "23505" || error.code === "P0001" ? "This change conflicts with a nearby shared spot. Review the coordinates and visibility before saving." : "The spot could not be updated. Check the fields, refresh and try again." };
  revalidatePath("/", "layout");
  redirect(`/admin/spots/${spotId}/edit?saved=1`);
}

export async function deleteAdminSpot(_previous: SubmissionState, formData: FormData): Promise<SubmissionState> {
  await requireAdmin();
  const spotId = formData.get("spot_id");
  if (typeof spotId !== "string" || !uuidPattern.test(spotId) || formData.get("confirmation") !== "DELETE") return { error: "Type DELETE to confirm permanent spot deletion." };
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("admin_delete_spot", { spot_id: spotId });
  if (error) return { error: "The spot could not be deleted. Refresh and try again." };
  revalidatePath("/", "layout");
  redirect("/admin?status=all&deleted=1");
}
