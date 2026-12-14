import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { RackBoard } from "./board";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-rack" });

export const metadata: Metadata = { title: "Direction: Key rack", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className={archivo.variable}>
      <RackBoard />
    </div>
  );
}
