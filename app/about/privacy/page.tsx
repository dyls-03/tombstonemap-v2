import Link from "next/link";
import LegalDocument from "@/components/legal/LegalDocument";
import { legalContact } from "@/lib/legal";

export default function PrivacyPage() {
  const contact = legalContact();
  return <LegalDocument title="Privacy notice">
    <section><h2>Who is responsible</h2>
      {contact.name && contact.email ? <p>{contact.name} operates Tombstone Map and is responsible for its personal data. For privacy requests, email <a href={`mailto:${contact.email}`}>{contact.email}</a>. {contact.address}</p>
        : <p>Public account registration is not open. The operator must publish their identity and a privacy contact before opening registration.</p>}
    </section>
    <section><h2>Information we use and why</h2>
      <p>For accounts, we use your email address, password authentication records managed by Supabase, chosen display name, user number, acceptance of the current terms and confirmation that you are at least 18. We do not ask for your date of birth. We use your submissions, visibility settings, approved contribution points and tier to provide your account, map access and moderation. Providing these features is necessary to perform our agreement with you.</p>
      <p className="mt-3">We and our hosting providers also process technical records such as IP addresses, request times, authentication events and security logs to operate and protect the service. Our legitimate interests are preventing abuse, investigating incidents and maintaining a reliable service. Optional public-page analytics use your consent, which you can withdraw using “Privacy choices”. We do not use your acceptance of this notice as blanket consent to unrelated processing or marketing.</p>
    </section>
    <section><h2>Spot visibility and administrator access</h2>
      <p>Public spots can be viewed and copied by anyone. Member spots are visible to eligible signed-in members; their access changes as contribution tiers change. Public and member submissions require approval. Private spots are restricted to their owner and the administrator. Administrators can inspect all submissions for moderation, support and security. Private does not mean inaccessible to the operator.</p>
      <p className="mt-3">Do not include someone&apos;s name, contact details, home address or other identifying information in spot descriptions. Do not submit locations you lack permission to share. Restricted access cannot prevent an authorised viewer from copying information.</p>
    </section>
    <section><h2>Maps and location</h2>
      <p>The interactive map uses Mapbox, which receives network and map-view requests, including the area displayed. Choosing “Find my location” asks your browser for permission. The app uses that position in your browser to centre the map and does not save your live position to your account. Viewing map tiles around your position can disclose that area to Mapbox. Opening an external Maps link shares the selected spot with that provider. You can use the spot list without granting location permission.</p>
    </section>
    <section><h2>Cookies, local storage and analytics</h2>
      <p>Essential Supabase sign-in and recovery cookies maintain your account session. Sign out to remove this browser&apos;s session. A local-storage entry remembers your privacy preference for up to 180 days. These are separate from optional analytics.</p>
      <p className="mt-3">Vercel Web Analytics and Speed Insights load only after you allow analytics. We filter account, authentication, administration, submission and spot-detail URLs from analytics events and remove query strings and fragments. You can reject analytics and continue using the service. Changing your choice reloads the page to remove loaded optional scripts. Advertising scripts are disabled.</p>
      <p className="mt-3">The live viewer count uses a random page-session identifier in Redis for approximately 30 seconds, without linking it to an account.</p>
    </section>
    <section><h2>Service providers and international transfers</h2>
      <p>Supabase provides account authentication and database hosting; Vercel provides website hosting and, with permission, analytics; Upstash Redis provides short-lived security counters and recovery state; Mapbox provides mapping. Our configured email provider delivers transactional account emails. Providers may process technical records and data outside your country. Contact the operator for the applicable hosting regions, processors and transfer safeguards. We do not sell account information.</p>
    </section>
    <section><h2>Retention and deletion</h2>
      <p>Account and submission records are kept while needed to provide the service. In <Link href="/account/settings">account settings</Link> you can download your account data, change your display name or password, and request immediate account deletion by confirming your password. An administrator must transfer administration before deleting the last administrator account.</p>
      <p className="mt-3">Deletion removes the live account, profile, sessions, private spots and unpublished submissions. Published shared geographic contributions remain with account attribution and free-text notes removed. Spot names and geographic information may still identify a person; contact the operator to request removal of any remaining personal information. Copies made by other people cannot be recalled by this app.</p>
      <p className="mt-3">Deleted data may remain in restricted provider logs or backups until their retention period ends. Restored backups must have deletions reapplied before use. Temporary migration snapshots must be removed within 30 days of rollout. Security-counter records expire within 15 minutes and password-recovery grants within 10 minutes. The operator can explain the provider-specific retention periods and assess any legally required retention.</p>
    </section>
    <section><h2>Your rights and choices</h2>
      <p>Depending on applicable law, you can request access, correction, erasure, restriction or portability, object to processing based on legitimate interests, and withdraw consent for optional processing. Contact the operator for records beyond the self-service export, including relevant provider logs. We may need proportionate identity verification. We normally respond to rights requests within one month, subject to lawful exceptions or extensions.</p>
      <p className="mt-3">Tiers are calculated from approved contributions; they do not make decisions with legal or similarly significant effects. You can ask the operator to review a moderation or points decision. You may complain to the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">UK Information Commissioner&apos;s Office</a> or your local data protection authority. Account registration is for adults aged 18 and over. Contact us if you believe a child has registered.</p>
    </section>
    <section><h2>Changes</h2><p>Material changes will be explained when you next use the affected account features. New optional purposes will require a new choice where consent is needed. See the <Link href="/about/terms">account terms</Link> and <Link href="/about/disclaimer">safety information</Link>.</p></section>
  </LegalDocument>;
}
