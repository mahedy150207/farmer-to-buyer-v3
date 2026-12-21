import LoginForm from "@/components/auth/login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const candidate = typeof next === "string" ? next : "/";
  let nextPath = "/";
  try {
    const parsed = new URL(candidate, "http://local.invalid");
    if (parsed.origin === "http://local.invalid" && parsed.pathname.startsWith("/") && !parsed.pathname.startsWith("/api/")) nextPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch { /* Invalid return paths go to the home page. */ }
  return <main className="auth-page"><section className="auth-card"><a className="brand" href="/" aria-label="কৃষিবন্ধু হোম"><img src="/images/logo.png" alt="" /><span><strong>কৃষিবন্ধু</strong><small>খেত থেকে ঘরে</small></span></a><h1>আবার স্বাগতম</h1><p>আপনার কৃষিবন্ধু অ্যাকাউন্টে প্রবেশ করুন।</p><LoginForm nextPath={nextPath} /><div className="auth-links"><a href="/forgot-password">পাসওয়ার্ড ভুলে গেছেন?</a><a href="/register/buyer">নতুন অ্যাকাউন্ট</a></div></section></main>;
}
