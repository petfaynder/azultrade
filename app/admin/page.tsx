import Link from "next/link";
import { getBlogPosts, getCategories, getCountryTradeHubs, getProducts, getQuotesAdmin, getSilos } from "@/lib/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, ClipboardList, FileText, Globe2, Package, ShieldCheck, Ship } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [silos, products, posts, categories, hubs, quotes] = await Promise.all([
    getSilos("en"),
    getProducts({ includeInternalSecrets: true, includeInactive: true }),
    getBlogPosts({ includeDrafts: true }),
    getCategories(),
    getCountryTradeHubs(),
    getQuotesAdmin(),
  ]);

  const hiddenMfgCount = products.filter((p) => p.hide_manufacturer).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Export & Multi-Silo Command Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Server-side overview of your 4 isolated industry verticals, confidential manufacturer vault, and autonomous SEO engine.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/seo-command">
            <Button className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold">
              <Bot className="h-4 w-4 mr-2" />
              Autonomous SEO & Council
            </Button>
          </Link>
          <Link href="/admin/products">
            <Button variant="outline">
              <Package className="h-4 w-4 mr-2" />
              Manage Products
            </Button>
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-mono uppercase text-slate-500">Industry Silos</div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{silos.length}</div>
              <div className="text-xs text-amber-600 font-medium mt-1">
                Agri Machinery: 70% Locomotive
              </div>
            </div>
            <Ship className="h-8 w-8 text-amber-500" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-mono uppercase text-slate-500">B2B Products</div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{products.length}</div>
              <div className="text-xs text-emerald-700 font-medium mt-1">
                {hiddenMfgCount}/{products.length} Factory Shielded
              </div>
            </div>
            <ShieldCheck className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-mono uppercase text-slate-500">Country × Silo Hubs</div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{hubs.length}</div>
              <div className="text-xs text-slate-500 mt-1">
                + {posts.length} Engineering Guides
              </div>
            </div>
            <Globe2 className="h-8 w-8 text-cyan-600" />
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-mono uppercase text-slate-500">Container RFQs</div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{quotes.length}</div>
              <div className="text-xs text-slate-500 mt-1">{categories.length} Sub-Categories</div>
            </div>
            <ClipboardList className="h-8 w-8 text-slate-700" />
          </CardContent>
        </Card>
      </div>

      {/* Silo Priority Matrix & Confidential Supplier Vault Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-base font-extrabold">
              Multi-Vertical Silo Priority Allocation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {silos.map((s) => (
              <div
                key={s.slug}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span>{s.name}</span>
                    {s.isPrimaryLocomotive && (
                      <Badge className="bg-amber-500 text-slate-950 text-[10px] font-mono">
                        LOCOMOTIVE
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">
                    /en/{s.slug} · {s.productCount || 0} Products
                  </div>
                </div>
                <Badge variant="outline" className="font-mono font-bold text-slate-800">
                  {s.priorityWeight}% SEO
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-base font-extrabold flex items-center justify-between">
              <span>Confidential Turkish Supplier Vault (Admin Only)</span>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-mono text-xs">
                Hidden from Public DOM & AI
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left font-mono text-slate-500">
                    <th className="py-2 pr-3">Export Product</th>
                    <th className="py-2 pr-3">HS Code</th>
                    <th className="py-2 pr-3">Private Factory (Admin Only)</th>
                    <th className="py-2">Public Storefront Brand</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{p.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-amber-700">
                        {p.hs_code || "—"}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-red-700 bg-red-50/50 px-2 rounded">
                        {p.internal_manufacturer_name || "Unassigned"}
                      </td>
                      <td className="py-2.5 text-emerald-700 font-medium">
                        {p.public_brand_name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
