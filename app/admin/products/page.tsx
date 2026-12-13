import { getProducts, getCategories, getSilos } from "@/lib/database"
import ProductClientPage from "@/components/admin/products/ProductClientPage"
import { Suspense } from "react"

export const dynamic = "force-dynamic"

export default async function AdminProductsPage() {
  const [initialProducts, initialCategories, initialSilos] = await Promise.all([
    getProducts({ includeInternalSecrets: true, includeInactive: true }),
    getCategories(),
    getSilos("en"),
  ])

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ProductClientPage
        initialProducts={initialProducts}
        initialCategories={initialCategories}
        initialSilos={initialSilos}
      />
    </Suspense>
  )
}
