"use client";

import { useState, type FormEvent } from "react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const result = await response.json(); setMessage(result.message ?? result.error ?? "অনুরোধ সম্পন্ন করা যায়নি।");
    } catch { setMessage("অনুরোধ সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4">
    <label className="block text-sm font-medium">ইমেইল ঠিকানা<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
    <button disabled={busy} className="rounded-lg bg-green-800 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? "পাঠানো হচ্ছে…" : "রিসেট লিংক পাঠান"}</button>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </form>;
}
