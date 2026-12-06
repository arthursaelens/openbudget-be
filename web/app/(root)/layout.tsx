import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { DEFAULT_LOCALE } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { rootMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  const t = serverT(DEFAULT_LOCALE);
  return rootMetadata(t("seo.root_title"), t("seo.root_desc"));
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE}>
      <body className="p-6">{children}</body>
    </html>
  );
}
