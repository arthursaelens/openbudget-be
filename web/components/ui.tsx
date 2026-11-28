"use client";
import type { ReactNode } from "react";
import type { SourceInfo } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { contrastText } from "@/lib/budget";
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

export function Callout({ children, tone = "warn", title }: { children: ReactNode; tone?: "warn" | "info"; title?: string }) {
  const cls = tone === "warn" ? "border-warnline bg-warnbg text-warnink" : "border-line bg-surface2 text-ink";
  return (
    <div role="note" className={`rounded border-l-4 px-4 py-3 text-sm ${cls}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function Badge({ children, tone = "neutral", title }: { children: ReactNode; tone?: "neutral" | "ok" | "warn"; title?: string }) {
  const cls = tone === "ok" ? "bg-okbg text-okink border-okink/40" : tone === "warn" ? "bg-warnbg text-warnink border-warnline" : "bg-surface2 text-ink border-line";
  return (
    <span title={title} className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {children}
    </span>
  );
}

/** Party colours are only used here. */
export function ActorBadge({ name, color, href }: { name: string; color?: string; href?: string }) {
  const style = color ? { backgroundColor: color, color: contrastText(color), borderColor: color } : undefined;
  const cls = "inline-block rounded border px-2 py-0.5 text-xs font-semibold no-underline " + (color ? "" : "bg-surface2 text-ink border-line");
  return href ? (
    <a href={href} style={style} className={cls}>
      {name}
    </a>
  ) : (
    <span style={style} className={cls}>
      {name}
    </span>
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[20rem] border-collapse text-sm tnum">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className={`border-b border-line px-2 py-1 font-semibold ${i === 0 ? "text-left" : "text-right"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="odd:bg-surface2/50">
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="px-2 py-1 text-left font-normal">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="px-2 py-1 text-right">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

export function Segmented<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{label}</legend>
      <div className="inline-flex flex-wrap rounded border border-line bg-surface">
        {options.map((o) => (
          <label key={o.value} className={`cursor-pointer px-3 py-1.5 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${o.value === value ? "bg-accent text-accentfg" : "hover:bg-surface2"} ${disabled ? "opacity-50" : ""}`}>
            <input type="radio" className="sr-only" name={label} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SelectField({ label, value, options, onChange, disabled }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="w-full max-w-full rounded border border-line bg-surface px-2 py-1.5 text-ink disabled:opacity-50">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
