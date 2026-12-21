"use client";
import Link from "next/link";

import Image from "next/image";
import { useState } from "react";

const links = [
  ["হোম", "/"], ["ফসল বাজার", "/market"], ["বাজারদর", "/prices"],
  ["কৃষক", "/farmers"], ["আমাদের কথা", "/#about"],
];

export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const navLinks = links.map(([label, href]) => [label, href]);
  return <header className="site-nav">
    <div className="site-nav-inner">
      <Link className="brand" href="/" onClick={() => setOpen(false)} aria-label="কৃষিবন্ধু হোম">
        <Image src="/images/logo.png" alt="" width={50} height={50} priority />
        <span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span>
      </Link>
      <button className="menu-toggle" type="button" aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span /><span /><span />
      </button>
      <nav className={open ? "nav-links nav-open" : "nav-links"} aria-label="প্রধান নেভিগেশন">
        {navLinks.map(([label, href]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}
        <Link className="nav-login" href="/login">লগইন <span aria-hidden="true">↗</span></Link>
      </nav>
    </div>
  </header>;
}
