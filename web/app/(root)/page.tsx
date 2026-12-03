const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Root `/`: English is the default (#19). In production Amplify answers `/` with a 301 to `/en/`
 * (docs/DEPLOYMENT.md); this static page is only the fallback: an instant meta refresh, which
 * Google treats as a permanent redirect, plus a plain link. No JavaScript redirect.
 */
export default function Home() {
  return (
    <main>
      {/* React 19 hoists <meta> into <head>. */}
      <meta httpEquiv="refresh" content={`0; url=${base}/en/`} />
      <p>
        <a href={`${base}/en/`}>openbudget.be</a>
      </p>
    </main>
  );
}
