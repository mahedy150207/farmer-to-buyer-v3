import VerifyEmailForm from "@/components/auth/verify-email-form";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-5 px-6 text-center">
    <h1 className="text-2xl font-semibold">Verify your email</h1>
    <VerifyEmailForm token={typeof token === "string" ? token : ""} />
  </main>;
}
