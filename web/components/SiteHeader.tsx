"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useI18n } from "./I18nProvider";
import { LOCALES } from "@/lib/format";
import { reviewMode } from "@/lib/review";

const NAV = [
  { href: "", key: "nav.home" },
  { href: "/budget", key: "nav.budget" },
  { href: "/federal", key: "nav.federal" },
  { href: "/proposals", key: "nav.proposals" },
  { href: "/methodology", key: "nav.methodology" },
];

/** Dark mode toggle; review mode only (production is always light). */
function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  // Layout effect (before paint): a client-side locale switch re-renders the root layout and React
  // resets the <html> attributes it manages, dropping the data-theme set by the inline no-flash
  // script (which only runs on full page loads). Same in dev on the Strict Mode remount.
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("ob-theme");
      if (saved === "dark" || saved === "light") document.documentElement.dataset.theme = saved;
    } catch {}
    const cur = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(cur === "dark" || (!cur && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light");
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ob-theme", next);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === "dark"}
      className="rounded border border-line px-2.5 py-1 text-sm hover:bg-surface2"
    >
      {theme === "dark" ? t("theme.light") : t("theme.dark")}
    </button>
  );
}

export function SiteHeader() {
  const { locale, t } = useI18n();
  const pathname = usePathname() ?? `/${locale}/`;
  const rest = pathname.replace(/^\/(nl|fr|en)(?=\/|$)/, "");
  const restWithSlash = rest === "" ? "/" : rest;
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link prefetch={false} href={`/${locale}/`} className="font-semibold text-ink no-underline">
          {t("site.name")}
        </Link>
        <nav aria-label={t("nav.label")} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {NAV.map((n) => {
            const full = `/${locale}${n.href}`;
            const active = n.href === "" ? rest === "" || rest === "/" : rest.startsWith(n.href);
            return (
              <Link
                prefetch={false}
                key={n.href}
                href={`${full}/`}
                aria-current={active ? "page" : undefined}
                className={active ? "font-semibold text-ink underline" : "text-muted hover:text-ink"}
              >
                {t(n.key)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <nav aria-label={t("nav.language")} className="flex gap-1">
            {LOCALES.map((l) => (
              <Link
                prefetch={false}
                key={l}
                href={`/${l}${restWithSlash}`}
                hrefLang={l}
                lang={l}
                aria-current={l === locale ? "true" : undefined}
                className={`rounded px-2 py-1 uppercase ${l === locale ? "bg-accent text-accentfg no-underline" : "text-muted hover:bg-surface2"}`}
              >
                {l}
              </Link>
            ))}
          </nav>
          {reviewMode() && <ThemeToggle />}
        </div>
      </div>
    </header>
  );
}
