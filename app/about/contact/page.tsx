import LegalDocument from "@/components/legal/LegalDocument";
import { legalContact } from "@/lib/legal";

export default function ContactPage() {
  const contact = legalContact();
  return <LegalDocument title="Contact">
    {contact.name && contact.email ? <>
      <p>For account support, corrections, unsafe or unlawful content, privacy requests and moderation reviews, contact {contact.name} at <a href={`mailto:${contact.email}`}>{contact.email}</a>.</p>
      {contact.address && <p>{contact.address}</p>}
      <p>Include a spot link when reporting content. Do not email your password, authenticator codes or sensitive documents unless we have agreed a secure way to verify your request. For urgent danger, contact local emergency services.</p>
    </> : <p>Public account registration is not open. The operator&apos;s support and privacy contact will be published here before registration opens.</p>}
  </LegalDocument>;
}
