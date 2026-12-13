"use client";

import { useCompare } from "@/contexts/CompareContext";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { XCircle } from "lucide-react";

export default function LocalizedComparePage() {
  const params = useParams();
  const locale = String(params?.locale || "en");
  const { compareList, removeFromCompare, clearCompare } = useCompare();

  if (compareList.length === 0) {
    return (
      <div className="container mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-extrabold text-slate-900">Technical Equipment Comparison</h1>
        <p className="text-slate-600">Select up to 4 machines from the catalog to compare specifications side-by-side.</p>
        <Link href={`/${locale}/products`}>
          <Button className="bg-slate-950 text-white hover:bg-amber-500 hover:text-slate-950 font-bold">
            Browse Export Catalog
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">
          Technical Comparison ({compareList.length} / 4)
        </h1>
        <Button variant="destructive" onClick={clearCompare}>
          Clear All
        </Button>
      </div>

      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50">
              <th className="border p-4 font-mono uppercase text-xs text-slate-500 text-left w-1/5">
                Specification
              </th>
              {compareList.map((product) => {
                const imgUrl = product.images?.[0]?.url || "/abouthero.png";
                const siloSlug = product.silo_slug || "agricultural-machinery";
                return (
                  <th key={product.id} className="border p-4 text-center">
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute -top-2 -right-2"
                        onClick={() => removeFromCompare(product.id)}
                      >
                        <XCircle className="h-5 w-5 text-red-500" />
                      </Button>
                      <Link href={`/${locale}/${siloSlug}/products/${product.slug}`}>
                        <Image
                          src={imgUrl}
                          alt={product.name}
                          width={160}
                          height={110}
                          className="mx-auto mb-2 rounded object-cover"
                        />
                        <h3 className="font-bold text-slate-900 hover:text-amber-600">
                          {product.name}
                        </h3>
                      </Link>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border p-4 font-semibold">Division / Category</td>
              {compareList.map((p) => (
                <td key={p.id} className="border p-4 text-center">
                  {p.category_name}
                </td>
              ))}
            </tr>
            <tr>
              <td className="border p-4 font-semibold">HS Code</td>
              {compareList.map((p) => (
                <td key={p.id} className="border p-4 text-center font-mono">
                  {p.hs_code || "Available on Proforma"}
                </td>
              ))}
            </tr>
            <tr>
              <td className="border p-4 font-semibold">MOQ & 40&apos; HC Capacity</td>
              {compareList.map((p) => (
                <td key={p.id} className="border p-4 text-center font-mono text-xs">
                  {p.container_capacity || p.moq}
                </td>
              ))}
            </tr>
            <tr>
              <td className="border p-4 font-semibold">Export Term</td>
              {compareList.map((p) => (
                <td key={p.id} className="border p-4 text-center font-bold text-amber-600">
                  {p.price}
                </td>
              ))}
            </tr>
            <tr>
              <td className="border p-4 font-semibold align-top">Engineering Features</td>
              {compareList.map((p) => (
                <td key={p.id} className="border p-4 align-top">
                  <ul className="list-disc list-inside text-left space-y-1 text-xs">
                    {p.features.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
