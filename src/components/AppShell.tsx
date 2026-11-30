import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { LaunchOfferPopup } from "./LaunchOfferPopup";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="phone-shell relative mx-auto flex min-h-screen w-full max-w-[430px] flex-col overflow-x-hidden">
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">{children}</div>
      <BottomNav />
      <LaunchOfferPopup />
    </div>
  );
}
