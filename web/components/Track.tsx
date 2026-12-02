import { position } from "@/lib/budget";
import { rangeBar } from "@/lib/fedRange";

export interface PeerMark {
  geo: string;
  label: string;
  value: number | null;
  text: string;
  /** "bar" = dark line marker (default for EU), "bar-light" = lighter line marker, "dot" = round marker (default for countries) */
  style?: "bar" | "bar-light" | "dot";
}

function markClass(p: PeerMark): string {
  const style = p.style ?? (p.geo === "EU27_2020" ? "bar" : "dot");
  if (style === "bar") return "w-1 bg-ink";
  if (style === "bar-light") return "w-1 bg-muted/60";
  return "w-2 rounded-full border border-surface bg-peer";
}

/** Decorative bar + peer markers on a shared scale. Text equivalents are rendered by the caller. */
export function Track({ value, valueHigh, peers, domain, highlight = true }: { value: number | null; valueHigh?: number | null; peers: PeerMark[]; domain: [number, number]; highlight?: boolean }) {
  const zero = position(0, domain);
  const v = value === null ? null : position(value, domain);
  // range: lighter hatched segment from the lower bound (the solid bar) up to the upper bound
  const bar = value === null ? null : rangeBar(value, valueHigh, domain);
  return (
    <div className="relative h-6 rounded-sm bg-surface2" aria-hidden="true">
      {domain[0] < 0 && <div className="absolute inset-y-0 w-px bg-muted" style={{ left: `${zero}%` }} />}
      {v !== null && bar && (
        <div
          className={`absolute inset-y-1 rounded-sm ${highlight ? "bg-accent" : "bg-bar"}`}
          style={{ left: `${bar.solid.left}%`, width: `${bar.solid.width}%` }}
        />
      )}
      {bar?.light && (
        <div
          className={`absolute inset-y-1 rounded-sm opacity-45 ${highlight ? "bg-accent" : "bg-bar"}`}
          style={{
            left: `${bar.light.left}%`,
            width: `${bar.light.width}%`,
            backgroundImage: "repeating-linear-gradient(45deg, transparent 0 3px, var(--color-surface2, #fff) 3px 5px)",
          }}
        />
      )}
      {peers.map((p) =>
        p.value === null ? null : (
          <div
            key={p.geo}
            title={`${p.label}: ${p.text}`}
            className={`absolute top-0.5 bottom-0.5 -translate-x-1/2 ${markClass(p)}`}
            style={{ left: `${position(p.value, domain)}%` }}
          />
        ),
      )}
    </div>
  );
}

/** Bar made of consecutive segments (e.g. stays federal | passed on) from zero, with markers on the same scale. */
export function StackTrack({ segments, peers, domain }: { segments: { value: number; className: string }[]; peers: PeerMark[]; domain: [number, number] }) {
  const vals = segments.map((seg) => Math.max(seg.value, 0));
  const starts = vals.map((_, i) => vals.slice(0, i).reduce((x, y) => x + y, 0));
  return (
    <div className="relative h-6 rounded-sm bg-surface2" aria-hidden="true">
      {segments.map((seg, i) => {
        const left = position(starts[i] ?? 0, domain);
        const right = position((starts[i] ?? 0) + (vals[i] ?? 0), domain);
        return <div key={i} className={`absolute inset-y-1 ${seg.className}`} style={{ left: `${left}%`, width: `${Math.max(right - left, (vals[i] ?? 0) > 0 ? 0.3 : 0)}%` }} />;
      })}
      {peers.map((p) =>
        p.value === null ? null : (
          <div key={p.geo} title={`${p.label}: ${p.text}`} className={`absolute top-0.5 bottom-0.5 -translate-x-1/2 ${markClass(p)}`} style={{ left: `${position(p.value, domain)}%` }} />
        ),
      )}
    </div>
  );
}
