import { requireAccount } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { MfaForm } from "@/components/auth/MfaForm";
import { notFound } from "next/navigation";

export default async function MfaPage() {
  const { profile } = await requireAccount();
  if (profile.role !== "admin") notFound();
  const supabase = await createSupabaseAuthClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error("Could not load two-step verification. Try again.");
  const factor = data.totp.find((item) => item.status === "verified");
  return <AuthShell title="Two-step verification" description="An authenticator code is required for administrator access. Set up an authenticator app if this is your first visit.">
    <MfaForm verifiedFactorId={factor?.id} />
  </AuthShell>;
}
