import type { Metadata } from "next";
import Link from "next/link";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";

export const metadata: Metadata = { title: "Members | Tombstone Map", robots: { index: false, follow: false } };

type Member = { id: string; user_number: number; display_name: string; role: string; tier: number; points: number; created_at: string };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const pageNumber = Number(params.page ?? "1");
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 10000 ? pageNumber : 1;
  const pageSize = 30;
  const supabase = await createSupabaseAuthClient();
  const { data, error, count } = await supabase.from("profiles").select("id,user_number,display_name,role,tier,points,created_at", { count: "exact" }).order("user_number").range((page - 1) * pageSize, page * pageSize - 1).overrideTypes<Member[], { merge: false }>();
  if (error) throw new Error("Members could not be loaded. Please try again later.");

  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <FloatingNavbar />
      <section className="mx-auto max-w-5xl">
        <Link href="/admin" className="text-sm text-white/60 hover:text-cyan-200">Back to moderation</Link>
        <h1 className="mt-6 text-4xl font-bold">Members</h1>
        <p className="mt-4 text-white/60">{count ?? 0} accounts. Contribution points and tiers are managed by approved spots.</p>
        <p className="mt-3 text-sm leading-relaxed text-white/45">Email addresses and authentication credentials remain in Supabase Auth. Use the secured Supabase Dashboard for account recovery, suspension and administrator grants.</p>
        <div className="mt-7 overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Member directory, administrator access only</caption>
            <thead className="bg-white/5 text-white/60"><tr><th scope="col" className="p-4">Member</th><th scope="col" className="p-4">Name</th><th scope="col" className="p-4">Role</th><th scope="col" className="p-4">Tier</th><th scope="col" className="p-4">Points</th></tr></thead>
            <tbody>{data.map((member) => <tr key={member.id} className="border-t border-white/10"><th scope="row" className="p-4 font-normal text-cyan-200">#{member.user_number}</th><td className="max-w-xs break-words p-4">{member.display_name || "Member"}</td><td className="p-4 text-white/60">{member.role}</td><td className="p-4">{member.tier}</td><td className="p-4">{member.points}</td></tr>)}</tbody>
          </table>
          {!data.length && <p className="p-5 text-white/50">No accounts on this page.</p>}
        </div>
        <nav aria-label="Member pages" className="mt-6 flex items-center justify-between gap-4 text-sm">
          {page > 1 ? <Link href={`/admin/users?page=${page - 1}`} className="text-cyan-200 hover:underline">Previous</Link> : <span />}
          <span className="text-white/50">Page {page}</span>
          {page * pageSize < (count ?? 0) ? <Link href={`/admin/users?page=${page + 1}`} className="text-cyan-200 hover:underline">Next</Link> : <span />}
        </nav>
      </section>
    </main>
  );
}
