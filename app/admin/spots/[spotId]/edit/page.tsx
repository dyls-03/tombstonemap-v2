import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { ACCOUNT_SPOT_COLUMNS, type AccountSpot } from "@/components/account/AccountSpotList";
import SpotSubmissionForm from "@/components/account/SpotSubmissionForm";
import AdminSpotDeleteForm from "@/components/account/AdminSpotDeleteForm";
import type { SpotSubmission } from "@/components/account/spot-validation";
import { updateAdminSpot } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";

export const metadata: Metadata = { title: "Edit spot | Tombstone Map", robots: { index: false, follow: false } };

export default async function AdminEditSpotPage({ params, searchParams }: { params: Promise<{ spotId: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { spotId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(spotId)) notFound();
  const supabase = await createSupabaseAuthClient();
  const { data: spot, error } = await supabase.from("spots").select(ACCOUNT_SPOT_COLUMNS).eq("id", spotId).maybeSingle<AccountSpot>();
  if (error) throw new Error("The spot could not be loaded. Please try again later.");
  if (!spot) notFound();
  const { saved } = await searchParams;
  const initialSpot: SpotSubmission & { id: string } = {
    id: spot.id, name: spot.name, region: spot.region, country: spot.country,
    type: spot.type as SpotSubmission["type"], lat: spot.lat, lng: spot.lng,
    heights: spot.heights ?? [], tags: spot.tags ?? [], notes: spot.notes, access_notes: spot.access_notes,
    visibility: spot.visibility as SpotSubmission["visibility"], required_tier: spot.required_tier,
  };
  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <FloatingNavbar />
      <section className="mx-auto max-w-3xl">
        <Link href="/admin?status=all" className="text-sm text-white/60 hover:text-cyan-200">Back to administration</Link>
        <p className="mt-8 text-sm uppercase tracking-[0.25em] text-cyan-300/70">Administration</p>
        <h1 className="mt-3 text-4xl font-bold">Edit spot</h1>
        <p className="mt-4 break-words text-lg text-white/75">{spot.name}</p>
        <p className="mt-3 text-sm leading-relaxed text-white/60">Current status: {spot.status}. Saving changes preserves the spot’s address, contributor and publication status. Published changes take effect immediately; pending spots still need approval.</p>
        {saved === "1" && <p role="status" className="mt-5 rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4 text-sm text-cyan-100">Spot changes saved.</p>}
        <SpotSubmissionForm key={spot.updated_at} initialSpot={initialSpot} saveAction={updateAdminSpot} />
        <section className="mt-12 rounded-2xl border border-red-300/20 bg-red-300/[0.03] p-6">
          <h2 className="text-xl font-semibold text-red-200">Delete this spot</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/65">Permanently removes this location from the live database and recalculates its contributor’s points. This cannot be undone in the application. External backups remain subject to the retention policy.</p>
          <AdminSpotDeleteForm spotId={spot.id} />
        </section>
      </section>
    </main>
  );
}
