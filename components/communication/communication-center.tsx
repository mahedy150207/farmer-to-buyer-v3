"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

type User = { id: string; name: string; role: string };
type Conversation = { id: string; status: string; participant: { id: string; name: string; role: string; profileImage: string }; product: { id: string; name: string; slug: string; price: number; unit: string; category: string; availableQuantity: number; image: string } | null; lastMessage: { id: string; body: string; kind: string; senderId: string; createdAt: string } | null; unread: number; updatedAt: string };
type MessageItem = { id: string; sender: { id: string; name: string; role: string; profileImage: string }; body: string; kind: string; offer: { amount: number; quantity: number; status: string; respondedAt: string | null } | null; relatedMessageId: string | null; readAt: string | null; createdAt: string };
const amount = (value: number) => `৳${new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value)}`;
const fmtDate = (value: string) => new Intl.DateTimeFormat("bn-BD", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }).format(new Date(value));

async function request(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "অনুরোধটি সম্পন্ন হয়নি।");
  return result;
}

export default function CommunicationCenter({ user, productId = "", conversationId = "" }: { user: User; productId?: string; conversationId?: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [inboxReady, setInboxReady] = useState(false);
  const [activeId, setActiveId] = useState(conversationId);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState("");
  const [offerMode, setOfferMode] = useState(false);
  const [offerAmount, setOfferAmount] = useState("");
  const [offerQuantity, setOfferQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [showList, setShowList] = useState(false);
  const [purchaseOffer, setPurchaseOffer] = useState<MessageItem | null>(null);
  const threadEnd = useRef<HTMLDivElement>(null);
  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const humanRole = (role: string) => role === "farmer" ? "কৃষক" : role === "buyer" ? "ক্রেতা" : "অ্যাডমিন";
  const showNotice = (value: string) => { setNotice(value); window.setTimeout(() => setNotice(""), 3600); };

  const refreshConversations = useCallback(async () => {
    try {
      const result = await request("/api/conversations") as { conversations: Conversation[] };
      setConversations(result.conversations);
      setInboxReady(true);
      if (productId && !activeId) {
        const existing = result.conversations.find((conversation) => conversation.product?.id === productId || conversation.product?.slug === productId);
        if (existing) setActiveId(existing.id);
      }
    } catch { /* Keep the last successful inbox view while polling retries. */ }
  }, [productId, activeId]);

  const refreshMessages = useCallback(async (conversationId: string) => {
    try { const result = await request(`/api/conversations/${conversationId}/messages`) as { messages: MessageItem[] }; setMessages(result.messages); }
    catch { /* Polling retries after temporary network errors. */ }
  }, []);

  useEffect(() => { const first = window.setTimeout(() => void refreshConversations(), 0); const timer = window.setInterval(() => void refreshConversations(), 5000); return () => { window.clearTimeout(first); window.clearInterval(timer); }; }, [refreshConversations]);
  useEffect(() => { if (!activeId) { const clear = window.setTimeout(() => setMessages([]), 0); return () => window.clearTimeout(clear); } const first = window.setTimeout(() => void refreshMessages(activeId), 0); const timer = window.setInterval(() => void refreshMessages(activeId), 3000); return () => { window.clearTimeout(first); window.clearInterval(timer); }; }, [activeId, refreshMessages]);
  useEffect(() => { threadEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);
  useEffect(() => { if (!productId || !inboxReady || activeId || user.role === "admin") return; let cancelled = false; void request("/api/conversations", "POST", { productId }).then((result) => { if (!cancelled && typeof result.id === "string") { setActiveId(result.id); void refreshConversations(); } }).catch((error) => showNotice(error instanceof Error ? error.message : "কথোপকথন শুরু হয়নি।")); return () => { cancelled = true; }; }, [productId, inboxReady, activeId, user.role, refreshConversations]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!activeId || !text.trim()) return; setBusy(true);
    try { await request(`/api/conversations/${activeId}/messages`, "POST", { body: text.trim(), kind: active?.product ? "inquiry" : "text" }); setText(""); await Promise.all([refreshMessages(activeId), refreshConversations()]); }
    catch (error) { showNotice(error instanceof Error ? error.message : "বার্তা পাঠানো যায়নি।"); }
    finally { setBusy(false); }
  }
  async function sendOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!activeId || !offerAmount || !offerQuantity) return;
    if (!text.trim()) { showNotice("দর প্রস্তাব পাঠাতে নিচে দামের বিষয়ে একটি বার্তা লিখুন।"); return; }
    setBusy(true);
    try { await request(`/api/conversations/${activeId}/messages`, "POST", { body: text.trim(), kind: "offer", amount: Number(offerAmount), quantity: Number(offerQuantity) }); setText(""); setOfferMode(false); await Promise.all([refreshMessages(activeId), refreshConversations()]); }
    catch (error) { showNotice(error instanceof Error ? error.message : "দর প্রস্তাব পাঠানো যায়নি।"); }
    finally { setBusy(false); }
  }
  async function decideOffer(message: MessageItem, decision: "accept" | "reject") {
    if (!activeId) return; setBusy(true);
    try { await request(`/api/conversations/${activeId}/offers/${message.id}`, "PATCH", { decision }); await Promise.all([refreshMessages(activeId), refreshConversations()]); showNotice(decision === "accept" ? "দর প্রস্তাব গ্রহণ করা হয়েছে।" : "দর প্রস্তাব প্রত্যাখ্যান করা হয়েছে।"); }
    catch (error) { showNotice(error instanceof Error ? error.message : "প্রস্তাবে উত্তর দেওয়া যায়নি।"); }
    finally { setBusy(false); }
  }
  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!purchaseOffer || !active?.product) return; const form = new FormData(event.currentTarget); setBusy(true);
    try { const result = await request("/api/buyer/orders", "POST", { productId: active.product.id, offerId: purchaseOffer.id, quantity: purchaseOffer.offer?.quantity, deliveryAddress: form.get("deliveryAddress"), district: form.get("district"), upazila: form.get("upazila"), paymentMethod: "cash_on_delivery" }); showNotice(`ক্যাশ অন ডেলিভারি অর্ডার পাঠানো হয়েছে · ${String(result.orderNumber ?? "")}`); setPurchaseOffer(null); }
    catch (error) { showNotice(error instanceof Error ? error.message : "অর্ডার তৈরি হয়নি।"); }
    finally { setBusy(false); }
  }
  const filtered = conversations.filter((conversation) => `${conversation.participant.name} ${conversation.product?.name ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  return <main className={showList ? "communication-page show-conversations" : "communication-page"}><header className="communication-header"><Link href={user.role === "farmer" ? "/farmer/dashboard" : user.role === "buyer" ? "/buyer/dashboard" : "/admin/dashboard"}>← ড্যাশবোর্ড</Link><div><span>কৃষিবন্ধু · ব্যক্তিগত যোগাযোগ</span><h1>বার্তা ও দরদাম</h1></div><button className="communication-inbox-toggle" onClick={() => setShowList(!showList)}>{showList ? "কথোপকথন বন্ধ" : "ইনবক্স"}</button><Link className="communication-market-link" href="/market">ফসল বাজার দেখুন ↗</Link></header><div className="communication-layout"><aside className="communication-list"><div className="communication-list-heading"><div><span>আপনার ইনবক্স</span><strong>{conversations.length}টি কথোপকথন</strong></div><Link href="/market" aria-label="ফসল বাজারে নতুন কথোপকথন">＋</Link></div><label className="communication-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="কৃষক বা পণ্য খুঁজুন" /></label><div className="communication-list-items">{filtered.length ? filtered.map((conversation) => <button key={conversation.id} onClick={() => { setActiveId(conversation.id); setShowList(false); }} className={activeId === conversation.id ? "communication-conversation active" : "communication-conversation"}><span className="communication-avatar">{conversation.participant.profileImage ? <img src={conversation.participant.profileImage} alt="" /> : conversation.participant.name.slice(0, 1)}</span><span className="communication-conversation-copy"><strong>{conversation.participant.name}</strong><small>{humanRole(conversation.participant.role)} · {conversation.product?.name ?? "সাধারণ কথোপকথন"}</small><small className="communication-last-text">{conversation.lastMessage?.body ?? "কথোপকথন শুরু হয়েছে"}</small></span><span className="communication-time">{new Intl.DateTimeFormat("bn-BD", { hour: "numeric", minute: "2-digit" }).format(new Date(conversation.updatedAt))}{conversation.unread > 0 && <i>{conversation.unread}</i>}</span></button>) : <p className="communication-empty">কোনো কথোপকথন নেই। ফসল বাজার থেকে কৃষকের সঙ্গে যোগাযোগ শুরু করুন।</p>}</div></aside>
    <section className="communication-thread" aria-label="বার্তার কথোপকথন">{active ? <><header className="communication-thread-header"><span className="communication-avatar">{active.participant.profileImage ? <img src={active.participant.profileImage} alt="" /> : active.participant.name.slice(0, 1)}</span><div><strong>{active.participant.name}</strong><small>{humanRole(active.participant.role)} · {active.status === "open" ? "সক্রিয় কথোপকথন" : "বন্ধ"}</small></div>{active.product && <Link className="communication-product-chip" href={`/market/${encodeURIComponent(active.product.slug)}`}>{active.product.image && <img src={active.product.image} alt="" />}<span><b>{active.product.name}</b><small>{active.product.category} · {amount(active.product.price)} / {active.product.unit}</small></span></Link>}</header><div className="communication-messages">{messages.length ? messages.map((item) => <article key={item.id} className={item.sender.id === user.id ? "communication-message own" : "communication-message"}><div className="communication-sender"><strong>{item.sender.name}</strong><span>{humanRole(item.sender.role)}</span></div><p>{item.body}</p>{item.kind === "offer" && item.offer && <div className="communication-offer"><span>দর প্রস্তাব</span><strong>{amount(item.offer.amount)} <small>/ একক</small></strong><p>পরিমাণ: {item.offer.quantity} {active.product?.unit}</p><b className={`communication-offer-status offer-${item.offer.status}`}>{item.offer.status === "pending" ? "উত্তরের অপেক্ষায়" : item.offer.status === "accepted" ? "প্রস্তাব গৃহীত" : "প্রস্তাব প্রত্যাখ্যাত"}</b>{item.offer.status === "pending" && item.sender.id !== user.id && user.role !== "admin" && <div className="communication-offer-actions"><button disabled={busy} onClick={() => void decideOffer(item, "reject")}>প্রত্যাখ্যান</button><button disabled={busy} onClick={() => void decideOffer(item, "accept")}>প্রস্তাব গ্রহণ</button></div>}{item.offer.status === "accepted" && user.role === "buyer" && <button className="communication-buy-offer" onClick={() => setPurchaseOffer(item)}>গৃহীত দরে অর্ডার করুন</button>}</div>}{item.kind === "offer-response" && <span className="communication-response-label">দর প্রস্তাবের উত্তর</span>}<time dateTime={item.createdAt}>{fmtDate(item.createdAt)}{item.sender.id === user.id && item.readAt && " · পড়া হয়েছে"}</time></article>) : <div className="communication-empty-thread"><span>✉</span><p>কথোপকথন শুরু করতে বার্তা লিখুন।</p></div>}<div ref={threadEnd} /></div>{user.role !== "admin" && active.status === "open" && <div className="communication-composer-area">{offerMode && <form className="communication-offer-form" onSubmit={(event) => void sendOffer(event)}><label>প্রতি এককের দর (৳)<input required type="number" min="0.01" step="0.01" value={offerAmount} onChange={(event) => setOfferAmount(event.target.value)} /></label><label>পরিমাণ ({active.product?.unit ?? "একক"})<input required type="number" min="0.01" max={active.product?.availableQuantity ?? 1_000_000} step="0.01" value={offerQuantity} onChange={(event) => setOfferQuantity(event.target.value)} /></label><button className="communication-send" disabled={busy}>দর প্রস্তাব পাঠান</button></form>}<form className="communication-composer" onSubmit={(event) => offerMode ? void sendOffer(event) : void send(event)}><button type="button" className={offerMode ? "communication-offer-toggle selected" : "communication-offer-toggle"} disabled={!active.product} onClick={() => { setOfferMode(!offerMode); if (!offerMode && active.product) { setOfferAmount(String(active.product.price)); setOfferQuantity("1"); } }}>{offerMode ? "৳ দর প্রস্তাব" : "দর প্রস্তাব"}</button><textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={5000} rows={2} placeholder={offerMode ? "দামের বিষয়ে আপনার কথা লিখুন…" : "বার্তা বা পণ্য সম্পর্কে জিজ্ঞাসা লিখুন…"} required /><button className="communication-send" disabled={busy || !text.trim()}>{busy ? "পাঠানো হচ্ছে…" : "পাঠান ↗"}</button></form><small className="communication-compose-hint">পণ্য নিয়ে জিজ্ঞাসা করুন, দরদাম করুন এবং ক্রয়ের শর্ত ঠিক করুন।</small></div>}</> : <div className="communication-no-selection"><span>🌾</span><h2>কৃষক ও ক্রেতার সরাসরি যোগাযোগ</h2><p>একটি কথোপকথন বেছে নিন অথবা ফসল বাজার থেকে নতুন বার্তা শুরু করুন।</p><Link href="/market">ফসল বাজার খুলুন ↗</Link></div>}</section></div>{notice && <div className="communication-toast" role="status">{notice}</div>}{purchaseOffer && active?.product && <div className="communication-modal-backdrop"><section className="communication-modal" role="dialog" aria-modal="true" aria-labelledby="offer-order-title"><h2 id="offer-order-title">গৃহীত দরে অর্ডার</h2><p>{active.product.name} · {purchaseOffer.offer?.quantity} {active.product.unit} · {amount(purchaseOffer.offer?.amount ?? 0)} প্রতি একক</p><form onSubmit={(event) => void submitOrder(event)}><label>ডেলিভারির ঠিকানা<textarea name="deliveryAddress" required maxLength={500} rows={2} /></label><div><label>জেলা<input name="district" required maxLength={100} /></label><label>উপজেলা<input name="upazila" required maxLength={100} /></label></div><footer><button type="button" onClick={() => setPurchaseOffer(null)}>পরে করব</button><button className="communication-send" disabled={busy}>অর্ডার পাঠান</button></footer></form></section></div>}    </main>;
}
