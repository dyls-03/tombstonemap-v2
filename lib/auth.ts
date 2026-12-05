import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createSupabaseAuthClient } from "@/lib/supabase/auth";

export type AccountProfile = {
  id: string;
  user_number: number;
  display_name: string;
  role: "member" | "admin";
  points: number;
  tier: number;
  terms_version: string | null;
  privacy_version: string | null;
  accepted_at: string | null;
  adult_confirmed: boolean;
  created_at: string;
};

export type Account = { user: User; profile: AccountProfile };

export const getAccount = cache(async (): Promise<Account | null> => {
  const supabase = await createSupabaseAuthClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id,user_number,display_name,role,points,tier,terms_version,privacy_version,accepted_at,adult_confirmed,created_at")
    .eq("id", user.id)
    .maybeSingle<AccountProfile>();
  if (profileError || !profile) {
    throw new Error("Account setup is incomplete. Apply the accounts database migration before signing in.");
  }
  return { user, profile };
});

export async function requireAccount(): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect("/auth/sign-in");
  return account;
}

export async function requireAdmin(): Promise<Account> {
  const account = await requireAccount();
  if (account.profile.role !== "admin") notFound();
  const supabase = await createSupabaseAuthClient();
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || data?.currentLevel !== "aal2") redirect("/auth/mfa");
  return account;
}
