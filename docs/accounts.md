# Production launch guide: accounts

Reviewed 6 December 2026. Follow this guide in order. It is the main setup guide;
the other account documents are technical references, not extra migrations.

**Current decision: ready for a staging rehearsal; not yet cleared for public
production signup.** The branch passes 117 tests, TypeScript and the production
build. Lint has no errors and six existing LogoLoop warnings. The production
dependency audit reports no known vulnerabilities. These checks do not verify
your production Supabase settings, backups, email or legal obligations.

No production changes or commits were made during this review. There is no
guarantee of zero defects, breaches or liability. The privacy/terms pages still
need the actual operational details and appropriate legal review before launch.

## 1. Keep production and testing separate

- **Production** is your original Supabase project containing the real spots.
  Keep it. Do not replace it with the new empty testing project.
- **Testing** is the new Supabase project you already configured. Leave local
  `.env.local` and Vercel Preview connected to testing.
- Use Vercel deployment protection for the test preview. It must have its own
  `APP_URL` and exact callback in the testing project's allowlist.
- Do not copy mock accounts, their credentials or their staging secret key into
  production. The deployed website only needs a publishable Supabase key.
- Keep production signup closed in **both** places: Supabase Authentication's
  **Allow new users to sign up** setting off, and Vercel Production
  `ACCOUNTS_SIGNUP_ENABLED=false`. The website flag alone cannot block direct
  Supabase Auth API registration. Closing signup does not disable existing users.

If merging `main` triggers a Vercel production deployment, complete steps 2–6
before merging. Do not assume that changing `.env.local` changes Vercel.

## 2. Back up production before running SQL

Yes, take a backup. A duplicated spots table is only a short-term rollback aid;
it is not a complete, independently recoverable database backup.

Supabase's Free plan has no automatic database backups. Use a manual export or
an available paid-plan backup, and test restoration before proceeding.
[Supabase backup availability](https://supabase.com/kb/faqs/platform/free-plan-backups).

For a manual Windows backup:

1. Start Docker Desktop. Use the current Supabase CLI through `npx` (Node 22 is
   already required by this repository).
2. In the **production** Supabase Dashboard, click **Connect**. Copy the database
   connection URI with its database password; this is not the publishable key.
   Use the Session pooler on port 5432 if the direct connection is unreachable.
3. Open a separate PowerShell terminal on a device with encrypted storage. The
   following commands create exports outside this Git repository. Enter the URI at the hidden prompt, not in chat
   or a committed file. URL-encode special characters in its password.

```powershell
$backupDirectory = Join-Path $env:USERPROFILE ("TombstoneMap-Backups\before-accounts-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
New-Item -ItemType Directory -Path $backupDirectory -ErrorAction Stop | Out-Null
Set-Location -LiteralPath $backupDirectory
$backupConnection = Read-Host "PRODUCTION database connection URI" -AsSecureString
$env:TOMBSTONE_BACKUP_DB_URL = [System.Net.NetworkCredential]::new("", $backupConnection).Password

try {
  npx supabase@latest db dump --remote="$env:TOMBSTONE_BACKUP_DB_URL" -f roles.sql --role-only
  if ($LASTEXITCODE -ne 0) { throw "Roles backup failed; stop here." }
  npx supabase@latest db dump --remote="$env:TOMBSTONE_BACKUP_DB_URL" -f schema.sql
  if ($LASTEXITCODE -ne 0) { throw "Schema backup failed; stop here." }
  npx supabase@latest db dump --remote="$env:TOMBSTONE_BACKUP_DB_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
  if ($LASTEXITCODE -ne 0) { throw "Data backup failed; stop here." }
} finally {
  Remove-Item Env:TOMBSTONE_BACKUP_DB_URL -ErrorAction SilentlyContinue
  Remove-Variable backupConnection -ErrorAction SilentlyContinue
}
Get-Item roles.sql, schema.sql, data.sql | Select-Object Name, Length
```

At any CLI confirmation, check that the referenced project is the intended
production project and the action is a dump/export. Check every command succeeded.
A schema-only export or a spots CSV alone is
insufficient. Keep all exports encrypted and access restricted, with a second
protected copy outside the Supabase project. Record Auth/SMTP/redirect settings
separately; database exports do not configure those. Storage files, if any,
need a separate copy.

These commands follow the current CLI. If your installed CLI rejects a flag,
stop and check its help rather than substituting a migration/reset command.
Use [Supabase's backup/restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
to verify restoration to an isolated target, never production. After accounts
are installed, recovery must also recreate the custom `auth.users` profile
trigger from the migrations; managed-schema customizations need separate care.

## 3. Rehearse with real spot data in isolation

Your empty, already-migrated testing project is useful for account testing, but
does not prove that upgrading the real database preserves all existing spots.

Restore the pre-accounts backup into a **fresh isolated rehearsal database**,
then apply the new accounts migration there. If your free-project allowance is
full, a separate local Supabase stack using Docker is an alternative; another
paid project is not inherently required. Do not restore over your existing
testing schema or delete it just to rerun the migration. Keep outbound email
disabled/captured and protect any copied real personal data. Check for copied
webhooks/scheduled jobs that could contact live services. A local restore must
use compatible database/Auth versions; do not drop managed schemas or ignore
restore errors to force a match. If you cannot yet verify an isolated restore,
stop before step 6 rather than treating an empty-database test as equivalent.

In the rehearsal database:

1. Apply `supabase/migrations/20261205000000_accounts_and_access.sql` once.
2. Run the comparison SQL in step 6; expect unchanged original spot data.
3. Run `supabase/tests/accounts-access.sql` as the database owner. It uses a
   rolled-back transaction. If an assertion fails, run `ROLLBACK;` and investigate.
4. Run the browser checks in step 8 against the hosted testing project too.
   Local SQL tests cannot validate real hosted email, JWTs or MFA behavior.

Do not run the synthetic SQL tests or `scripts/seed-test-accounts.mjs` on
production. The detailed [database reference](accounts-database.md) explains
staging mock accounts if you need to recreate them.

## 4. Prepare Vercel Production environment variables

Open **Vercel → your project → Settings → Environment Variables**. Select
**Production** for the values below. Keep Preview on the testing values.
Use Node.js 22.x. Environment changes take effect on a new deployment.

| Variable | Production value |
| --- | --- |
| `SUPABASE_URL` | Original live Supabase project URL, not the empty test project |
| `SUPABASE_PUBLISHABLE_KEY` | Matching live `sb_publishable_...` key |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Retain the working map token; allow the live domain |
| `APP_URL` | Exact live HTTPS origin, e.g. `https://your-live-domain.example`; replace the example, no path/query |
| `ACCOUNTS_SIGNUP_ENABLED` | `false` during setup and verification |
| `LEGAL_CONTROLLER_NAME` | Actual responsible person or legal entity |
| `LEGAL_CONTACT_EMAIL` | `tombstonemap@gmail.com`, if monitored |
| `LEGAL_CONTACT_ADDRESS` | Appropriate real contact address, as advised for your operation |
| `UPSTASH_REDIS_REST_URL` | Existing working Upstash REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Matching existing REST token |
| `REDIS_NAMESPACE` | `tombstonemap:production`, or leave unset to preserve existing legacy live keys |

You can reuse your one Redis database. Keep local and Preview on
`REDIS_NAMESPACE=tombstonemap:test`. Do not delete/recreate the database or its
keys for this rollout. Namespaces separate temporary keys; they share credentials
and the free-plan quota. Selecting a new live namespace resets temporary viewer
counts/limits/recovery grants, so choose it before launch and keep it stable.

Redis is required: production sign-in and other Auth actions fail closed when
the rate-limit store is unavailable; password recovery also requires it.
Monitor availability/quota. Do not put `SUPABASE_SECRET_KEY`, service-role keys,
database passwords or seed-script variables in the deployed website.

## 5. Configure production Supabase Auth and email

These settings belong to the **original production project**, not your test
project. Under **Authentication**, use the following pages/settings (dashboard
wording may vary):

1. **Sign In / Providers → Email**: enable email/password and **Confirm email**;
   set minimum password length to at least 12. Review provider rate limits,
   session lifetimes and any available leaked-password protection. Keep new
   signup off until step 9. Do not enable provider CAPTCHA yet: the current app
   does not implement its widget/token flow.
2. **URL Configuration**: Site URL is the same live HTTPS origin as `APP_URL`.
   In **Redirect URLs**, add the exact `https://YOUR-LIVE-HOST/auth/callback`
   with your host substituted. Signup and password reset both use this path;
   no extra recovery `next` marker is required. Keep localhost in testing only;
   do not allow arbitrary preview wildcards in production.
   [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls).
3. **Email → SMTP Settings**: configure your transactional sender/provider and
   test confirmation and password reset delivery. The default Supabase sender
   is not intended for public production use.
   [Supabase SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).
4. **Multi-Factor Authentication**: enable TOTP/authenticator enrollment. Enable
   MFA on your Supabase, Vercel, email and other owner accounts too, and retain
   their recovery codes securely.

Your new Gmail mailbox is suitable as a monitored support/privacy contact and
can be used for testing. It is separate from the SMTP sender configuration.
Before opening public signup, use a reliable production transactional sender,
preferably an address on a domain you control, with SPF/DKIM/DMARC configured.
Never use your normal Gmail password as a website environment variable.

You may leave the default email templates unchanged for same-browser testing.
Default PKCE links need the browser/profile that initiated the request. For links
that must work on another device, configure and test token-hash templates:

```text
Confirm signup: {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup
Password reset: {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery
```

Test the actual templates and SMTP settings you will deploy. Turn off email
provider link tracking if it rewrites/breaks these authentication links.

## 6. Apply the production database upgrade before deployment

Pause manual spot edits for a quiet maintenance window. The migration uses a
transaction and an exclusive spot-table lock, so reads may wait while it runs.

In **production Supabase → SQL Editor → New query**, first run this read-only
preflight and record the results:

```sql
select
  to_regclass('public.spots') as spots_table,
  to_regclass('public.profiles') as profiles_table,
  to_regclass('private.spots_before_accounts_20261205') as account_snapshot;

select count(*) as total_spots,
       count(*) filter (where status = 'published') as published_spots
from public.spots;

select policyname, roles, cmd, permissive, qual
from pg_policies
where schemaname = 'public' and tablename = 'spots';
```

For the original database, expect `spots_table=spots`, the other two entries
null, and the existing single SELECT policy **Published spots are publicly
readable**. If profiles/snapshot already exist or policies differ, stop and
inspect: this migration is not rerunnable. Do not delete tables or policies
to force it through.

Open **only**
[`supabase/migrations/20261205000000_accounts_and_access.sql`](../supabase/migrations/20261205000000_accounts_and_access.sql),
copy the whole file into a new owner SQL query and run it once after the backup.
Do not rerun `20261021000000_create_spots.sql`: that was for a new database.
Do not run the test-account seed or synthetic access tests in production.
Git merge/Vercel deployment does not apply this SQL for you.

It creates profiles, access rules, privileged account functions and an owner-only
spot snapshot. Existing spots remain public. It is designed to preserve IDs,
slugs, coordinates, text, ownership, ordering, status and timestamps. A policy
mismatch aborts rather than silently weakening access. On any error, stop;
use `ROLLBACK;` if the session is still in a failed transaction and investigate.

Immediately after success, before anyone edits spots, run:

```sql
select
  (select count(*) from private.spots_before_accounts_20261205) as before_count,
  (select count(*) from public.spots) as after_count;

select count(*) as changed_original_rows
from public.spots s
full join private.spots_before_accounts_20261205 b using (id)
where (to_jsonb(s) - array['visibility', 'required_tier'])
  is distinct from to_jsonb(b);

select count(*) as unexpectedly_nonpublic
from public.spots
where visibility <> 'public' or required_tier <> 1;
```

Expect equal counts, `changed_original_rows=0`, `unexpectedly_nonpublic=0`.
Use the live count you recorded, not a hardcoded test-fixture count. Check the
existing live map/list and known spot/guide links while the old app still runs.
The current main app's public column selection is compatible with this DB-first
upgrade. Stop the rollout if any comparison or public read fails.

## 7. Deploy with signup closed and provision your administrator

After steps 2–6 pass, merge/deploy the branch using the prepared Production
environment. Keep both signup switches off. This guide does not commit or merge
anything for you.

To bootstrap your account while signup is closed, use **production Supabase →
Authentication → Users → Add user / Create new user** with an email address you
control and a strong unique password. Dashboard-created users may be confirmed
administratively; only do this for your own verified mailbox. Do not insert
`auth.users` manually. This does not test email-confirmation delivery.

Copy the account's **production Auth UUID**. Inspect it in SQL Editor first,
then promote only that confirmed UUID:

```sql
select id, email, email_confirmed_at
from auth.users
where id = 'REPLACE_WITH_YOUR_PRODUCTION_AUTH_UUID'::uuid;

update public.profiles p
set role = 'admin', updated_at = now()
from auth.users u
where p.id = u.id
  and u.id = 'REPLACE_WITH_YOUR_PRODUCTION_AUTH_UUID'::uuid
  and u.email_confirmed_at is not null
returning p.id, p.role;
```

Confirm exactly your intended account is returned. Sign into the live website,
accept the account terms in `/account/settings`, then enroll and verify your
authenticator at `/auth/mfa`. Check `/admin` and `/admin/users`. Administrator
access requires both the database role and an MFA-verified session; password
alone must not unlock it. Keep a documented owner-assisted MFA recovery process.
Staging mock accounts are not production administrators.

## 8. Complete the release checks and privacy work

Run these locally on the final code, using the testing environment:

```text
npm run test:run
npm run lint
npx tsc --noEmit
npm run build
npm audit --omit=dev
```

These passed in this review (six existing lint warnings). Current PR CI only
runs unit tests, so a green PR alone is insufficient.

Complete the following in hosted staging with real Auth-created users, and
repeat a controlled live smoke test using accounts you own. Do not publish fake
public spots in production; test destructive cases on disposable staging data.

- Register, receive confirmation, confirm, sign in, refresh, sign out, change
  password, reset password, and reject expired/reused reset links. Test another
  device if your email setup promises that behavior.
- Verify anonymous reads, all three member tiers, owner-private and another
  user's private/pending data using the Data API as well as the UI. Ordinary
  users must not change roles, points, ownership or publication directly.
- Verify password-only admin access fails and completing TOTP unlocks it.
- Submit private/shared spots, test simultaneous duplicates and moderation;
  points only increase after approval and reverse when contributions are removed.
- Export/delete a disposable account; check private/unpublished records vanish,
  shared attribution/notes are removed, and old logged-out/deleted sessions cannot
  read protected data using an unexpired JWT. The live session checks must be
  verified against real Supabase, not only the local SQL fixtures.
- Reject analytics and inspect browser Network requests; optional analytics/ad
  scripts must not load. Check acceptance/withdrawal, and that no tokens, private
  coordinates or account URL parameters enter analytics or public caches.
- Confirm the original public spot count, map, country filtering and known
  links still work. Use a fresh browser with no signed-in session too.

**Known country-validation limit:** the website enforces the picker, but a
direct authenticated `submit_spot` RPC can still send arbitrary country text.
This does not bypass shared-spot approval. Until database enforcement is added,
check and correct the country through **Edit spot** before approving every shared
submission. Do not claim the picker alone protects database integrity.

**Privacy/legal gate:** the current [privacy text](../app/about/privacy/page.tsx)
is a draft; provider/retention wording needs an edit to that page, not a Supabase
setting. Before collecting
real accounts, publish the actual controller, email processor and service
providers; applicable locations/transfer safeguards; justified log, moderation,
account and backup retention periods; and how rights/deletion requests are
handled. Filling the contact email alone does not complete this work.
[ICO privacy-information requirements](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/).

Document processor contracts/transfer arrangements, lawful bases and legitimate
interests, rights-request handling and incident response. Assess DPIA, ICO fee,
children's-code and UK/EU audience obligations for your actual service. The 18+
checkbox is not age verification. Obtain appropriate review of privacy, account
terms and cliff-jumping/access/safety risks; neither the code nor a disclaimer
can eliminate statutory duties or liability.
[ICO fee assessment](https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/),
[children's-code scope](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/services-covered-by-this-code/).

## 9. Open registration only after the checks pass

Enable **Allow new users to sign up** in production Supabase. Set Vercel
Production `ACCOUNTS_SIGNUP_ENABLED=true` and redeploy. Immediately verify a real
registration/confirmation using your own disposable address, and watch app/Auth
errors, moderation and Redis/email quotas. If verification fails, close both
signup switches and investigate. Ordinary sign-in should continue independently.

Do not add CDN caching to personalized HTML/RSC responses, account APIs or Auth
callbacks. Advertising remains disabled; restoring it requires appropriate
consent handling and notice updates.

## 10. Recovery and maintenance

If the new app fails after deployment, restore the previous working Vercel
deployment and close both signup switches. Leave the additive database upgrade
in place while investigating. Do not drop profiles/Auth tables or replace live
spots with the snapshot: that can discard later accounts and contributions.
If data recovery is needed, restore to isolation first and plan a data-preserving
forward fix. Reapply recorded deletions before a recovered database goes live.
[ICO erasure and backups](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-erasure/).

Set a reminder to remove the temporary snapshot within **30 days of the actual
migration date**, after the rollout and independent backup are verified. Its
fixed name does not mean the migration ran on 5 December. Owner-only cleanup:

```sql
drop table private.spots_before_accounts_20261205;
```

This drops only the temporary snapshot. Account deletion works without it.
Configure or perform the chosen moderation/log retention cleanup; the migration
does not install a scheduler. Restrict backup access and enforce backup retention.
Monitor privacy mail, abuse and service quotas, and maintain dependency updates.

For an incident, contain it, preserve necessary evidence, assess affected people
and record the decision. Report a reportable breach to the ICO without undue
delay and within 72 hours of awareness; notify affected people where required.
[ICO incident guidance](https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/).

The ICO flags some guidance as under review following the Data (Use and Access)
Act. Recheck applicable rules during legal review. This guide supports a careful
rollout; it does not certify GDPR compliance or promise that nothing can break.
