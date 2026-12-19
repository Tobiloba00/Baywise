import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist_Mono, Instrument_Sans } from "next/font/google";
import "./globals.css";

// Headings have character, the interface stays calm, and plates, order numbers and money line up in mono.
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--nf-display", axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--nf-ui" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--nf-plate" });

export const metadata: Metadata = {
  title: { default: "Baywise: shop management for auto repair", template: "%s | Baywise" },
  description: "Repair orders, approvals, invoices and scheduling for independent auto repair shops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} antialiased`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
