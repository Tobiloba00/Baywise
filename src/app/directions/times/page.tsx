import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import { TimesBoard } from "./board";

const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--font-times" });

export const metadata: Metadata = { title: "Direction: Promise sheet", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className={franklin.variable}>
      <TimesBoard />
    </div>
  );
}
