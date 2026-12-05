import type { Metadata } from "next";
import Link from "next/link";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import SpotSubmissionForm from "@/components/account/SpotSubmissionForm";
import { requireAccount } from "@/lib/auth";

export const metadata: Metadata = { title: "Add a spot | Tombstone Map", robots: { index: false, follow: false } };

export default async function NewSpotPage() {
  await requireAccount();
  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <FloatingNavbar />
      <section className="mx-auto max-w-3xl">
        <Link href="/account" className="text-sm text-white/60 hover:text-cyan-200">Back to account</Link>
        <p className="mt-8 text-sm uppercase tracking-[0.25em] text-cyan-300/70">Contribute</p>
        <h1 className="mt-3 text-4xl font-bold">Add a spot</h1>
        <p className="mt-4 leading-relaxed text-white/65">Keep a location private or submit it to the community. Public and member submissions need administrator approval.</p>
        <SpotSubmissionForm />
      </section>
    </main>
  );
}
