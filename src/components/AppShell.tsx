import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { BrandingProvider, SplashVideo } from "./BrandingProvider";
import { FestivalTheme } from "./FestivalTheme";
import { LaunchOfferPopup } from "./LaunchOfferPopup";
import { OrderAlerts } from "./OrderAlerts";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <BrandingProvider>
      <FestivalTheme>
        <SplashVideo />
        <div className="phone-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto">{children}</div>
        <div id="shop-cart-dock" className="relative z-40 shrink-0" />
        <BottomNav />
        <LaunchOfferPopup />
        <OrderAlerts />
      </FestivalTheme>
    </BrandingProvider>
  );
}
