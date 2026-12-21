"use client";

import { useState } from "react";

export default function VerifyEmailForm({ token }: { token: string }) {
  const [message, setMessage] = useState("Click below to verify your email address.");
  const [busy, setBusy] = useState(false);
  async function verify() {
    if (!/^[a-f0-9]{64}$/i.test(token)) { setMessage("This verification link is invalid."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const result: { message?: string; error?: string } = await response.json();
      setMessage(result.message ?? result.error ?? "Unable to verify your email.");
    } catch { setMessage("Unable to verify your email right now."); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-col items-center gap-4"><p>{message}</p><button className="rounded-md bg-green-700 px-5 py-2 text-white disabled:opacity-60" disabled={busy || !token} onClick={verify}>{busy ? "Verifying…" : "Verify email"}</button></div>;
}
