import "server-only";

import { configuredAppOrigin, validEmail } from "./auth-validation";

export const LEGAL_VERSION = "2026-12-05";

export function legalContact() {
  const name = process.env.LEGAL_CONTROLLER_NAME?.trim();
  const email = process.env.LEGAL_CONTACT_EMAIL?.trim();
  return {
    name: name || null,
    email: email && validEmail(email) ? email : null,
    address: process.env.LEGAL_CONTACT_ADDRESS?.trim() || null,
  };
}

export function isRegistrationReady(): boolean {
  const contact = legalContact();
  return process.env.ACCOUNTS_SIGNUP_ENABLED === "true"
    && Boolean(configuredAppOrigin(process.env.APP_URL) && contact.name && contact.email);
}
