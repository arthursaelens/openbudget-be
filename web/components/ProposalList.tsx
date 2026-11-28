"use client";
import { useMemo, useState } from "react";
import type { LabelGroup } from "@/lib/data";
import { label } from "@/lib/budget";
import { LEVELS, STATUSES, type ProposalItem } from "@/lib/proposals";
import { useI18n } from "./I18nProvider";
import { ProposalCard } from "./ProposalCard";
import { SelectField } from "./ui";

export function ProposalList({ items, actors, cofogLabels, cofogCodes }: { items: ProposalItem[]; actors: { id: string; name: string }[]; cofogLabels: LabelGroup; cofogCodes: string[] }) {
  const { t, locale } = useI18n();
  const [actor, setActor] = useState("");
  const [domain, setDomain] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [indep, setIndep] = useState("");

  const filtered = useMemo(
    () =>
      items.filter(
        (p) =>
          (!actor || p.actors.some((a) => a.id === actor)) &&
          (!domain || p.cofog.some((c) => c.startsWith(domain))) &&
          (!level || p.level === level) &&
          (!status || p.status === status) &&
          (!indep || (indep === "yes" ? p.hasIndependent : !p.hasIndependent)),
      ),
    [items, actor, domain, level, status, indep],
  );
  const all = { value: "", label: t("filters.all") };
  const reset = () => {
    setActor("");
    setDomain("");
    setLevel("");
    setStatus("");
    setIndep("");
  };

  return (
    <div className="space-y-4">
      <form className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => e.preventDefault()} aria-label={t("filters.label")}>
        <SelectField label={t("filters.actor")} value={actor} onChange={setActor} options={[all, ...actors.map((a) => ({ value: a.id, label: a.name }))]} />
        <SelectField label={t("filters.domain")} value={domain} onChange={setDomain} options={[all, ...cofogCodes.map((c) => ({ value: c, label: label(cofogLabels, c, locale) }))]} />
        <SelectField label={t("filters.level")} value={level} onChange={setLevel} options={[all, ...LEVELS.map((l) => ({ value: l, label: t(`level.${l}`) }))]} />
        <SelectField label={t("filters.status")} value={status} onChange={setStatus} options={[all, ...STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))]} />
        <SelectField
          label={t("filters.independent")}
          value={indep}
          onChange={setIndep}
          options={[all, { value: "yes", label: t("filters.independent_yes") }, { value: "no", label: t("filters.independent_no") }]}
        />
      </form>
      <div className="flex items-center justify-between text-sm">
        <p role="status" aria-live="polite">{t("proposals.count", { n: filtered.length, total: items.length })}</p>
        <button type="button" onClick={reset} className="rounded border border-line px-3 py-1 hover:bg-surface2">{t("filters.reset")}</button>
      </div>
      {filtered.length === 0 ? (
        <p className="rounded border border-line bg-surface p-4 text-sm text-muted">{items.length === 0 ? t("proposals.none_yet") : t("proposals.empty")}</p>
      ) : (
        <ul className="grid gap-3">
          {filtered.map((p) => (
            <li key={p.id}>
              <ProposalCard p={p} heading="h2" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
