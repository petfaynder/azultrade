"use client";

import React, { useState } from "react";
import { useRfqCart } from "@/contexts/RfqContext";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Ship, Trash2, MessageCircle, FileCheck2, Plus, Minus, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export function RfqBasketDrawer({ whatsappNumber = "905324196722" }: { whatsappNumber?: string }) {
  const { items, isDrawerOpen, setDrawerOpen, updateQuantity, removeItem, clearCart } = useRfqCart();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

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
  });

  const buildWhatsAppProformaUrl = () => {
    const lines = [
      `*AZUL GLOBAL TRADE — CONTAINER RFQ / PROFORMA INQUIRY*`,
      form.company_name ? `Company: ${form.company_name}` : "",
      form.destination_country
        ? `Destination: ${form.destination_country}${form.destination_port ? ` (${form.destination_port})` : ""}`
        : "",
      `Incoterm: ${form.preferred_incoterm} | Container: ${form.container_preference}`,
      `---`,
      ...items.map(
        (it, i) =>
          `${i + 1}. *${it.name}* — Qty: ${it.quantity}${it.hsCode ? ` (HS: ${it.hsCode})` : ""}`
      ),
      form.message ? `Notes: ${form.message}` : "",
    ].filter(Boolean);

    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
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
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit RFQ.");
      }

      setSubmittedRef(data.referenceCode || "RFQ-CONFIRMED");
      toast({
        title: `Proforma Request Logged (${data.referenceCode})`,
        description: "Our Export Engineering Desk will send your itemized FOB/CIF quotation within 4 business hours.",
      });
      clearCart();
    } catch (err: unknown) {
      toast({
        title: "Submission Error",
        description: err instanceof Error ? err.message : "Could not submit RFQ.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-slate-950 text-slate-100 border-slate-800">
        <SheetHeader className="border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-mono uppercase tracking-widest">
            <Ship className="h-4 w-4" />
            <span>Multi-Item Container Consolidation</span>
          </div>
          <SheetTitle className="text-xl font-bold text-white">
            Proforma Invoice & Container RFQ Basket
          </SheetTitle>
          <SheetDescription className="text-slate-400 text-sm">
            Combine multiple machines or commodities into a single 20&apos; / 40&apos; High Cube shipment under one Bill of Lading and EUR.1 / Origin dossier.
          </SheetDescription>
        </SheetHeader>

        {submittedRef && items.length === 0 ? (
          <div className="py-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
              <FileCheck2 className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-bold text-white">RFQ Logged: {submittedRef}</h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Our export engineers are preparing your container loading plan, HS Code schedule, and official FOB/CIF Proforma Invoice.
            </p>
            <Button
              variant="outline"
              className="border-slate-700 text-slate-200 hover:bg-slate-800"
              onClick={() => {
                setSubmittedRef(null);
                setDrawerOpen(false);
              }}
            >
              Continue Exploring Catalog
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Ship className="h-12 w-12 text-slate-700 mx-auto" />
            <p className="text-slate-300 font-medium">Your Container RFQ Basket is empty</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Add TMR feed mixers, tractor implements, processing lines, or bulk commodities to request a consolidated FOB/CIF proforma.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Items List */}
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white leading-snug">{item.name}</p>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400 font-mono">
                      {item.hsCode && (
                        <Badge variant="outline" className="border-slate-700 text-amber-300 text-[10px]">
                          HS {item.hsCode}
                        </Badge>
                      )}
                      {item.containerCapacity && (
                        <span className="truncate">{item.containerCapacity}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="h-7 w-7 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-bold text-white">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="h-7 w-7 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      className="h-7 w-7 rounded text-slate-400 hover:text-red-400 flex items-center justify-center ml-1"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Instant WhatsApp Option */}
            <a
              href={buildWhatsAppProformaUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 text-sm transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Send Consolidated List to WhatsApp Export Desk
            </a>

            {/* Official Proforma Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5 border-t border-slate-800 pt-5">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Or Request Formal Stamped Proforma Invoice (PDF)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-slate-300">Full Name *</Label>
                  <Input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    placeholder="Procurement Director"
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-300">Corporate Email *</Label>
                  <Input
                    required
                    type="email"
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    placeholder="import@company.com"
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-slate-300">Company / Dealership</Label>
                  <Input
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="Company Ltd."
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-300">WhatsApp / Phone *</Label>
                  <Input
                    required
                    value={form.phone_number}
                    onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                    placeholder="+254 / +213 / +1 ..."
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-slate-300">Destination Country *</Label>
                  <Input
                    required
                    value={form.destination_country}
                    onChange={(e) => setForm({ ...form, destination_country: e.target.value })}
                    placeholder="e.g. Kenya, Algeria, USA, Uzbekistan"
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-300">Discharge Port / City</Label>
                  <Input
                    value={form.destination_port}
                    onChange={(e) => setForm({ ...form, destination_port: e.target.value })}
                    placeholder="e.g. Mombasa, Algiers, Houston"
                    className="bg-slate-900 border-slate-800 text-white mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-slate-300">Incoterm</Label>
                  <select
                    value={form.preferred_incoterm}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        preferred_incoterm: e.target.value as "FOB" | "CIF" | "CFR" | "EXW" | "CIP",
                      })
                    }
                    className="w-full h-10 rounded-md bg-slate-900 border border-slate-800 px-3 text-sm text-white mt-1"
                  >
                    <option value="CIF">CIF (Cost, Insurance & Freight)</option>
                    <option value="CFR">CFR (Cost & Freight)</option>
                    <option value="FOB">FOB Turkish Port</option>
                    <option value="CIP">CIP Overland TIR / Rail</option>
                    <option value="EXW">EXW Factory</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs text-slate-300">Shipment Mode</Label>
                  <select
                    value={form.container_preference}
                    onChange={(e) => setForm({ ...form, container_preference: e.target.value })}
                    className="w-full h-10 rounded-md bg-slate-900 border border-slate-800 px-3 text-sm text-white mt-1"
                  >
                    <option value="40ft High Cube">1 × 40ft High Cube</option>
                    <option value="Multiple 40ft HC">Multi-Container Fleet</option>
                    <option value="20ft FCL">1 × 20ft FCL</option>
                    <option value="TIR Mega Trailer">13.6m TIR Mega-Trailer</option>
                    <option value="LCL / Trial Unit">Single Trial Unit</option>
                  </select>
                </div>
              </div>

              <div>
                <Label className="text-xs text-slate-300">Technical / L/C / Voltage / Tractor HP Notes</Label>
                <Textarea
                  rows={2}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Specify tractor HP, OEM branding color, L/C bank requirements, or PVoC inspection needs..."
                  className="bg-slate-900 border-slate-800 text-white mt-1"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold h-11"
              >
                {submitting ? "Submitting Proforma Request..." : "Submit Official Proforma Request"}
              </Button>

              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                Includes 8-Digit HS Codes, Packing List & CE/Origin Dossier
              </p>
            </form>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
