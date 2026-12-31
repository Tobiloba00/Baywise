import type { Metadata } from "next";
import { Big_Shoulders, Geist, Geist_Mono } from "next/font/google";
import { DialogDismiss } from "@/components/dialog-dismiss";
import { FieldErrors } from "@/components/field-errors";
import "./globals.css";

// Condensed signage type for titles and the big numbers, a clean sans for the interface, mono for plates and order numbers.
const display = Big_Shoulders({ subsets: ["latin"], variable: "--nf-display", weight: "variable" });
const sans = Geist({ subsets: ["latin"], variable: "--nf-ui" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--nf-plate" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://baywise.app"),
  title: { default: "Baywise: auto repair shop management software", template: "%s | Baywise" },
  description: "Repair orders, approvals, invoices and scheduling for independent auto repair shops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} antialiased`}>
      <body className="font-sans">{children}<FieldErrors /><DialogDismiss /></body>
    </html>
  );
}
