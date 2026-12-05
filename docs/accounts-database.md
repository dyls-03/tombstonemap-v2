# Accounts database rollout

The existing database has not been modified by these repository changes. The app's
publishable key cannot apply migrations or create administrator/test accounts.
An owner must perform the steps below in Supabase. No secret key is required by
the application itself.

Local verification on 5 December 2026 executed both migrations in an isolated
PostgreSQL WASM instance with a minimal Auth-schema fixture, loaded all 439 source
locations, and found no changes to any original spot field after the new
migration. The rollback-only SQL suite passed, including RLS/tier isolation,
administrator MFA and CRUD, hidden-duplicate handling, points, consent renewal,
export and account erasure. This validates SQL behavior, not hosted Supabase
configuration, real email delivery or live Auth sessions; staging checks remain
required.

## Back up and apply

1. Export the database using the Supabase Dashboard/CLI and keep the encrypted
   export separately from the project. Verify that it can be restored to staging.
   Back up any Storage objects separately. A table copy in the same database does
   not protect against project loss or a privileged attacker.
2. Restore/export staging, reconcile the already-applied initial migration with
   migration history if using the CLI, and apply only
   `supabase/migrations/20261205000000_accounts_and_access.sql`. Do not run the
   initial create-spots migration again on the existing database.
3. The new migration runs in one transaction and takes an exclusive spot-table
   lock. Schedule a quiet window for production. It aborts before changing data
   unless the existing spot policies match the expected single public SELECT
   policy; review unexpected policies with the owner instead of deleting them
   blindly. It then makes an owner-only
   copy in `private.spots_before_accounts_20261205`; it adds account/access
   columns and preserves all existing spot UUIDs, slugs, coordinates, status and
   ordering. All existing spots keep public visibility.
4. Run `supabase/tests/accounts-access.sql` in **staging** as postgres. All
   synthetic users, sessions and spots are enclosed in a rolled-back transaction.
   An assertion error requires `ROLLBACK` before another attempt. These tests
   exercise RLS, anonymous reads, own data, all tiers, metadata escalation,
   administrator MFA, duplicate detection, point reversal and session revocation.
5. Compare spot count and field values against the snapshot, verify real sign-in
   and password recovery, then apply the migration in production. Keep signup
   disabled until the app's configuration and legal notice are ready.

The snapshot is a short-lived rollback aid. Delete it within 30 days after a
verified rollout; it contains the entire original spot row, including any
historical attribution/free text. If applied on 5 December 2026, the deadline is
4 January 2027. Use a real retention policy for external backups, too, and record
deletions so an old backup cannot silently resurrect erased accounts.

```sql
-- Owner only, AFTER checking a separately stored backup and successful rollout.
-- This drops only the dated temporary snapshot, never the live spots table.
drop table private.spots_before_accounts_20261205;
```

Account deletion checks whether the snapshot still exists before purging any
old attribution; dropping it after verification does not break deletion.

## Provision your administrator

Create your real account using the application, confirm its email, and copy its
UUID from **Authentication → Users**. In the SQL Editor, inspect that exact
account and then promote it using its UUID. Never promote by display name or
accept an admin role from registration metadata.

```sql
select id, email, email_confirmed_at from auth.users
where id = 'REPLACE_WITH_YOUR_VERIFIED_AUTH_USER_UUID'::uuid;

update public.profiles set role = 'admin', updated_at = now()
where id = 'REPLACE_WITH_YOUR_VERIFIED_AUTH_USER_UUID'::uuid;
```

Enroll an authenticator in the app and complete its challenge. The database
requires an `aal2` session as well as the trusted profile role for all
administrator reads and moderation. A member cannot assign their role, points,
tier, ownership, submission status or moderation result. Keep a second trusted
administrator or an owner-run MFA recovery procedure; the last administrator
cannot delete their account until another administrator is assigned. Do not
share administrator credentials.

## Staging mock accounts

`node scripts/seed-test-accounts.mjs` creates three verified **member** accounts
at tiers 1, 2 and 3. Run it only in local/staging environments, after migration.
Set these server environment variables (or put them in ignored `.env.local`):

```dotenv
SUPABASE_URL=https://YOUR_STAGING_REF.supabase.co
SUPABASE_SECRET_KEY=sb_secret_STAGING_ONLY
SUPABASE_TEST_PROJECT_REF=YOUR_STAGING_REF
SUPABASE_PRODUCTION_PROJECT_REF=YOUR_DIFFERENT_PRODUCTION_REF
ALLOW_TEST_ACCOUNT_SEED=I_UNDERSTAND_THIS_IS_NOT_PRODUCTION
```

The script requires an explicit staging-project match and refuses the supplied
production project. Its guard cannot discover whether a project is production;
the owner must supply the correct references. It generates strong random
passwords and writes them to `.env.mock-accounts.json`, covered by the existing
`.env*` ignore rule. It never prints passwords and refuses to overwrite an
existing credential file. Secure/delete the file and remove the mock users in
Supabase Auth after testing. Never upload its secret key to a browser or share
it with ordinary users. Demo point totals reset to approved contribution totals
after a demo account's first spot change; this is intentional and avoids fake
public spots. To test administrator behavior, use a staging account, promote it
with the UUID procedure, and enroll MFA; mock accounts never receive admin rights.

## Access and contribution rules

- Public published spots are visible to everyone. Anonymous callers cannot read
  author UUIDs or the backup/profiles tables.
- A private spot appears immediately to its owner and an MFA-verified
  administrator. Private spots award no points and can duplicate any location.
  Administrator edits cannot change a private spot to shared visibility.
- Public/member submissions are pending until an MFA-verified administrator
  approves them. Members can inspect their own pending/rejected submissions.
  Members see published member spots at or below their current tier.
- Tier 1 starts at 0 points, tier 2 at 50 and tier 3 at 150. Published public
  contributions award 10 points; published member contributions award 5.
  Archiving/deleting a contribution reverses its points. Tiers are generated in
  the database and cannot be submitted by the client.
- Shared submissions within 75 metres of another already-visible shared spot
  are blocked. A duplicate of a hidden higher-tier/pending spot is accepted as
  pending, so submission success/failure cannot reveal hidden coordinates; it
  awards no points and cannot be published. Approval and administrator edits
  check every pending/published shared spot. Submission and approval use the
  same transaction-level advisory lock. Hidden spot names, coordinates and
  member identities are not included in duplicate errors. An
  owner may review false positives manually; the radius intentionally favors
  avoiding duplicate submissions over distinct neighboring jump positions.
- An account can create at most 20 spots per hour and own at most 500 spots.
  This database check complements Auth/provider rate limits; enable provider
  leaked-password protection and monitor abuse in production. Integrate a
  supported CAPTCHA widget/token flow before enabling provider CAPTCHA; simply
  switching it on would break the current Auth forms.

Existing imported neighboring spots are preserved; the migration does not merge
or delete them. All app writes use narrow, permission-checked RPCs. Direct table
INSERT/UPDATE/DELETE are revoked from anonymous/authenticated roles. Trusted
service keys and project owners remain privileged and must be protected.

MFA administrators can edit every spot's display/geographic fields, change the
visibility/tier of shared spots, and permanently delete spots. Editing preserves
the permanent UUID, public slug, owner and moderation status; moving a shared
spot reruns the full duplicate check. Points are recalculated after edits and
deletions. Permanent deletion also purges the row from the dated snapshot when
it exists. Audit entries retain only action/actor/time and the live spot reference
(which becomes null on deletion), never the deleted row payload. Provider and
external backups still follow their own retention periods.

Existing Auth users receive member profiles without assumed agreement. They can
sign in/export/delete and explicitly accept the current terms/privacy/18+ account
restriction in settings before member-tier access or submission is enabled.
This acknowledgement grants no administrator role, points or higher tier.

## Export, deletion, and retained records

The account export RPC returns only the caller's profile, Auth identity fields,
submissions and administrator action metadata; it never exports password hashes,
tokens, other users, or the whole database. Operational security/access logs
held by providers are outside this export and need a controller-managed access
request process.

Deletion requires a new password sign-in within five minutes, verified against
both the Auth session's creation time and the token's password AMR event.
Refreshing an old access token does not satisfy this check. Administrator
deletion additionally requires MFA. It removes the Auth user/profile/sessions,
private and unpublished spots, the user's moderation records and any author
rows in the short-lived snapshot. Published shared geographic contributions
remain with `created_by = null` and notes/access notes removed. Slugs and names,
country/region and geographic facts remain. Names/locations can themselves
identify someone: do not describe this as guaranteed anonymisation, and handle
requests for removal of residual personal data manually before declaring a
request complete. Saved maps/files or information copied by third parties
cannot be recalled by the application.

The live session lookup stops deleted/signed-out sessions from reading protected
tables even while their signed access token has not expired. Existing public
data remains public. External backups, provider logs, email delivery and any
independent file exports require separate documented retention and erasure
handling; account deletion is not a claim of universal instant erasure.

## Ongoing operations and limits

Review project/Dashboard access, SMTP, redirects, RLS and Auth configuration before
launch, and repeat the staging integration checks after changes. Monitor rejected
login/submission attempts without logging passwords or session tokens. Review
moderation records and erase them within a defined short retention period (the
recommended starting point is 90 days); no automatic scheduler is configured by
this migration. Preserve records longer only with a documented necessity/legal
basis. Moderation reasons must avoid copying account/private information.

For rollback after a committed migration, restore a verified external backup to
staging and plan a data-preserving forward fix. Blindly restoring the original
spot snapshot would discard later contributions, and dropping Auth/profile
tables would erase real accounts. Do not run a destructive rollback on live
data. Database policies, audit tests and documentation reduce risk; they do not
certify security or legal compliance.
