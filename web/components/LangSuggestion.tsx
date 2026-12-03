"use client";
import { useSyncExternalStore } from "react";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const noop = () => () => {};
let cached: string[] | null = null;
function browserLangs(): string[] {
  cached ??= (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => l.slice(0, 2).toLowerCase());
  return cached;
}

/**
 * Suggests the visitor's browser language on the root chooser. Deliberately NOT a redirect:
 * Googlebot renders JS with an English locale, so an automatic redirect made it treat `/` and
 * `/en/` as duplicates (issue #19). Crawlers and no-JS users just see the chooser.
 */
export function LangSuggestion({ labels }: { labels: Record<string, string> }) {
  // Browser languages never change during a visit: no subscription, null on the server.
  const lang = useSyncExternalStore(
    noop,
    () => browserLangs().find((l) => l in labels) ?? null,
    () => null,
  );
  if (!lang) return null;
  return (
    <p lang={lang}>
      <a href={`${base}/${lang}/`} className="inline-block rounded-md border border-line bg-surface px-4 py-2 font-semibold">
        {labels[lang]} →
      </a>
    </p>
  );
}
