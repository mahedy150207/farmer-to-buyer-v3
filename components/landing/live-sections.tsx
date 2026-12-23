import { getFeaturedFarmers, getFeaturedProducts, getMarketplaceStats, getTodayMarketPrices } from "@/services/landing-data";
import Link from "next/link";

const number = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const money = (value: number) => `৳${number(value)}`;

function EmptyState({ available, label }: { available: boolean; label: string }) {
  return <div className="empty-state"><span aria-hidden="true">{available ? "🌱" : "⌁"}</span><p>{available ? `${label} এখনও যোগ করা হয়নি।` : "তথ্য আনতে সাময়িক সমস্যা হয়েছে। কিছুক্ষণ পর আবার দেখুন।"}</p></div>;
}

export async function FeaturedProducts() {
  const { available, items } = await getFeaturedProducts();
  const fallback: Record<string, string> = { ধান: "/images/categories/rice.jpg", চাল: "/images/categories/rice.jpg", গম: "/images/categories/rice.jpg", ভুট্টা: "/images/categories/rice.jpg", আলু: "/images/products/potato.jpg", পেঁয়াজ: "/images/categories/veg.jpg", রসুন: "/images/categories/veg.jpg", মরিচ: "/images/products/chilli.jpg", শাকসবজি: "/images/categories/veg.jpg", ফলমূল: "/images/categories/fruit.jpg", ডাল: "/images/categories/rice.jpg", "মাছ ও জলজ": "/images/categories/fish.jpg", "দুধ ও দুগ্ধজাত": "/images/categories/dairy.jpg", মসলা: "/images/categories/spice.jpg", "মাংস ও পোলট্রি": "/images/categories/meat.jpg", "অন্যান্য ফসল": "/images/categories/veg.jpg", সবজি: "/images/products/cauliflower.jpg", ফল: "/images/categories/fruit.jpg", মাছ: "/images/products/fish.jpg", মাংস: "/images/products/beef.jpg", দুগ্ধ: "/images/categories/dairy.jpg" };
  return <div className="product-grid">
    {items.length ? items.map((product) => {
      const image = product.image || fallback[product.category] || "/images/categories/veg.jpg";
      return <article className="product-card" key={product.id}>
        <Link href={`/market/${encodeURIComponent(product.slug)}`} className="product-image" aria-label={`${product.name} বিস্তারিত দেখুন`}>{image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="no-image">🌾<span>ছবি যোগ করা হয়নি</span></div>}<span className="product-badge">তাজা ফসল</span></Link>
        <div className="product-info"><div className="product-category">{product.category}</div><h3><Link href={`/market/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h3><p className="product-location">⌖ {product.district}{product.upazila ? `, ${product.upazila}` : ""}</p><div className="product-bottom"><strong>{money(product.price)} <small>/ {product.unit}</small></strong><Link href={`/market/${encodeURIComponent(product.slug)}`} aria-label={`${product.name} বিস্তারিত দেখুন`}>কিনুন / দেখুন <span aria-hidden="true">↗</span></Link></div></div>
      </article>;
    }) : <EmptyState available={available} label="কোনো পণ্য" />}
  </div>;
}

export async function FeaturedFarmers() {
  const { available, items } = await getFeaturedFarmers();
  return <div className="farmer-grid">
    {items.length ? items.map((farmer) => <Link href={`/farmers/${farmer.id}`} className="farmer-card" key={farmer.id} aria-label={`${farmer.name}-এর বিস্তারিত প্রোফাইল দেখুন`}>
      {farmer.image ? <img className="farmer-photo" src={farmer.image} alt={farmer.name} loading="lazy" /> : <div className="farmer-initial" aria-hidden="true">{farmer.name.slice(0, 1)}</div>}
      <div className="farmer-details">
        <span className="verified-pill"><span>✓</span> প্রোফাইল দেখুন</span>
        <h3>{farmer.name}</h3>
        <p>{farmer.farmName || "কৃষি খামার"}</p>
        <div className="farmer-meta"><span>⌖ {farmer.district}</span>{farmer.experience ? <span>{number(farmer.experience)} বছরের অভিজ্ঞতা</span> : <span>বিস্তারিত ↗</span>}</div>
      </div>
    </Link>) : <EmptyState available={available} label="কৃষক" />}
  </div>;
}

export async function TodayMarketPrices() {
  const { available, items } = await getTodayMarketPrices();
  return <div className="price-panel">
    <div className="price-panel-heading"><div><span className="eyebrow eyebrow-light">আজকের বাজার</span><h3>কৃষিপণ্যের ন্যায্য দর</h3><p>সারাদেশের বাজার থেকে হালনাগাদ তথ্য</p></div><span className="live-dot">সর্বশেষ দর</span></div>
    {items.length ? <div className="price-table-wrap"><table className="price-table"><thead><tr><th>পণ্য</th><th>এলাকা</th><th>সর্বনিম্ন</th><th>গড় দর</th><th>সর্বোচ্চ</th><th>উৎস ও সময়</th></tr></thead><tbody>{items.map((item) => <tr key={`${item.productName}-${item.district}`}><td><strong>{item.productName}</strong><small>প্রতি {item.unit}</small></td><td>{item.district}<small>{item.upazila}</small></td><td>{money(item.minPrice)}</td><td className="average-price">{money(item.averagePrice)}</td><td>{money(item.maxPrice)}</td><td><small>{item.source}</small><small>{new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(item.recordedAt))}</small></td></tr>)}</tbody></table></div> : <EmptyState available={available} label="আজকের বাজারদর" />}
    <p className="price-note">দাম পণ্য ও এলাকার ভিত্তিতে পরিবর্তিত হতে পারে।</p>
  </div>;
}

export async function MarketplaceStats() {
  const stats = await getMarketplaceStats();
  return <div className="stats-grid">
    <div><span>{number(stats.products)}+</span><p>বাজারে ফসল</p></div>
    <div><span>{number(stats.farmers)}+</span><p>নিবন্ধিত কৃষক</p></div>
    <div><span>{number(stats.orders)}+</span><p>সম্পন্ন অর্ডার</p></div>
    <div><span>{number(stats.districts)}+</span><p>জেলায় কার্যক্রম</p></div>
    {!stats.available && <p className="stats-note">সরাসরি ডেটাবেসের তথ্য দেখাতে সংযোগ প্রয়োজন।</p>}
  </div>;
}

export function DataSectionFallback() { return <div className="data-loading" aria-label="তথ্য লোড হচ্ছে"><span /><span /><span /></div>; }
