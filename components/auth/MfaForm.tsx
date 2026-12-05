"use client";

import { useActionState } from "react";
import { enrollMfa, verifyMfa, type AuthState } from "@/app/auth/actions";

export function MfaForm({ verifiedFactorId }: { verifiedFactorId?: string }) {
  const [setup, setupAction, setupPending] = useActionState<AuthState, FormData>(enrollMfa, {});
  const [state, verifyAction, pending] = useActionState<AuthState, FormData>(verifyMfa, {});
  const factorId = verifiedFactorId ?? setup.factorId;
  return <div className="space-y-5">
    {!verifiedFactorId && !setup.factorId && <form action={setupAction} className="space-y-4">
      <label className="block text-sm text-white/80">Current password
        <input name="current_password" type="password" autoComplete="current-password" maxLength={128} required className="mt-2 w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-white outline-none focus:border-cyan-300" />
      </label>
      <button disabled={setupPending} className="w-full rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-cyan-200 disabled:opacity-50">{setupPending ? "Preparing…" : "Set up authenticator app"}</button>
    </form>}
    {setup.qrCode && <div className="space-y-4">
      <p className="text-sm text-white/70">Scan this code with your authenticator app. Keep access to your authenticator; contact the site operator if you lose it.</p>
      {/* Supabase supplies an inline SVG data URI, never a remote tracking image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qrCode} width={240} height={240} alt="Authenticator enrollment QR code" className="mx-auto rounded-xl bg-white p-3" />
      <details className="text-sm text-white/60"><summary>Enter setup key manually</summary><code className="mt-2 block break-all rounded-lg bg-white/5 p-3">{setup.secret}</code></details>
      <p className="text-xs text-white/50">Never share this QR code or setup key.</p>
    </div>}
    {factorId && <form action={verifyAction} className="space-y-4">
      <input type="hidden" name="factor_id" value={factorId} />
      <label className="block text-sm text-white/80">Six-digit authenticator code
        <input name="code" className="mt-2 w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-white outline-none focus:border-cyan-300" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required />
      </label>
      <button disabled={pending} className="w-full rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-cyan-200 disabled:opacity-50">{pending ? "Verifying…" : "Verify code"}</button>
    </form>}
    {(state.error || setup.error) && <p role="alert" className="text-sm text-red-200">{state.error || setup.error}</p>}
  </div>;
}
