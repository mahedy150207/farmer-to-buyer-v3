import Link from "next/link";
import ProductImage from "@/components/market/product-image";
import { PRODUCT_CATEGORIES, getMarketplaceData, parseMarketFilters, type MarketFilters } from "@/services/market-service";

type SearchParams = Record<string, string | string[] | undefined>;
const number = (value: number) => new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value);
const money = (value: number) => `৳${number(value)}`;
const fallbackImages: Record<string, string> = { ধান: "/images/categories/rice.jpg", চাল: "/images/categories/rice.jpg", গম: "/images/categories/rice.jpg", ভুট্টা: "/images/categories/rice.jpg", আলু: "/images/products/potato.jpg", পেঁয়াজ: "/images/categories/veg.jpg", রসুন: "/images/categories/veg.jpg", মরিচ: "/images/products/chilli.jpg", শাকসবজি: "/images/categories/veg.jpg", ফলমূল: "/images/categories/fruit.jpg", ডাল: "/images/categories/rice.jpg", "মাছ ও জলজ": "/images/categories/fish.jpg", "দুধ ও দুগ্ধজাত": "/images/categories/dairy.jpg", মসলা: "/images/categories/spice.jpg", "মাংস ও পোলট্রি": "/images/categories/meat.jpg", "অন্যান্য ফসল": "/images/categories/veg.jpg" };

function pageUrl(filters: MarketFilters, page: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: filters.q, category: filters.category, district: filters.district, upazila: filters.upazila, minPrice: filters.minPrice?.toString() ?? "", maxPrice: filters.maxPrice?.toString() ?? "", minQuantity: filters.minQuantity?.toString() ?? "", sort: filters.sort, page: String(page) })) if (value) params.set(key, value);
  return `/market?${params.toString()}`;
}

export default async function MarketResults({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const parsed = parseMarketFilters(await searchParams);
  let data: Awaited<ReturnType<typeof getMarketplaceData>>;
  try { data = await getMarketplaceData(parsed.filters); }
  catch { return <div className="market-unavailable" role="status">বাজারের তথ্য এই মুহূর্তে পাওয়া যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।</div>; }
  const filters = { ...parsed.filters, page: data.page };
  return <>
    <form key={`${filters.q}|${filters.category}|${filters.district}|${filters.upazila}|${filters.minPrice ?? ""}|${filters.maxPrice ?? ""}|${filters.minQuantity ?? ""}|${filters.sort}`} action="/market" method="get" className="market-filter-panel">
      <label className="market-search">পণ্য খুঁজুন<input type="search" name="q" defaultValue={filters.q} placeholder="যেমন: আলু, ধান, মরিচ" maxLength={100} /></label>
      <label>বিভাগ<select name="category" defaultValue={filters.category}><option value="">সব বিভাগ</option>{PRODUCT_CATEGORIES.map((category) => <option value={category} key={category}>{category}</option>)}</select></label>
      <label>জেলা<select name="district" defaultValue={filters.district}><option value="">সব জেলা</option>{data.districts.map((district) => <option key={district} value={district}>{district}</option>)}</select></label>
      <label>উপজেলা<select name="upazila" defaultValue={filters.upazila}><option value="">সব উপজেলা</option>{data.upazilas.map((upazila) => <option key={upazila} value={upazila}>{upazila}</option>)}</select></label>
      <label>সর্বনিম্ন দাম<input type="number" name="minPrice" min="0" step="0.01" defaultValue={filters.minPrice ?? ""} placeholder="৳ থেকে" /></label>
      <label>সর্বোচ্চ দাম<input type="number" name="maxPrice" min="0" step="0.01" defaultValue={filters.maxPrice ?? ""} placeholder="৳ পর্যন্ত" /></label>
      <label>সর্বনিম্ন মজুত<input type="number" name="minQuantity" min="0" step="0.01" defaultValue={filters.minQuantity ?? ""} placeholder="পরিমাণ" /></label>
      <label>সাজান<select name="sort" defaultValue={filters.sort}><option value="latest">সর্বশেষ তালিকাভুক্ত</option><option value="price-asc">দাম: কম থেকে বেশি</option><option value="price-desc">দাম: বেশি থেকে কম</option></select></label>
      <div className="filter-actions"><button className="market-submit" type="submit">ফলাফল দেখুন <span aria-hidden="true">⌕</span></button><Link className="market-reset" href="/market">ফিল্টার মুছুন</Link></div>
    </form>
    {parsed.errors.length > 0 && <div className="filter-errors" role="alert">{parsed.errors.map((error) => <p key={error}>{error}</p>)}</div>}
    {filters.category && <div className="market-active-filters" role="status"><span className="market-active-chip">বিভাগ: <strong>{filters.category}</strong><Link href="/market" aria-label="বিভাগ ফিল্টার মুছুন">×</Link></span></div>}
    <div className="market-result-line"><p><strong>{number(data.total)}</strong>টি পণ্য পাওয়া গেছে{data.total > 0 && <span className="market-range"> · দেখানো হচ্ছে {number((data.page - 1) * 12 + 1)}–{number(Math.min(data.page * 12, data.total))}</span>}</p><span>পৃষ্ঠা {number(data.page)} / {number(Math.max(data.totalPages, 1))}</span></div>
    {data.items.length ? <div className="market-grid">{data.items.map((product) => <article className="market-card" key={product.id}>
      <Link href={`/market/${encodeURIComponent(product.slug)}`} className="market-card-image" aria-label={`${product.name} বিস্তারিত দেখুন`}>
        {product.image || fallbackImages[product.category] ? <ProductImage src={product.image || fallbackImages[product.category]} fallback={fallbackImages[product.category] ?? "/images/categories/veg.jpg"} alt={product.name} loading="lazy" /> : <div className="market-no-image">🌾<span>ছবি নেই</span></div>}
        <span className="market-available">{product.availableQuantity > 0 ? "পাওয়া যাচ্ছে" : "মজুত শেষ"}</span>
      </Link>
      <div className="market-card-content"><div className="market-card-kicker"><span>{product.category}</span><span>⌖ {product.district}, {product.upazila}</span></div><h2><Link href={`/market/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h2>
        <p className="market-farmer-name"><span className="market-farmer-avatar">{product.farmer.name.slice(0, 1)}</span>কৃষক: <strong>{product.farmer.name}</strong></p>
        <div className="market-stock"><span>উপলব্ধ পরিমাণ</span><strong>{number(product.availableQuantity)} {product.unit}</strong></div>
        <div className="market-card-footer"><strong className="market-price">{money(product.price)}<small> / {product.unit}</small></strong><div><Link className="market-detail-btn" href={`/market/${encodeURIComponent(product.slug)}`}>বিস্তারিত</Link><Link className="market-contact-btn" href={`/market/${encodeURIComponent(product.slug)}#contact-farmer`}>কৃষকের সাথে কথা বলুন</Link></div></div>
      </div>
    </article>)}</div> : <div className="market-empty"><span>⌕</span><h2>{filters.category ? `“${filters.category}” বিভাগে এখনো কোনো পণ্য নেই` : "মিলছে না কোনো পণ্য"}</h2><p>{filters.category ? "এই বিভাগে এখনো কোনো কৃষক পণ্য যোগ করেননি। অন্য বিভাগ বা সব পণ্য দেখুন।" : "অন্য শব্দ বা ফিল্টার দিয়ে আবার খুঁজে দেখুন।"}</p><Link className="button button-green" href="/market">সব পণ্য দেখুন</Link></div>}
    {data.totalPages > 1 && <nav className="market-pagination" aria-label="পণ্যের পৃষ্ঠা">
      {data.page > 1 ? <Link className="market-page-nav" href={pageUrl(filters, data.page - 1)}>← আগের</Link> : <span className="market-page-nav disabled" aria-disabled="true">← আগের</span>}
      <div className="market-page-numbers">
        {Array.from({ length: data.totalPages }, (_, i) => i + 1)
          .filter((p) => p === 1 || p === data.totalPages || Math.abs(p - data.page) <= 1)
          .reduce<Array<number | "gap">>((acc, p, idx, arr) => {
            if (idx > 0 && p - arr[idx - 1] > 1) acc.push("gap");
            acc.push(p);
            return acc;
          }, [])
          .map((item, idx) => item === "gap"
            ? <span className="market-page-gap" key={`gap-${idx}`}>…</span>
            : item === data.page
              ? <span className="market-page-num active" aria-current="page" key={item}>{number(item)}</span>
              : <Link className="market-page-num" href={pageUrl(filters, item)} key={item}>{number(item)}</Link>)}
      </div>
      {data.page < data.totalPages ? <Link className="market-page-nav" href={pageUrl(filters, data.page + 1)}>পরের →</Link> : <span className="market-page-nav disabled" aria-disabled="true">পরের →</span>}
    </nav>}
  </>;
}
