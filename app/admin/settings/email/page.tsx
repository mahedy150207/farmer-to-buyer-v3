import Link from "next/link";
import EmailSettingsForm from "@/components/admin/email-settings-form";

export const metadata = { title: "ইমেইল সেটিংস | কৃষিবন্ধু" };

export default function AdminEmailSettingsPage() {
  return <main className="mx-auto max-w-3xl px-5 py-10">
    <nav className="admin-prices-nav"><Link href="/admin/dashboard">← ড্যাশবোর্ড</Link><Link href="/admin/prices">বাজারদর পরিচালনা</Link><Link href="/admin/settings/email">ইমেইল সেটিংস</Link></nav>
    <h1 className="text-3xl font-bold text-green-950">ইমেইল সেটিংস</h1>
    <p className="mt-2 text-sm text-slate-600">SMTP সংযোগ ও প্রেরকের পরিচয় পরিচালনা করুন। পাসওয়ার্ড কখনো এই প্যানেলে দেখানো হয় না।</p>
    <EmailSettingsForm />
  </main>;
}
