/**
 * Operator details, filled in ONE place. Used by the privacy page, colophon and footer.
 */
export const SITE_CONFIG = {
  /** Legal names of the (joint) data controllers. */
  CONTROLLER_NAMES: ["Arthur Saelens", "Robbert Slaus"],
  /** Privacy / general contact address. Also used in public/.well-known/security.txt (keep in sync by hand). */
  CONTACT_EMAIL: "arthurlsaelens@gmail.com",
  /** AWS region configured for the Amplify app, e.g. "eu-west-1 (Ireland)". */
  HOSTING_REGION: "eu-north-1 (Stockholm)",
  /** Date of the last substantive change to the privacy text (ISO). */
  PRIVACY_UPDATED: "2026-12-02",
  REPO_URL: "https://github.com/arthursaelens/openbudget-be",
  /** Public Google Form for reporting errors on the site. Empty string hides the footer link. */
  FEEDBACK_FORM_URL:
    "https://docs.google.com/forms/d/e/1FAIpQLSehqorh-y1YCx_X7Nt1cety0g8ME-Q9gcSoM---2ykoCRVAuQ/viewform",
} as const;

/**
 * Cloudflare Web Analytics (cookieless). Off unless NEXT_PUBLIC_CF_BEACON_TOKEN is set at build time.
 * DNS for openbudget.be is "DNS only" at Cloudflare, so the beacon must be added manually (no auto-injection).
 */
export const CF_BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

export function cfBeaconToken(): string | null {
  return process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim() || null;
}
