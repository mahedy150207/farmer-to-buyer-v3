import { Suspense } from "react";
import Link from "next/link";
import LoginForm from "@/components/auth/login-form";

type LoginSearchParams = Promise<{ next?: string | string[] }>;

function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
    return "/";
  }

  let decoded = value;
  for (let index = 0; index < 4; index += 1) {
    try {
      const nextDecoded = decodeURIComponent(decoded);
      if (nextDecoded === decoded) break;
      decoded = nextDecoded;
    } catch {
      return "/";
    }
  }

  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("\\") || /[\u0000-\u001f\u007f]/.test(decoded)) {
    return "/";
  }

  try {
    const base = "http://local.invalid";
    const parsed = new URL(value, base);
    if (parsed.origin !== base || !parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) return "/";
    if (/^\/api(?:\/|$)/i.test(parsed.pathname)) return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

function LoginFallback() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/" aria-label="কৃষিবন্ধু হোম">
          <img src="/images/logo.png" alt="" />
          <span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span>
        </Link>
        <h1>আবার স্বাগতম</h1>
        <p>আপনার কৃষিবন্ধু অ্যাকাউন্টে প্রবেশ করুন।</p>
        <LoginForm nextPath="/" />
        <div className="auth-links">
          <Link href="/forgot-password">পাসওয়ার্ড ভুলে গেছেন?</Link>
          <Link href="/register/buyer">নতুন অ্যাকাউন্ট</Link>
        </div>
      </section>
    </main>
  );
}

async function LoginContent({ searchParams }: { searchParams: LoginSearchParams }) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : "/");

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/" aria-label="কৃষিবন্ধু হোম">
          <img src="/images/logo.png" alt="" />
          <span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span>
        </Link>
        <h1>আবার স্বাগতম</h1>
        <p>আপনার কৃষিবন্ধু অ্যাকাউন্টে প্রবেশ করুন।</p>
        <LoginForm nextPath={nextPath} />
        <div className="auth-links">
          <Link href="/forgot-password">পাসওয়ার্ড ভুলে গেছেন?</Link>
          <Link href="/register/buyer">নতুন অ্যাকাউন্ট</Link>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
