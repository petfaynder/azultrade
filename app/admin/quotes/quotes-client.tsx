"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ProductInfo {
  id: string;
  name: string;
  manufacturer: string;
}

interface QuoteItem {
  quantity: number;
  notes: string | null;
  products: ProductInfo[] | null;
}

export interface Quote {
  id: string;
  reference_code?: string;
  customer_name: string;
  customer_email: string;
  company_name: string | null;
  phone_number: string | null;
  destination_country?: string | null;
  destination_port?: string | null;
  preferred_incoterm?: string | null;
  container_preference?: string | null;
  message: string | null;
  status: string;
  created_at: string;
  quote_items: QuoteItem[];
}

export default function QuotesClient({ initialQuotes }: { initialQuotes: Quote[] }) {
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const { toast } = useToast();
  const router = useRouter();

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const response = await fetch(`/api/admin/quotes/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) throw new Error("Failed to update status");

      toast({ title: "Updated", description: `RFQ marked as ${status}.` });
      setQuotes((prev) => prev.map((q) => (q.id === id ? { ...q, status } : q)));
      router.refresh();
    } catch {
      toast({
        title: "Error",
        description: "Could not update RFQ status.",
        variant: "destructive",
      });
    }
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ref / Buyer</TableHead>
          <TableHead>Destination & Incoterm</TableHead>
          <TableHead>Container Items</TableHead>
          <TableHead className="hidden lg:table-cell">Notes</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {quotes.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="text-center py-10 text-slate-500">
              No Container RFQ / Proforma requests logged yet.
            </TableCell>
          </TableRow>
        ) : (
          quotes.map((quote) => (
            <TableRow key={quote.id}>
              <TableCell>
                {quote.reference_code && (
                  <div className="text-xs font-mono text-amber-600 font-bold">
                    {quote.reference_code}
                  </div>
                )}
                <div className="font-semibold">{quote.customer_name}</div>
                <div className="text-xs text-slate-500">
                  {quote.company_name || quote.customer_email}
                </div>
                {quote.phone_number && (
                  <div className="text-xs font-mono text-slate-500">{quote.phone_number}</div>
                )}
              </TableCell>
              <TableCell className="text-xs">
                <div className="font-semibold text-slate-800">
                  {quote.destination_country || "Global"}{" "}
                  {quote.destination_port ? `(${quote.destination_port})` : ""}
                </div>
                <div className="font-mono text-slate-500">
                  {quote.preferred_incoterm || "CIF"} · {quote.container_preference || "FCL"}
                </div>
              </TableCell>
              <TableCell className="text-xs space-y-1">
                {quote.quote_items.map((item, index) => {
                  const product = item.products?.[0];
                  return (
                    <div key={index}>
                      <strong>{item.quantity} ×</strong>{" "}
                      {product?.id ? (
                        <Link
                          href={`/en/products/${product.id}`}
                          className="text-amber-700 hover:underline font-medium"
                          target="_blank"
                        >
                          {product.name}
                        </Link>
                      ) : (
                        <span>{product?.name || "Custom Item"}</span>
                      )}
                    </div>
                  );
                })}
              </TableCell>
              <TableCell className="hidden lg:table-cell max-w-xs truncate text-xs text-slate-600">
                {quote.message || "—"}
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="font-mono uppercase text-xs">
                  {quote.status}
                </Badge>
              </TableCell>
              <TableCell className="text-xs font-mono">
                {new Date(quote.created_at).toISOString().split("T")[0]}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleStatusChange(quote.id, "proforma_sent")}>
                      Mark Proforma Sent
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleStatusChange(quote.id, "negotiating")}>
                      Mark Negotiating
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleStatusChange(quote.id, "won")}>
                      Mark Deal Won
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleStatusChange(quote.id, "archived")}>
                      Archive
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
