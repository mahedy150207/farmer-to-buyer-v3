import { notFound } from "next/navigation";
import Link from "next/link";
import SiteNav from "@/components/landing/site-nav";
import ProductGallery from "@/components/market/product-gallery";
import ProductContactPanel from "@/components/market/product-contact-panel";
import ProductOrderPanel from "@/components/market/product-order-panel";
import { getCurrentUser } from "@/lib/authorization";
import { getMarketplaceProduct } from "@/services/market-service";

type Params = Promise<{ slug: string }>;
const number = (value: number) => new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value);
const money = (value: number) => `৳${number(value)}`;
const fallbacks: Record<string, string> = { ধান: "/images/categories/rice.jpg", চাল: "/images/categories/rice.jpg", গম: "/images/categories/rice.jpg", ভুট্টা: "/images/categories/rice.jpg", আলু: "/images/products/potato.jpg", পেঁয়াজ: "/images/categories/veg.jpg", রসুন: "/images/categories/veg.jpg", মরিচ: "/images/products/chilli.jpg", শাকসবজি: "/images/categories/veg.jpg", ফলমূল: "/images/categories/fruit.jpg", ডাল: "/images/categories/rice.jpg", "মাছ ও জলজ": "/images/categories/fish.jpg", "দুধ ও দুগ্ধজাত": "/images/categories/dairy.jpg", মসলা: "/images/categories/spice.jpg", "মাংস ও পোলট্রি": "/images/categories/meat.jpg", "অন্যান্য ফসল": "/images/categories/veg.jpg" };

export default async function ProductDetail({ params }: { params: Params }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) notFound();
  const [product, viewer] = await Promise.all([getMarketplaceProduct(slug), getCurrentUser()]);
  if (!product) notFound();
  const available = product.availableQuantity > 0 && product.status === "active";
  const harvest = product.harvestDate ? new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(product.harvestDate)) : "তথ্য দেওয়া হয়নি";
  const loginPath = `/login?${new URLSearchParams({ next: `/market/${product.slug}#contact-farmer` }).toString()}`;
  return <><SiteNav /><main className="market-detail-page"><div className="market-detail-width">
    <nav className="market-breadcrumb" aria-label="পথনির্দেশ"><Link href="/">হোম</Link><span>/</span><Link href="/market">ফসল বাজার</Link><span>/</span><span>{product.name}</span></nav>
    <div className="product-detail-layout"><ProductGallery images={product.images} name={product.name} fallback={fallbacks[product.category] ?? "/images/categories/veg.jpg"} />
      <section className="product-detail-copy"><span className="detail-category">{product.category}</span><h1>{product.name}</h1><p className="detail-location">⌖ {product.district}, {product.upazila}</p>
        <div className="detail-price-row"><strong>{money(product.price)}</strong><span>/ {product.unit}</span><span className={available ? "availability available" : "availability unavailable"}>{available ? "● মজুত আছে" : "● মজুত শেষ"}</span></div>
        <p className="detail-description">{product.description || "এই পণ্যের বিস্তারিত তথ্যের জন্য কৃষকের সঙ্গে সরাসরি যোগাযোগ করুন।"}</p>
        <div className="detail-facts"><div><span>উপলব্ধ পরিমাণ</span><strong>{number(product.availableQuantity)} {product.unit}</strong></div><div><span>মোট পরিমাণ</span><strong>{number(product.quantity)} {product.unit}</strong></div><div><span>ফসল তোলার সময়</span><strong>{harvest}</strong></div><div><span>অবস্থান</span><strong>{product.district}, {product.upazila}</strong></div></div>
        <section className="detail-farmer"><div className="detail-farmer-avatar">{product.farmer.profileImage ? <img src={product.farmer.profileImage} alt={product.farmer.name} /> : <span>{product.farmer.name.slice(0, 1)}</span>}</div><div><span>এই পণ্যের কৃষক</span><h2>{product.farmer.name}</h2>{product.farmer.farmName && <p>{product.farmer.farmName}</p>}<small>⌖ {product.farmer.district}, {product.farmer.upazila}</small></div>{product.farmer.verificationStatus === "verified" ? <span className="detail-verified">✓ যাচাইকৃত</span> : <span className="detail-verified detail-pending">যাচাই অপেক্ষায়</span>}</section>
        {product.farmer.description && <p className="farmer-description">{product.farmer.description}</p>}
        <div className="detail-contact" id="order-product"><h2>সরাসরি অর্ডার করুন</h2>{available ? <ProductOrderPanel productId={product.id} productName={product.name} unit={product.unit} price={product.price} availableQuantity={product.availableQuantity} defaultDistrict={viewer?.district || product.district} defaultUpazila={viewer?.upazila || product.upazila} defaultAddress={viewer?.address || ""} viewerRole={viewer?.role ?? null} loginPath={loginPath} /> : <p className="sold-out-note">এই পণ্যটি আপাতত মজুত নেই।</p>}</div>
        <div className="detail-contact" id="contact-farmer"><h2>কৃষকের সঙ্গে যোগাযোগ</h2>{available ? <ProductContactPanel slug={product.slug} viewerRole={viewer?.role ?? null} loginPath={loginPath} /> : <p className="sold-out-note">এই পণ্যটি আপাতত পাওয়া যাচ্ছে না।</p>}</div>
      </section>
    </div>
  </div></main></>;
}
