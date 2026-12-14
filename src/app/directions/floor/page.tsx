import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import { FloorBoard } from "./board";

const overpass = Overpass({ subsets: ["latin"], variable: "--font-floor" });

export const metadata: Metadata = { title: "Direction: Painted floor", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className={overpass.variable}>
      <FloorBoard />
    </div>
  );
}
