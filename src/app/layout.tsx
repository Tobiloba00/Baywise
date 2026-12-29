import type { Metadata } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import { FieldErrors } from "@/components/field-errors";
import "./globals.css";

// A text serif at regular weight for titles and the big numbers, a clean sans for the interface, mono for plates and order numbers.
const display = Source_Serif_4({ subsets: ["latin"], variable: "--nf-display", axes: ["opsz"] });
const sans = Geist({ subsets: ["latin"], variable: "--nf-ui" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--nf-plate" });

export const metadata: Metadata = {
  title: { default: "Baywise: shop management for auto repair", template: "%s | Baywise" },
  description: "Repair orders, approvals, invoices and scheduling for independent auto repair shops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} antialiased`}>
      <body className="font-sans">{children}<FieldErrors /></body>
    </html>
  );
}
