"use server";

import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";
import { requireAccount } from "@/lib/auth";
import { allowAuthAttempt } from "@/lib/auth-rate-limit";
import { configuredAppOrigin, formText, safeAuthDestination, validEmail, validPassword } from "@/lib/auth-validation";
import { isRegistrationReady, LEGAL_VERSION } from "@/lib/legal";
import { consumeRecoveryGrant, hasRecoveryGrant } from "@/lib/password-recovery";

export type AuthState = { error?: string; message?: string; factorId?: string; qrCode?: string; secret?: string };
const unavailable = { error: "This request could not be completed. Please try again later." };

export async function signIn(_state: AuthState, form: FormData): Promise<AuthState> {
  const email = formText(form, "email", 254).trim().toLowerCase();
  const password = formText(form, "password", 128);
  if (!validEmail(email) || !password) return { error: "Enter your email and password." };
  if (!await allowAuthAttempt("sign-in", email)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Could not sign in. Check your details and email confirmation, or reset your password." };
  revalidatePath("/", "layout");
  redirect(safeAuthDestination(formText(form, "next")));
}

export async function signUp(_state: AuthState, form: FormData): Promise<AuthState> {
  if (!isRegistrationReady()) return { error: "Account registration is not open yet." };
  const email = formText(form, "email", 254).trim().toLowerCase();
  const password = formText(form, "password", 128);
  const displayName = formText(form, "display_name", 50).trim();
  if (!validEmail(email) || !validPassword(password) || displayName.length < 2 || /[\x00-\x1f\x7f]/.test(displayName)) {
    return { error: "Enter a valid email, a display name of 2–50 characters, and a password of 12–128 characters." };
  }
  if (form.get("accept_terms") !== "on") return { error: "Confirm you are 18 or over and accept the terms and privacy notice." };
  const origin = configuredAppOrigin(process.env.APP_URL);
  if (!origin || !await allowAuthAttempt("sign-up", email)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        display_name: displayName,
        terms_version: LEGAL_VERSION,
        privacy_version: LEGAL_VERSION,
        accepted_terms_at: new Date().toISOString(),
        adult_confirmed: true,
      },
    },
  });
  // Never implicitly sign a new user in; confirmation must be enabled in Supabase.
  if (data.session) await supabase.auth.signOut({ scope: "local" });
  if (error && (["weak_password", "password_too_long"].includes(error.code ?? "") ||
    (error.code === "validation_failed" && /password.{0,30}(?:long|short|characters|bytes)/i.test(error.message)))) {
    return { error: "Choose a stronger password or a shorter passphrase, then try again." };
  }
  if (error && error.status && error.status >= 500) return unavailable;
  return { message: "If registration is available for this address, a confirmation email will arrive shortly. Check your inbox and spam folder, then sign in." };
}

export async function requestPasswordReset(_state: AuthState, form: FormData): Promise<AuthState> {
  const email = formText(form, "email", 254).trim().toLowerCase();
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  const origin = configuredAppOrigin(process.env.APP_URL);
  if (!origin || !await allowAuthAttempt("reset", email)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback` });
  return { message: "If an account exists for this address, a password reset email will arrive shortly." };
}

export async function resetPassword(_state: AuthState, form: FormData): Promise<AuthState> {
  const password = formText(form, "password", 128);
  if (!validPassword(password)) return { error: "Use a password of 12–128 characters." };
  const supabase = await createSupabaseAuthClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !await hasRecoveryGrant(user.id) || !await allowAuthAttempt("update-password", user.id)) return { error: "Open a fresh password reset link from your email." };
  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError || !factors) return unavailable;
  if (factors?.totp.some((factor) => factor.status === "verified") && !await verifyFreshAdminMfa(supabase, form)) return { error: "Enter a valid current authenticator code." };
  if (!await consumeRecoveryGrant(user.id)) return { error: "This reset link has expired or has already been used. Request a fresh link." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Could not update your password. Open a fresh reset link or complete two-step verification first." };
  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect("/auth/sign-in?message=password-updated");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseAuthClient();
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateProfile(_state: AuthState, form: FormData): Promise<AuthState> {
  await requireAccount();
  const displayName = formText(form, "display_name", 50).trim();
  if (displayName.length < 2 || /[\x00-\x1f\x7f]/.test(displayName)) return { error: "Use a display name of 2–50 characters." };
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("update_my_profile", { display_name: displayName });
  if (error) return unavailable;
  revalidatePath("/account", "layout");
  return { message: "Display name updated." };
}

export async function acceptCurrentTerms(_state: AuthState, form: FormData): Promise<AuthState> {
  await requireAccount();
  if (form.get("accept_terms") !== "on") return { error: "Confirm you are 18 or over and accept the terms and privacy notice." };
  const supabase = await createSupabaseAuthClient();
  const { error } = await supabase.rpc("accept_current_terms");
  if (error) return unavailable;
  revalidatePath("/account", "layout");
  return { message: "Your acceptance has been recorded. You can now contribute spots." };
}

export async function changePassword(_state: AuthState, form: FormData): Promise<AuthState> {
  const { user, profile } = await requireAccount();
  const oldPassword = formText(form, "current_password", 128);
  const password = formText(form, "password", 128);
  if (!oldPassword || !validPassword(password)) return { error: "Enter your current password and a new password of 12–128 characters." };
  if (!user.email || !await allowAuthAttempt("reauthenticate", user.id)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { error: reauthError } = await supabase.auth.signInWithPassword({ email: user.email, password: oldPassword });
  if (reauthError) return { error: "Your current password could not be verified." };
  if (profile.role === "admin" && !await verifyFreshAdminMfa(supabase, form)) return { error: "Enter a valid current authenticator code. Your password has not been changed." };
  const { error } = await supabase.auth.updateUser({ password, current_password: oldPassword });
  if (error) return { error: "Could not update your password. Complete two-step verification or use a password reset email." };
  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect("/auth/sign-in?message=password-updated");
}

export async function deleteAccount(_state: AuthState, form: FormData): Promise<AuthState> {
  const { user, profile } = await requireAccount();
  const password = formText(form, "current_password", 128);
  if (formText(form, "confirmation", 20) !== "DELETE" || !password) return { error: "Enter your password and type DELETE to confirm." };
  if (!user.email || !await allowAuthAttempt("reauthenticate", user.id)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { error: reauthError } = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (reauthError) return { error: "Your password could not be verified. Your account has not been deleted." };
  if (profile.role === "admin" && !await verifyFreshAdminMfa(supabase, form)) return { error: "Enter a valid current authenticator code. Your account has not been deleted." };
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "Your account could not be deleted. The last administrator must transfer administration first. Contact the site operator if you need help." };
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/auth/sign-in?message=account-deleted");
}

export async function enrollMfa(_state: AuthState, _form: FormData): Promise<AuthState> {
  const { user, profile } = await requireAccount();
  if (profile.role !== "admin") notFound();
  const password = formText(_form, "current_password", 128);
  if (!password) return { error: "Enter your current password before setting up an authenticator." };
  if (!user.email || !await allowAuthAttempt("mfa-enroll", user.id) || !await allowAuthAttempt("reauthenticate", user.id)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { error: reauthError } = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (reauthError) return { error: "Your current password could not be verified." };
  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError || !factors) return unavailable;
  if (factors?.totp.some((factor) => factor.status === "verified")) return { error: "Use the code from your existing authenticator." };
  // Remove only abandoned, unverified enrollments belonging to this session user.
  for (const factor of factors?.all ?? []) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Tombstone Map" });
  if (error) return unavailable;
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret, message: "Add this account to your authenticator app, then enter its six-digit code." };
}

export async function verifyMfa(_state: AuthState, form: FormData): Promise<AuthState> {
  const { user, profile } = await requireAccount();
  if (profile.role !== "admin") notFound();
  const code = formText(form, "code", 6);
  const factorId = formText(form, "factor_id", 100);
  if (!/^\d{6}$/.test(code) || !factorId) return { error: "Enter the six-digit code from your authenticator." };
  if (!await allowAuthAttempt("mfa", user.id)) return unavailable;
  const supabase = await createSupabaseAuthClient();
  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError || !factors.all.some((factor) => factor.id === factorId && factor.factor_type === "totp")) return unavailable;
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: "The code could not be verified. Try a fresh code." };
  revalidatePath("/", "layout");
  redirect(profile.role === "admin" ? "/admin" : "/account/settings");
}

async function verifyFreshAdminMfa(supabase: Awaited<ReturnType<typeof createSupabaseAuthClient>>, form: FormData): Promise<boolean> {
  const code = formText(form, "mfa_code", 6);
  if (!/^\d{6}$/.test(code)) return false;
  const { data, error } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp.find((item) => item.status === "verified");
  if (error || !factor) return false;
  const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  return !verifyError;
}
