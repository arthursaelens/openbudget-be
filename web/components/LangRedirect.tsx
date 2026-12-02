"use client";
import { useEffect } from "react";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function LangRedirect() {
  useEffect(() => {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    const found = langs.map((l) => l.slice(0, 2).toLowerCase()).find((l) => ["nl", "fr", "de", "en"].includes(l));
    window.location.replace(`${base}/${found ?? "nl"}/`);
  }, []);
  return null;
}
