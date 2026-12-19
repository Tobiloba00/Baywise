import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Baywise: shop management for auto repair", template: "%s | Baywise" },
  description: "Repair orders, approvals, invoices and scheduling for independent auto repair shops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased">
      <body className="font-sans">{children}</body>
    </html>
  );
}
