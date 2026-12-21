import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import SiteNav from "@/components/landing/site-nav";
import MarketResults from "@/components/market/market-results";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = {
  title: "ফসল বাজার | কৃষিবন্ধু",
  description: "যাচাইকৃত কৃষকদের তাজা ফসল খুঁজুন, দাম ও অবস্থান অনুযায়ী বাছাই করুন এবং সরাসরি যোগাযোগ করুন।",
};

export default function MarketPage({ searchParams }: { searchParams: SearchParams }) {
  return <><SiteNav /><main className="market-page"><header className="market-hero"><div className="market-width"><nav className="market-breadcrumb" aria-label="পথনির্দেশ"><Link href="/">হোম</Link><span>/</span><span>ফসল বাজার</span></nav><span className="market-eyebrow">খেত থেকে সরাসরি</span><h1>তাজা ফসলের <em>বাজার</em></h1><p>বাংলাদেশের যাচাইকৃত কৃষকদের পণ্য খুঁজুন, তুলনা করুন এবং সরাসরি যোগাযোগ করুন।</p></div></header>
    <section className="market-width market-content"><Suspense fallback={<div className="market-loading">বাজারের পণ্য লোড হচ্ছে…</div>}><MarketResults searchParams={searchParams} /></Suspense></section>
  </main></>;
}
