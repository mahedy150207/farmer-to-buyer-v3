"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import PasswordInput from "@/components/shared/password-input";

export default function RegisterForm({ role }: { role: "farmer" | "buyer" }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [emailDeliveryFailed, setEmailDeliveryFailed] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isSuccess) return;

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");
    setResendMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");
    if (password !== confirmPassword) {
      setErrorMessage("পাসওয়ার্ড ও নিশ্চিত পাসওয়ার্ড মিলছে না।");
      setIsSubmitting(false);
      return;
    }
    try {
      const response = await fetch(`/api/auth/register/${role}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
          confirmPassword,
        }),
      });

      let result: { error?: string; verificationEmailSent?: boolean; user?: { email?: string } };
      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok) {
        setErrorMessage(
          result.error === "An account with this email already exists."
            ? "এই ইমেইলে একটি অ্যাকাউন্ট আগে থেকেই আছে।"
            : result.error === "Email verification is temporarily unavailable."
              ? "অ্যাকাউন্ট তৈরি সম্ভব নয়; ইমেইল যাচাই সেবা সাময়িকভাবে বন্ধ। পরে আবার চেষ্টা করুন।"
              : result.error || "সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।",
        );
        return;
      }

      if (!result.user?.email) {
        setErrorMessage("রেজিস্ট্রেশন সম্পন্ন হয়েছে কিনা যাচাই করা যায়নি। আবার চেষ্টা করুন।");
        return;
      }

      setRegisteredEmail(result.user.email);
      setEmailDeliveryFailed(result.verificationEmailSent === false);
      setSuccessMessage(
        role === "farmer"
          ? "অভিনন্দন! আপনার কৃষক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। আপনার ইমেইল যাচাই করুন।"
          : "অভিনন্দন! আপনার ক্রেতা অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। আপনার ইমেইল যাচাই করুন।",
      );
      setIsSuccess(true);
      form.reset();
    } catch {
      setErrorMessage("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resendVerification() {
    if (!registeredEmail || isSubmitting) return;
    setIsSubmitting(true);
    setResendMessage("");
    try {
      const response = await fetch("/api/auth/verification/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: registeredEmail }),
      });
      let result: { message?: string; error?: string };
      try {
        result = await response.json();
      } catch {
        result = {};
      }
      setResendMessage(response.ok ? "যাচাই ইমেইল আবার পাঠানোর অনুরোধ গ্রহণ করা হয়েছে।" : result.error || "যাচাই ইমেইল আবার পাঠানো যায়নি।");
    } catch {
      setResendMessage("যাচাই ইমেইল আবার পাঠানো যায়নি।");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isSuccess) {
    return (
      <section className="registration-success" role="status" aria-live="polite">
        <div className="registration-success-icon" aria-hidden="true">✓</div>
        <h2>রেজিস্ট্রেশন সফল</h2>
        <p>{successMessage}</p>
        <p className="registration-success-email"><strong>নিবন্ধিত ইমেইল:</strong> {registeredEmail}</p>
        {emailDeliveryFailed ? (
          <p className="registration-success-warning">অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু যাচাই ইমেইল পাঠানো যায়নি। নিচের বোতাম থেকে আবার পাঠানোর চেষ্টা করুন।</p>
        ) : (
          <p>ইমেইলে পাঠানো যাচাই লিংক খুলে অ্যাকাউন্ট যাচাই করুন। স্প্যাম বা জাঙ্ক ফোল্ডারও পরীক্ষা করতে পারেন।</p>
        )}
        {resendMessage && <p className="auth-message" role="status">{resendMessage}</p>}
        <div className="registration-success-actions">
          <button type="button" className="button button-green" onClick={resendVerification} disabled={isSubmitting}>
            {isSubmitting ? "পাঠানো হচ্ছে…" : "যাচাই ইমেইল আবার পাঠান"}
          </button>
          <Link className="button" href="/login">লগইন করুন</Link>
        </div>
      </section>
    );
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>আপনার নাম<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
      <label>ইমেইল ঠিকানা<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <label>পাসওয়ার্ড<PasswordInput name="password" required minLength={6} maxLength={20} autoComplete="new-password" /><small>কমপক্ষে ৬ অক্ষর; সর্বোচ্চ ২০ অক্ষর।</small></label>
      <label>পাসওয়ার্ড নিশ্চিত করুন<PasswordInput name="confirmPassword" required minLength={6} maxLength={20} autoComplete="new-password" /></label>
      {errorMessage && <p className="auth-message" role="alert">{errorMessage}</p>}
      <button className="button button-green" disabled={isSubmitting}>{isSubmitting ? "রেজিস্ট্রেশন হচ্ছে..." : "অ্যাকাউন্ট তৈরি করুন"}</button>
    </form>
  );
}
