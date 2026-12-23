"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type ProductOrderPanelProps = {
  productId: string;
  productName: string;
  unit: string;
  price: number;
  availableQuantity: number;
  defaultDistrict: string;
  defaultUpazila: string;
  defaultAddress: string;
  viewerRole: string | null;
  loginPath: string;
};

const money = (value: number) => `৳${new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value)}`;

export default function ProductOrderPanel({
  productId,
  productName,
  unit,
  price,
  availableQuantity,
  defaultDistrict,
  defaultUpazila,
  defaultAddress,
  viewerRole,
  loginPath,
}: ProductOrderPanelProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(String(Math.min(1, availableQuantity)));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  if (viewerRole !== "buyer") {
    return (
      <div className="contact-gate">
        <p>{viewerRole ? "পণ্য অর্ডার করতে ক্রেতা অ্যাকাউন্ট দিয়ে লগইন করুন।" : "এই ফসলটি অর্ডার করতে ক্রেতা হিসেবে লগইন বা নিবন্ধন করুন।"}</p>
        {!viewerRole && (
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
            <Link className="button button-green" href={loginPath}>লগইন করে অর্ডার করুন <span aria-hidden="true">↗</span></Link>
            <Link className="button button-outline" href="/register/buyer">ক্রেতা নিবন্ধন <span aria-hidden="true">↗</span></Link>
          </div>
        )}
      </div>
    );
  }

  const qtyNum = Number(quantity);
  const estimatedTotal = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.round(qtyNum * price * 100) / 100 : 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/buyer/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          quantity: Number(form.get("quantity")),
          deliveryAddress: form.get("deliveryAddress"),
          district: form.get("district"),
          upazila: form.get("upazila"),
          notes: form.get("notes"),
        }),
      });
      const result = await response.json().catch(() => ({})) as { orderNumber?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "অর্ডার তৈরি হয়নি।");
      setNotice(`অর্ডার সফলভাবে পাঠানো হয়েছে · #${result.orderNumber ?? ""}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "অর্ডার তৈরি হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="product-contact-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor="order-quantity">পরিমাণ ({unit}) — {productName}</label>
      <input
        id="order-quantity"
        type="number"
        name="quantity"
        min="0.01"
        max={availableQuantity}
        step="0.01"
        required
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
      />
      <p style={{ margin: "0.25rem 0 0.75rem", fontSize: "0.95rem", fontWeight: 600 }}>
        আনুমানিক মোট (ক্যাশ অন ডেলিভারি): {money(estimatedTotal)}
      </p>
      <label htmlFor="order-address">ডেলিভারির ঠিকানা</label>
      <textarea id="order-address" name="deliveryAddress" required maxLength={500} rows={2} defaultValue={defaultAddress} placeholder="বাড়ি, সড়ক, এলাকা" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
        <div>
          <label htmlFor="order-district">জেলা</label>
          <input id="order-district" name="district" required maxLength={100} defaultValue={defaultDistrict} />
        </div>
        <div>
          <label htmlFor="order-upazila">উপজেলা</label>
          <input id="order-upazila" name="upazila" required maxLength={100} defaultValue={defaultUpazila} />
        </div>
      </div>
      <label htmlFor="order-notes">নোট (ঐচ্ছিক)</label>
      <textarea id="order-notes" name="notes" maxLength={1000} rows={2} placeholder="ডেলিভারি বা দরদাম নিয়ে কোনো কথা থাকলে লিখুন" />
      <button className="button button-green" disabled={busy}>
        {busy ? "অর্ডার পাঠানো হচ্ছে…" : "সরাসরি অর্ডার করুন"} <span aria-hidden="true">↗</span>
      </button>
      {error && <p className="product-contact-notice" role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {notice && (
        <p className="product-contact-notice" role="status">
          {notice} · <Link href="/buyer/dashboard#orders">আমার অর্ডার দেখুন ↗</Link>
        </p>
      )}
    </form>
  );
}
