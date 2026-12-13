import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowUpRight, ShieldCheck, Ship, Anchor, FileCode2 } from "lucide-react";
import type { Product } from "@/lib/database";
import type { SupportedLocale } from "@/lib/site-config";
import { getUiDictionary } from "@/lib/i18n";
import { AddToRfqButton } from "./add-to-rfq-button";

export function B2bProductCard({
  product,
  locale,
}: {
  product: Product;
  locale: SupportedLocale;
}) {
  const dict = getUiDictionary(locale);
  const href = `/${locale}/${product.silo_slug}/products/${product.slug}`;
  const mainImg = product.images?.[0]?.url || "/abouthero.png";
  const mainAlt = product.images?.[0]?.alt || product.name;

  return (
    <Card className="group bg-white border-slate-200 hover:border-amber-500/70 hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between">
      <div>
        {/* Image & Industrial Badges */}
        <Link href={href} className="block relative aspect-[16/10] bg-slate-900 overflow-hidden">
          <Image
            src={mainImg}
            alt={mainAlt}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover opacity-90 group-hover:scale-105 group-hover:opacity-100 transition-all duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {product.badge && (
              <Badge className="bg-amber-500 text-slate-950 font-bold text-xs border-0">
                {product.badge}
              </Badge>
            )}
            <Badge
              variant="outline"
              className="bg-slate-950/80 text-slate-200 border-slate-700 font-mono text-[11px]"
            >
              {product.certifications?.[0] || "CE & ISO 9001"}
            </Badge>
          </div>

          {product.hs_code && (
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-amber-300">
              <span className="inline-flex items-center gap-1 bg-slate-950/85 px-2 py-0.5 rounded border border-slate-800">
                <FileCode2 className="h-3 w-3" />
                HS {product.hs_code}
              </span>
              <span className="text-white font-semibold bg-slate-950/85 px-2 py-0.5 rounded border border-slate-800">
                {product.price}
              </span>
            </div>
          )}
        </Link>

        {/* Body */}
        <CardContent className="p-5 space-y-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1">
              {product.category_name}
            </div>
            <Link href={href}>
              <h3 className="text-lg font-bold text-slate-900 group-hover:text-amber-600 transition-colors leading-snug">
                {product.name}
              </h3>
            </Link>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
              <span>{product.manufacturer}</span>
            </p>
          </div>

          {product.short_summary && (
            <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
              {product.short_summary}
            </p>
          )}

          {/* B2B Export Specs Strip */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="bg-slate-50 p-2 rounded border border-slate-200/70">
              <div className="text-[10px] font-mono uppercase text-slate-400">{dict.moqLabel}</div>
              <div className="font-semibold text-slate-800 truncate">{product.moq}</div>
            </div>
            <div className="bg-slate-50 p-2 rounded border border-slate-200/70">
              <div className="text-[10px] font-mono uppercase text-slate-400">
                {dict.loadingPortLabel}
              </div>
              <div className="font-semibold text-slate-800 truncate flex items-center gap-1">
                <Anchor className="h-3 w-3 text-cyan-600 flex-shrink-0" />
                <span className="truncate">{product.port_of_loading}</span>
              </div>
            </div>
          </div>

          {product.container_capacity && (
            <div className="flex items-center gap-1.5 text-xs font-mono text-slate-700 bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 rounded">
              <Ship className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
              <span className="truncate">{product.container_capacity}</span>
            </div>
          )}
        </CardContent>
      </div>

      {/* Actions */}
      <div className="px-5 pb-5 pt-1 flex items-center gap-2">
        <AddToRfqButton
          product={{
            id: product.id,
            slug: product.slug,
            silo_slug: product.silo_slug,
            name: product.name,
            hs_code: product.hs_code,
            moq: product.moq,
            container_capacity: product.container_capacity,
            price: product.price,
            image: mainImg,
          }}
          addLabel={dict.addToRfqBtn}
          addedLabel={dict.addedToRfqBtn}
          size="sm"
          className="flex-1 h-9"
        />
        <Link
          href={href}
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-semibold h-9 px-3.5 transition-colors"
        >
          {dict.viewSpecsBtn}
          <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
        </Link>
      </div>
    </Card>
  );
}
