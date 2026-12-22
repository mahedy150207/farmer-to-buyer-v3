"use client";

import { useState } from "react";

export default function VerifyEmailForm({ token }: { token: string }) {
  const [message, setMessage] = useState("ইমেইল যাচাই করতে নিচের বোতামে চাপ দিন।");
  const [busy, setBusy] = useState(false);

  async function verify() {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setMessage("ভেরিফিকেশন লিংকটি সঠিক নয়।");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const result: { error?: string } = await response.json();
      if (response.ok) setMessage("আপনার ইমেইল সফলভাবে যাচাই করা হয়েছে।");
      else if (/expired|মেয়াদ/i.test(result.error ?? "")) setMessage("ভেরিফিকেশন লিংকের মেয়াদ শেষ হয়েছে।");
      else setMessage("ভেরিফিকেশন লিংকটি সঠিক নয়।");
    } catch {
      setMessage("ইমেইল যাচাই করা যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p>{message}</p>
      <button className="rounded-md bg-green-700 px-5 py-2 text-white disabled:opacity-60" disabled={busy || !token} onClick={verify}>
        {busy ? "যাচাই করা হচ্ছে…" : "ইমেইল যাচাই করুন"}
      </button>
    </div>
  );
}
