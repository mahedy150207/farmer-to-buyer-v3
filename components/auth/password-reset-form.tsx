"use client";

import { useState, type FormEvent } from "react";

export default function PasswordResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (password !== confirm) { setMessage("দুটি পাসওয়ার্ড মিলছে না।"); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const result = await response.json(); setMessage(result.message ?? result.error ?? "পাসওয়ার্ড পরিবর্তন করা যায়নি।");
      if (response.ok) { setPassword(""); setConfirm(""); }
    } catch { setMessage("পাসওয়ার্ড পরিবর্তন করা যায়নি।"); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4">
    <label className="block text-sm font-medium">নতুন পাসওয়ার্ড<input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
    <label className="block text-sm font-medium">পাসওয়ার্ড নিশ্চিত করুন<input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
    <button disabled={busy || !/^[a-f0-9]{64}$/i.test(token)} className="rounded-lg bg-green-800 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? "সংরক্ষণ হচ্ছে…" : "পাসওয়ার্ড পরিবর্তন"}</button>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </form>;
}
