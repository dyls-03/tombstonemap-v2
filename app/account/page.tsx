import type { Metadata } from "next";
import Link from "next/link";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { ACCOUNT_SPOT_COLUMNS, SpotSummary, type AccountSpot } from "@/components/account/AccountSpotList";
import { requireAccount } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { signOut } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Your account | Tombstone Map", robots: { index: false, follow: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ page?: string; submitted?: string }> }) {
  const { user, profile } = await requireAccount();
  const params = await searchParams;
  const pageNumber = Number(params.page ?? "1");
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 10000 ? pageNumber : 1;
  const pageSize = 20;
  const supabase = await createSupabaseAuthClient();
  const { data, error, count } = await supabase.from("spots").select(ACCOUNT_SPOT_COLUMNS, { count: "exact" }).eq("created_by", user.id).order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize - 1).overrideTypes<AccountSpot[], { merge: false }>();
  if (error) throw new Error("Your spots could not be loaded. Please try again later.");
  const nextThreshold = profile.tier === 1 ? 50 : profile.tier === 2 ? 150 : null;

  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <FloatingNavbar />
      <section className="mx-auto max-w-5xl">
        <p className="text-sm uppercase tracking-[0.25em] text-cyan-300/70">Your account</p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-5">
          <div><h1 className="text-4xl font-bold">{profile.display_name || "Welcome back"}</h1><p className="mt-3 text-sm text-white/55">Member #{profile.user_number} · {user.email}</p></div>
          <div className="flex flex-wrap gap-3">
            <Link href="/account/settings" className="rounded-xl border border-white/15 px-4 py-3 text-sm text-white/80 hover:bg-white/5">Settings</Link>
            <Link href="/spots/new" className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-sm font-medium text-cyan-200">Add a spot</Link>
          </div>
        </div>
        {params.submitted === "1" && <p role="status" className="mt-6 rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4 text-sm text-cyan-100">Spot saved. Private spots are available immediately; shared spots will appear after administrator approval.</p>}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-sm text-white/55">Member tier</p><p className="mt-2 text-3xl font-semibold">{profile.tier}<span className="text-base text-white/40"> / 3</span></p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-sm text-white/55">Contribution points</p><p className="mt-2 text-3xl font-semibold">{profile.points}</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><p className="text-sm text-white/55">Your submissions</p><p className="mt-2 text-3xl font-semibold">{count ?? 0}</p></div>
        </div>
        <div className="mt-5 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.03] p-5 text-sm leading-relaxed text-white/65">
          <p>Approved public spots earn 10 points; approved member spots earn 5. Private, pending and declined spots earn no points. Points adjust if a contribution is archived.</p>
          <p className="mt-2">{nextThreshold === null ? "You have access to all three member tiers." : `${Math.max(0, nextThreshold - profile.points)} more points unlock tier ${profile.tier + 1}.`} Tier 1 starts at 0 points, tier 2 at 50 and tier 3 at 150. Tiers control visibility; they are not safety ratings.</p>
          <p className="mt-2">Private spots are visible to you and the administrator for site administration.</p>
        </div>
        {profile.role === "admin" && <Link href="/admin" className="mt-6 inline-block rounded-xl border border-cyan-300/30 px-4 py-3 text-sm text-cyan-200">Open administration</Link>}
        <h2 className="mt-10 text-2xl font-semibold">Your spots</h2>
        {data.length === 0 ? <p className="mt-5 rounded-2xl border border-white/10 p-6 text-white/60">No submissions on this page. <Link href="/spots/new" className="text-cyan-200 underline">Add a spot</Link> to start contributing.</p> : <ul className="mt-5 space-y-4">{data.map((spot) => <li key={spot.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><SpotSummary spot={spot} /></li>)}</ul>}
        <nav aria-label="Your spots pages" className="mt-6 flex items-center justify-between gap-4 text-sm">
          {page > 1 ? <Link href={`/account?page=${page - 1}`} className="text-cyan-200 hover:underline">Previous</Link> : <span />}
          <span className="text-white/50">Page {page}</span>
          {page * pageSize < (count ?? 0) ? <Link href={`/account?page=${page + 1}`} className="text-cyan-200 hover:underline">Next</Link> : <span />}
        </nav>
        <form action={signOut} className="mt-10 border-t border-white/10 pt-6"><button className="rounded-xl border border-white/15 px-4 py-3 text-sm text-white/70 hover:bg-white/5">Sign out</button></form>
      </section>
    </main>
  );
}
