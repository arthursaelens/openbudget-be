import type { Locale } from "./data";
import nl from "../messages/nl.json";
import fr from "../messages/fr.json";
import de from "../messages/de.json";
import en from "../messages/en.json";

export type Messages = typeof en;
const dictionaries: Record<Locale, Messages> = { nl, fr, de, en } as Record<Locale, Messages>;

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}

export type TFunction = (key: string, vars?: Record<string, string | number>) => string;

export function createT(messages: Messages): TFunction {
  return (key, vars) => {
    let cur: unknown = messages;
    for (const part of key.split(".")) {
      if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
        cur = (cur as Record<string, unknown>)[part];
      } else {
        return key;
      }
    }
    if (typeof cur !== "string") return key;
    return vars ? cur.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : cur;
  };
}

export function serverT(locale: Locale): TFunction {
  return createT(getMessages(locale));
}

export function flattenKeys(obj: unknown, prefix = ""): string[] {
  if (typeof obj !== "object" || obj === null) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flattenKeys(v, prefix ? `${prefix}.${k}` : k),
  );
}
