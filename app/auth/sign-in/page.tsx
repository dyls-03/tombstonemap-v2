import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { safeAuthDestination } from "@/lib/auth-validation";

const messages: Record<string, string> = {
  "password-updated": "Your password was updated. Sign in with your new password.",
  "account-deleted": "Your account has been deleted.",
  "link-invalid": "This email link has expired or has already been used. Request a fresh link.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; message?: string }> }) {
  const params = await searchParams;
  const message = params.message && messages[params.message];
  return <AuthShell title="Welcome back" description="Sign in to save your own spots, contribute to the map, and unlock member locations.">
    {message && <p role="status" className="mb-5 rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-3 text-sm text-cyan-100">{message}</p>}
    <AuthForm mode="sign-in" next={safeAuthDestination(params.next)} />
    <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm text-cyan-300">
      <Link href="/auth/forgot-password" className="underline">Forgot your password?</Link>
      <Link href="/auth/sign-up" className="underline">Create an account</Link>
    </div>
  </AuthShell>;
}
