import { extent } from "@/lib/budget";
import { Track } from "./Track";

export function PeerList({ rows }: { rows: { geo: string; label: string; value: number | null; text: string; provisional?: boolean }[] }) {
  const sorted = [...rows].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const domain = extent(sorted.map((r) => r.value));
  return (
    <ul className="space-y-1">
      {sorted.map((r) => (
        <li key={r.geo} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
          <span className={r.geo === "BE" ? "font-semibold" : ""}>{r.label}</span>
          <Track value={r.value} peers={[]} domain={domain} highlight={r.geo === "BE"} />
          <span className="tnum text-right">
            {r.text}
            {r.provisional && (
              <abbr title="provisional" className="ml-0.5 text-[0.7em] font-semibold align-super no-underline">
                p
              </abbr>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
