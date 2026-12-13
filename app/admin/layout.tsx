"use client";

import type React from "react";
import { useState, useEffect, Suspense } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  Package,
  FileText,
  LogOut,
  Menu,
  X,
  Mail as MailIcon,
  ClipboardList,
  Bot,
  Image as ImageIcon,
  Layers,
  Ship,
  ExternalLink,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Autonomous SEO & AI Council", href: "/admin/seo-command", icon: Bot, highlight: true },
  { name: "RFQ Proforma Requests", href: "/admin/quotes", icon: ClipboardList },
  { name: "Buyer Messages", href: "/admin/messages", icon: MailIcon },
  { name: "B2B Products & Supplier Vault", href: "/admin/products", icon: Package },
  { name: "Categories & Divisions", href: "/admin/categories", icon: Layers },
  { name: "Engineering Guides (Blog)", href: "/admin/blog", icon: FileText },
  { name: "JSON Bulk Import", href: "/admin/products/json-import", icon: FileText },
  { name: "Media Library", href: "/admin/image-upload", icon: ImageIcon },
  { name: "Corporate Settings", href: "/admin/settings", icon: Layers },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await fetch("/api/admin/messages?status=Yeni&limit=1");
        if (res.ok) {
          const data = await res.json();
          setUnreadCount(data.count || 0);
        }
      } catch {
        // ignore
      }
    };
    fetchUnread();
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-slate-950 text-slate-200 border-r border-slate-800 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } flex flex-col w-64`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-800">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-500 text-slate-950 rounded-lg flex items-center justify-center font-black">
              <Ship className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">AZUL COMMAND</div>
              <div className="text-[10px] font-mono text-amber-400">B2B Export & SEO OS</div>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden text-slate-400"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="mt-4 px-3 flex-grow overflow-y-auto space-y-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                  isActive
                    ? "bg-amber-500 text-slate-950 font-bold"
                    : item.highlight
                      ? "bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <item.icon className="mr-2.5 h-4 w-4 flex-shrink-0" />
                <span className="truncate">{item.name}</span>
                {item.name === "Buyer Messages" && unreadCount > 0 && (
                  <Badge className="ml-auto bg-red-500 text-white text-[10px]">{unreadCount}</Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1">
          <Link
            href="/en"
            target="_blank"
            className="flex items-center px-3 py-2 text-xs text-slate-400 hover:text-white rounded-lg hover:bg-slate-900"
          >
            <ExternalLink className="mr-2.5 h-4 w-4" />
            Open Live Storefront
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center px-3 py-2 text-xs text-red-400 hover:bg-slate-900 rounded-lg"
          >
            <LogOut className="mr-2.5 h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 h-14 px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-xs font-mono text-slate-500">
              https://www.azulglobaltrade.com · Multi-Vertical Silo Engine
            </span>
          </div>
          <Badge variant="outline" className="font-mono text-xs border-emerald-300 text-emerald-700 bg-emerald-50">
            Supplier Confidentiality Shield: ACTIVE
          </Badge>
        </header>

        <main className="p-6 flex-1">
          <Suspense fallback={<div className="text-sm text-slate-500">Loading module...</div>}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
