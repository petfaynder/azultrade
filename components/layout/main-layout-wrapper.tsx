"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { RfqBasketDrawer } from "@/components/b2b/rfq-basket-drawer";

export function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isChromeless = pathname.startsWith("/admin") || pathname === "/login";

  return (
    <>
      {!isChromeless && <Header />}
      <main>{children}</main>
      {!isChromeless && <RfqBasketDrawer />}
      {!isChromeless && <Footer />}
    </>
  );
}
