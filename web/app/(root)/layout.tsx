import type { ReactNode } from "react";
import "../globals.css";

export const metadata = { title: "openbudget-be" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nl">
      <body className="p-6">{children}</body>
    </html>
  );
}
