"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  ["হোম", "#home"], ["ফসল বাজার", "#products"], ["বাজারদর", "#market-prices"],
  ["কৃষক", "#farmers"], ["আমাদের কথা", "#about"],
];

export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const navLinks = links.map(([label, href]) => [label, pathname === "/" ? href : `/${href}`]);
  return <header className="site-nav">
    <div className="site-nav-inner">
      <a className="brand" href={pathname === "/" ? "#home" : "/#home"} onClick={() => setOpen(false)} aria-label="কৃষিবন্ধু হোম">
        <Image src="/images/logo.png" alt="" width={50} height={50} priority />
        <span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span>
      </a>
      <button className="menu-toggle" type="button" aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span /><span /><span />
      </button>
      <nav className={open ? "nav-links nav-open" : "nav-links"} aria-label="প্রধান নেভিগেশন">
        {navLinks.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <a className="nav-login" href="/login">লগইন <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  </header>;
}
