import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import "./globals.css";

const overpass = Overpass({ variable: "--font-floor", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Baywise: shop management for auto repair", template: "%s | Baywise" },
  description: "Repair orders, approvals, invoices and scheduling for independent auto repair shops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${overpass.variable} antialiased`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
