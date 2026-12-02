/**
 * Every data source the site uses, for the list on the methodology page. Built from the generated
 * data itself (any object with an http(s) `url`), so a new dataset or document shows up without
 * editing this list. Server-only (reads files).
 */
import fs from "node:fs";
import path from "node:path";
import { dataLocation, getHomeCounter, getMeta, getPopulation, getProposalsData, type SourceInfo } from "./data";

export interface SourceDoc {
  title: string;
  url: string;
}
export interface SourceEntry {
  name: string;
  url?: string;
  licence?: string;
  docs: SourceDoc[];
}
export type SourceGroupId = "federal" | "governments" | "home" | "proposals";
export interface SourceGroups {
  /** Statistical datasets with update date and licence (Eurostat, NBB). */
  datasets: SourceInfo[];
  groups: { id: SourceGroupId; entries: SourceEntry[] }[];
}

/** Publishers recognised by host, so documents from one institution are listed together. */
const HOSTS: { test: RegExp; name: string; url: string; licence?: string }[] = [
  { test: /(^|\.)bosa\.belgium\.be$/, name: "FOD BOSA / SPF BOSA", url: "https://bosa.belgium.be" },
  { test: /(^|\.)(dekamer|lachambre)\.be$/, name: "Kamer van volksvertegenwoordigers / Chambre des représentants", url: "https://www.dekamer.be" },
  { test: /(^|\.)finance\.belgium\.be$/, name: "FOD Financiën / SPF Finances", url: "https://finance.belgium.be", licence: "CC0" },
  { test: /(^|\.)wikipedia\.org$/, name: "Wikipedia", url: "https://www.wikipedia.org", licence: "CC BY-SA 4.0" },
];

interface Found {
  url: string;
  title: string;
  publisher?: string;
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

/** All objects with an http(s) `url` in a JSON value, with the best available title. */
export function collectUrls(value: unknown, out: Found[] = []): Found[] {
  if (Array.isArray(value)) {
    for (const v of value) collectUrls(v, out);
  } else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const url = str(o.url);
    if (url && /^https?:\/\//.test(url)) {
      const doc = str(o.document) ?? str(o.doc);
      const title = str(o.title) ?? str(o.name) ?? str(o.file) ?? url;
      out.push({ url, title: doc && !title.includes(doc.replace(/^DOC\s*/, "")) ? `${doc}: ${title}` : title, publisher: str(o.publisher) });
    }
    for (const [k, v] of Object.entries(o)) if (k !== "url") collectUrls(v, out);
  }
  return out;
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Group found documents by publisher (the `publisher` field, else a known host, else the host name). */
export function groupByPublisher(found: Found[]): SourceEntry[] {
  const map = new Map<string, SourceEntry>();
  for (const f of found) {
    const h = host(f.url);
    const byHost = HOSTS.find((k) => k.test.test(h));
    const name = f.publisher ?? byHost?.name ?? h;
    const known = HOSTS.find((k) => k.name === name);
    let e = map.get(name);
    if (!e) {
      e = { name, url: known?.url, licence: known?.licence, docs: [] };
      map.set(name, e);
    }
    if (!e.docs.some((d) => d.url === f.url)) e.docs.push({ title: f.title, url: f.url });
  }
  const entries = [...map.values()];
  for (const e of entries) e.docs.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  return entries.sort((a, b) => b.docs.length - a.docs.length || a.name.localeCompare(b.name));
}

function readDir(rel: string, exclude: RegExp = /^$/): unknown[] {
  const dir = path.join(dataLocation().dir, rel);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !exclude.test(f))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as unknown);
}

function readFile(rel: string): unknown {
  const file = path.join(dataLocation().dir, rel);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as unknown) : null;
}

export function getAllSources(): SourceGroups {
  const datasets = [...getMeta().sources];
  const pop = getPopulation().source;
  if (pop && !datasets.some((s) => s.id === pop.id)) datasets.push(pop);

  const proposals = getProposalsData().proposals.flatMap((p) => p.sources ?? []);
  const groups: SourceGroups["groups"] = [
    { id: "federal", entries: groupByPublisher(collectUrls(readDir("federal"))) },
    { id: "governments", entries: groupByPublisher(collectUrls(readFile("governments.json"))) },
    { id: "home", entries: groupByPublisher(collectUrls(getHomeCounter()?.sources ?? null)) },
    { id: "proposals", entries: groupByPublisher(collectUrls(proposals)) },
  ];
  return { datasets, groups: groups.filter((g) => g.entries.length > 0) };
}
