"use client";

import { useEffect } from "react";

import { trackEvent } from "@/lib/analytics-client";

export default function ProductViewTracker({ handle }: { handle: string }) {
  useEffect(() => {
    trackEvent("store_product_view", `/store/products/${handle}`);
  }, [handle]);
  return null;
}
