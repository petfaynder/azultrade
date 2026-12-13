"use client"

import React, { useState } from "react"
import { useRfqCart } from "@/contexts/RfqContext"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Ship, Trash2, MessageCircle, FileCheck2, Plus, Minus } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"

export function RfqBasketDrawer({ whatsappNumber = "905324196722" }: { whatsappNumber?: string }) {
  const { items, isDrawerOpen, setDrawerOpen, updateQuantity, removeItem, clearCart } = useRfqCart()
  const { toast } = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)

  const [form, setForm] = useState({
    customer_name: "",
    customer_email: "",
    company_name: "",
    phone_number: "",
    destination_country: "",
    destination_port: "",
    preferred_incoterm: "CIF" as "FOB" | "CIF" | "CFR" | "EXW" | "CIP",
    container_preference: "40ft High Cube",
    message: "",
  })

  const buildWhatsAppProformaUrl = () => {
    const lines = [
      `*AZUL GLOBAL TRADE — QUOTE REQUEST*`,
      form.company_name ? `Company: ${form.company_name}` : "",
      form.destination_country ? `Destination: ${form.destination_country}` : "",
      `---`,
      ...items.map((it, i) => `${i + 1}. *${it.name}* — Qty: ${it.quantity}`),
      form.message ? `Notes: ${form.message}` : "",
    ].filter(Boolean)

    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) return

    setSubmitting(true)
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          items: items.map((it) => ({
            product_id: it.productId,
            product_name: it.name,
            product_slug: it.slug,
            hs_code: it.hsCode || undefined,
            quantity: it.quantity,
            unit: "Units",
          })),
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit quote request.")
      }

      setSubmittedRef(data.referenceCode || "RFQ-CONFIRMED")
      toast({
        title: `Quote Request Submitted (${data.referenceCode})`,
        description: "Our sales team will get back to you shortly.",
      })
      clearCart()
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Could not submit quote request.",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-white text-slate-900">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="text-xl font-bold text-slate-900">Request a Quote</SheetTitle>
          <SheetDescription className="text-slate-600 text-sm">
            Combine multiple products into a single consolidated export quotation.
          </SheetDescription>
        </SheetHeader>

        {submittedRef && items.length === 0 ? (
          <div className="py-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto text-green-600">
              <FileCheck2 className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Request Logged: {submittedRef}</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Thank you! Our export team will send your detailed quotation shortly.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setSubmittedRef(null)
                setDrawerOpen(false)
              }}
            >
              Continue Exploring
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Ship className="h-12 w-12 text-slate-300 mx-auto" />
            <p className="text-slate-700 font-medium">Your Quote List is empty</p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">{item.name}</p>
                    {item.hsCode && (
                      <Badge variant="outline" className="text-xs">
                        HS {item.hsCode}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="h-7 w-7 rounded bg-white border flex items-center justify-center text-slate-700"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-slate-900">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="h-7 w-7 rounded bg-white border flex items-center justify-center text-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      className="h-7 w-7 rounded text-slate-400 hover:text-red-500 flex items-center justify-center ml-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <a
              href={buildWhatsAppProformaUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 text-sm transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Send Quote Request via WhatsApp
            </a>

            <form onSubmit={handleSubmit} className="space-y-3.5 border-t pt-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Full Name *</Label>
                  <Input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Email *</Label>
                  <Input
                    required
                    type="email"
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Company</Label>
                  <Input
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Phone / WhatsApp *</Label>
                  <Input
                    required
                    value={form.phone_number}
                    onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs">Destination Country *</Label>
                <Input
                  required
                  value={form.destination_country}
                  onChange={(e) => setForm({ ...form, destination_country: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs">Additional Notes</Label>
                <Textarea
                  rows={2}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="mt-1"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold h-11"
              >
                {submitting ? "Submitting..." : "Submit Quote Request"}
              </Button>
            </form>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
