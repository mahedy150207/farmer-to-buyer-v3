import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import RegisterForm from "@/components/auth/register-form";

type RegisterPageProps = {
  params: Promise<{ role: string }>;
};

export function generateStaticParams() {
  return [{ role: "farmer" }, { role: "buyer" }];
}

async function RegistrationContent({ params }: RegisterPageProps) {
  const { role } = await params;
  if (role !== "farmer" && role !== "buyer") notFound();

  const isFarmer = role === "farmer";
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/" aria-label="কৃষিবন্ধু হোম">
          <img src="/images/logo.png" alt="" />
          <span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span>
        </Link>
        <h1>{isFarmer ? "কৃষক হিসেবে যুক্ত হোন" : "ক্রেতা হিসেবে যুক্ত হোন"}</h1>
        <p>শুরু করতে আপনার তথ্য দিন।</p>
        <RegisterForm role={role} />
        <div className="auth-links">
          <Link href="/login">আগে থেকেই অ্যাকাউন্ট আছে? লগইন</Link>
          <Link href="/">হোম</Link>
        </div>
      </section>
    </main>
  );
}

export default function RegisterPage({ params }: RegisterPageProps) {
  return (
    <Suspense fallback={<main className="auth-page"><section className="auth-card"><p>নিবন্ধন পৃষ্ঠা লোড হচ্ছে…</p></section></main>}>
      <RegistrationContent params={params} />
    </Suspense>
  );
}
