import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import { serverT } from "@/lib/i18n";
import { rootMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  const t = serverT("en");
  return rootMetadata(t("seo.root_title"), t("seo.root_desc"));
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="p-6">{children}</body>
    </html>
  );
}
