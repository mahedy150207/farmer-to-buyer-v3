"use client";

import { useState, type FormEvent } from "react";
import PasswordInput from "@/components/shared/password-input";

export default function LoginForm({ nextPath = "/" }: { nextPath?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.get("email"), password: form.get("password") }) });
      const result = await response.json();
      if (!response.ok) throw new Error("ইমেইল ও পাসওয়ার্ড যাচাই করুন। ইমেইল নিশ্চিত না হলে আগে তা যাচাই করুন।");
      const role = result.user?.role as "farmer" | "buyer" | "admin" | undefined;
      const roleDashboard = role === "farmer" ? "/farmer/dashboard" : role === "buyer" ? "/buyer/dashboard" : role === "admin" ? "/admin/dashboard" : "/";
      window.dispatchEvent(new Event("auth-changed"));
      window.location.assign(nextPath === "/" ? roleDashboard : nextPath);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "লগইন করা যায়নি।"); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit}>
    <label>ইমেইল ঠিকানা<input name="email" type="email" required autoComplete="email" maxLength={254} /></label>
    <label>পাসওয়ার্ড<PasswordInput name="password" required autoComplete="current-password" maxLength={20} /></label>
    {error && <p className="auth-message" role="alert">{error}</p>}
    <button className="button button-green" disabled={busy}>{busy ? "প্রবেশ করা হচ্ছে…" : "লগইন করুন"}</button>
  </form>;
}
