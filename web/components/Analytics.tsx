import { CF_BEACON_SRC, cfBeaconToken } from "@/lib/site";

/** Cookieless Cloudflare Web Analytics. Renders nothing unless NEXT_PUBLIC_CF_BEACON_TOKEN is set. */
export function Analytics() {
  const token = cfBeaconToken();
  if (!token) return null;
  return <script defer src={CF_BEACON_SRC} data-cf-beacon={JSON.stringify({ token })} />;
}
