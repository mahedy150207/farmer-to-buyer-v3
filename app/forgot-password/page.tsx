import ForgotPasswordForm from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
    <h1 className="text-2xl font-semibold">পাসওয়ার্ড ভুলে গেছেন?</h1>
    <p className="mt-2 text-sm text-slate-600">আপনার অ্যাকাউন্টের ইমেইল দিন। রিসেট লিংক থাকলে ইমেইলে পাঠানো হবে।</p>
    <ForgotPasswordForm />
  </main>;
}
