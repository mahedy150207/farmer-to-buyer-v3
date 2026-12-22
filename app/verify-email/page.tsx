import { Suspense } from "react";
import VerifyEmailForm from "@/components/auth/verify-email-form";

type VerifyEmailSearchParams = Promise<{ token?: string | string[] }>;

async function VerifyEmailContent({ searchParams }: { searchParams: VerifyEmailSearchParams }) {
  const { token } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="text-2xl font-semibold">Verify your email</h1>
      <VerifyEmailForm token={typeof token === "string" ? token : ""} />
    </main>
  );
}

export default function VerifyEmailPage({ searchParams }: { searchParams: VerifyEmailSearchParams }) {
  return (
    <Suspense fallback={<main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-6">লোড হচ্ছে...</main>}>
      <VerifyEmailContent searchParams={searchParams} />
    </Suspense>
  );
}
