import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="customer-wrap">
      <AppShell>{children}</AppShell>
    </div>
  );
}
