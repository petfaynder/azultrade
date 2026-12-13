"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Ship, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-950 px-4">
      <Card className="w-full max-w-md bg-slate-900 border-slate-800 text-white shadow-2xl">
        <CardHeader className="space-y-3 text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center mx-auto font-black">
            <Ship className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-extrabold">
            Azul Global Trade — Admin Console
          </CardTitle>
          <p className="text-xs font-mono text-slate-400">
            Multi-Silo B2B Export & Autonomous SEO Command
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-slate-300">
                Corporate Admin Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@azulglobaltrade.com"
                required
                disabled={loading}
                className="bg-slate-950 border-slate-800 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-slate-300">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                className="bg-slate-950 border-slate-800 text-white"
              />
            </div>
            {error && (
              <p className="text-red-400 text-xs font-mono bg-red-950/50 border border-red-900 p-2.5 rounded">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold h-11"
              disabled={loading}
            >
              {loading ? "Authenticating..." : "Sign In to Export Command"}
            </Button>
            <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 pt-2">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span>HTTP-Only JWT Session · Protected B2B Supplier Vault</span>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
