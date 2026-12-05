import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  return <AuthShell title="Reset your password" description="Enter your account email. We will send a link if an account exists for that address.">
    <AuthForm mode="forgot-password" />
    <Link href="/auth/sign-in" className="mt-6 inline-block text-sm text-cyan-300 underline">Back to sign in</Link>
  </AuthShell>;
}
