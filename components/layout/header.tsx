"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Menu, X, Globe, Phone, Mail, GitCompareArrows } from "lucide-react"
import { useCompare } from "@/contexts/CompareContext"
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@/lib/site-config"

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const pathname = usePathname() || "/en"
  const { compareList } = useCompare()

  const segments = pathname.split("/").filter(Boolean)
  const currentLocale: SupportedLocale = isValidLocale(segments[0]) ? segments[0] : DEFAULT_LOCALE
  const restPath = isValidLocale(segments[0]) ? `/${segments.slice(1).join("/")}` : pathname

  const navigation = [
    { name: "Home", href: `/${currentLocale}` },
    { name: "Products", href: `/${currentLocale}/products` },
    { name: "Services", href: `/${currentLocale}/services` },
    { name: "About", href: `/${currentLocale}/about` },
    { name: "Blog", href: `/${currentLocale}/blog` },
    { name: "Contact", href: `/${currentLocale}/contact` },
  ]

  return (
    <header className="bg-white shadow-lg sticky top-0 z-50">
      {/* Top Bar */}
      <div className="bg-gradient-to-r from-blue-900 to-blue-800 text-white py-2">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-between items-center text-sm gap-2">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <Phone className="h-4 w-4" />
                <span>+90 532 419 67 22</span>
              </div>
              <div className="hidden sm:flex items-center space-x-2">
                <Mail className="h-4 w-4" />
                <span>info@azulglobaltrade.com</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-2">
                <Globe className="h-4 w-4" />
                <span>🇹🇷 Serving 50+ Countries Worldwide</span>
              </div>
              <div className="flex items-center space-x-1 bg-blue-950/50 rounded px-1.5 py-0.5 text-xs">
                {SUPPORTED_LOCALES.map((loc) => {
                  const active = loc === currentLocale
                  const targetHref = `/${loc}${restPath === "/" ? "" : restPath}`
                  return (
                    <Link
                      key={loc}
                      href={targetHref}
                      title={LOCALE_META[loc].nativeLabel}
                      className={`px-1.5 py-0.5 rounded uppercase transition-colors ${
                        active ? "bg-blue-600 text-white font-semibold" : "text-blue-200 hover:text-white"
                      }`}
                    >
                      {loc}
                    </Link>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-4">
          {/* Logo */}
          <Link href={`/${currentLocale}`} className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
              <Globe className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="block text-2xl font-bold text-slate-900">Azul Global Trade</span>
              <p className="text-sm text-slate-600">Turkish Export Excellence</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="text-slate-700 hover:text-blue-600 font-medium transition-colors duration-200"
              >
                {item.name}
              </Link>
            ))}
            <Link href={`/${currentLocale}/compare`} className="relative text-slate-700 hover:text-blue-600">
              <GitCompareArrows className="h-6 w-6" />
              {compareList.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {compareList.length}
                </span>
              )}
            </Link>
          </nav>

          {/* CTA Button */}
          <div className="hidden md:flex items-center space-x-4">
            <a href="https://wa.me/905324196722" target="_blank" rel="noopener noreferrer">
              <Button className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white">
                WhatsApp
              </Button>
            </a>
          </div>

          {/* Mobile Menu Button */}
          <button className="md:hidden p-2" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Toggle Menu">
            {isMenuOpen ? <X className="h-6 w-6 text-slate-700" /> : <Menu className="h-6 w-6 text-slate-700" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden py-4 border-t">
            <nav className="flex flex-col space-y-4">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className="text-slate-700 hover:text-blue-600 font-medium transition-colors duration-200 py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
              <a href="https://wa.me/905324196722" target="_blank" rel="noopener noreferrer">
                <Button className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white mt-2">
                  WhatsApp
                </Button>
              </a>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
