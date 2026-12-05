import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { isRegistrationReady } from "@/lib/legal";

export default function SignUpPage() {
  const ready = isRegistrationReady();
  return <AuthShell title="Create an account" description="Keep private spots, submit locations for review, and build your contributor level. Accounts are for people aged 18 and over.">
    {!ready && <p role="status" className="mb-5 rounded-xl border border-cyan-400/20 p-4 text-sm text-white/70">Account registration is not open yet. The site owner is completing account and privacy setup.</p>}
    <AuthForm mode="sign-up" disabled={!ready} />
    <p className="mt-6 text-sm text-white/60">Already registered? <Link href="/auth/sign-in" className="text-cyan-300 underline">Sign in</Link></p>
  </AuthShell>;
}
