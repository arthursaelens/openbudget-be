"use client";
import type { ReactNode } from "react";

/** Tab-style buttons shared by the Public finances explorer and the Federal budget page. */
export function ViewTabs<T extends string>({ label, value, options, onChange, onWarm }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; onWarm?: (v: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          type="button"
          onClick={() => onChange(o.value)}
          onPointerEnter={onWarm ? () => onWarm(o.value) : undefined}
          className={`rounded border px-4 py-2 text-sm font-semibold ${value === o.value ? "border-accent bg-accent text-accentfg" : "border-line bg-surface hover:bg-surface2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
