"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ContactFarmerButton({ farmerId, className = "" }: { farmerId: string; className?: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function contact() {
    setBusy(true); setError("");
    try { const response = await fetch("/api/conversations/direct", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farmerId }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "কথোপকথন শুরু হয়নি।"); router.push(`/messages?conversation=${encodeURIComponent(data.id)}`); }
    catch (reason) { const message = reason instanceof Error ? reason.message : "কৃষকের সঙ্গে যোগাযোগ করা যায়নি।"; if (message.includes("লগইন")) router.push("/login?next=%2Ffarmers"); else setError(message); }
    finally { setBusy(false); }
  }
  return <span className="farmer-contact-control"><button className={className || "farmer-contact-button"} disabled={busy} onClick={() => void contact()}>{busy ? "চ্যাট তৈরি হচ্ছে…" : "কৃষকের সঙ্গে কথা বলুন"}</button>{error && <small role="alert">{error}</small>}</span>;
}
