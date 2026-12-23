import Link from "next/link";
import { Suspense } from "react";
import Image from "next/image";
import SiteNav from "@/components/landing/site-nav";
import ContactForm from "@/components/landing/contact-form";
import CurrentYear from "@/components/landing/current-year";
import { DataSectionFallback, FeaturedFarmers, FeaturedProducts, MarketplaceStats, TodayMarketPrices } from "@/components/landing/live-sections";

const categories = [
  { name: "তাজা সবজি", category: "শাকসবজি", detail: "খেত থেকে সরাসরি", image: "/images/categories/veg.jpg", icon: "✳" },
  { name: "মৌসুমি ফল", category: "ফলমূল", detail: "মৌসুমের সেরা স্বাদ", image: "/images/categories/fruit.jpg", icon: "◉" },
  { name: "মাছ ও জলজ", category: "মাছ ও জলজ", detail: "নদী ও ঘেরের তাজা মাছ", image: "/images/categories/fish.jpg", icon: "≈" },
  { name: "চাল ও শস্য", category: "চাল", detail: "দেশি জাতের শস্য", image: "/images/categories/rice.jpg", icon: "⌁" },
  { name: "দুধ ও দুগ্ধজাত", category: "দুধ ও দুগ্ধজাত", detail: "খাঁটি ও পুষ্টিকর", image: "/images/categories/dairy.jpg", icon: "◌" },
  { name: "মসলা", category: "মসলা", detail: "ঘ্রাণে ও স্বাদে অনন্য", image: "/images/categories/spice.jpg", icon: "✺" },
  { name: "মাংস ও পোলট্রি", category: "মাংস ও পোলট্রি", detail: "বিশ্বস্ত খামার থেকে", image: "/images/categories/meat.jpg", icon: "⌖" },
];

function Arrow() { return <span className="arrow" aria-hidden="true">↗</span>; }

export default function Home() {
  return <>
    <SiteNav />
    <main>
      <section className="hero" id="home" aria-labelledby="hero-title">
        <Image src="/images/hero-farmer.jpg" alt="বাংলাদেশের সবুজ ধানক্ষেতে ফসল হাতে এক কৃষক" fill priority sizes="100vw" className="hero-photo" />
        <div className="hero-shade" />
        <div className="hero-content page-width">
          <div className="hero-copy">
            <span className="hero-kicker"><i /> বাংলাদেশের কৃষির নতুন ঠিকানা</span>
            <h1 id="hero-title">কৃষক ও ক্রেতার<br /><em>সরাসরি সংযোগ</em></h1>
            <p>খেতের তাজা ফসল, কৃষকের ন্যায্য দাম—বাংলাদেশের কৃষি বাজারকে যুক্ত করি এক ছাদের নিচে।</p>
            <div className="hero-actions"><Link className="button button-yellow" href="/register/farmer">ফসল বিক্রি করুন <Arrow /></Link><Link className="button button-outline" href="#products">ফসল কিনুন <Arrow /></Link></div>
            <div className="hero-trust"><span className="trust-avatars"><b>ক</b><b>ক</b><b>ক</b></span><span><strong>বিশ্বাসের বাজার, সবার জন্য</strong><small>কৃষক থেকে আপনার দোরগোড়ায়</small></span></div>
          </div>
          <Link href="/market" className="hero-note"><span className="note-icon">✳</span><span><strong>তাজা ফসল</strong><small>সরাসরি কৃষকের খেত থেকে</small></span><Arrow /></Link>
        </div>
        <Link className="scroll-cue" href="#products"><span /> নিচে দেখুন</Link>
      </section>

      <section className="promise-strip page-width" aria-label="আমাদের প্রতিশ্রুতি">
        <div><span className="promise-icon">✦</span><span><strong>কৃষকের ন্যায্য দাম</strong><small>মধ্যস্বত্বভোগী ছাড়াই</small></span></div>
        <div><span className="promise-icon">⌂</span><span><strong>খাঁটি ও তাজা পণ্য</strong><small>যাচাইকৃত উৎস থেকে</small></span></div>
        <div><span className="promise-icon">↗</span><span><strong>সহজ সরাসরি কেনাবেচা</strong><small>কৃষক ও ক্রেতা একই বাজারে</small></span></div>
        <div><span className="promise-icon">♡</span><span><strong>দেশের কৃষির পাশে</strong><small>স্থানীয় উৎপাদনে আস্থা</small></span></div>
      </section>

      <section className="section page-width" id="products">
        <div className="section-heading"><div><span className="eyebrow">খেতের আজকের পসরা</span><h2>তাজা ফসলের <em>বাজার</em></h2><p>কৃষকের কাছ থেকে সরাসরি—আপনার পছন্দের পণ্য খুঁজে নিন।</p></div><Link className="text-link" href="/market">সকল পণ্য দেখুন <Arrow /></Link></div>
        <Suspense fallback={<DataSectionFallback />}><FeaturedProducts /></Suspense>
        <div className="section-footer-action"><Link className="button button-green" href="/market">সকল পণ্য <Arrow /></Link></div>
      </section>

      <section className="section category-section" aria-labelledby="category-title">
        <div className="page-width"><div className="section-heading"><div><span className="eyebrow">পছন্দের পণ্য খুঁজুন</span><h2 id="category-title">ফসলের <em>বিভাগ</em></h2><p>বাংলাদেশের মাঠ, নদী ও খামার থেকে বেছে নিন।</p></div><Link className="text-link" href="/market">সব পণ্য দেখুন <Arrow /></Link></div>
          <div className="category-grid">{categories.map((category) => <Link href={`/market?category=${encodeURIComponent(category.category)}`} className="category-card" key={category.name}>
            <div className="category-photo"><Image src={category.image} alt={category.name} fill sizes="(max-width: 700px) 50vw, 25vw" /></div><div className="category-icon">{category.icon}</div><div className="category-info"><h3>{category.name}</h3><p>{category.detail}</p></div><span className="category-arrow"><Arrow /></span>
          </Link>)}</div>
        </div>
      </section>

      <section className="section page-width price-section" id="market-prices">
        <div className="section-heading"><div><span className="eyebrow">দরের স্বচ্ছতায় আস্থা</span><h2>আজকের <em>বাজারদর</em></h2><p>ডেটাবেসে সংরক্ষিত আজকের সর্বশেষ বাজারতথ্য।</p></div><Link className="text-link" href="#contact">বাজারদর জানতে চান? <Arrow /></Link></div>
        <Suspense fallback={<DataSectionFallback />}><TodayMarketPrices /></Suspense>
      </section>

      <section className="section farmer-section" id="farmers"><div className="page-width"><div className="section-heading"><div><span className="eyebrow">যাঁদের হাতে আমাদের অন্ন</span><h2>আমাদের <em>কৃষকবন্ধুরা</em></h2><p>যাচাইকৃত কৃষকের খেত ও উৎপাদনের সঙ্গে পরিচিত হোন।</p></div><Link className="text-link" href="/register/farmer">কৃষক হিসেবে যুক্ত হোন <Arrow /></Link></div><Suspense fallback={<DataSectionFallback />}><FeaturedFarmers /></Suspense></div></section>

      <section className="section page-width how-section" id="how-it-works">
        <div className="section-heading centered-heading"><div><span className="eyebrow">কেনাবেচা হোক সহজ</span><h2>তিন ধাপে <em>সরাসরি বাজার</em></h2><p>কৃষক ও ক্রেতা—দুজনের জন্যই সহজ ও স্বচ্ছ অভিজ্ঞতা।</p></div></div>
        <div className="steps-grid"><article className="step-card"><span className="step-number">০১</span><div className="step-icon">⌕</div><h3>পছন্দের ফসল খুঁজুন</h3><p>বিভাগ, এলাকা ও বাজারদর দেখে পণ্য বেছে নিন।</p></article><article className="step-card"><span className="step-number">০২</span><div className="step-icon">☏</div><h3>কৃষকের সঙ্গে কথা বলুন</h3><p>পণ্যের তথ্য জেনে সরাসরি কৃষকের সঙ্গে যোগাযোগ করুন।</p></article><article className="step-card"><span className="step-number">০৩</span><div className="step-icon">♧</div><h3>ন্যায্য দামে লেনদেন</h3><p>স্বচ্ছ কথাবার্তায় অর্ডার দিন, কৃষকের ফসল পৌঁছে যাক আপনার কাছে।</p></article></div>
      </section>

      <section className="section benefit-section"><div className="page-width benefit-grid">
        <article className="benefit-card benefit-farmer"><div className="benefit-image"><Image src="/images/about/farmer.jpg" alt="নিজের ফসল নিয়ে দাঁড়িয়ে থাকা এক কৃষক" fill sizes="50vw" /></div><div className="benefit-copy"><span className="eyebrow">কৃষকের জন্য</span><h2>আপনার ফসলের<br /><em>প্রাপ্য মূল্য</em></h2><p>নিজের পণ্য নিজেই তুলে ধরুন। ক্রেতার সঙ্গে সরাসরি কথা বলুন, জানুন বাজারদর, আর গড়ে তুলুন আপনার কৃষি ব্যবসা।</p><ul><li>সহজে পণ্য তালিকাভুক্ত করুন</li><li>সরাসরি ক্রেতার সঙ্গে যোগাযোগ</li><li>বাজারদর জেনে সিদ্ধান্ত নিন</li></ul><Link className="button button-green" href="/register/farmer">কৃষক হিসেবে যোগ দিন <Arrow /></Link></div></article>
        <article className="benefit-card benefit-buyer"><div className="benefit-image"><Image src="/images/about/delivery.jpg" alt="তাজা কৃষিপণ্য পৌঁছে দেওয়ার প্রস্তুতি" fill sizes="50vw" /></div><div className="benefit-copy"><span className="eyebrow">ক্রেতার জন্য</span><h2>তাজা পণ্য,<br /><em>বিশ্বস্ত উৎস</em></h2><p>পণ্যের উৎস জানুন, কৃষকের সঙ্গে কথা বলুন, আর আপনার প্রয়োজনমতো তাজা কৃষিপণ্য খুঁজে নিন।</p><ul><li>বিভিন্ন এলাকার পণ্য এক জায়গায়</li><li>কৃষকের সঙ্গে সরাসরি যোগাযোগ</li><li>স্বচ্ছ বাজারদর ও পণ্যের তথ্য</li></ul><Link className="button button-green" href="/register/buyer">ক্রেতা হিসেবে যোগ দিন <Arrow /></Link></div></article>
      </div></section>

      <section className="stats-section"><div className="page-width"><div className="stats-intro"><span className="eyebrow eyebrow-light">একসঙ্গে এগিয়ে চলা</span><h2>কৃষির শক্তিতে <em>সমৃদ্ধ বাংলাদেশ</em></h2><p>আমাদের বাজারের লাইভ তথ্য—প্রতিদিন বাড়ছে সংযোগ।</p></div><Suspense fallback={<DataSectionFallback />}><MarketplaceStats /></Suspense></div></section>

      <section className="section page-width about-section" id="about"><div className="about-layout"><div className="about-visual"><Image src="/images/about/market.jpg" alt="বাংলাদেশের কৃষিপণ্যের বাজার" fill sizes="(max-width: 800px) 100vw, 50vw" /><div className="about-stamp"><span>খেতের ফসল</span><strong>সবার বাজার</strong><small>বাংলাদেশের জন্য</small></div></div><div className="about-copy"><span className="eyebrow">আমাদের কথা</span><h2>কৃষক ও ক্রেতার মাঝে<br /><em>বিশ্বাসের সেতু</em></h2><p>কৃষকবিহীন খাদ্য নেই, অথচ অনেক কৃষকই তাঁদের পণ্যের ন্যায্য বাজার পান না। কৃষিবন্ধু সেই দূরত্ব কমাতে তৈরি—যেখানে কৃষক নিজের পণ্য তুলে ধরেন, আর ক্রেতা খুঁজে পান তাজা ফসলের বিশ্বস্ত উৎস।</p><p>প্রযুক্তিকে কাজে লাগিয়ে আমরা চাই বাংলাদেশের কৃষি হোক আরও স্বচ্ছ, সহজ ও সবার জন্য লাভজনক।</p><Link className="text-link" href="#how-it-works">আমাদের কাজ জানুন <Arrow /></Link></div></div></section>

      <section className="contact-section" id="contact"><div className="page-width contact-layout"><div className="contact-copy"><span className="eyebrow eyebrow-light">কথা বলুন আমাদের সঙ্গে</span><h2>আপনার কথা<br /><em>আমরা শুনছি</em></h2><p>কৃষক, ক্রেতা কিংবা সহযোগী—আপনার প্রশ্ন বা পরামর্শ আমাদের জানান।</p><div className="contact-detail"><span>✉</span><div><small>যোগাযোগের ঠিকানা</small><strong>যোগাযোগ ফর্মে লিখুন</strong></div></div></div><ContactForm /></div></section>
    </main>
    <footer className="site-footer"><div className="page-width footer-main"><Link className="brand footer-brand" href="#home"><Image src="/images/logo.png" alt="" width={48} height={48} /><span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span></Link><p>কৃষক ও ক্রেতাকে যুক্ত করি—তাজা ফসল ও ন্যায্য বাজারের প্রত্যয়ে।</p><nav aria-label="ফুটার নেভিগেশন"><Link href="#products">ফসল বাজার</Link><Link href="#market-prices">বাজারদর</Link><Link href="#farmers">কৃষক</Link><Link href="#about">আমাদের কথা</Link><Link href="/login">লগইন</Link></nav></div><div className="page-width footer-bottom"><span>© <CurrentYear /> কৃষিবন্ধু। সর্বস্বত্ব সংরক্ষিত।</span><Link href="#home">উপরে ফিরুন ↑</Link></div></footer>
  </>;
}
