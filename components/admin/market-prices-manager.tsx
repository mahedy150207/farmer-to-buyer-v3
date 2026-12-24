"use client";

import { useEffect, useState, type FormEvent } from "react";
import { parseBengaliNumber, sanitizeDecimalInput } from "@/lib/bengali-number";

type Price = { id: string; productName: string; category: string; district: string; upazila: string; unit: string; minPrice: number; maxPrice: number; averagePrice: number; source: string; recordedAt: string };
type Fields = Omit<Price, "id" | "minPrice" | "maxPrice" | "averagePrice"> & { minPrice: string; maxPrice: string; averagePrice: string };
const categories = ["ধান", "চাল", "গম", "ভুট্টা", "আলু", "পেঁয়াজ", "রসুন", "মরিচ", "শাকসবজি", "ফলমূল", "ডাল", "মাছ ও জলজ", "দুধ ও দুগ্ধজাত", "মসলা", "মাংস ও পোলট্রি", "অন্যান্য ফসল"];
const empty: Fields = { productName: "", category: "ধান", district: "", upazila: "", unit: "kg", minPrice: "", maxPrice: "", averagePrice: "", source: "", recordedAt: "" };

export default function MarketPricesManager() {
  const [records, setRecords] = useState<Price[]>([]); const [fields, setFields] = useState<Fields>(empty); const [editing, setEditing] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function load() { const response = await fetch("/api/admin/market-prices", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "দর লোড হয়নি।"); setRecords(data.records); }
  useEffect(() => {
    let active = true;
    fetch("/api/admin/market-prices", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "দর লোড হয়নি।");
        if (active) setRecords(data.records);
      })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "তথ্য লোড হয়নি।"); });
    return () => { active = false; };
  }, []);
  function set<K extends keyof Fields>(key: K, value: Fields[K]) { setFields((current) => ({ ...current, [key]: value })); }
  function toLocalInput(iso: string) { const d = new Date(iso); const pad = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
  function beginEdit(record: Price) { setEditing(record.id); setFields({ productName: record.productName, category: record.category, district: record.district, upazila: record.upazila, unit: record.unit, minPrice: String(record.minPrice), maxPrice: String(record.maxPrice), averagePrice: String(record.averagePrice), source: record.source, recordedAt: toLocalInput(record.recordedAt) }); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function reset() { setEditing(""); setFields(empty); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const minPrice = parseBengaliNumber(fields.minPrice);
    const averagePrice = parseBengaliNumber(fields.averagePrice);
    const maxPrice = parseBengaliNumber(fields.maxPrice);
    if (![minPrice, averagePrice, maxPrice].every((price) => Number.isFinite(price) && price >= 0 && price <= 1_000_000_000)) {
      setMessage("সর্বনিম্ন, গড় ও সর্বোচ্চ দাম সঠিক সংখ্যায় লিখুন (বাংলা বা ইংরেজি)।");
      setBusy(false);
      return;
    }
    if (minPrice > averagePrice || averagePrice > maxPrice) {
      setMessage("দামের ক্রম সঠিক নয়: সর্বনিম্ন ≤ গড় ≤ সর্বোচ্চ হতে হবে।");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch(editing ? `/api/admin/market-prices/${editing}` : "/api/admin/market-prices", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, minPrice, averagePrice, maxPrice, recordedAt: new Date(fields.recordedAt).toISOString() }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "রেকর্ড সংরক্ষণ হয়নি।"); reset(); await load(); setMessage(editing ? "বাজারদরের তথ্য হালনাগাদ হয়েছে।" : "নতুন বাজারদর যোগ হয়েছে।");
    } catch (error) { setMessage(error instanceof Error ? error.message : "রেকর্ড সংরক্ষণ হয়নি।"); } finally { setBusy(false); }
  }
  async function remove(record: Price) { if (!window.confirm(`${record.productName} · ${record.district} রেকর্ডটি মুছবেন?`)) return; try { const response = await fetch(`/api/admin/market-prices/${record.id}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "রেকর্ড মোছা যায়নি।"); setRecords((current) => current.filter((item) => item.id !== record.id)); setMessage("রেকর্ডটি মুছে ফেলা হয়েছে।"); } catch (error) { setMessage(error instanceof Error ? error.message : "রেকর্ড মোছা যায়নি।"); } }
  return <div className="admin-prices"><section className="admin-price-form-card"><div><span>উৎস-সহ বাজার তথ্য</span><h2>{editing ? "দরের রেকর্ড সম্পাদনা" : "নতুন বাজারদর যোগ করুন"}</h2><p>উৎস ও হালনাগাদের সময় ছাড়া কোনো দাম প্রকাশিত হবে না। সর্বনিম্ন ≤ গড় ≤ সর্বোচ্চ হতে হবে। (বাংলা বা ইংরেজি সংখ্যা ব্যবহার করতে পারেন)</p></div><form onSubmit={(event) => void submit(event)}><label>পণ্যের নাম<input required maxLength={160} value={fields.productName} onChange={(event) => set("productName", event.target.value)} /></label><label>বিভাগ<select value={fields.category} onChange={(event) => set("category", event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><div className="admin-price-form-row"><label>জেলা<input required maxLength={100} value={fields.district} onChange={(event) => set("district", event.target.value)} /></label><label>উপজেলা<input required maxLength={100} value={fields.upazila} onChange={(event) => set("upazila", event.target.value)} /></label></div><div className="admin-price-form-row admin-price-numbers"><label>সর্বনিম্ন দাম<input required type="text" inputMode="decimal" placeholder="যেমন: ৩০ বা 30" value={fields.minPrice} onChange={(event) => set("minPrice", sanitizeDecimalInput(event.target.value))} /></label><label>গড় দাম<input required type="text" inputMode="decimal" placeholder="যেমন: ৪০ বা 40" value={fields.averagePrice} onChange={(event) => set("averagePrice", sanitizeDecimalInput(event.target.value))} /></label><label>সর্বোচ্চ দাম<input required type="text" inputMode="decimal" placeholder="যেমন: ৫০ বা 50" value={fields.maxPrice} onChange={(event) => set("maxPrice", sanitizeDecimalInput(event.target.value))} /></label></div><div className="admin-price-form-row"><label>একক<select value={fields.unit} onChange={(event) => set("unit", event.target.value)}>{["kg", "মন", "বস্তা", "টন", "পিস"].map((unit) => <option key={unit}>{unit}</option>)}</select></label><label>হালনাগাদের সময়<input required type="datetime-local" value={fields.recordedAt} onChange={(event) => set("recordedAt", event.target.value)} /></label></div><label>তথ্যের উৎস<input required minLength={2} maxLength={200} value={fields.source} onChange={(event) => set("source", event.target.value)} placeholder="যেমন: স্থানীয় কৃষি বিপণন কেন্দ্র" /></label>{message && <p className="admin-price-message" role="status">{message}</p>}<footer><button type="submit" disabled={busy}>{busy ? "সংরক্ষণ হচ্ছে…" : editing ? "পরিবর্তন সংরক্ষণ" : "দর প্রকাশ করুন"}</button>{editing && <button type="button" className="admin-price-cancel" onClick={reset}>সম্পাদনা বাতিল</button>}</footer></form></section><section className="admin-price-list"><header><div><h2>বাজারদরের রেকর্ড</h2><p>সর্বশেষ ৩০০টি রেকর্ড</p></div><span>{records.length}টি</span></header>{records.length ? <div className="admin-price-table-wrap"><table><thead><tr><th>পণ্য ও বিভাগ</th><th>এলাকা</th><th>সর্বনিম্ন / গড় / সর্বোচ্চ</th><th>উৎস</th><th>হালনাগাদ</th><th /></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td><strong>{record.productName}</strong><small>{record.category}</small></td><td>{record.district}<small>{record.upazila}</small></td><td>{record.minPrice} / {record.averagePrice} / {record.maxPrice} ৳ · {record.unit}</td><td>{record.source || "উৎস অনুপস্থিত · প্রকাশিত নয়"}</td><td>{new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(record.recordedAt))}</td><td><button onClick={() => beginEdit(record)}>সম্পাদনা</button><button className="admin-price-delete" onClick={() => void remove(record)}>মুছুন</button></td></tr>)}</tbody></table></div> : <p>এখনো বাজারদরের রেকর্ড নেই।</p>}</section></div>;
}
