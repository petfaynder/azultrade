"use client"

import { usePathname } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { PageTransitionWrapper } from "@/components/page-transition-wrapper"
import { RfqBasketDrawer } from "@/components/b2b/rfq-basket-drawer"

export function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/"
  const isAdminPage = pathname.startsWith("/admin") || pathname === "/login"

  return (
    <>
      {!isAdminPage && <Header />}
      <PageTransitionWrapper>{children}</PageTransitionWrapper>
      {!isAdminPage && <RfqBasketDrawer />}
      {!isAdminPage && <Footer />}
    </>
  )
}
