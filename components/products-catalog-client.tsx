"use client"

import { useState, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Filter, ArrowRight, MessageCircle } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import type { Product, Category } from "@/lib/database"
import { FadeInSection } from "@/components/fade-in-section"
import { useCompare } from "@/contexts/CompareContext"
import type { SupportedLocale } from "@/lib/site-config"

function stripHtmlPlain(html: string): string {
  return (html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export function ProductsCatalogClient({
  initialProducts,
  categories,
  locale,
  initialCategoryId = "all",
}: {
  initialProducts: Product[]
  categories: Category[]
  locale: SupportedLocale
  initialCategoryId?: string
}) {
  const productsRef = useRef<HTMLDivElement>(null)
  const { addToCompare } = useCompare()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId)
  const [sortBy, setSortBy] = useState("name-asc")

  const filteredProducts = useMemo(() => {
    let list = [...initialProducts]
    if (selectedCategoryId && selectedCategoryId !== "all") {
      list = list.filter(
        (p) => p.category_id === selectedCategoryId || p.category_slug === selectedCategoryId
      )
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.category_name || "").toLowerCase().includes(q) ||
          (p.short_summary || "").toLowerCase().includes(q) ||
          stripHtmlPlain(p.rich_description).toLowerCase().includes(q)
      )
    }
    list.sort((a, b) => {
      if (sortBy === "name-desc") return b.name.localeCompare(a.name)
      if (sortBy === "views-desc") return (b.views || 0) - (a.views || 0)
      return a.name.localeCompare(b.name)
    })
    return list
  }, [initialProducts, selectedCategoryId, searchTerm, sortBy])

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategoryId(categoryId)
    if (categoryId !== "all") {
      productsRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <FadeInSection>
        <section className="bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 text-white py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center">
              <Badge className="mb-6 bg-blue-100 text-blue-800 hover:bg-blue-200">🚜 Our Products</Badge>
              <h1 className="text-4xl lg:text-5xl font-bold mb-6">Premium Turkish Export Products</h1>
              <p className="text-xl text-blue-100 leading-relaxed">
                Discover our extensive catalog of high-quality products from Turkey&apos;s leading manufacturers, designed to
                meet global market needs across multiple industries.
              </p>
            </div>
          </div>
        </section>
      </FadeInSection>

      {/* Categories Section */}
      <FadeInSection delay={0.2}>
        <section className="py-12 bg-gray-50">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-gray-900 text-center mb-8">Explore Categories</h2>
            {categories.length === 0 ? (
              <div className="text-center text-gray-500">No categories available.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    onClick={() => handleCategorySelect(category.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && handleCategorySelect(category.id)}
                  >
                    <Card
                      className={`overflow-hidden hover:shadow-lg transition-shadow cursor-pointer h-full ${
                        selectedCategoryId === category.id ? "ring-2 ring-blue-600" : ""
                      }`}
                    >
                      <CardContent className="p-0">
                        <div className="relative w-full h-40 bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
                          {category.image ? (
                            <Image
                              src={category.image}
                              alt={category.name}
                              fill
                              className="object-cover transition-transform duration-300 hover:scale-105"
                            />
                          ) : (
                            <div className="text-blue-700 font-semibold text-center px-4">{category.name}</div>
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">{category.name}</h3>
                          {category.description && (
                            <p className="text-sm text-gray-600 line-clamp-2">{category.description}</p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </FadeInSection>

      {/* Products Grid */}
      <FadeInSection delay={0.4}>
        <section ref={productsRef} className="py-20">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
              <h2 className="text-2xl font-bold text-gray-900">
                {selectedCategoryId && selectedCategoryId !== "all"
                  ? `${categories.find((cat) => cat.id === selectedCategoryId)?.name || "Selected"} Category`
                  : "All Products"}
              </h2>
              <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                  <Input
                    placeholder="Search products..."
                    className="pl-10 h-12"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <Select value={selectedCategoryId} onValueChange={handleCategorySelect}>
                  <SelectTrigger className="w-full md:w-[200px] h-12">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={() => productsRef.current?.scrollIntoView({ behavior: "smooth" })} className="h-12 px-8 bg-blue-600 hover:bg-blue-700">
                  Search
                </Button>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-full md:w-[180px] h-12">
                    <SelectValue placeholder="Sort by..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                    <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                    <SelectItem value="views-desc">Popularity</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-4">
                  <Search className="h-16 w-16 mx-auto" />
                </div>
                <h3 className="text-xl font-semibold text-gray-600 mb-2">No products found</h3>
                <p className="text-gray-500">Try adjusting your search criteria or browse all categories.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredProducts.map((product) => {
                  const cleanText = product.short_summary || stripHtmlPlain(product.rich_description || "")
                  return (
                    <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                      <Link href={`/${locale}/products/${product.slug}`}>
                        <div className="relative">
                          <Image
                            src={product.images && product.images.length > 0 ? product.images[0].url : "/abouthero.png"}
                            alt={product.images && product.images.length > 0 ? product.images[0].alt : product.name}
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
                            <Link href={`/${locale}/products/${product.slug}`}>
                              <h3 className="text-xl font-semibold mb-2 hover:text-blue-600 transition-colors">
                                {product.name}
                              </h3>
                            </Link>
                            <p className="text-sm text-gray-600 mb-2">by {product.manufacturer}</p>
                            <p className="text-gray-600 text-sm leading-relaxed line-clamp-2">
                              {cleanText}
                            </p>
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
                                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium text-white transition-colors flex-1 bg-blue-600 hover:bg-blue-700 h-10 px-3 py-2"
                              >
                                <MessageCircle className="h-4 w-4 mr-1.5" />
                                WhatsApp
                              </a>
                              <Link href={`/${locale}/products/${product.slug}`} className="flex-1">
                                <Button variant="outline" className="w-full bg-transparent">
                                  Details
                                  <ArrowRight className="ml-1.5 h-4 w-4" />
                                </Button>
                              </Link>
                              <Button variant="secondary" onClick={() => addToCompare(product)}>
                                Compare
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </FadeInSection>

      {/* CTA Section */}
      <FadeInSection delay={0.6}>
        <section className="py-20 bg-blue-900 text-white">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-3xl lg:text-4xl font-bold mb-4">Can&apos;t Find What You&apos;re Looking For?</h2>
            <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
              We work with over 100 Turkish manufacturers. Contact us with your specific requirements and we&apos;ll find the
              perfect products for your needs.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="https://wa.me/905324196722"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-lg font-medium bg-white text-blue-900 hover:bg-blue-50 h-12 px-8 py-4"
              >
                <MessageCircle className="mr-2 h-5 w-5" />
                Custom Request
              </a>
              <Link
                href={`/${locale}/contact`}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-lg font-medium border border-white text-white hover:bg-white hover:text-blue-900 bg-transparent h-12 px-8 py-4"
              >
                Contact Export Desk
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </div>
          </div>
        </section>
      </FadeInSection>
    </div>
  )
}
