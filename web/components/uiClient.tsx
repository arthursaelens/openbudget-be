"use client";
import type { ReactNode } from "react";
import type { SourceInfo } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { useI18n } from "./I18nProvider";

export function SourceNote({ sources, year, provisional, note }: { sources: (SourceInfo | undefined)[]; year?: string | null; provisional?: boolean; note?: ReactNode }) {
  const { t, locale } = useI18n();
  const list = sources.filter((s): s is SourceInfo => !!s);
  return (
    <p className="mt-2 text-xs text-muted">
      <span className="font-semibold">{t("source.label")}:</span>{" "}
      {list.length === 0 && "–"}
      {list.map((s, i) => (
        <span key={s.id}>
          {i > 0 && "; "}
          <a href={s.url} rel="noreferrer">
            {s.name}
          </a>
          {s.updated ? ` (${t("source.updated")} ${formatDate(s.updated, locale)})` : ""}
        </span>
      ))}
      {year ? <> · {t("source.year")}: {year}</> : null}
      {provisional ? <> · {t("source.provisional_note")}</> : null}
      {note ? <> · {note}</> : null}
    </p>
  );
}

export function Provisional() {
  const { t } = useI18n();
  return (
    <abbr title={t("source.provisional")} className="ml-0.5 cursor-help text-[0.7em] font-semibold align-super no-underline">
      p
    </abbr>
  );
}

export function TableToggle({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <details className="mt-3 rounded border border-line bg-surface px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">{t("chart.table")}</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
