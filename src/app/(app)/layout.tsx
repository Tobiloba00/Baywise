import { Shell } from "@/components/shell";
import { shop, staff } from "@/lib/data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell shopName={shop.name} user={staff[1].name}>
      {children}
    </Shell>
  );
}
