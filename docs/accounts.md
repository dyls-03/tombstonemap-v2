# Accounts: setup and launch

This branch implements accounts but does not modify the hosted database, create
real users, or commit changes. Read [the database rollout](accounts-database.md)
for backup, migration, administrator provisioning and staging mock accounts.

## Configuration

Copy the names in `.env.example` into ignored `.env.local` and the appropriate
Vercel environment. Keep the existing Supabase publishable key and Mapbox token.
The application never needs a Supabase secret/service-role key.

- `APP_URL`: the exact application origin, HTTPS in production; localhost HTTP is
  allowed for development. No path, query string or wildcard. Email callbacks
  always use this configured origin instead of an incoming Host header.
- `LEGAL_CONTROLLER_NAME`, `LEGAL_CONTACT_EMAIL`, `LEGAL_CONTACT_ADDRESS`: the
  actual operator and working privacy/support contact. Publish the real identity;
  do not substitute a project name if that hides who is responsible.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: distributed account-action
  limits and single-use password recovery. Production auth actions fail closed
  on a missing/unavailable store. Password recovery requires Redis even locally.
- `REDIS_NAMESPACE`: use `tombstonemap:test` locally and in the protected preview
  to reuse one Redis database without sharing temporary viewer counts, login
  limits or recovery records with the live site. Existing deployments can leave
  it unset to retain their legacy keys; a future live namespace can be
  `tombstonemap:production`. Namespaces separate keys, not permissions or quotas:
  the Redis credential still has its existing database access, and usage is shared.
- `ACCOUNTS_SIGNUP_ENABLED`: leave `false` until the steps below are complete.
  `true` opens the application form only when the origin/name/email are valid.

The existing map keeps its public read path for unsigned visitors. Sessions are
request-specific, HttpOnly, SameSite=Lax and Secure in production. Pages and data
requests are not publicly cached. Do not add CDN caching to personalised HTML,
React Server Component responses, callbacks or account API routes.

## Supabase Auth and email

1. Use a separate staging Supabase project. One Redis database can serve staging
   and production using different `REDIS_NAMESPACE` values as described above.
   Set **Allow new
   users to sign up** off until ready. The application signup flag cannot prevent
   a caller from reaching Supabase Auth directly.
2. Enable email/password authentication and **Confirm email**. Without provider
   email confirmation, an account can be confirmed without proving email control;
   the app cannot substitute for this setting.
3. Set Site URL to `APP_URL` and allow only exact trusted callback URLs, including
   `APP_URL/auth/callback` and the password-recovery callback with its configured
   next marker. Avoid production-wide wildcard redirects. Add localhost only to
   the development/staging project. Preview URLs need their own deliberate setup.
4. Configure a production SMTP sender with a domain you control and verify SPF,
   DKIM and DMARC. Test confirmation and recovery delivery. The default Supabase
   email service is unsuitable as a general production delivery service.
5. The callback supports both the default confirmation/reset templates using
   PKCE `code` and optional custom token-hash templates. For initial tests, leave
   the templates unchanged and open the email link in the same browser/profile
   where the request started. Editing templates is not a prerequisite. Set up
   custom SMTP before customizing templates when the dashboard requires it.
   Optional token-hash links are:

   ```text
   Confirm signup: {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup
   Password reset: {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery
   ```

   Prefer these token-hash templates for email links that need to work on another
   device. PKCE exchange requires the originating browser's verifier cookie.
   Recovery is identified from the verified OTP type or SDK-validated persisted
   PKCE type, never a user-supplied redirect marker.
6. Set the provider password minimum to at least 12 characters, consider available
   leaked-password protection, review Auth session lifetimes and provider rate
   limits. The app allows 10 attempts per identifier/action per 15 minutes. Its
   counters are not an IP-wide bot defense. Review platform abuse controls and
   monitor spray attacks. Enabling provider CAPTCHA requires a compatible widget
   and captcha-token flow first; this branch does not implement one.
7. Enable TOTP MFA in Supabase. Administrator reads and writes require both a
   trusted database role and an AAL2 session. The first administrator signs in,
   is promoted by verified UUID using owner-run SQL, then reauthenticates and
   enrolls an authenticator at `/auth/mfa`. No secret key goes into the website.
   Keep Dashboard access behind MFA and document owner-assisted MFA recovery.

Reference: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client),
[password security](https://supabase.com/docs/guides/auth/password-security),
[rate limits](https://supabase.com/docs/guides/auth/rate-limits),
[TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp).

## Acceptance checks in staging

Run `npm run test:run`, `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
Run the rollback-only database checks from the database rollout guide. Use actual
Auth-created users and browsers to verify provider behavior as well:

1. Compare all existing spot UUIDs, slugs, coordinates, text, order and published
   count with the protected snapshot. Test the existing guide spot links and 404s.
2. Confirm unsigned visitors see only public published spots, including via the
   Data API directly. Test each member tier and another user's private/pending
   spots using direct API requests, not just hidden buttons.
3. Test registration, confirmation, wrong password, sign-out, refresh, recovery
   on another device, recovery replay and expired recovery links. Verify no
   sensitive data appears in URL analytics, logs, browser local storage or caches.
4. Test admin password-only access is denied, MFA is required, and direct RPCs
   cannot change roles, ownership, points or publication status as a member.
5. Submit private/shared spots, test simultaneous nearby duplicates, approval,
   rejection and point reversals. Check member coordinates do not appear in
   unsigned HTML or client payloads. Submission duplicate checks must only flag
   spots the submitter can already access; hidden duplicates are held pending
   for administrator review and are checked before publication.
6. Export and delete a disposable account after a fresh password confirmation.
   Check its private/unpublished spots and sessions disappear, published shared
   contributions lose attribution/notes, and deleted/revoked sessions cannot
   access protected data using an old unexpired JWT.
7. Reject analytics and inspect network traffic: no analytics or advertising
   scripts should load. Allow analytics, revoke it, and verify account/detail
   URLs and query parameters are excluded. Location permission should only be
   requested after pressing “Find my location”.

Only then enable provider signup, set `ACCOUNTS_SIGNUP_ENABLED=true`, and redeploy.
The protected SQL snapshot is created when the migration runs; it has not already
been created in the hosted project. A table copy is not a disaster-recovery backup.

## Privacy and operations before launch

The privacy/terms pages are implementation drafts, not a legal opinion or a
guarantee against lawsuits. Review them for the actual operator, countries
served, age/access policy, outdoor activity risks and commercial model with a
qualified adviser. In particular, publish actual processor regions, international
transfer safeguards, email provider and retention periods before collecting real
accounts. Complete a record of processing and legitimate-interests assessment;
assess whether a DPIA, children's-code work, ICO fee/registration, representative
or other obligations apply to this service. An 18+ checkbox is not age verification
and does not automatically take a child-accessible service outside those rules.

Advertising has been removed from automatic loading. Do not restore advertising
until there is an appropriate consent integration and the notices reflect the
actual ad vendors and purposes. The analytics preference defaults off; optional
analytics is independent of accepting account terms. Account, authentication,
admin, submission and spot-detail paths are filtered, and public event query
strings/fragments are removed. Mapbox remains an operational third party; inspect
its actual requests, terms and privacy settings before launch.

Maintain working support/privacy reporting. Handle rights requests beyond the
self-service export, residual personal information in retained geographic names,
provider logs/backups, and corrections to contribution tiers. Account deletion
does not guarantee that free-form geographic content is anonymous. Record
deletions so restore procedures reapply them, and inform relevant recipients
where required. Protect exports as personal data, with limited access and a
documented retention schedule. Remove the migration snapshot within 30 days and
set a justified moderation/security-log retention policy (90 days is a proposed
starting point, not an automated promise).

For a suspected incident: restrict affected access, preserve necessary evidence
without copying credentials, identify data/people affected and record the risk
assessment. Notify the ICO without undue delay and within 72 hours when required;
inform affected people without undue delay when there is a high risk. Keep a
record even if reporting is not required, rotate compromised credentials, and
verify the fix. A breach does not automatically mean a fine, but neither backups
nor disclaimers remove statutory duties or liability.

Primary guidance reviewed on 5 December 2026:
[privacy information](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/),
[erasure and backups](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-erasure/),
[breach reporting](https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/),
[cookies and similar technologies](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/).
The ICO notes that some guidance is under review after the Data (Use and Access)
Act; recheck the applicable guidance as part of legal review.
