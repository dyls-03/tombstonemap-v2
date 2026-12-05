"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { parseSpotSubmission } from "@/components/account/spot-validation";

export type SubmissionState = { error: string | null };

export async function submitSpot(_previous: SubmissionState, formData: FormData): Promise<SubmissionState> {
  await requireAccount();
  const parsed = parseSpotSubmission(formData);
  if (parsed.error) return { error: parsed.error };
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("submit_spot", { payload: parsed.data });
  if (error) {
    // Never return database details: a nearby record may be restricted to another tier.
    if (error.code === "23505") return { error: "A nearby spot may already have been submitted. Check spots you can access, or contact the administrator before submitting it again." };
    if (error.code === "54000" || error.code === "P0001") return { error: "This spot could not be submitted. A nearby submission or account submission limit may apply. Please try later or contact the administrator." };
    return { error: "We couldn’t save this spot. Check the fields and try again later." };
  }
  revalidatePath("/account");
  revalidatePath("/");
  revalidatePath("/spots");
  redirect("/account?submitted=1");
}
