"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Save, Building2 } from "lucide-react";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({
    companyName: "Azul Global Trade",
    legalName: "Azul Global Trade Foreign Trade & Machinery Export",
    tagline: "Turkish Industrial & Agricultural Export Consolidation",
    canonicalDomain: "https://www.azulglobaltrade.com",
    whatsappE164: "905324196722",
    phoneDisplay: "+90 532 419 67 22",
    exportEmail: "info@azulglobaltrade.com",
    headquartersAddress: "Istanbul Foreign Trade Complex, Export Operations Desk, Türkiye",
    exportPorts: "Mersin · Izmir (Aliaga) · Istanbul (Ambarli) · Iskenderun",
    operatingHours: "Mon–Sat 08:30–19:00 (GMT+3) · 24/7 Export Desk via WhatsApp",
    countriesServedCount: "50+",
    verifiedFactoriesCount: "150+",
    containerLoadingsAccuracy: "CE & ISO 9001",
  });

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) setProfile(d.profile);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      toast({ title: "Saved", description: "Corporate export profile updated." });
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Could not save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="h-6 w-6 text-amber-600" />
          <span>Corporate Export Profile & Contact Settings</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Controls live WhatsApp export desk numbers, ports of loading, and Organization JSON-LD schema across all 5 languages.
        </p>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold">Global Storefront Identity</CardTitle>
          <CardDescription>Canonical domain: https://www.azulglobaltrade.com</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Brand Name</Label>
                <Input
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Legal Entity Name</Label>
                <Input
                  value={profile.legalName}
                  onChange={(e) => setProfile({ ...profile, legalName: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>WhatsApp Number (E.164 Digits Only)</Label>
                <Input
                  value={profile.whatsappE164}
                  onChange={(e) => setProfile({ ...profile, whatsappE164: e.target.value })}
                  placeholder="905324196722"
                  className="mt-1 font-mono"
                />
              </div>
              <div>
                <Label>Display Phone</Label>
                <Input
                  value={profile.phoneDisplay}
                  onChange={(e) => setProfile({ ...profile, phoneDisplay: e.target.value })}
                  className="mt-1 font-mono"
                />
              </div>
              <div>
                <Label>Export Email</Label>
                <Input
                  value={profile.exportEmail}
                  onChange={(e) => setProfile({ ...profile, exportEmail: e.target.value })}
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div>
              <Label>Turkish Export Loading Ports</Label>
              <Input
                value={profile.exportPorts}
                onChange={(e) => setProfile({ ...profile, exportPorts: e.target.value })}
                className="mt-1"
              />
            </div>

            <div>
              <Label>Headquarters Address</Label>
              <Input
                value={profile.headquartersAddress}
                onChange={(e) => setProfile({ ...profile, headquartersAddress: e.target.value })}
                className="mt-1"
              />
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving..." : "Save Corporate Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
