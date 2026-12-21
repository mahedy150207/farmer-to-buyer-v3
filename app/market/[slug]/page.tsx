import { Suspense } from "react";
import ProductDetail from "@/components/market/product-detail";

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<main className="market-loading">পণ্যের তথ্য লোড হচ্ছে…</main>}><ProductDetail params={params} /></Suspense>;
}
