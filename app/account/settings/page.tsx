import Link from "next/link";
import type { Metadata } from "next";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { AuthForm } from "@/components/auth/AuthForm";
import { requireAccount } from "@/lib/auth";
import { LEGAL_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Account settings | Tombstone Map", robots: { index: false, follow: false } };

export default async function AccountSettingsPage() {
  const { user, profile } = await requireAccount();
  return <main className="min-h-screen bg-black px-5 pb-24 pt-32 text-white">
    <FloatingNavbar />
    <div className="mx-auto max-w-2xl space-y-6">
      <div><Link href="/account" className="text-sm text-cyan-300 underline">Back to account</Link><h1 className="mt-3 text-4xl font-bold">Account settings</h1><p className="mt-3 break-words text-sm text-white/60">Signed in as {user.email}</p></div>
      {(!profile.adult_confirmed || !profile.accepted_at || profile.terms_version !== LEGAL_VERSION || profile.privacy_version !== LEGAL_VERSION) && <section className="rounded-3xl border border-cyan-300/20 bg-cyan-300/[0.03] p-6">
        <h2 className="mb-3 text-xl font-semibold">Enable contributions</h2>
        <p className="mb-5 text-sm leading-relaxed text-white/65">Review the current terms and privacy notice before contributing spots and accessing member tiers. You can still export your data or delete your account without accepting.</p>
        <AuthForm mode="terms" />
      </section>}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="mb-5 text-xl font-semibold">Your profile</h2>
        <AuthForm mode="profile" displayName={profile.display_name} />
      </section>
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="mb-5 text-xl font-semibold">Change password</h2>
        <AuthForm mode="password" requireMfa={profile.role === "admin"} />
        <Link href="/auth/forgot-password" className="mt-4 inline-block text-sm text-cyan-300 underline">Forgot your current password?</Link>
      </section>
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="mb-3 text-xl font-semibold">Security and your data</h2>
        <p className="mb-5 text-sm leading-relaxed text-white/60">Download your profile and spot submissions as JSON. Your password is never included. Two-step verification is required for administrators.</p>
        <div className="flex flex-wrap gap-5 text-sm text-cyan-300">
          <a href="/api/account/export" className="underline">Download my data</a>
          {profile.role === "admin" && <Link href="/auth/mfa" className="underline">Two-step verification</Link>}
          <Link href="/about/privacy" className="underline">Privacy and your rights</Link>
        </div>
      </section>
      <section className="rounded-3xl border border-red-400/20 bg-red-400/[0.03] p-6">
        <h2 className="mb-3 text-xl font-semibold text-red-200">Delete account</h2>
        <p className="mb-5 text-sm leading-relaxed text-white/65">This permanently deletes your account, profile, private spots and unpublished submissions. Approved public and member locations remain with your authorship and free-text notes removed. Spot names and geographic information can still identify someone; contact the operator about any remaining personal information. See the privacy notice for backups and retention. The last administrator must transfer administration before deleting their account.</p>
        <AuthForm mode="delete" requireMfa={profile.role === "admin"} />
      </section>
    </div>
  </main>;
}
