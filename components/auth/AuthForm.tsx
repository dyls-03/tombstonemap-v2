"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  acceptCurrentTerms, changePassword, deleteAccount, requestPasswordReset, resetPassword, signIn, signUp, updateProfile,
  type AuthState,
} from "@/app/auth/actions";

type Mode = "sign-in" | "sign-up" | "forgot-password" | "reset-password" | "profile" | "password" | "delete" | "terms";
const actions = { "sign-in": signIn, "sign-up": signUp, "forgot-password": requestPasswordReset, "reset-password": resetPassword, profile: updateProfile, password: changePassword, delete: deleteAccount, terms: acceptCurrentTerms };
const labels = { "sign-in": "Sign in", "sign-up": "Create account", "forgot-password": "Send reset email", "reset-password": "Save new password", profile: "Save display name", password: "Change password", delete: "Permanently delete my account", terms: "Accept and enable contributions" };
const inputClass = "mt-2 w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-white outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/30";

export function AuthForm({ mode, next, displayName = "", disabled = false, requireMfa = false }: { mode: Mode; next?: string; displayName?: string; disabled?: boolean; requireMfa?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(actions[mode], {});
  const email = mode === "sign-in" || mode === "sign-up" || mode === "forgot-password";
  const password = mode === "sign-in" || mode === "sign-up" || mode === "reset-password" || mode === "password";

  return (
    <form action={action} className="space-y-5">
      <fieldset disabled={disabled || pending} className="space-y-5 disabled:opacity-60">
        {next && <input type="hidden" name="next" value={next} />}
        {(mode === "sign-up" || mode === "profile") && (
          <label className="block text-sm text-white/80">Display name
            <input className={inputClass} name="display_name" autoComplete="nickname" minLength={2} maxLength={50} defaultValue={displayName} required />
          </label>
        )}
        {email && <label className="block text-sm text-white/80">Email address
          <input className={inputClass} name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>}
        {(mode === "password" || mode === "delete") && <label className="block text-sm text-white/80">Current password
          <input className={inputClass} name="current_password" type="password" autoComplete="current-password" maxLength={128} required />
        </label>}
        {password && <label className="block text-sm text-white/80">{mode === "password" || mode === "reset-password" ? "New password" : "Password"}
          <input className={inputClass} name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={mode === "sign-in" ? 1 : 12} maxLength={128} required aria-describedby={mode === "sign-in" ? undefined : "password-guidance"} />
          {mode !== "sign-in" && <span id="password-guidance" className="mt-2 block text-xs text-white/50">Use 12–128 characters. A long, unique passphrase works well.</span>}
        </label>}
        {(mode === "sign-up" || mode === "terms") && <label className="flex items-start gap-3 text-sm leading-relaxed text-white/70">
          <input className="mt-1 h-4 w-4 shrink-0 accent-cyan-300" name="accept_terms" type="checkbox" required />
          <span>I am 18 or over and accept the <Link className="text-cyan-300 underline" href="/about/terms" target="_blank" rel="noopener noreferrer">terms</Link> and have read the <Link className="text-cyan-300 underline" href="/about/privacy" target="_blank" rel="noopener noreferrer">privacy notice</Link>.</span>
        </label>}
        {mode === "delete" && <label className="block text-sm text-white/80">Type DELETE to confirm
          <input className={inputClass} name="confirmation" autoComplete="off" maxLength={6} pattern="DELETE" required />
        </label>}
        {requireMfa && <label className="block text-sm text-white/80">Current authenticator code
          <input className={inputClass} name="mfa_code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required />
        </label>}
        <button disabled={disabled || pending} type="submit" className={`w-full rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed ${mode === "delete" ? "border-red-400/40 bg-red-400/10 text-red-200 hover:bg-red-400/20" : "border-cyan-400/30 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20"}`}>
          {pending ? "Please wait…" : labels[mode]}
        </button>
      </fieldset>
      {state.error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{state.error}</p>}
      {state.message && <p role="status" className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-3 text-sm text-cyan-100">{state.message}</p>}
    </form>
  );
}
