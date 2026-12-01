/**
 * Plan <-> URL query string. Versioned so old shared links keep working.
 *   ?v=1&a=id:0,id2:1&s=id3&x=GF07:-500,D5:1200&p=i
 * a = added proposals (id:estimate index), s = scrapped, x = own assumptions (mio EUR),
 * p = phase-in ("i" = immediate; default linear).
 */
import { EMPTY_PLAN, type Plan } from "./types";

const ID = /^[a-z0-9-]+$/;
const KEY = /^(GF\d{2}|D[0-9A-Z_]+|P[0-9A-Z_]+)$/;

export function encodePlan(plan: Plan): string {
  const q = new URLSearchParams();
  q.set("v", "1");
  const a = Object.entries(plan.add).map(([id, i]) => `${id}:${i}`);
  if (a.length) q.set("a", a.join(","));
  if (plan.scrap.length) q.set("s", plan.scrap.join(","));
  const x = Object.entries(plan.assumptions)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}:${Math.round(v)}`);
  if (x.length) q.set("x", x.join(","));
  if (plan.phaseIn === "immediate") q.set("p", "i");
  return q.toString();
}

export function decodePlan(search: string): Plan {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (q.get("v") !== "1") return { ...EMPTY_PLAN, add: {}, scrap: [], assumptions: {} };
  const add: Record<string, number> = {};
  for (const part of (q.get("a") ?? "").split(",").filter(Boolean)) {
    const [id = "", i] = part.split(":");
    if (ID.test(id)) add[id] = Number.isInteger(Number(i)) && Number(i) >= 0 ? Number(i) : 0;
  }
  const scrap = (q.get("s") ?? "").split(",").filter((id) => ID.test(id));
  const assumptions: Record<string, number> = {};
  for (const part of (q.get("x") ?? "").split(",").filter(Boolean)) {
    const [k = "", v] = part.split(":");
    const n = Number(v);
    if (KEY.test(k) && Number.isFinite(n) && n !== 0) assumptions[k] = n;
  }
  return { add, scrap: [...new Set(scrap)], assumptions, phaseIn: q.get("p") === "i" ? "immediate" : "linear" };
}
