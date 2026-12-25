"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, Eye, Edit, Trash2, Search, Filter, X, Upload, MoreHorizontal, Sparkles, ShieldCheck, Lock, Unlock } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useToast } from "@/hooks/use-toast"
import TinyMCEEditor from "@/components/ui/tinymce-editor"
import type { Category, Product, SiloRecord } from "@/lib/database"

interface ProductFormProps {
  formData: {
    name: string
    silo_id: string
    category_id: string
    manufacturer: string
    internal_manufacturer_name: string
    public_brand_name: string
    hide_manufacturer: boolean
    hs_code: string
    moq: string
    container_capacity: string
    port_of_loading: string
    lead_time_days: string
    short_summary: string
    price: string
    rich_description: string
    technical_specs: { title: string; value: string }[]
    additional_info: { title: string; content: string }[]
    features: string[]
    images: { url: string; alt: string }[]
    videos: string[]
    pdf_document: string | null
    badge: string
    status: string
    is_featured: boolean
    is_seo_locked: boolean
    seo_info: {
      primary_keyword?: string;
      long_tail_keywords?: string[];
      meta_description?: string;
      related_topics?: string[];
    } | null;
    structured_data: any | null;
  }
  setFormData: React.Dispatch<React.SetStateAction<ProductFormProps["formData"]>>
  addArrayField: (field: "features" | "images" | "videos" | "technical_specs" | "additional_info") => void
  removeArrayField: (field: "features" | "images" | "videos" | "technical_specs" | "additional_info", index: number) => void
  updateArrayField: (field: "features" | "videos", index: number, value: string) => void
  updateImageArrayField: (index: number, key: "url" | "alt", value: string) => void
  updateObjectArrayField: (
    field: "technical_specs" | "additional_info",
    index: number,
    key: "title" | "value" | "content",
    value: string,
  ) => void
  categories: Category[]
  silos: SiloRecord[]
  onAiEnrich: () => Promise<void>
  aiEnriching: boolean
  handleAddProduct: () => Promise<void>
  handleEditProduct: () => Promise<void>
  resetForm: () => void
  isEdit?: boolean
  setIsAddDialogOpen?: React.Dispatch<React.SetStateAction<boolean>>
  setIsEditDialogOpen?: React.Dispatch<React.SetStateAction<boolean>>
  setEditingProduct?: React.Dispatch<React.SetStateAction<Product | null>>
  editingProduct?: Product | null
}

const ProductForm = ({
  formData,
  setFormData,
  addArrayField,
  removeArrayField,
  updateArrayField,
  updateImageArrayField,
  updateObjectArrayField,
  categories,
  silos,
  onAiEnrich,
  aiEnriching,
  handleAddProduct,
  handleEditProduct,
  resetForm,
  isEdit = false,
  setIsAddDialogOpen,
  setIsEditDialogOpen,
  setEditingProduct,
}: ProductFormProps) => {
  return (
    <div className="space-y-6">
      {/* AI Quick B2B Enricher Banner */}
      <div className="p-4 rounded-xl bg-slate-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono text-amber-400 uppercase font-bold">
            AI B2B Export Datasheet & HS-Code Assistant
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Enter a Product Name below and click Auto-Enrich to populate 8-digit HS Code, 40&apos; HC container loading, technical specs, and importer SEO metadata.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={aiEnriching}
          onClick={onAiEnrich}
          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
        >
          <Sparkles className="h-4 w-4 mr-1.5" />
          {aiEnriching ? "Generating..." : "AI Auto-Enrich B2B Specs"}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name">Product Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., 16m3 Twin-Auger Vertical TMR Feed Mixer"
          />
        </div>
        <div>
          <Label>Industry Division (Silo) *</Label>
          <Select
            value={formData.silo_id}
            onValueChange={(value) => setFormData({ ...formData, silo_id: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Industry Silo" />
            </SelectTrigger>
            <SelectContent>
              {silos.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Manufacturer Confidentiality Vault */}
      <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono uppercase font-bold text-emerald-800 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            <span>Supplier Confidentiality Vault (Prevents Buyers Bypassing You)</span>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.hide_manufacturer}
              onChange={(e) => setFormData({ ...formData, hide_manufacturer: e.target.checked })}
              className="rounded"
            />
            Hide Private Factory Name on Storefront
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="internal_mfg" className="text-xs text-red-800 font-semibold">
              Private Turkish Factory Name (Admin-Only Vault) *
            </Label>
            <Input
              id="internal_mfg"
              value={formData.internal_manufacturer_name}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  internal_manufacturer_name: e.target.value,
                  manufacturer: e.target.value,
                })
              }
              placeholder="e.g., Konya Real Factory Ltd. (Never shown to buyers)"
              className="bg-white"
            />
          </div>
          <div>
            <Label htmlFor="public_brand" className="text-xs text-emerald-900 font-semibold">
              Public Storefront Brand Shown to Buyers
            </Label>
            <Input
              id="public_brand"
              value={formData.public_brand_name}
              onChange={(e) => setFormData({ ...formData, public_brand_name: e.target.value })}
              placeholder="Azul AgriTech — Verified Turkish OEM"
              className="bg-white"
            />
          </div>
        </div>
      </div>

      {/* B2B Customs & Container Specs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
        <div>
          <Label className="text-xs">8-Digit HS Code (GTİP)</Label>
          <Input
            value={formData.hs_code}
            onChange={(e) => setFormData({ ...formData, hs_code: e.target.value })}
            placeholder="e.g., 8436.10.00"
            className="bg-white font-mono"
          />
        </div>
        <div>
          <Label className="text-xs">Minimum Order (MOQ)</Label>
          <Input
            value={formData.moq}
            onChange={(e) => setFormData({ ...formData, moq: e.target.value })}
            placeholder="1 Unit"
            className="bg-white"
          />
        </div>
        <div>
          <Label className="text-xs">40&apos; High Cube Container Loading</Label>
          <Input
            value={formData.container_capacity}
            onChange={(e) => setFormData({ ...formData, container_capacity: e.target.value })}
            placeholder="2 Units per 40' HC (SKD)"
            className="bg-white"
          />
        </div>
        <div>
          <Label className="text-xs">Port of Loading</Label>
          <Input
            value={formData.port_of_loading}
            onChange={(e) => setFormData({ ...formData, port_of_loading: e.target.value })}
            placeholder="Mersin / Izmir Port, Turkey"
            className="bg-white"
          />
        </div>
        <div>
          <Label className="text-xs">Production Lead Time</Label>
          <Input
            value={formData.lead_time_days}
            onChange={(e) => setFormData({ ...formData, lead_time_days: e.target.value })}
            placeholder="15 - 22 Business Days"
            className="bg-white"
          />
        </div>
        <div>
          <Label className="text-xs">Short Summary (Above Fold)</Label>
          <Input
            value={formData.short_summary}
            onChange={(e) => setFormData({ ...formData, short_summary: e.target.value })}
            placeholder="Concise B2B engineering summary..."
            className="bg-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="category_id">Category *</Label>
          <Select value={formData.category_id} onValueChange={(value) => setFormData({ ...formData, category_id: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="price">Price</Label>
          <Input
            id="price"
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            placeholder="Enter price or 'Contact for Price'"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="rich_description">Rich Description</Label>
        <TinyMCEEditor
          value={formData.rich_description}
          onEditorChange={(content) => {
            setFormData({ ...formData, rich_description: content })
          }}
        />
      </div>

      {/* Features Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Features</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => addArrayField("features")}>
            <Plus className="h-4 w-4 mr-1" />
            Add Feature
          </Button>
        </div>
        <div className="space-y-2">
          {formData.features.map((feature, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={feature}
                onChange={(e) => updateArrayField("features", index, e.target.value)}
                placeholder="Enter feature"
              />
              {formData.features.length > 1 && (
                <Button type="button" variant="outline" size="sm" onClick={() => removeArrayField("features", index)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Images Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Product Images</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => addArrayField("images")}>
            <Plus className="h-4 w-4 mr-1" />
            Add Image
          </Button>
        </div>
        <div className="space-y-2">
          {formData.images.map((image, index) => (
            <div key={index} className="flex gap-2 items-center">
              <Input
                value={image.url}
                onChange={(e) => updateImageArrayField(index, "url", e.target.value)}
                placeholder="Enter image URL"
                className="w-1/2"
              />
              <Input
                value={image.alt}
                onChange={(e) => updateImageArrayField(index, "alt", e.target.value)}
                placeholder="Enter alt text"
                className="w-1/2"
              />
              {formData.images.length > 1 && (
                <Button type="button" variant="outline" size="sm" onClick={() => removeArrayField("images", index)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Videos Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Product Videos</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => addArrayField("videos")}>
            <Plus className="h-4 w-4 mr-1" />
            Add Video
          </Button>
        </div>
        <div className="space-y-2">
          {formData.videos.map((video, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={video}
                onChange={(e) => updateArrayField("videos", index, e.target.value)}
                placeholder="Enter YouTube URL or video link"
              />
              {formData.videos.length > 1 && (
                <Button type="button" variant="outline" size="sm" onClick={() => removeArrayField("videos", index)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Technical Specifications Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Technical Specifications</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => addArrayField("technical_specs")}>
            <Plus className="h-4 w-4 mr-1" />
            Add Spec
          </Button>
        </div>
        <div className="space-y-2">
          {formData.technical_specs.map((spec, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={spec.title}
                onChange={(e) => updateObjectArrayField("technical_specs", index, "title", e.target.value)}
                placeholder="Spec Title (e.g., Weight)"
                className="w-1/2"
              />
              <Input
                value={spec.value}
                onChange={(e) => updateObjectArrayField("technical_specs", index, "value", e.target.value)}
                placeholder="Spec Value (e.g., 500 kg)"
                className="w-1/2"
              />
              {formData.technical_specs.length > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={() => removeArrayField("technical_specs", index)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Additional Information Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Additional Information (e.g., FAQs)</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => addArrayField("additional_info")}>
            <Plus className="h-4 w-4 mr-1" />
            Add Info
          </Button>
        </div>
        <div className="space-y-2">
          {formData.additional_info.map((info, index) => {
            console.log(`Additional Info Item ${index}:`, info); // DEBUG LOG
            return (
              <div key={index} className="space-y-2 border p-3 rounded-md">
                <Input
                  value={info.title}
                  onChange={(e) => updateObjectArrayField("additional_info", index, "title", e.target.value)}
                  placeholder="Info Title (e.g., FAQ Question)"
                />
                <Textarea
                  value={info.content}
                  onChange={(e) => updateObjectArrayField("additional_info", index, "content", e.target.value)}
                  placeholder="Info Content (Markdown supported)"
                  rows={3}
                />
                {formData.additional_info.length > 0 && (
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={() => removeArrayField("additional_info", index)}>
                      <X className="h-4 w-4 mr-1" />
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* SEO Information Section */}
      <div className="space-y-4 border p-4 rounded-md">
        <h3 className="text-lg font-semibold text-slate-800">SEO Information</h3>
        <div>
          <Label htmlFor="seo_primary_keyword">Primary Keyword</Label>
          <Input
            id="seo_primary_keyword"
            value={formData.seo_info?.primary_keyword || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                seo_info: { ...prev.seo_info, primary_keyword: e.target.value },
              }))
            }
            placeholder="Enter primary keyword"
          />
        </div>
        <div>
          <Label htmlFor="seo_long_tail_keywords">Long-Tail Keywords (comma-separated)</Label>
          <Input
            id="seo_long_tail_keywords"
            value={formData.seo_info?.long_tail_keywords?.join(", ") || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                seo_info: {
                  ...prev.seo_info,
                  long_tail_keywords: e.target.value.split(",").map((s) => s.trim()),
                },
              }))
            }
            placeholder="Enter long-tail keywords, comma-separated"
          />
        </div>
        <div>
          <Label htmlFor="seo_meta_description">Meta Description</Label>
          <Textarea
            id="seo_meta_description"
            value={formData.seo_info?.meta_description || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                seo_info: { ...prev.seo_info, meta_description: e.target.value },
              }))
            }
            placeholder="Enter meta description"
            rows={3}
          />
        </div>
        <div>
          <Label htmlFor="seo_related_topics">Related Topics (comma-separated)</Label>
          <Input
            id="seo_related_topics"
            value={formData.seo_info?.related_topics?.join(", ") || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                seo_info: {
                  ...prev.seo_info,
                  related_topics: e.target.value.split(",").map((s) => s.trim()),
                },
              }))
            }
            placeholder="Enter related topics, comma-separated"
          />
        </div>
      </div>

      {/* Structured Data Section */}
      <div className="space-y-4 border p-4 rounded-md">
        <h3 className="text-lg font-semibold text-slate-800">Structured Data (JSON-LD)</h3>
        <div>
          <Label htmlFor="structured_data">Structured Data JSON</Label>
          <Textarea
            id="structured_data"
            value={JSON.stringify(formData.structured_data, null, 2) || ""}
            onChange={(e) => {
              try {
                setFormData((prev) => ({
                  ...prev,
                  structured_data: JSON.parse(e.target.value),
                }));
              } catch (error) {
                console.error("Invalid JSON for structured data:", error);
                // Optionally, show a toast error to the user
              }
            }}
            placeholder="Enter JSON-LD structured data"
            rows={10}
            className="font-mono text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="badge">Badge (Optional)</Label>
          <Input
            id="badge"
            value={formData.badge}
            onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
            placeholder="e.g., New, Featured, Best Seller"
          />
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Is Featured & SEO Autopilot Lock Checkboxes */}
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="is_featured"
            checked={formData.is_featured}
            onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
          <Label htmlFor="is_featured">Mark as Featured Product</Label>
        </div>

        <div className="flex items-center space-x-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5">
          <input
            type="checkbox"
            id="is_seo_locked"
            checked={formData.is_seo_locked}
            onChange={(e) => setFormData({ ...formData, is_seo_locked: e.target.checked })}
            className="h-4 w-4 text-amber-600 focus:ring-amber-500 border-gray-300 rounded"
          />
          <Label htmlFor="is_seo_locked" className="text-xs font-semibold text-amber-900 cursor-pointer">
            SEO Kilidi (Otopilot bu ürünün başlık ve açıklamasını değiştirmesin)
          </Label>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (isEdit) {
              setIsEditDialogOpen && setIsEditDialogOpen(false)
              setEditingProduct && setEditingProduct(null)
            } else {
              setIsAddDialogOpen && setIsAddDialogOpen(false)
            }
            resetForm()
          }}
        >
          Cancel
        </Button>
        <Button type="button" onClick={isEdit ? handleEditProduct : handleAddProduct}>
          {isEdit ? "Update Product" : "Add Product"}
        </Button>
      </div>
    </div>
  )
}

interface ProductClientPageProps {
    initialProducts: Product[];
    initialCategories: Category[];
    initialSilos?: SiloRecord[];
}

export default function ProductClientPage({ initialProducts, initialCategories, initialSilos = [] }: ProductClientPageProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])
  const [aiEnriching, setAiEnriching] = useState(false)

  useEffect(() => {
    console.log("Initial Products:", initialProducts); // DEBUG LOG
    setProducts(initialProducts);
  }, [initialProducts]);
 
  const [selectedCategoryIdFilter, setSelectedCategoryIdFilter] = useState("all")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const { toast } = useToast()

  // Form states
  const [formData, setFormData] = useState<ProductFormProps["formData"]>({
    name: "",
    silo_id: initialSilos[0]?.id || "silo-agri-machinery",
    category_id: "",
    manufacturer: "",
    internal_manufacturer_name: "",
    public_brand_name: "Azul AgriTech — Verified Turkish OEM",
    hide_manufacturer: true,
    hs_code: "",
    moq: "1 Unit",
    container_capacity: "",
    port_of_loading: "Mersin / Izmir Port, Turkey",
    lead_time_days: "15 - 22 Business Days",
    short_summary: "",
    price: "Request FOB / CIF Quote",
    rich_description: "",
    technical_specs: [],
    additional_info: [],
    features: [""],
    images: [{ url: "", alt: "" }],
    videos: [""],
    pdf_document: null,
    badge: "",
    status: "active",
    is_featured: false,
    is_seo_locked: false,
    seo_info: null,
    structured_data: null,
  })

  const handleAiEnrich = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Product Name Required",
        description: "Type a product name first so the AI engineer can generate specs & HS Code.",
        variant: "destructive",
      })
      return
    }
    setAiEnriching(true)
    try {
      const siloObj = initialSilos.find((s) => s.id === formData.silo_id)
      const res = await fetch("/api/admin/products/ai-enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          siloSlug: siloObj?.slug || "agricultural-machinery",
          rawNotes: formData.short_summary || formData.rich_description,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "AI enrichment failed")
      const e = json.enriched || {}
      setFormData((prev) => ({
        ...prev,
        hs_code: e.hs_code || prev.hs_code,
        moq: e.moq || prev.moq,
        container_capacity: e.container_capacity || prev.container_capacity,
        port_of_loading: e.port_of_loading || prev.port_of_loading,
        lead_time_days: e.lead_time_days || prev.lead_time_days,
        short_summary: e.short_summary || prev.short_summary,
        rich_description: e.rich_description || prev.rich_description,
        features: Array.isArray(e.features) && e.features.length > 0 ? e.features : prev.features,
        technical_specs:
          Array.isArray(e.technical_specs) && e.technical_specs.length > 0
            ? e.technical_specs
            : prev.technical_specs,
        seo_info: {
          primary_keyword: e.primary_keyword || prev.seo_info?.primary_keyword || "",
          long_tail_keywords: e.long_tail_keywords || prev.seo_info?.long_tail_keywords || [],
          meta_description: e.meta_description || prev.seo_info?.meta_description || "",
          related_topics: e.related_topics || prev.seo_info?.related_topics || [],
        },
      }))
      toast({
        title: `AI Enriched (${json.modelUsed})`,
        description: "8-digit HS Code, 40' HC capacity, technical specs, and SEO metadata populated.",
      })
    } catch (err: unknown) {
      toast({
        title: "AI Enrichment Notice",
        description: err instanceof Error ? err.message : "Could not run AI enrichment",
        variant: "destructive",
      })
    } finally {
      setAiEnriching(false)
    }
  }

  const handleAddProduct = async () => {
    try {
      if (!formData.name || !formData.category_id) {
        toast({
          title: "Validation Error",
          description: "Please fill in Product Name and Category",
          variant: "destructive",
        })
        return
      }

      const cleanedData: any = {
        ...formData,
        features: formData.features.filter((f) => f.trim() !== ""),
        images: formData.images.filter((img) => img.url.trim() !== ""),
        videos: formData.videos.filter((video) => video.trim() !== ""),
        pdf_document: formData.pdf_document,
        rich_description: formData.rich_description,
        technical_specs: formData.technical_specs.filter((spec) => spec.title.trim() !== "" || spec.value.trim() !== ""),
        additional_info: formData.additional_info.filter((info) => info.title.trim() !== "" || info.content.trim() !== ""),
        is_featured: formData.is_featured,
        seo_info: formData.seo_info,
        structured_data: formData.structured_data,
      }

      const response = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cleanedData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to create product")
      }

      // Ürün eklendikten sonra tüm ürün listesini yeniden çek
      const updatedProductsResponse = await fetch("/api/products");
      if (!updatedProductsResponse.ok) {
        throw new Error("Failed to re-fetch products after add");
      }
      const updatedProducts = await updatedProductsResponse.json();
      setProducts(updatedProducts);
      setIsAddDialogOpen(false);
      resetForm()

      toast({
        title: "Success",
        description: "Product added successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add product",
        variant: "destructive",
      })
    }
  }

  const handleEditProduct = async () => {
    if (!editingProduct) return

    try {
      const cleanedData: any = {
        ...formData,
        features: formData.features.filter((f) => f.trim() !== ""),
        images: formData.images.filter((img) => img.url.trim() !== ""),
        videos: formData.videos.filter((video) => video.trim() !== ""),
        pdf_document: formData.pdf_document,
        rich_description: formData.rich_description,
        technical_specs: formData.technical_specs.filter((spec) => spec.title.trim() !== "" || spec.value.trim() !== ""),
        additional_info: formData.additional_info.filter((info) => info.title.trim() !== "" || info.content.trim() !== ""),
        is_featured: formData.is_featured,
        seo_info: formData.seo_info,
        structured_data: formData.structured_data,
      }

      const response = await fetch(`/api/products/${editingProduct.slug}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cleanedData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to update product")
      }

      // Ürün güncellendikten sonra tüm ürün listesini yeniden çek
      const updatedProductsResponse = await fetch("/api/products");
      if (!updatedProductsResponse.ok) {
        throw new Error("Failed to re-fetch products after edit");
      }
      const updatedProducts = await updatedProductsResponse.json();
      setProducts(updatedProducts);
      setIsEditDialogOpen(false);
      setEditingProduct(null);
      setEditingProduct(null)
      resetForm()

      toast({
        title: "Success",
        description: "Product updated successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update product",
        variant: "destructive",
      })
    }
  }

  const handleDeleteProduct = async (slugOrId: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return

    try {
      const response = await fetch(`/api/products/${slugOrId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to delete product")
      }
 
      // Ürün silindikten sonra tüm ürün listesini yeniden çek
      const updatedProductsResponse = await fetch("/api/products");
      if (!updatedProductsResponse.ok) {
        throw new Error("Failed to re-fetch products after delete");
      }
      const updatedProducts = await updatedProductsResponse.json();
      setProducts(updatedProducts);
      toast({
        title: "Success",
        description: "Product deleted successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete product",
        variant: "destructive",
      })
    }
  }

  const openEditDialog = (product: Product) => {
    setEditingProduct(product)

    console.log("Product additional_info from database:", product.additional_info); // DEBUG LOG

    // Technical specs'i array formatına çevir (object ise)
    let technicalSpecsArray: { title: string; value: string }[] = [];
    if (product.technical_specs) {
      if (Array.isArray(product.technical_specs)) {
        technicalSpecsArray = product.technical_specs;
      } else if (typeof product.technical_specs === 'object') {
        // Object ise array formatına çevir
        technicalSpecsArray = Object.entries(product.technical_specs).map(([title, value]) => ({
          title,
          value: String(value)
        }));
      }
    }

    // Additional info'yu array formatına çevir
    let additionalInfoArray: { title: string; content: string }[] = [];
    if (product.additional_info) {
      if (Array.isArray(product.additional_info)) {
        additionalInfoArray = product.additional_info;
      } else if (typeof product.additional_info === 'object') {
        // Object ise array formatına çevir
        additionalInfoArray = Object.entries(product.additional_info).map(([title, content]) => ({
          title,
          content: String(content)
        }));
      }
    }

    setFormData({
      name: product.name,
      silo_id: product.silo_id || "silo-agri-machinery",
      category_id: product.category_id || "",
      manufacturer: product.internal_manufacturer_name || product.manufacturer,
      internal_manufacturer_name: product.internal_manufacturer_name || "",
      public_brand_name: product.public_brand_name || "Azul Global Trade — Verified Turkish OEM",
      hide_manufacturer: product.hide_manufacturer !== false,
      hs_code: product.hs_code || "",
      moq: product.moq || "1 Unit",
      container_capacity: product.container_capacity || "",
      port_of_loading: product.port_of_loading || "Mersin / Izmir Port, Turkey",
      lead_time_days: product.lead_time_days || "15 - 22 Business Days",
      short_summary: product.short_summary || "",
      price: product.price,
      rich_description: product.rich_description || "",
      technical_specs: technicalSpecsArray,
      additional_info: additionalInfoArray.length > 0 ? additionalInfoArray : [{ title: "", content: "" }],
      features: product.features.length > 0 ? product.features : [""],
      images: product.images.length > 0 ? product.images : [{ url: "", alt: "" }],
      videos: product.videos.length > 0 ? product.videos : [""],
      pdf_document: product.pdf_document || null,
      badge: product.badge || "",
      status: product.status,
      is_featured: product.is_featured || false,
      is_seo_locked: Boolean(product.is_seo_locked),
      seo_info: product.seo_info || null,
      structured_data: product.structured_data || null,
    })
    setIsEditDialogOpen(true)
  }

  const resetForm = () => {
    setFormData({
      name: "",
      silo_id: initialSilos[0]?.id || "silo-agri-machinery",
      category_id: "",
      manufacturer: "",
      internal_manufacturer_name: "",
      public_brand_name: "Azul AgriTech — Verified Turkish OEM",
      hide_manufacturer: true,
      hs_code: "",
      moq: "1 Unit",
      container_capacity: "",
      port_of_loading: "Mersin / Izmir Port, Turkey",
      lead_time_days: "15 - 22 Business Days",
      short_summary: "",
      price: "Request FOB / CIF Quote",
      rich_description: "",
      technical_specs: [],
      additional_info: [],
      features: [""],
      images: [{ url: "", alt: "" }],
      videos: [""],
      pdf_document: null,
      badge: "",
      status: "active",
      is_featured: false,
      is_seo_locked: false,
      seo_info: null,
      structured_data: null,
    })
  }

  const addArrayField = (field: "features" | "images" | "videos" | "technical_specs" | "additional_info") => {
    setFormData((prev) => {
      if (field === "technical_specs") {
        return { ...prev, technical_specs: [...prev.technical_specs, { title: "", value: "" }] }
      }
      if (field === "additional_info") {
        return { ...prev, additional_info: [...prev.additional_info, { title: "", content: "" }] }
      }
      if (field === "images") {
        return { ...prev, images: [...prev.images, { url: "", alt: "" }] }
      }
      // @ts-ignore
      return { ...prev, [field]: [...prev[field], ""] }
    })
  }

  const removeArrayField = (field: "features" | "images" | "videos" | "technical_specs" | "additional_info", index: number) => {
    setFormData((prev) => {
      if (field === "technical_specs") {
        return { ...prev, technical_specs: prev.technical_specs.filter((_, i) => i !== index) }
      }
      if (field === "additional_info") {
        return { ...prev, additional_info: prev.additional_info.filter((_, i) => i !== index) }
      }
      if (field === "images") {
        return { ...prev, images: prev.images.filter((_, i) => i !== index) }
      }
      // @ts-ignore
      return { ...prev, [field]: (prev[field] as any).filter((_, i: number) => i !== index) }
    })
  }

  const updateArrayField = (field: "features" | "videos", index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      // @ts-ignore
      [field]: prev[field].map((item, i) => (i === index ? value : item)),
    }))
  }

  const updateImageArrayField = (index: number, key: "url" | "alt", value: string) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }))
  }

  const updateObjectArrayField = (
    field: "technical_specs" | "additional_info",
    index: number,
    key: "title" | "value" | "content",
    value: string,
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }))
  }

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.manufacturer.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = selectedCategoryIdFilter === "all" || product.category_id === selectedCategoryIdFilter
    return matchesSearch && matchesCategory
  })

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedProductIds(filteredProducts.map((p) => p.id))
    } else {
      setSelectedProductIds([])
    }
  }

  const handleSelectProduct = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedProductIds((prev) => [...prev, id])
    } else {
      setSelectedProductIds((prev) => prev.filter((productId) => productId !== id))
    }
  }

  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedProductIds.length} selected products?`)) return

    try {
      const response = await fetch("/api/admin/products/bulk-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", productIds: selectedProductIds }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to delete products")
      }

      const updatedProductsResponse = await fetch("/api/products")
      if (!updatedProductsResponse.ok) {
        throw new Error("Failed to re-fetch products after bulk delete")
      }
      const updatedProducts = await updatedProductsResponse.json()
      setProducts(updatedProducts)
      setSelectedProductIds([])

      toast({
        title: "Success",
        description: `${selectedProductIds.length} products deleted successfully.`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      })
    }
  }

  const handleBulkSeoLock = async (lock: boolean) => {
    try {
      const response = await fetch("/api/admin/products/bulk-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: lock ? "lock_seo" : "unlock_seo",
          productIds: selectedProductIds,
        }),
      })
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to update SEO lock")
      }
      const updatedProductsResponse = await fetch("/api/products")
      if (updatedProductsResponse.ok) {
        setProducts(await updatedProductsResponse.json())
      }
      setSelectedProductIds([])
      toast({
        title: lock ? "SEO Kilidi Aktif" : "SEO Kilidi Kaldırıldı",
        description: lock
          ? `${selectedProductIds.length} ürün SEO Otopilot değişikliklerine karşı kilitlendi.`
          : `${selectedProductIds.length} ürünün SEO kilidi açıldı.`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "SEO lock update failed",
        variant: "destructive",
      })
    }
  }

  const handleToggleProductSeoLock = async (product: Product) => {
    try {
      const nextLock = !product.is_seo_locked
      const response = await fetch("/api/admin/products/bulk-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: nextLock ? "lock_seo" : "unlock_seo",
          productIds: [product.id],
        }),
      })
      if (!response.ok) throw new Error("Failed to toggle SEO lock")
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? { ...p, is_seo_locked: nextLock, ai_seo_status: nextLock ? "LOCKED" : "APPROVED" }
            : p
        )
      )
      toast({
        title: nextLock ? "Ürün SEO Kilidi Açıldı → Kilitli" : "Ürün SEO Kilidi Kaldırıldı",
        description: nextLock
          ? `"${product.name}" otopilot güncellemelerine karşı koruma altına alındı.`
          : `"${product.name}" otopilot zenginleştirmelerine açıldı.`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to toggle SEO lock",
        variant: "destructive",
      })
    }
  }
 
  return (
    <div className="container mx-auto py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Product Management</h1>
          <p className="text-slate-600 mt-2">Manage your product catalog</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-slate-900">Add New Product</DialogTitle>
                <DialogDescription>Fill in the details below to add a new product to the catalog.</DialogDescription>
              </DialogHeader>
              <ProductForm
                formData={formData}
                setFormData={setFormData}
                addArrayField={addArrayField}
                removeArrayField={removeArrayField}
                updateArrayField={updateArrayField}
                updateImageArrayField={updateImageArrayField}
                updateObjectArrayField={updateObjectArrayField}
                categories={initialCategories}
                silos={initialSilos}
                onAiEnrich={handleAiEnrich}
                aiEnriching={aiEnriching}
                handleAddProduct={handleAddProduct}
                handleEditProduct={handleEditProduct}
                resetForm={resetForm}
                setIsAddDialogOpen={setIsAddDialogOpen}
              />
            </DialogContent>
          </Dialog>

        <Button
          variant="outline"
          className="border-green-600 text-green-600 hover:bg-green-50"
          onClick={() => window.location.href = '/admin/products/json-import'}
        >
          <Upload className="h-4 w-4 mr-2" />
          JSON Import
        </Button>
      </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{products.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Active Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {products.filter((p) => p.status === "active").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Draft Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {products.filter((p) => p.status === "draft").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total Views</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{products.reduce((sum, p) => sum + p.views, 0)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
          <Input
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={selectedCategoryIdFilter} onValueChange={setSelectedCategoryIdFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {initialCategories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedProductIds.length > 0 && (
        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border">
          <div className="text-sm font-medium text-slate-700">
            {selectedProductIds.length} product{selectedProductIds.length > 1 ? "s" : ""} selected
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <MoreHorizontal className="h-4 w-4 mr-2" />
                Bulk Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleBulkSeoLock(true)}>
                SEO Kilitle (Otopilota Kapat)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkSeoLock(false)}>
                SEO Kilidini Aç (Otopilota İzin Ver)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleBulkDelete} className="text-red-600 focus:text-red-600 focus:bg-red-50">
                Delete Selected
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Products Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">
                  <Checkbox
                    checked={
                      filteredProducts.length > 0 && selectedProductIds.length === filteredProducts.length
                    }
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Media</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Views</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => (
                <TableRow key={product.id} data-state={selectedProductIds.includes(product.id) && "selected"}>
                  <TableCell>
                    <Checkbox
                      checked={selectedProductIds.includes(product.id)}
                      onCheckedChange={(checked) => handleSelectProduct(product.id, !!checked)}
                      aria-label={`Select product ${product.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
                        {product.images.length > 0 && (product.images[0] as any).url ? (
                          <img
                            src={(product.images[0] as any).url}
                            alt={(product.images[0] as any).alt || product.name}
                            className="w-full h-full object-cover rounded-lg"
                          />
                        ) : (
                          <div className="text-slate-400 text-xs">No Image</div>
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {product.badge && (
                            <Badge variant="secondary">
                              {product.badge}
                            </Badge>
                          )}
                          {product.is_seo_locked && (
                            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-[10px]">
                              SEO Kilitli
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-600">{product.category_name}</TableCell>
                  <TableCell className="text-slate-600">{product.manufacturer}</TableCell>
                  <TableCell className="text-slate-900 font-medium">{product.price}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Badge variant="outline" className="text-xs">
                        {product.images.length} img
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {product.videos.length} vid
                      </Badge>
                      {product.pdf_document && (
                        <Badge variant="outline" className="text-xs">
                          PDF
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        product.status === "active"
                          ? "default"
                          : product.status === "draft"
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      {product.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-600">{product.views}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="View Live SSR Product"
                        className="hover:bg-blue-50"
                        onClick={() =>
                          window.open(`/en/${product.silo_slug || "agricultural-machinery"}/products/${product.slug}`, "_blank")
                        }
                      >
                        <Eye className="h-4 w-4 text-blue-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title={product.is_seo_locked ? "SEO Kilidini Aç" : "SEO Otopilot Kilitle"}
                        className="hover:bg-amber-50"
                        onClick={() => handleToggleProductSeoLock(product)}
                      >
                        {product.is_seo_locked ? (
                          <Lock className="h-4 w-4 text-amber-600" />
                        ) : (
                          <Unlock className="h-4 w-4 text-slate-400" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Edit Product"
                        className="hover:bg-green-50"
                        onClick={() => openEditDialog(product)}
                      >
                        <Edit className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Delete Product"
                        className="hover:bg-red-50"
                        onClick={() => handleDeleteProduct(product.slug)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-slate-900">
              Edit Product: {editingProduct?.name}
            </DialogTitle>
            <DialogDescription>Update the details of the product below.</DialogDescription>
          </DialogHeader>
          <ProductForm
              formData={formData}
              setFormData={setFormData}
              addArrayField={addArrayField}
              removeArrayField={removeArrayField}
              updateArrayField={updateArrayField}
              updateImageArrayField={updateImageArrayField}
              updateObjectArrayField={updateObjectArrayField}
              categories={initialCategories}
              silos={initialSilos}
              onAiEnrich={handleAiEnrich}
              aiEnriching={aiEnriching}
              handleAddProduct={handleAddProduct}
              handleEditProduct={handleEditProduct}
              resetForm={resetForm}
              isEdit={true}
              setIsEditDialogOpen={setIsEditDialogOpen}
              setEditingProduct={setEditingProduct}
              editingProduct={editingProduct}
            />
          </DialogContent>
      </Dialog>

      {filteredProducts.length === 0 && (
        <div className="text-center py-12">
          <div className="text-slate-400 text-lg">No products found</div>
          <p className="text-slate-500 mt-2">Try adjusting your search or filter criteria</p>
        </div>
      )}
    </div>
  )
}
