import { CF_BEACON_SRC, cfBeaconToken } from "@/lib/site";

/**
 * Cookieless Cloudflare Web Analytics. Renders nothing unless NEXT_PUBLIC_CF_BEACON_TOKEN is set.
 * `async` (not `defer`): React 19 treats async external scripts as hoisted, deduplicated resources,
 * so re-rendering the layout on a client-side locale switch doesn't trigger the dev warning
 * "Encountered a script tag while rendering React component".
 */
export function Analytics() {
  const token = cfBeaconToken();
  if (!token) return null;
  return <script async src={CF_BEACON_SRC} data-cf-beacon={JSON.stringify({ token })} />;
}
