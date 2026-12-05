import type { ReactNode } from "react";
import FloatingNavbar from "@/components/layout/FloatingNavBar";

export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <main className="min-h-screen bg-black px-5 pb-24 pt-32 text-white">
    <FloatingNavbar />
    <section className="mx-auto max-w-md rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
      <p className="mb-3 text-xs uppercase tracking-[0.25em] text-cyan-300/70">Tombstone Map</p>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mb-7 mt-3 text-sm leading-relaxed text-white/60">{description}</p>
      {children}
    </section>
  </main>;
}
