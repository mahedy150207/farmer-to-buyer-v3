"use client";

import { useState, type FormEvent } from "react";

export default function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(values)) });
      const result = await response.json();
      setMessage(result.message ?? result.error ?? "বার্তা পাঠানো যায়নি।");
      if (response.ok) form.reset();
    } catch { setMessage("বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  return <form className="contact-form" onSubmit={submit}>
    <div className="contact-form-title"><span>✳</span><div><h3>আমাদের লিখুন</h3><p>যত দ্রুত সম্ভব উত্তর দেব।</p></div></div>
    <div className="contact-fields"><label>আপনার নাম<input name="name" required minLength={2} maxLength={120} autoComplete="name" placeholder="নাম লিখুন" /></label><label>ইমেইল ঠিকানা<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="আপনার ইমেইল" /></label></div>
    <label>বিষয়<input name="subject" required minLength={2} maxLength={200} placeholder="কী বিষয়ে জানতে চান?" /></label>
    <label>আপনার বার্তা<textarea name="message" required minLength={10} maxLength={5000} rows={4} placeholder="আপনার কথা লিখুন…" /></label>
    <button disabled={busy} className="button button-yellow">{busy ? "পাঠানো হচ্ছে…" : "বার্তা পাঠান"} <span aria-hidden="true">↗</span></button>
    {message && <p role="status" className="contact-message">{message}</p>}
  </form>;
}
