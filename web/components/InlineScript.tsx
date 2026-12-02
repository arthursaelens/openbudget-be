"use client";

/**
 * Inline script that runs once, during HTML parsing of a full page load (e.g. the no-flash theme
 * script). React never executes scripts it renders on the client and warns about them in dev
 * ("Encountered a script tag while rendering React component"), e.g. when a soft navigation to
 * another locale re-renders the root layout. Pattern from the Next 16 guide "Preventing flash
 * before hydration": type text/javascript in the server HTML, text/plain on the client (inert, no
 * warning); suppressHydrationWarning covers the type mismatch during hydration.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
