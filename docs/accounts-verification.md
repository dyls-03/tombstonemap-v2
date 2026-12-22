# Account implementation verification

## Production-readiness review — 6 December 2026

The current branch passes 117 tests in 12 files, TypeScript checking and a
production build with Next.js 16.5.0. ESLint reports no errors and the six existing
LogoLoop warnings. `npm audit --omit=dev` reports zero known vulnerabilities in
the production dependency tree at the time of this review.

Read-only review found no concrete account privilege-escalation or private-spot
access bypass in the inspected implementation. This is not a penetration test,
a guarantee of security, or legal certification. The latest country autofill
workaround has not been confirmed against a Chrome profile with saved addresses.

No production database, provider settings or accounts were changed. A verified
external backup restore, production-shaped migration rehearsal, hosted Auth/RLS
checks and completed privacy disclosures remain release gates. In particular,
the privacy notice still needs actual email provider, transfer and retention
details. Country validation in the website can be bypassed by calling the
submission RPC directly; administrators must correct noncanonical countries
before approving shared submissions until database validation is added.

Use [the single production launch guide](accounts.md) in order. Do not merge into
an automatically deployed main branch before preparing production.

## Earlier implementation verification — 5 December 2026

Repository changes only: no commits, hosted database changes or real accounts
were created. Registration is disabled unless deliberately configured. See
[setup](accounts.md) and [database rollout](accounts-database.md) for activation.

## Results

- `npm run test:run`: 99 tests passed in 10 files. Coverage includes auth action
  guards, trusted redirects, legal launch settings, password recovery/replay,
  MFA checks, spot validation, privileged field injection and scoped spot reads.
- `npx tsc --noEmit` and the production build passed with Next.js 16.5.0.
- ESLint reports no errors; the six pre-existing LogoLoop warnings remain.
- The compatible dependency updates reported zero known npm vulnerabilities.
  The unused shadcn CLI is now a development dependency. This is an advisory
  report for the installed dependency tree, not proof of application security.
- The SQL migration was executed in temporary local PostgreSQL via PGlite with
  stubbed Supabase Auth tables and JWT functions. All 439 original JSON fixture
  rows were loaded first. A two-way JSONB comparison against the migration
  snapshot found no changes to any original field, including generated UUIDs,
  slugs, coordinates, arrays, text, ordering, status and timestamps.
- The SQL suite passed anonymous/member/private visibility, profile isolation,
  all tiers, metadata privilege escalation, administrator MFA and CRUD,
  private-to-shared denial, hidden duplicate handling, approval/point reversal,
  consent renewal, session revocation, export and account deletion. A separate
  unexpected permissive-policy probe correctly aborted migration before creating
  the snapshot.
- Chrome production-build checks passed 22/22 on desktop and a 390-pixel mobile
  viewport, with no uncaught exceptions. They covered sign-in links, forms,
  protected route redirects, disabled signup, analytics rejection/acceptance,
  persistence, withdrawal, and the absence of advertising requests.
- Read-only HTTP checks against the existing configured database rendered 441
  public spot links. All four hardcoded guide spot destinations returned 200;
  a missing spot returned 404. Account/admin/submission routes redirected unsigned
  visitors, account export returned 401, and responses carried no-store and
  security headers. No database write probes were sent to the hosted project.

## Limits

Local SQL tests do not validate the hosted project's actual schema, policies,
Auth JWT/session behavior, email delivery, MFA configuration or provider settings.
Run the supplied rollback SQL and real account lifecycle checks in staging before
production. The dated backup table is created only when the migration is applied;
it is not an existing hosted backup and does not replace an external export.

The administrator and three mock member accounts still require explicit
provisioning. Suspension, administrator-role changes and MFA recovery remain
owner operations in the secured Supabase Dashboard. The legal text needs review
against the actual operator, processors, regions and retention practices; this
work does not certify GDPR compliance or eliminate liability.
