"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const links = [
  ["হোম", "/"], ["সকল পণ্য", "/market"], ["বাজারদর", "/prices"],
  ["কৃষক", "/farmers"], ["আমাদের কথা", "/#about"],
];

type AuthUser = { id: string; name: string; email: string; role: "farmer" | "buyer" | "admin"; profileImage?: string };

export default function SiteNav() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const logoutDialog = useRef<HTMLDialogElement>(null);
  const navLinks = links.map(([label, href]) => [label, href]);

  const loadUser = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) { setUser(null); return; }
      const data = await response.json();
      setUser(data.user ?? null);
    } catch { setUser(null); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadUser(), 0);
    window.addEventListener("auth-changed", loadUser);
    return () => { window.clearTimeout(timer); window.removeEventListener("auth-changed", loadUser); };
  }, [loadUser]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    logoutDialog.current?.close();
    setUser(null);
    setUserMenu(false);
    window.dispatchEvent(new Event("auth-changed"));
    router.push("/");
  }

  const profilePath = user?.role === "farmer" ? "/farmer/profile" : user?.role === "buyer" ? "/buyer/profile" : "/admin/profile";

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
        {user ? <div className="nav-user">
          <button className="nav-user-trigger" type="button" aria-expanded={userMenu} onClick={() => setUserMenu(!userMenu)}>
            {user.profileImage ? <img src={user.profileImage} alt="" /> : <span className="nav-user-avatar">{user.name.slice(0, 1)}</span>}
            <strong>{user.name}</strong><span aria-hidden="true">⌄</span>
          </button>
          {userMenu && <div className="nav-user-menu">
            <Link href={profilePath} onClick={() => setUserMenu(false)}>প্রোফাইল</Link>
            <button type="button" onClick={() => logoutDialog.current?.showModal()}>লগআউট</button>
          </div>}
        </div> : <Link className="nav-login" href="/login">লগইন <span aria-hidden="true">↗</span></Link>}
      </nav>
    </div>
    <dialog ref={logoutDialog} className="nav-logout-dialog">
      <h2>আপনি কি লগআউট করতে চান?</h2>
      <p>আপনি কি নিশ্চিত যে আপনার অ্যাকাউন্ট থেকে লগআউট করতে চান?</p>
      <div>
        <button type="button" onClick={() => logoutDialog.current?.close()}>বাতিল</button>
        <button type="button" className="confirm" onClick={() => void logout()}>হ্যাঁ, লগআউট করুন</button>
      </div>
    </dialog>
  </header>;
}
