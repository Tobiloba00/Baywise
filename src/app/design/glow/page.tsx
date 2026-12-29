import type { Metadata } from "next";
import { GlowButton } from "@/components/glow-button";

export const metadata: Metadata = { title: "Glow button", robots: { index: false, follow: false } };

/** The glass glow button on the near-black ground it is made for. */
export default function GlowDemo() {
  return (
    <main className="grid min-h-dvh place-items-center gap-12 p-8" style={{ background: "#0a0a10" }}>
      <div className="flex flex-col items-center gap-12">
        <GlowButton>Get started</GlowButton>
        <div className="flex flex-wrap items-center justify-center gap-8">
          <GlowButton height={56} speed={0.7} glow={0.8}>Book a demo</GlowButton>
          <GlowButton height={64} colors={["#F2B705", "#D9731F", "#F4F1EA"]} glow={1.1}>Shop palette</GlowButton>
          <GlowButton height={56} disabled style={{ opacity: 0.5 }}>Disabled</GlowButton>
        </div>
      </div>
    </main>
  );
}
