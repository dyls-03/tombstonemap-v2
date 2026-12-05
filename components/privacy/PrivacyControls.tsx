"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { PRIVACY_STORAGE_KEY, publicAnalyticsUrl, readPrivacyPreference } from "@/lib/privacy-preferences";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function snapshot() {
  try { return window.localStorage.getItem(PRIVACY_STORAGE_KEY); } catch { return null; }
}

export default function PrivacyControls() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const preference = readPrivacyPreference(raw);
  const [open, setOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const pathname = usePathname();
  const analyticsAllowed = !storageError && preference?.analytics === true
    && publicAnalyticsUrl(`https://example.invalid${pathname}`) !== null;

  function choose(analytics: boolean) {
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify({ version: 1, analytics, savedAt: Date.now() }));
      // Reload also removes any already-loaded optional scripts when consent is withdrawn.
      window.location.reload();
    } catch {
      setStorageError(true);
      setOpen(true);
    }
  }

  return (
    <>
      {analyticsAllowed && <>
        <Analytics beforeSend={(event) => {
          const url = publicAnalyticsUrl(event.url);
          return url ? { ...event, url } : null;
        }} />
        <SpeedInsights beforeSend={(event) => {
          const url = publicAnalyticsUrl(event.url);
          return url ? { ...event, url } : null;
        }} />
      </>}
      <button type="button" onClick={() => setOpen(true)} className="fixed bottom-2 right-2 z-[2100] rounded-lg border border-white/20 bg-black/90 px-3 py-2 text-xs text-white/80 shadow-lg">
        Privacy choices
      </button>
      {(open || (!preference && !storageError)) && (
        <section aria-label="Privacy choices" className="fixed bottom-14 right-3 left-3 z-[3000] mx-auto max-w-xl rounded-2xl border border-white/20 bg-neutral-950 p-5 text-white shadow-2xl md:left-auto md:right-5">
          <h2 className="font-semibold">Your privacy choices</h2>
          <p className="mt-2 text-sm leading-6 text-white/70">Sign-in cookies and your saved privacy choice are needed to provide the service. Optional Vercel analytics help us understand public page visits and performance. Account pages and spot details are excluded. <Link href="/about/privacy" className="text-cyan-300 underline">Read the privacy notice</Link>.</p>
          {storageError && <p role="status" className="mt-2 text-sm text-amber-200">Your browser could not save this choice. Optional analytics stay off.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => choose(false)} className="flex-1 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-200">Reject optional</button>
            <button type="button" onClick={() => choose(true)} className="flex-1 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-200">Allow analytics</button>
            {(preference || storageError) && <button type="button" onClick={() => setOpen(false)} className="px-3 text-sm text-white/70">Close</button>}
          </div>
        </section>
      )}
    </>
  );
}
