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
  Radar,
  Image as ImageIcon,
  Layers,
  Globe,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

const navigation = [
  { name: "Genel Bakış", href: "/admin", icon: LayoutDashboard },
  { name: "SEO & GEO Komuta Merkezi", href: "/admin/seo-command", icon: Radar, highlight: true },
  { name: "RFQ Proforma Talepleri", href: "/admin/quotes", icon: ClipboardList },
  { name: "Alıcı Mesajları", href: "/admin/messages", icon: MailIcon },
  { name: "B2B Ürünler & Tedarikçi Kasası", href: "/admin/products", icon: Package },
  { name: "Kategoriler & Silolar", href: "/admin/categories", icon: Layers },
  { name: "Mühendislik Rehberleri (Blog)", href: "/admin/blog", icon: FileText },
  { name: "JSON Toplu Ürün Aktarımı", href: "/admin/products/json-import", icon: FileText },
  { name: "Medya Kütüphanesi", href: "/admin/image-upload", icon: ImageIcon },
  { name: "Kurumsal Ayarlar", href: "/admin/settings", icon: Layers },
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
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Corporate Azul Blue Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white text-slate-700 border-r border-slate-200 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } flex flex-col`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-200">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg flex items-center justify-center shadow-sm">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">AZUL GLOBAL</div>
              <div className="text-[10px] font-semibold text-blue-600">Yönetim &amp; SEO Paneli</div>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden text-slate-500"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="mt-4 px-3 flex-grow overflow-y-auto space-y-1">
          {navigation.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin" && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm"
                    : item.highlight
                      ? "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <item.icon className="mr-2.5 h-4 w-4 flex-shrink-0" />
                <span className="truncate">{item.name}</span>
                {item.href === "/admin/messages" && unreadCount > 0 && (
                  <Badge className="ml-auto bg-rose-600 text-white text-[10px]">{unreadCount}</Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-1">
          <Link
            href="/en"
            target="_blank"
            className="flex items-center px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-700 rounded-lg hover:bg-slate-50"
          >
            <ExternalLink className="mr-2.5 h-4 w-4" />
            Canlı İhracat Vitrinini Aç
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg"
          >
            <LogOut className="mr-2.5 h-4 w-4" />
            Oturumu Kapat
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 h-14 px-6 flex items-center justify-between sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-xs font-medium text-slate-500">
              azulglobaltrade.com · Çoklu Silo B2B İhracat &amp; Otonom SEO/GEO
            </span>
          </div>
          <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 bg-emerald-50 flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Tedarikçi Gizlilik Kalkanı: AKTİF</span>
          </Badge>
        </header>

        <main className="p-6 flex-1">
          <Suspense fallback={<div className="text-sm text-slate-500">Modül yükleniyor...</div>}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
