import type { Metadata } from "next";
import Link from "next/link";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { ACCOUNT_SPOT_COLUMNS, SpotSummary, type AccountSpot } from "@/components/account/AccountSpotList";
import ModerationForm from "@/components/account/ModerationForm";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";

export const metadata: Metadata = { title: "Administration | Tombstone Map", robots: { index: false, follow: false } };

const FILTERS = ["pending", "published", "archived", "draft", "all"] as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; deleted?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = FILTERS.includes(params.status as (typeof FILTERS)[number]) ? params.status! : "pending";
  const pageNumber = Number(params.page ?? "1");
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 10000 ? pageNumber : 1;
  const pageSize = 20;
  const supabase = await createSupabaseAuthClient();
  let query = supabase.from("spots").select(ACCOUNT_SPOT_COLUMNS, { count: "exact" });
  if (status !== "all") query = query.eq("status", status);
  const { data, error, count } = await query.order("created_at", { ascending: status === "pending" }).order("id").range((page - 1) * pageSize, page * pageSize - 1).overrideTypes<AccountSpot[], { merge: false }>();
  if (error) throw new Error("The moderation queue could not be loaded. Please try again later.");

  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <FloatingNavbar />
      <section className="mx-auto max-w-5xl">
        <p className="text-sm uppercase tracking-[0.25em] text-cyan-300/70">Administration</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl font-bold">Spot moderation</h1><Link href="/admin/users" className="rounded-xl border border-white/15 px-4 py-3 text-sm text-cyan-200">View members</Link></div>
        <p className="mt-4 max-w-3xl leading-relaxed text-white/65">Public and member submissions stay hidden from other members until approved. Check coordinates, access information and nearby existing spots before approving. Approval does not certify safety or permission to enter.</p>
        {params.deleted === "1" && <p role="status" className="mt-5 rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4 text-sm text-cyan-100">Spot permanently deleted.</p>}
        <nav aria-label="Moderation filters" className="mt-7 flex flex-wrap gap-2">{FILTERS.map((filter) => <Link key={filter} href={`/admin?status=${filter}`} aria-current={status === filter ? "page" : undefined} className={`rounded-xl border px-4 py-2 text-sm ${status === filter ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-200" : "border-white/15 text-white/60 hover:bg-white/5"}`}>{filter === "all" ? "All spots" : filter.charAt(0).toUpperCase() + filter.slice(1)}</Link>)}</nav>
        <p className="mt-5 text-sm text-white/50">{count ?? 0} {status === "all" ? "spots" : `${status} spots`}. Administrator access includes private locations.</p>
        {data.length ? <ul className="mt-5 space-y-5">{data.map((spot) => <li key={spot.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><SpotSummary spot={spot} /><p className="mt-3 break-all text-xs text-white/40">Contributor: {spot.created_by ?? "Imported / account removed"}</p><Link href={`/admin/spots/${spot.id}/edit`} className="mt-4 inline-block rounded-xl border border-white/20 px-4 py-2 text-sm text-cyan-200 hover:bg-white/5">Edit or delete spot</Link>{spot.visibility !== "private" && (spot.status === "pending" || spot.status === "published") && <ModerationForm spotId={spot.id} status={spot.status} />}</li>)}</ul> : <p className="mt-5 rounded-2xl border border-white/10 p-6 text-white/55">No spots in this view.</p>}
        <nav aria-label="Moderation pages" className="mt-6 flex items-center justify-between gap-4 text-sm">
          {page > 1 ? <Link href={`/admin?status=${status}&page=${page - 1}`} className="text-cyan-200 hover:underline">Previous</Link> : <span />}
          <span className="text-white/50">Page {page}</span>
          {page * pageSize < (count ?? 0) ? <Link href={`/admin?status=${status}&page=${page + 1}`} className="text-cyan-200 hover:underline">Next</Link> : <span />}
        </nav>
        <Link href="/account" className="mt-8 inline-block text-sm text-white/60 hover:text-cyan-200">Back to account</Link>
      </section>
    </main>
  );
}
