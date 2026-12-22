import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SiteNav from "@/components/landing/site-nav";
import { getPublicFarmer } from "@/services/farmer-public-service";
import ContactFarmerButton from "@/components/farmers/contact-farmer-button";

async function FarmerProfileData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const farmer = await getPublicFarmer(id); if (!farmer) notFound();
  return <><SiteNav /><main className="public-farmer-page"><div className="public-farmer-width"><nav className="public-farmer-crumb"><Link href="/">হোম</Link><span>/</span><Link href="/market">ফসল বাজার</Link><span>/</span>{farmer.name}</nav><section className="public-farmer-profile"><div className="public-farmer-photo">{farmer.profileImage ? <img src={farmer.profileImage} alt={farmer.name} /> : <span>{farmer.name.slice(0, 1)}</span>}</div><div>{farmer.verificationStatus === "verified" && <span className="public-farmer-verified">✓ যাচাইকৃত কৃষক</span>}<h1>{farmer.name}</h1><h2>{farmer.farmName}</h2><p>{farmer.district}, {farmer.upazila}</p><p>{farmer.farmAddress}</p>{farmer.farmingExperience > 0 && <small>কৃষিকাজের অভিজ্ঞতা {farmer.farmingExperience} বছর</small>}</div><div className="public-farmer-contact"><ContactFarmerButton farmerId={farmer.id} /></div></section><section className="public-farmer-about"><span className="buyer-eyebrow">কৃষকের কথা</span><h2>আমাদের খামার</h2><p>{farmer.description || "আমাদের খামারের তাজা ফসল সরাসরি ক্রেতাদের কাছে পৌঁছে দিই।"}</p></section><section className="public-farmer-listings"><div className="buyer-section-heading"><div><span className="buyer-eyebrow">সরাসরি খামার থেকে</span><h2>{farmer.name}-এর পণ্য</h2></div><Link className="buyer-primary" href="/market">বাজারে সব পণ্য</Link></div>{farmer.products.length ? <div className="buyer-market-grid">{farmer.products.map((product) => <article className="buyer-product-card" key={product.slug}><Link className="buyer-product-image" href={`/market/${encodeURIComponent(product.slug)}`}>{product.image ? <img src={product.image} alt={product.name} /> : <span>🌾</span>}<i>পাওয়া যাচ্ছে</i></Link><div className="buyer-product-copy"><small>{product.category} · {product.district}, {product.upazila}</small><h3><Link href={`/market/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h3><p>মজুত {product.quantity} {product.unit}</p><strong>৳{product.price} <small>/ {product.unit}</small></strong><div className="buyer-card-actions"><Link href={`/market/${encodeURIComponent(product.slug)}#contact-farmer`}>কৃষককে বার্তা</Link><Link className="buyer-order-btn" href={`/market/${encodeURIComponent(product.slug)}`}>বিস্তারিত</Link></div></div></article>)}</div> : <p className="buyer-empty-inline">এই মুহূর্তে সক্রিয় পণ্য নেই।</p>}</section></div></main></>;
}

export default function FarmerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="buyer-loading">কৃষকের প্রোফাইল লোড হচ্ছে…</main>}><FarmerProfileData params={params} /></Suspense>;
}
