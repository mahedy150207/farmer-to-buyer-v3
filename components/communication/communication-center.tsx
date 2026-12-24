"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";

type User = { id: string; name: string; role: string };
type Conversation = {
  id: string;
  status: string;
  participant: { id: string; name: string; role: string; profileImage: string };
  product: { id: string; name: string; slug: string; price: number; unit: string; category: string; availableQuantity: number; image: string } | null;
  lastMessage: { id: string; body: string; kind: string; senderId: string; createdAt: string } | null;
  unread: number;
  updatedAt: string;
};
type MessageItem = {
  id: string;
  sender: { id: string; name: string; role: string; profileImage: string };
  body: string;
  kind: string;
  offer: { amount: number; quantity: number; status: string; respondedAt: string | null } | null;
  relatedMessageId: string | null;
  readAt: string | null;
  createdAt: string;
};

const amount = (value: number) => `৳${new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value)}`;
const fmtTime = (value: string) => new Intl.DateTimeFormat("bn-BD", { hour: "numeric", minute: "2-digit" }).format(new Date(value));
const dayKey = (value: string) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
const fmtDayLabel = (value: string) => {
  const target = new Date(value);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thatDay = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const diffDays = Math.round((today - thatDay) / 86_400_000);
  if (diffDays === 0) return "আজ";
  if (diffDays === 1) return "গতকাল";
  return new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: target.getFullYear() === now.getFullYear() ? undefined : "numeric" }).format(target);
};
const fmtShortListTime = (value: string) => {
  const target = new Date(value);
  const now = new Date();
  if (dayKey(value) === dayKey(now.toISOString())) return fmtTime(value);
  return new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "short" }).format(target);
};

async function request(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "অনুরোধটি সম্পন্ন হয়নি।");
  return result;
}

function ReadTicks({ read }: { read: boolean }) {
  return (
    <span className={read ? "chat-ticks read" : "chat-ticks"} title={read ? "পড়া হয়েছে" : "পাঠানো হয়েছে"} aria-label={read ? "পড়া হয়েছে" : "পাঠানো হয়েছে"}>
      {read ? (
        <svg viewBox="0 0 18 12" width="15" height="11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1.5 6.5L5 10l6.5-8" />
          <path d="M7.5 8.5L9.5 10l7-8" />
        </svg>
      ) : (
        <svg viewBox="0 0 14 12" width="13" height="11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1.5 6.5L5 10l7.5-8" />
        </svg>
      )}
    </span>
  );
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
  const [showList, setShowList] = useState(!conversationId && !productId);
  const [purchaseOffer, setPurchaseOffer] = useState<MessageItem | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const threadRef = useRef<HTMLDivElement>(null);
  const threadEnd = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);
  const prevCountRef = useRef(0);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const humanRole = (role: string) => role === "farmer" ? "কৃষক" : role === "buyer" ? "ক্রেতা" : "অ্যাডমিন";
  const showNotice = useCallback((value: string) => { setNotice(value); window.setTimeout(() => setNotice(""), 3600); }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const result = await request("/api/conversations") as { conversations: Conversation[] };
      setConversations(result.conversations);
      setInboxReady(true);
      if (productId && !activeId) {
        const existing = result.conversations.find((conversation) => conversation.product?.id === productId || conversation.product?.slug === productId);
        if (existing) {
          setActiveId(existing.id);
          setShowList(false);
        }
      }
    } catch { /* Keep the last successful inbox view while polling retries. */ }
  }, [productId, activeId]);

  const refreshMessages = useCallback(async (targetId: string) => {
    try {
      const result = await request(`/api/conversations/${targetId}/messages`) as { messages: MessageItem[] };
      setMessages(result.messages);
    } catch { /* Polling retries after temporary network errors. */ }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void refreshConversations(), 0);
    const timer = window.setInterval(() => void refreshConversations(), 5000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [refreshConversations]);

  useEffect(() => {
    prevCountRef.current = 0;
    stickToBottom.current = true;
    if (!activeId) {
      const clear = window.setTimeout(() => { setShowScrollDown(false); setMessages([]); }, 0);
      return () => window.clearTimeout(clear);
    }
    const first = window.setTimeout(() => { setShowScrollDown(false); void refreshMessages(activeId); }, 0);
    const timer = window.setInterval(() => void refreshMessages(activeId), 3000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [activeId, refreshMessages]);

  useEffect(() => {
    const hasNew = messages.length > prevCountRef.current;
    prevCountRef.current = messages.length;
    if (stickToBottom.current) {
      threadEnd.current?.scrollIntoView({ behavior: messages.length <= 20 ? "auto" : "smooth", block: "end" });
    } else if (hasNew) {
      setShowScrollDown(true);
    }
  }, [messages]);

  useEffect(() => {
    if (!productId || !inboxReady || activeId || user.role === "admin") return;
    let cancelled = false;
    void request("/api/conversations", "POST", { productId })
      .then((result) => {
        if (!cancelled && typeof result.id === "string") {
          setActiveId(result.id);
          setShowList(false);
          void refreshConversations();
        }
      })
      .catch((error) => showNotice(error instanceof Error ? error.message : "কথোপকথন শুরু হয়নি।"));
    return () => { cancelled = true; };
  }, [productId, inboxReady, activeId, user.role, refreshConversations, showNotice]);

  useEffect(() => {
    if (!purchaseOffer) return;
    const onEsc = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") setPurchaseOffer(null); };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [purchaseOffer]);

  function handleThreadScroll() {
    const el = threadRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distance < 90;
    stickToBottom.current = atBottom;
    setShowScrollDown(!atBottom);
  }

  function scrollToBottom() {
    stickToBottom.current = true;
    setShowScrollDown(false);
    threadEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  function autoResizeTextarea(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  async function submitTextMessage() {
    if (!activeId || !text.trim() || busy) return;
    const bodyText = text.trim();
    setBusy(true);
    stickToBottom.current = true;
    try {
      await request(`/api/conversations/${activeId}/messages`, "POST", {
        body: bodyText,
        kind: active?.product ? "inquiry" : "text",
      });
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      await Promise.all([refreshMessages(activeId), refreshConversations()]);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "বার্তা পাঠানো যায়নি।");
    } finally {
      setBusy(false);
      textareaRef.current?.focus();
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitTextMessage();
  }

  async function sendOffer(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!activeId || !offerAmount || !offerQuantity || busy) return;
    if (!text.trim()) { showNotice("দর প্রস্তাব পাঠাতে নিচে দামের বিষয়ে একটি বার্তা লিখুন।"); textareaRef.current?.focus(); return; }
    setBusy(true);
    stickToBottom.current = true;
    try {
      await request(`/api/conversations/${activeId}/messages`, "POST", {
        body: text.trim(),
        kind: "offer",
        amount: Number(offerAmount),
        quantity: Number(offerQuantity),
      });
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setOfferMode(false);
      await Promise.all([refreshMessages(activeId), refreshConversations()]);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "দর প্রস্তাব পাঠানো যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (offerMode) void sendOffer();
      else void submitTextMessage();
    }
  }

  async function decideOffer(message: MessageItem, decision: "accept" | "reject") {
    if (!activeId) return;
    setBusy(true);
    try {
      await request(`/api/conversations/${activeId}/offers/${message.id}`, "PATCH", { decision });
      await Promise.all([refreshMessages(activeId), refreshConversations()]);
      showNotice(decision === "accept" ? "দর প্রস্তাব গ্রহণ করা হয়েছে।" : "দর প্রস্তাব প্রত্যাখ্যান করা হয়েছে।");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "প্রস্তাবে উত্তর দেওয়া যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!purchaseOffer || !active?.product) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const result = await request("/api/buyer/orders", "POST", {
        productId: active.product.id,
        offerId: purchaseOffer.id,
        quantity: purchaseOffer.offer?.quantity,
        deliveryAddress: form.get("deliveryAddress"),
        district: form.get("district"),
        upazila: form.get("upazila"),
        paymentMethod: "cash_on_delivery",
      });
      showNotice(`ক্যাশ অন ডেলিভারি অর্ডার পাঠানো হয়েছে · ${String(result.orderNumber ?? "")}`);
      setPurchaseOffer(null);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "অর্ডার তৈরি হয়নি।");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(
    () => conversations.filter((conversation) => `${conversation.participant.name} ${conversation.product?.name ?? ""}`.toLowerCase().includes(search.toLowerCase())),
    [conversations, search],
  );
  const totalUnread = useMemo(() => conversations.reduce((sum, item) => sum + item.unread, 0), [conversations]);
  const dashboardHref = user.role === "farmer" ? "/farmer/dashboard" : user.role === "buyer" ? "/buyer/dashboard" : "/admin/dashboard";

  return (
    <main className={showList ? "communication-page show-conversations" : "communication-page"}>
      <header className="communication-header">
        <Link className="communication-back-link" href={dashboardHref}>← ড্যাশবোর্ড</Link>
        <div>
          <span>কৃষিবন্ধু · সরাসরি মেসেঞ্জার</span>
          <h1>বার্তা ও দরদাম {totalUnread > 0 && <b className="communication-header-badge">{totalUnread}</b>}</h1>
        </div>
        <button type="button" className="communication-inbox-toggle" onClick={() => setShowList((current) => !current)}>
          {showList ? "চ্যাট দেখুন" : "← ইনবক্স"}
        </button>
        <Link className="communication-market-link" href="/market">ফসল বাজার ↗</Link>
      </header>

      <div className="communication-layout messenger-shell">
        <aside className="communication-list" aria-label="কথোপকথনের তালিকা">
          <div className="communication-list-heading">
            <div>
              <span>আপনার ইনবক্স</span>
              <strong>{new Intl.NumberFormat("bn-BD").format(conversations.length)}টি কথোপকথন</strong>
            </div>
            <Link href="/market" title="নতুন কথোপকথন শুরু করুন" aria-label="ফসল বাজারে নতুন কথোপকথন">＋</Link>
          </div>
          <label className="communication-search">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="কৃষক, ক্রেতা বা পণ্য খুঁজুন…" />
          </label>
          <div className="communication-list-items">
            {filtered.length ? filtered.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                onClick={() => { setActiveId(conversation.id); setShowList(false); }}
                className={activeId === conversation.id ? "communication-conversation active" : conversation.unread > 0 ? "communication-conversation has-unread" : "communication-conversation"}
              >
                <span className="communication-avatar">
                  {conversation.participant.profileImage ? <img src={conversation.participant.profileImage} alt="" /> : conversation.participant.name.slice(0, 1)}
                  {conversation.status === "open" && <i className="chat-online-dot" aria-hidden="true" />}
                </span>
                <span className="communication-conversation-copy">
                  <strong>{conversation.participant.name}</strong>
                  <small className="communication-conv-meta">{humanRole(conversation.participant.role)} · {conversation.product?.name ?? "সাধারণ চ্যাট"}</small>
                  <small className="communication-last-text">
                    {conversation.lastMessage?.senderId === user.id ? "আপনি: " : ""}
                    {conversation.lastMessage?.body ?? "কথোপকথন শুরু হয়েছে"}
                  </small>
                </span>
                <span className="communication-time">
                  <span>{fmtShortListTime(conversation.updatedAt)}</span>
                  {conversation.unread > 0 && <i>{conversation.unread}</i>}
                </span>
              </button>
            )) : (
              <p className="communication-empty">কোনো কথোপকথন নেই। ফসল বাজার থেকে কৃষকের সঙ্গে সরাসরি চ্যাট শুরু করুন।</p>
            )}
          </div>
        </aside>

        <section className="communication-thread" aria-label="বার্তার কথোপকথন">
          {active ? (
            <>
              <header className="communication-thread-header">
                <button type="button" className="chat-mobile-back" onClick={() => setShowList(true)} aria-label="ইনবক্সে ফিরুন">←</button>
                <span className="communication-avatar">
                  {active.participant.profileImage ? <img src={active.participant.profileImage} alt="" /> : active.participant.name.slice(0, 1)}
                  {active.status === "open" && <i className="chat-online-dot" aria-hidden="true" />}
                </span>
                <div className="chat-header-info">
                  <strong>{active.participant.name}</strong>
                  <small>{humanRole(active.participant.role)} · {active.status === "open" ? "সক্রিয় চ্যাট" : "বন্ধ"}</small>
                </div>
                {active.product && (
                  <Link className="communication-product-chip" href={`/market/${encodeURIComponent(active.product.slug)}`}>
                    {active.product.image && <img src={active.product.image} alt="" />}
                    <span>
                      <b>{active.product.name}</b>
                      <small>{amount(active.product.price)} / {active.product.unit}</small>
                    </span>
                  </Link>
                )}
              </header>

              <div className="communication-messages messenger-wallpaper" ref={threadRef} onScroll={handleThreadScroll}>
                {messages.length ? messages.map((item, idx) => {
                  const prev = messages[idx - 1];
                  const next = messages[idx + 1];
                  const isOwn = item.sender.id === user.id;
                  const showDay = !prev || dayKey(prev.createdAt) !== dayKey(item.createdAt);
                  const samePrev = !showDay && prev?.sender.id === item.sender.id && (new Date(item.createdAt).getTime() - new Date(prev.createdAt).getTime() < 180_000);
                  const sameNext = Boolean(next) && dayKey(next.createdAt) === dayKey(item.createdAt) && next.sender.id === item.sender.id && (new Date(next.createdAt).getTime() - new Date(item.createdAt).getTime() < 180_000);

                  return (
                    <div key={item.id} className="chat-entry">
                      {showDay && (
                        <div className="chat-day-divider">
                          <span>{fmtDayLabel(item.createdAt)}</span>
                        </div>
                      )}
                      <div className={`chat-row ${isOwn ? "own" : "other"} ${samePrev ? "grouped-prev" : ""} ${sameNext ? "grouped-next" : ""}`}>
                        {!isOwn && (
                          <div className="chat-row-avatar">
                            {!sameNext ? (
                              active.participant.profileImage ? <img src={active.participant.profileImage} alt="" /> : <span>{item.sender.name.slice(0, 1)}</span>
                            ) : null}
                          </div>
                        )}
                        <article className={`chat-bubble ${isOwn ? "own" : "other"} ${samePrev ? "grouped-prev" : ""} ${sameNext ? "grouped-next" : ""}`}>
                          {!isOwn && !samePrev && (
                            <div className="chat-bubble-sender">{item.sender.name}</div>
                          )}
                          <p className="chat-bubble-text">{item.body}</p>
                          {item.kind === "offer" && item.offer && (
                            <div className="communication-offer">
                              <span>দর প্রস্তাব</span>
                              <strong>{amount(item.offer.amount)} <small>/ একক</small></strong>
                              <p>পরিমাণ: {item.offer.quantity} {active.product?.unit}</p>
                              <b className={`communication-offer-status offer-${item.offer.status}`}>
                                {item.offer.status === "pending" ? "উত্তরের অপেক্ষায়" : item.offer.status === "accepted" ? "প্রস্তাব গৃহীত ✓" : "প্রস্তাব প্রত্যাখ্যাত"}
                              </b>
                              {item.offer.status === "pending" && item.sender.id !== user.id && user.role !== "admin" && (
                                <div className="communication-offer-actions">
                                  <button type="button" disabled={busy} onClick={() => void decideOffer(item, "reject")}>প্রত্যাখ্যান</button>
                                  <button type="button" disabled={busy} onClick={() => void decideOffer(item, "accept")}>গ্রহণ করুন</button>
                                </div>
                              )}
                              {item.offer.status === "accepted" && user.role === "buyer" && (
                                <button type="button" className="communication-buy-offer" onClick={() => setPurchaseOffer(item)}>গৃহীত দরে অর্ডার করুন</button>
                              )}
                            </div>
                          )}
                          {item.kind === "offer-response" && <span className="communication-response-label">দর প্রস্তাবের উত্তর</span>}
                          <div className="chat-bubble-meta">
                            <time dateTime={item.createdAt}>{fmtTime(item.createdAt)}</time>
                            {isOwn && <ReadTicks read={Boolean(item.readAt)} />}
                          </div>
                        </article>
                      </div>
                    </div>
                  );
                }) : (
                  <div className="communication-empty-thread">
                    <span>💬</span>
                    <p>হ্যালো লিখুন বা পণ্য সম্পর্কে জিজ্ঞাসা করে কথোপকথন শুরু করুন।</p>
                  </div>
                )}
                <div ref={threadEnd} />
              </div>

              {showScrollDown && (
                <button type="button" className="chat-scroll-bottom" onClick={scrollToBottom} aria-label="নিচে যান">
                  ↓
                </button>
              )}

              {user.role !== "admin" && active.status === "open" && (
                <div className="communication-composer-area messenger-composer-area">
                  {offerMode && (
                    <form className="communication-offer-form" onSubmit={(event) => void sendOffer(event)}>
                      <label>প্রতি এককের দর (৳)
                        <input required type="number" min="0.01" step="0.01" value={offerAmount} onChange={(event) => setOfferAmount(event.target.value)} />
                      </label>
                      <label>পরিমাণ ({active.product?.unit ?? "একক"})
                        <input required type="number" min="0.01" max={active.product?.availableQuantity ?? 1_000_000} step="0.01" value={offerQuantity} onChange={(event) => setOfferQuantity(event.target.value)} />
                      </label>
                      <button type="submit" className="communication-send offer-submit-pill" disabled={busy}>প্রস্তাব পাঠান</button>
                    </form>
                  )}
                  <form className="communication-composer messenger-composer" onSubmit={(event) => offerMode ? void sendOffer(event) : void send(event)}>
                    <button
                      type="button"
                      className={offerMode ? "communication-offer-toggle selected" : "communication-offer-toggle"}
                      disabled={!active.product}
                      title="দর প্রস্তাব দিন"
                      onClick={() => {
                        setOfferMode((current) => !current);
                        if (!offerMode && active.product) {
                          setOfferAmount(String(active.product.price));
                          setOfferQuantity("1");
                        }
                      }}
                    >
                      ৳ {offerMode ? "বাতিল" : "দর"}
                    </button>
                    <div className="messenger-input-pill">
                      <textarea
                        ref={textareaRef}
                        value={text}
                        onChange={(event) => { setText(event.target.value); autoResizeTextarea(event.target); }}
                        onKeyDown={handleComposerKeyDown}
                        maxLength={5000}
                        rows={1}
                        placeholder={offerMode ? "দামের বিষয়ে লিখুন… (Enter চাপুন)" : "বার্তা লিখুন… (Enter = পাঠান)"}
                        required
                      />
                    </div>
                    <button type="submit" className="messenger-send-btn" disabled={busy || !text.trim()} aria-label="বার্তা পাঠান" title="পাঠান">
                      <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                      </svg>
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div className="communication-no-selection">
              <span>💬</span>
              <h2>কৃষক ও ক্রেতার সরাসরি মেসেঞ্জার</h2>
              <p>বাম পাশ থেকে একটি কথোপকথন বেছে নিন অথবা ফসল বাজার থেকে নতুন বার্তা শুরু করুন।</p>
              <Link href="/market" className="button button-green">ফসল বাজার খুলুন ↗</Link>
            </div>
          )}
        </section>
      </div>

      {notice && <div className="communication-toast" role="status">{notice}</div>}

      {purchaseOffer && active?.product && (
        <div className="communication-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPurchaseOffer(null); }}>
          <section className="communication-modal" role="dialog" aria-modal="true" aria-labelledby="offer-order-title">
            <h2 id="offer-order-title">গৃহীত দরে অর্ডার</h2>
            <p>{active.product.name} · {purchaseOffer.offer?.quantity} {active.product.unit} · {amount(purchaseOffer.offer?.amount ?? 0)} প্রতি একক</p>
            <form onSubmit={(event) => void submitOrder(event)}>
              <label>ডেলিভারির ঠিকানা<textarea name="deliveryAddress" required maxLength={500} rows={2} /></label>
              <div>
                <label>জেলা<input name="district" required maxLength={100} /></label>
                <label>উপজেলা<input name="upazila" required maxLength={100} /></label>
              </div>
              <footer>
                <button type="button" onClick={() => setPurchaseOffer(null)}>পরে করব</button>
                <button className="communication-send" disabled={busy}>অর্ডার পাঠান</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
