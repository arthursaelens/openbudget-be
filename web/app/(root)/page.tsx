import { DEFAULT_LOCALE } from "@/lib/format";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Root `/`: Dutch is the default (#94). In production Amplify answers `/` with a 301 to `/nl/`
 * (docs/DEPLOYMENT.md); this static page is only the fallback: an instant meta refresh, which
 * Google treats as a permanent redirect, plus a plain link. No JavaScript redirect.
 */
export default function Home() {
  return (
    <main>
      {/* React 19 hoists <meta> into <head>. */}
      <meta httpEquiv="refresh" content={`0; url=${base}/${DEFAULT_LOCALE}/`} />
      <p>
        <a href={`${base}/${DEFAULT_LOCALE}/`}>openbudget.be</a>
      </p>
    </main>
  );
}
