import PasswordResetForm from "@/components/auth/password-reset-form";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
    <h1 className="text-2xl font-semibold">নতুন পাসওয়ার্ড সেট করুন</h1>
    <p className="mt-2 text-sm text-slate-600">নিরাপদ নতুন পাসওয়ার্ড দিন।</p>
    <PasswordResetForm token={typeof token === "string" ? token : ""} />
  </main>;
}
