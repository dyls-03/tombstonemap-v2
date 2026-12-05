import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { hasRecoveryGrant } from "@/lib/password-recovery";

export default async function ResetPasswordPage() {
  const supabase = await createSupabaseAuthClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: factors } = user ? await supabase.auth.mfa.listFactors() : { data: null };
  const requireMfa = factors?.totp.some((factor) => factor.status === "verified") ?? false;
  const canReset = user ? await hasRecoveryGrant(user.id) : false;
  return <AuthShell title="Choose a new password" description="Use a unique password you do not use on any other site. Updating your password signs you out so you can sign in again.">
    {canReset ? <AuthForm mode="reset-password" requireMfa={requireMfa} /> : <p className="text-sm text-white/70">Open a fresh reset link in your email first. <Link href="/auth/forgot-password" className="text-cyan-300 underline">Request a new link</Link>.</p>}
  </AuthShell>;
}
