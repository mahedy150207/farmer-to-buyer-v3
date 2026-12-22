"use client";

import { useEffect, useState, type FormEvent } from "react";

type Config = { source: "database" | "environment" | "none"; host: string; port: number; username: string; fromEmail: string; fromName: string; secure: boolean; enabled: boolean; hasPassword: boolean };
const empty: Config = { source: "none", host: "", port: 587, username: "", fromEmail: "", fromName: "কৃষি সরাসরি", secure: false, enabled: false, hasPassword: false };

export default function EmailSettingsForm() {
  const [config, setConfig] = useState<Config>(empty);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");
  useEffect(() => {
    fetch("/api/admin/email-config", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (response.ok && result.config) setConfig(result.config as Config);
      else setMessage(result.error ?? "সেটিংস লোড করা যায়নি।");
    }).catch(() => setMessage("সেটিংস লোড করা যায়নি।"));
  }, []);
  function update<K extends keyof Config>(key: K, value: Config[K]) { setConfig((current) => ({ ...current, [key]: value })); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/email-config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...config, password: password || undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "সেটিংস সংরক্ষণ করা যায়নি।");
      setConfig(result.config as Config); setPassword(""); setMessage("ইমেইল সেটিংস সংরক্ষিত হয়েছে।");
    } catch (error) { setMessage(error instanceof Error ? error.message : "সেটিংস সংরক্ষণ করা যায়নি।"); }
    finally { setBusy(false); }
  }
  async function testConnection() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/email-config/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const result = await response.json(); setMessage(response.ok ? result.message : result.error);
    } catch { setMessage("টেস্ট ইমেইল পাঠানো যায়নি।"); }
    finally { setBusy(false); }
  }
  async function sendTestEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/email-config/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipient: testRecipient }) });
      const result = await response.json();
      setMessage(response.ok ? result.message : result.error ?? "টেস্ট ইমেইল পাঠানো যায়নি।");
      if (response.ok) setTestRecipient("");
    } catch {
      setMessage("টেস্ট ইমেইল পাঠানো যায়নি।");
    } finally {
      setBusy(false);
    }
  }
  async function useEnvironment() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/email-config", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "পরিবেশের সেটিং ব্যবহার করা যায়নি।");
      setConfig(result.config as Config); setPassword(""); setMessage("এখন সার্ভারের পরিবেশ SMTP সেটিং ব্যবহার হচ্ছে।");
    } catch (error) { setMessage(error instanceof Error ? error.message : "সেটিং পরিবর্তন করা যায়নি।"); }
    finally { setBusy(false); }
  }
  const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100";
  return <div className="mt-8 space-y-5">
  <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">বর্তমান উৎস: {config.source === "database" ? "অ্যাডমিন কনফিগারেশন" : config.source === "environment" ? "সার্ভার এনভায়রনমেন্ট" : "কনফিগার করা হয়নি"}</div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">SMTP host<input required maxLength={255} className={field} value={config.host} onChange={(e) => update("host", e.target.value)} /></label>
      <label className="text-sm font-medium">SMTP port<input required type="number" min={1} max={65535} className={field} value={config.port} onChange={(e) => update("port", Number(e.target.value))} /></label>
      <label className="text-sm font-medium">SMTP username<input required maxLength={255} className={field} value={config.username} onChange={(e) => update("username", e.target.value)} /></label>
      <label className="text-sm font-medium">SMTP password<input type="password" autoComplete="new-password" maxLength={1024} className={field} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={config.hasPassword ? "সংরক্ষিত পাসওয়ার্ড অপরিবর্তিত রাখতে খালি রাখুন" : "SMTP password"} /></label>
      <label className="text-sm font-medium">প্রেরকের ইমেইল<input required type="email" maxLength={254} className={field} value={config.fromEmail} onChange={(e) => update("fromEmail", e.target.value)} /></label>
      <label className="text-sm font-medium">প্রেরকের নাম<input required maxLength={160} className={field} value={config.fromName} onChange={(e) => update("fromName", e.target.value)} /></label>
    </div>
    <div className="flex flex-wrap gap-6 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={config.secure} onChange={(e) => update("secure", e.target.checked)} />Secure connection (TLS)</label><label className="flex items-center gap-2"><input type="checkbox" checked={config.enabled} onChange={(e) => update("enabled", e.target.checked)} />ইমেইল পাঠানো সক্রিয়</label></div>
    <div className="flex flex-wrap gap-3"><button disabled={busy} className="rounded-lg bg-green-800 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? "অপেক্ষা করুন…" : "সেটিংস সংরক্ষণ"}</button><button type="button" disabled={busy} onClick={testConnection} className="rounded-lg border border-green-800 px-5 py-2.5 font-semibold text-green-900 disabled:opacity-50">SMTP পরীক্ষা করুন</button><button type="button" disabled={busy} onClick={useEnvironment} className="rounded-lg border border-slate-300 px-5 py-2.5 text-slate-700 disabled:opacity-50">সার্ভারের পরিবেশ সেটিং ব্যবহার করুন</button></div>
  </form>
  <form onSubmit={sendTestEmail} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-end">
    <label className="flex-1 text-sm font-medium">টেস্ট ইমেইলের প্রাপক<input required type="email" maxLength={254} className={field} value={testRecipient} onChange={(event) => setTestRecipient(event.target.value)} /></label>
    <button disabled={busy} className="rounded-lg border border-green-800 px-5 py-2.5 font-semibold text-green-900 disabled:opacity-50">টেস্ট ইমেইল পাঠান</button>
  </form>
  {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
  </div>;
}
