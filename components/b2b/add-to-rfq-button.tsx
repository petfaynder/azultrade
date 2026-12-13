"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { useRfqCart } from "@/contexts/RfqContext";
import { Check, Plus, Ship } from "lucide-react";

interface AddToRfqButtonProps {
  product: {
    id: string;
    slug: string;
    silo_slug: string;
    name: string;
    hs_code?: string | null;
    moq?: string;
    container_capacity?: string | null;
    price?: string;
    image?: string;
  };
  addLabel?: string;
  addedLabel?: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}

export function AddToRfqButton({
  product,
  addLabel = "+ Add to RFQ",
  addedLabel = "In RFQ Container",
  size = "default",
  className = "",
}: AddToRfqButtonProps) {
  const { addItem, hasItem, setDrawerOpen } = useRfqCart();
  const inCart = hasItem(product.id);

  return (
    <Button
      type="button"
      size={size}
      onClick={() => {
        if (inCart) {
          setDrawerOpen(true);
        } else {
          addItem({
            productId: product.id,
            slug: product.slug,
            siloSlug: product.silo_slug,
            name: product.name,
            hsCode: product.hs_code,
            moq: product.moq,
            containerCapacity: product.container_capacity,
            priceDisplay: product.price,
            image: product.image,
          });
        }
      }}
      className={
        inCart
          ? `bg-emerald-600 hover:bg-emerald-500 text-white font-semibold ${className}`
          : `bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold ${className}`
      }
    >
      {inCart ? (
        <>
          <Check className="h-4 w-4 mr-1.5" />
          {addedLabel}
        </>
      ) : (
        <>
          <Ship className="h-4 w-4 mr-1.5" />
          {addLabel}
        </>
      )}
    </Button>
  );
}
