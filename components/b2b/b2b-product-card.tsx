import React from "react"
import Link from "next/link"
import Image from "next/image"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ArrowRight, MessageCircle } from "lucide-react"
import type { Product } from "@/lib/database"
import type { SupportedLocale } from "@/lib/site-config"

export function B2bProductCard({
  product,
  locale,
}: {
  product: Product
  locale: SupportedLocale
}) {
  const href = `/${locale}/${product.silo_slug}/products/${product.slug}`
  const mainImg = product.images?.[0]?.url || "/abouthero.png"
  const mainAlt = product.images?.[0]?.alt || product.name
  const cleanSummary =
    product.short_summary ||
    (product.rich_description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow bg-white flex flex-col justify-between">
      <div>
        <Link href={href}>
          <div className="relative">
            <Image
              src={mainImg}
              alt={mainAlt}
              width={400}
              height={300}
              className="w-full h-48 object-cover"
            />
            {product.badge && (
              <Badge className="absolute top-3 left-3 bg-blue-600 text-white">{product.badge}</Badge>
            )}
          </div>
        </Link>
        <CardContent className="p-6">
          <div className="space-y-4">
            <div>
              <Badge variant="outline" className="mb-2">
                {product.category_name}
              </Badge>
              <Link href={href}>
                <h3 className="text-xl font-semibold mb-2 text-slate-900 hover:text-blue-600 transition-colors">
                  {product.name}
                </h3>
              </Link>
              <p className="text-sm text-gray-600 mb-2">by {product.manufacturer}</p>
              {cleanSummary && (
                <p className="text-gray-600 text-sm leading-relaxed line-clamp-2">{cleanSummary}</p>
              )}
            </div>

            {product.features && product.features.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Key Features:</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  {product.features.slice(0, 3).map((feature, index) => (
                    <li key={index} className="flex items-center">
                      <div className="w-1.5 h-1.5 bg-blue-600 rounded-full mr-2 flex-shrink-0"></div>
                      <span className="line-clamp-1">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-lg font-semibold text-blue-600">{product.price}</span>
                <div className="flex items-center text-sm text-gray-500">
                  <span>{product.views} views</span>
                </div>
              </div>
              <div className="flex gap-2">
                <a
                  href="https://wa.me/905324196722"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium text-white transition-colors flex-1 bg-blue-600 hover:bg-blue-700 h-10 px-4 py-2"
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  WhatsApp
                </a>
                <Link href={href} className="flex-1">
                  <Button variant="outline" className="w-full bg-transparent">
                    Details
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  )
}
