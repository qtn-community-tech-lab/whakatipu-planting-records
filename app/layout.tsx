import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { ViewTransition } from "react";
import Link from "next/link";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";
import { readLayoutData } from "@/lib/wrt/layout-data";
import {
  SidebarNav,
  SidebarFootNav,
  Crumb,
} from "@/components/wrt/shell/sidebar-nav";
import { MobileNav } from "@/components/wrt/shell/mobile-nav";
import { GlobalSearch } from "@/components/wrt/shell/global-search";
import { GrowthRings } from "@/components/wrt/shell/growth-rings";
import { BrandMark } from "@/components/wrt/shell/nav-icons";
import { Contours } from "@/components/wrt/shell/contours";
import { AuthControl } from "@/components/wrt/shell/auth-control";
import { AuthErrorRedirect } from "@/components/wrt/shell/auth-error-redirect";
import { ConnectionStatus } from "@/components/wrt/shell/connection-status";
import { ServiceWorker } from "@/components/wrt/shell/service-worker";
import { isAuthenticated } from "@/db/queries/auth";
import { siteDescription, siteName, siteOrigin } from "@/lib/wrt/metadata";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { default: `Restoration history · ${siteName}`, template: "%s" },
  description: siteDescription,
  robots: { index: false, follow: true },
  icons: {
    icon: { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    apple: { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
  },
  appleWebApp: {
    capable: true,
    title: "WRT history",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1f4d34",
};

export default async function RootLayout({
  children,
}: Readonly<LayoutProps<"/">>) {
  const authenticated = await isAuthenticated();
  const { counts, rings, range, index } = await readLayoutData();
  return (
    <html lang="en-NZ">
      <body className="cn-app">
        <AuthErrorRedirect />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 cn-btn cn-btn--primary cn-btn--sm"
        >
          Skip to content
        </a>
        <div className="wrt-shell">
          <div className="wrt-shell__side">
            <aside className="wrt-side">
              <Contours />
              <Link href="/" className="wrt-side__brand">
                <BrandMark />
                <span className="wrt-side__brandtext">
                  <span className="wrt-side__name">
                    Whakatipu Reforestation Trust
                  </span>
                  <span className="wrt-side__sub">Restoration history</span>
                </span>
              </Link>
              <SidebarNav counts={counts} authenticated={authenticated} />
              <GrowthRings seasons={rings} />
              <SidebarFootNav />
            </aside>
          </div>
          <div className="wrt-shell__body">
            <div className="wrt-mobilebar">
              <Link href="/" className="wrt-mobilebar__brand">
                <BrandMark size={34} />
                <span className="cn-sidebar__brand !p-0">
                  <span className="cn-sidebar__name !text-[15px]">
                    Whakatipu Reforestation Trust
                  </span>
                  <span className="cn-sidebar__sub">Restoration history</span>
                </span>
              </Link>
              <AuthControl authenticated={authenticated} />
              <MobileNav counts={counts} authenticated={authenticated} />
            </div>
            <header className="wrt-topbar">
              <Crumb />
              <GlobalSearch index={index} />

              <div className="wrt-topbar__auth">
                <AuthControl authenticated={authenticated} />
              </div>
              <span
                className="cn-topbar__date !ml-0 hidden xl:inline-flex whitespace-nowrap"
                title="Seasons covered by the records"
              >
                {range}
              </span>
            </header>
            <ConnectionStatus />
            <ViewTransition default="wrt-page-fade">
              <main id="main" className="wrt-main">
                {children}
              </main>
            </ViewTransition>
          </div>
        </div>
        <SpeedInsights />
        <ServiceWorker />
        <Toaster />
      </body>
    </html>
  );
}
