import { position } from "@/lib/budget";

export interface PeerMark {
  geo: string;
  label: string;
  value: number | null;
  text: string;
}

/** Decorative bar + peer markers on a shared scale. Text equivalents are rendered by the caller. */
export function Track({ value, peers, domain, highlight = true }: { value: number | null; peers: PeerMark[]; domain: [number, number]; highlight?: boolean }) {
  const zero = position(0, domain);
  const v = value === null ? null : position(value, domain);
  return (
    <div className="relative h-6 rounded-sm bg-surface2" aria-hidden="true">
      {domain[0] < 0 && <div className="absolute inset-y-0 w-px bg-muted" style={{ left: `${zero}%` }} />}
      {v !== null && (
        <div
          className={`absolute inset-y-1 rounded-sm ${highlight ? "bg-accent" : "bg-bar"}`}
          style={{ left: `${Math.min(zero, v)}%`, width: `${Math.max(Math.abs(v - zero), 0.4)}%` }}
        />
      )}
      {peers.map((p) =>
        p.value === null ? null : (
          <div
            key={p.geo}
            title={`${p.label}: ${p.text}`}
            className={`absolute top-0.5 bottom-0.5 -translate-x-1/2 ${p.geo === "EU27_2020" ? "w-1 bg-ink" : "w-2 rounded-full border border-surface bg-peer"}`}
            style={{ left: `${position(p.value, domain)}%` }}
          />
        ),
      )}
    </div>
  );
}
