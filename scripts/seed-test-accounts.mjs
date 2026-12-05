// Run manually against a local/staging Supabase project AFTER the accounts migration.
// Never runs during builds, tests, or deployment. Never uses committed passwords.
import { randomBytes } from "node:crypto";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

try { process.loadEnvFile(".env.local"); } catch (error) { if (error.code !== "ENOENT") throw error; }

if (process.env.ALLOW_TEST_ACCOUNT_SEED !== "I_UNDERSTAND_THIS_IS_NOT_PRODUCTION") {
  throw new Error("Set ALLOW_TEST_ACCOUNT_SEED=I_UNDERSTAND_THIS_IS_NOT_PRODUCTION for a local/staging project only.");
}
const url = new URL(process.env.SUPABASE_URL ?? "");
const key = process.env.SUPABASE_SECRET_KEY;
if (!key?.startsWith("sb_secret_")) throw new Error("A staging SUPABASE_SECRET_KEY is required; never expose it to browser code.");
const local = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname);
if (url.protocol !== "https:" && !local) throw new Error("Remote Supabase requires HTTPS.");
const projectRef = url.hostname.split(".")[0];
if (!local && (!process.env.SUPABASE_TEST_PROJECT_REF || process.env.SUPABASE_TEST_PROJECT_REF !== projectRef)) {
  throw new Error("Confirm the STAGING project reference in SUPABASE_TEST_PROJECT_REF before seeding.");
}
if (process.env.SUPABASE_PRODUCTION_PROJECT_REF && projectRef === process.env.SUPABASE_PRODUCTION_PROJECT_REF) {
  throw new Error("Refusing to seed the production project.");
}
if (!local && !url.hostname.endsWith(".supabase.co")) throw new Error("Use the staging project's canonical supabase.co URL.");

const client = createClient(url.href, key, { auth: { persistSession: false, autoRefreshToken: false } });
const outputPath = resolve(".env.mock-accounts.json"); // Ignored by existing .env* rule.
// Fail before creating users if credentials already exist; do not overwrite them.
const output = await open(outputPath, "wx", 0o600);
const accounts = [];
const batch = randomBytes(6).toString("hex");
let completed = false;
try {
  await output.writeFile(JSON.stringify({ status: "creating", project: url.origin, accounts: [] }, null, 2));
  for (const tier of [1, 2, 3]) {
    const email = `tm-demo-tier${tier}-${batch}@example.invalid`;
    const password = `Aa9!${randomBytes(24).toString("base64url")}`;
    const { data, error } = await client.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { display_name: `Demo tier ${tier}`, terms_version: "2026-12-05", privacy_version: "2026-12-05", adult_confirmed: true },
    });
    if (error || !data.user) throw new Error(`Could not create tier ${tier} demo account (${error?.code ?? "unknown"}).`);
    accounts.push({ id: data.user.id, email, password, tier });
    const { data: profile, error: profileError } = await client.from("profiles")
      .update({ points: tier === 3 ? 150 : tier === 2 ? 50 : 0 })
      .eq("id", data.user.id).select("id,tier").single();
    if (profileError || profile?.tier !== tier) throw new Error("Profile provisioning failed; apply the accounts migration first.");
  }
  await output.truncate(0);
  await output.write(JSON.stringify({
    status: "ready", project: url.origin, created_at: new Date().toISOString(),
    note: "Staging only. Delete these users in Supabase Auth after testing. Points reset to approved contribution totals after any spot change.",
    accounts,
  }, null, 2), 0, "utf8");
  await output.sync();
  completed = true;
  console.log(`Created three staging member accounts. Credentials are in ${outputPath}. Do not share or commit that file.`);
} finally {
  if (!completed) {
    for (const account of accounts) {
      const { error } = await client.auth.admin.deleteUser(account.id);
      if (error) console.error(`Cleanup required: delete staging Auth user ${account.id} in the Dashboard.`);
    }
    await output.truncate(0);
    await output.write(JSON.stringify({ status: "failed", note: "Inspect Supabase Auth for any cleanup messages; remove this empty file before retrying." }, null, 2), 0, "utf8");
  }
  await output.close();
}
