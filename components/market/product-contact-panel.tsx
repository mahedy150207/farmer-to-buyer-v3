"use client";

import { useState, type FormEvent } from "react";

export default function ProductContactPanel({ slug, viewerRole, loginPath }: { slug: string; viewerRole: string | null; loginPath: string }) {
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const response = await fetch(`/api/market/${encodeURIComponent(slug)}/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "বার্তা পাঠানো যায়নি।");
      setNotice("আপনার বার্তা কৃষকের কাছে পৌঁছেছে। কথোপকথন শুরু হয়েছে।"); setMessage("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  if (viewerRole !== "buyer") return <div className="contact-gate"><p>{viewerRole ? "কৃষকের সঙ্গে যোগাযোগের জন্য ক্রেতা অ্যাকাউন্ট ব্যবহার করুন।" : "কৃষকের সঙ্গে সরাসরি কথা বলতে ক্রেতা হিসেবে লগইন করুন।"}</p>{!viewerRole && <a className="button button-green" href={loginPath}>লগইন করে যোগাযোগ করুন <span aria-hidden="true">↗</span></a>}</div>;
  return <form className="product-contact-form" onSubmit={submit}>
    <label htmlFor="farmer-message">কৃষককে বার্তা লিখুন</label>
    <textarea id="farmer-message" value={message} onChange={(event) => setMessage(event.target.value)} minLength={5} maxLength={2000} required rows={4} placeholder="পণ্য, পরিমাণ বা সরবরাহ সম্পর্কে জানতে চান?" />
    <button className="button button-green" disabled={busy}>{busy ? "পাঠানো হচ্ছে…" : "বার্তা পাঠান"} <span aria-hidden="true">↗</span></button>
    {notice && <p className="product-contact-notice" role="status">{notice}</p>}
  </form>;
}
