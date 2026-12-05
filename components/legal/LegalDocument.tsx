import FloatingNavbar from "@/components/layout/FloatingNavBar";

export default function LegalDocument({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="min-h-screen bg-black px-6 py-32 text-white">
    <FloatingNavbar />
    <article className="mx-auto max-w-4xl">
      <p className="mb-3 text-sm uppercase tracking-[0.3em] text-cyan-300/70">Tombstone Map</p>
      <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mb-8 text-sm text-white/50">Updated 5 December 2026</p>
      <div className="space-y-7 rounded-3xl border border-white/10 bg-white/[0.03] p-6 leading-7 text-white/75 sm:p-8 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_a]:text-cyan-300 [&_a]:underline">{children}</div>
    </article>
  </main>;
}
