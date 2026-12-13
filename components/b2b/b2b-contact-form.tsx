"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Send, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export function B2bContactForm() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    company_name: "",
    country: "",
    phone_number: "",
    subject: "",
    message_content: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to send inquiry.");
      }
      setSent(true);
      toast({
        title: "Export Inquiry Logged",
        description: "Our Export Engineering Desk will reply within 4 business hours.",
      });
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Could not send message.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
        <h3 className="text-xl font-bold text-slate-900">Export Inquiry Received</h3>
        <p className="text-sm text-slate-600">
          An export specialist assigned to your region will respond with technical datasheets and FOB/CIF container terms shortly.
        </p>
        <Button variant="outline" onClick={() => setSent(false)}>
          Send Another Inquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label>Full Name *</Label>
          <Input
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="Procurement / Dealership Director"
            className="mt-1"
          />
        </div>
        <div>
          <Label>Corporate Email *</Label>
          <Input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="buyer@company.com"
            className="mt-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <Label>Company Name</Label>
          <Input
            value={form.company_name}
            onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            placeholder="AgriTech Imports Ltd."
            className="mt-1"
          />
        </div>
        <div>
          <Label>Destination Country *</Label>
          <Input
            required
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            placeholder="Kenya, Algeria, USA..."
            className="mt-1"
          />
        </div>
        <div>
          <Label>WhatsApp / Phone</Label>
          <Input
            value={form.phone_number}
            onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
            placeholder="+..."
            className="mt-1"
          />
        </div>
      </div>

      <div>
        <Label>Inquiry Subject & Target Division *</Label>
        <Input
          required
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="e.g. 40ft HC Container Quote — 12m3 TMR Mixers & Boron Disc Harrows (CIF Mombasa)"
          className="mt-1"
        />
      </div>

      <div>
        <Label>Technical Specifications, Quantities & Discharge Port *</Label>
        <Textarea
          required
          rows={5}
          value={form.message_content}
          onChange={(e) => setForm({ ...form, message_content: e.target.value })}
          placeholder="Please specify target quantities, tractor HP range, preferred Incoterm (FOB / CIF / CFR / CIP), and destination port..."
          className="mt-1"
        />
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="w-full bg-slate-950 hover:bg-amber-500 hover:text-slate-950 text-white font-bold h-12"
      >
        <Send className="h-4 w-4 mr-2" />
        {loading ? "Dispatching to Export Desk..." : "Submit B2B Export Inquiry"}
      </Button>
    </form>
  );
}
