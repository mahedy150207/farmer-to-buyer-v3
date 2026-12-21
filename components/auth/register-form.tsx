"use client";

import { useState, type FormEvent } from "react";

export default function RegisterForm({ role }: { role: "farmer" | "buyer" }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`/api/auth/register/${role}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
      const result = await response.json();
      setMessage(response.ok ? "অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাইয়ের নির্দেশনা দেখুন।" : result.error === "An account with this email already exists." ? "এই ইমেইলে একটি অ্যাকাউন্ট আগে থেকেই আছে।" : result.error === "Email verification is temporarily unavailable." ? "ইমেইল যাচাই সেবা সাময়িকভাবে বন্ধ। পরে আবার চেষ্টা করুন।" : "সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।");
      if (response.ok) form.reset();
    } catch { setMessage("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit}>
    <label>আপনার নাম<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
    <label>ইমেইল ঠিকানা<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
    <label>পাসওয়ার্ড<input name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" /><small>কমপক্ষে ১২ অক্ষর; সর্বোচ্চ ৭২ বাইট।</small></label>
    {message && <p className="auth-message" role="status">{message}</p>}
    <button className="button button-green" disabled={busy}>{busy ? "তৈরি হচ্ছে…" : "অ্যাকাউন্ট তৈরি করুন"}</button>
  </form>;
}
