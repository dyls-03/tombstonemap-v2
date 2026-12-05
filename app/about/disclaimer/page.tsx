import Link from "next/link";
import LegalDocument from "@/components/legal/LegalDocument";

export default function DisclaimerPage() {
  return <LegalDocument title="Safety information">
    <section><h2>Cliff jumping can cause serious injury or death</h2><p>Tombstone Map is a community location directory. Water depth, currents, tides, submerged obstacles, weather and access can change. Map coordinates, heights and descriptions may be inaccurate or outdated. A published or approved spot is not a safety assessment, recommendation to jump or proof of lawful access.</p></section>
    <section><h2>Assess conditions and respect access</h2><p>Do not rely on the map to decide whether to enter the water or jump. Seek appropriate local advice and assess conditions, permissions, your ability and rescue options. Never assume previous use means a location is safe. Respect landowners, closures, environmental restrictions and local law. If in doubt, do not jump.</p></section>
    <section><h2>Report problems</h2><p>Use the <Link href="/about/contact">contact page</Link> to report inaccurate information, unsafe listings, privacy concerns or unlawful content. Contact local emergency services for an immediate emergency.</p></section>
    <section><h2>Your legal rights</h2><p>Nothing on this page or in the <Link href="/about/terms">account terms</Link> excludes or limits liability that cannot lawfully be excluded, including death or personal injury caused by negligence, fraud, or applicable statutory rights.</p></section>
  </LegalDocument>;
}
