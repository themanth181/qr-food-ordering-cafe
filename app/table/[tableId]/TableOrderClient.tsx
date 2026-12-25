"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Coffee,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { categories, type Category, type MenuItem } from "@/lib/menu";

type Cart = Record<number, number>;
type PlacedOrder = {
  orderNumber: string;
  tableId: number;
  total: number;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);

export default function TableOrderClient({ tableId }: { tableId: number }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [category, setCategory] = useState<Category | "All">("All");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/menu")
      .then(async (response) => {
        if (!response.ok) throw new Error("The menu could not be loaded.");
        return (await response.json()) as { items: MenuItem[] };
      })
      .then(({ items }) => {
        if (active) setMenu(items);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "The menu could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!cartOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [cartOpen]);

  const visibleItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery =
        !normalized ||
        `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [category, menu, query]);

  const cartItems = menu.filter((item) => cart[item.id]);
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * cart[item.id], 0);

  const changeQuantity = (itemId: number, difference: number) => {
    setCart((current) => {
      const quantity = (current[itemId] ?? 0) + difference;
      if (quantity <= 0) {
        const { [itemId]: _removed, ...remaining } = current;
        return remaining;
      }
      const item = menu.find((candidate) => candidate.id === itemId);
      const available = Math.min(item?.stockQuantity ?? 20, 20);
      if (available < 1) return current;
      return { ...current, [itemId]: Math.min(quantity, available) };
    });
  };

  const placeOrder = async () => {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          items: Object.entries(cart).map(([id, quantity]) => ({
            id: Number(id),
            quantity,
          })),
        }),
      });
      const data = (await response.json()) as { order?: PlacedOrder; error?: string };
      if (!response.ok || !data.order) throw new Error(data.error ?? "We couldn't place your order.");
      setOrder(data.order);
      setCart({});
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "We couldn't place your order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="menu-page">
      <header className="menu-nav">
        <Link href="/" className="brand">
          <span className="brand-mark"><Coffee size={18} strokeWidth={2.2} /></span>
          <span>INDIAN CAFE</span>
        </Link>
        <div className="table-pill"><span className="open-dot" /> YOU’RE AT <b>TABLE {tableId}</b></div>
        <a href="#menu" className="menu-nav-link">Menu <ChevronDown size={15} /></a>
      </header>

      <section className="menu-hero">
        <div className="menu-hero-copy">
          <h1>A little treat<br /><em>for your table.</em></h1>
          <p>Made fresh, just for you. Take a look around and order when you’re ready.</p>
          <a href="#menu" className="text-link">Take a peek <ArrowRight size={16} /></a>
        </div>
        <div className="menu-hero-art" aria-label="Freshly prepared café food">
          <img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=82" alt="Fresh coffee and pastries on a café table" />
          <span className="art-caption">A SLOW MORNING, ANY TIME OF DAY</span>
        </div>
        <div className="hero-scribble">take<br />your<br />time<span>.</span></div>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading">
          <div><h2>Made for <em>this moment.</em></h2></div>
          <div className="search-box"><Search size={17} /><input ref={searchInput} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find something lovely" aria-label="Search menu" /><span>⌘ K</span></div>
        </div>
        <div className="category-scroller" aria-label="Menu categories">
          {(["All", ...categories] as const).map((item) => (
            <button key={item} aria-pressed={category === item} className={`category-chip ${category === item ? "active" : ""}`} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        {error && !cartOpen && <div className="inline-error" role="alert">{error}</div>}
        {loading ? (
          <div className="menu-loading" aria-live="polite"><span className="loading-dot" /> Freshening up the menu…</div>
        ) : visibleItems.length ? (
          <div className="menu-grid">
            {visibleItems.map((item, index) => (
              <article className="menu-card" key={item.id} style={{ animationDelay: `${index * 45}ms` }}>
                <div className="menu-card-photo">
                  <img src={item.image} alt={item.name} loading={index > 3 ? "lazy" : "eager"} />
                  {item.badge && <span className="food-badge">{item.badge}</span>}
                  {item.stockQuantity === 0 ? <span className="sold-out-badge">SOLD OUT</span> : (
                    <button className="add-round" disabled={cart[item.id] >= Math.min(item.stockQuantity ?? 20, 20)} onClick={() => changeQuantity(item.id, 1)} aria-label={`Add ${item.name} to your order`}><Plus size={18} /></button>
                  )}
                  {cart[item.id] > 0 && <span className="item-count">{cart[item.id]}</span>}
                </div>
                <div className="menu-card-copy">
                  <div className="food-category">{item.category}</div>
                  <div className="food-name-price"><h3>{item.name}</h3><span>{money(item.price)}</span></div>
                  <p>{item.description}</p>
                  {item.stockQuantity !== undefined && item.stockQuantity > 0 && item.stockQuantity <= 5 && <div className="stock-note">ONLY {item.stockQuantity} LEFT</div>}
                  {cart[item.id] > 0 && <div className="inline-quantity"><button onClick={() => changeQuantity(item.id, -1)} aria-label={`Remove one ${item.name}`}><Minus size={13} /></button><span>{cart[item.id]} in your order</span><button disabled={cart[item.id] >= Math.min(item.stockQuantity ?? 20, 20)} onClick={() => changeQuantity(item.id, 1)} aria-label={`Add one ${item.name}`}><Plus size={13} /></button></div>}
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-menu">Nothing on the menu matches that just yet. Try another search.</div>}
      </section>
      <footer className="menu-footer"><span>SAMPLE INR PRICES · PHOTOS ARE ILLUSTRATIVE</span><span>PAY IN PERSON · NO ONLINE PAYMENT</span></footer>

      {cartCount > 0 && !cartOpen && (
        <button className="cart-bar" onClick={() => { setOrder(null); setError(""); setCartOpen(true); }}>
          <span className="cart-bar-count"><ShoppingBag size={17} /> {cartCount} {cartCount === 1 ? "good thing" : "good things"}</span>
          <span>Your order <b>{money(cartTotal)}</b><ArrowRight size={17} /></span>
        </button>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
          <section className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="drawer-top">
              <div className="drawer-title-line"><h2 id="cart-title">{order ? "Order received." : "Your little order."}</h2><span className="table-pill">TABLE {tableId}</span></div>
              <button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close your order"><X size={20} /></button>
            </div>
            {order ? (
              <div className="order-success">
                <span className="success-check"><Check size={30} /></span>
                <h3>We’re on it.</h3>
                <div className="received-state"><Check size={13} /> THE CAFÉ HAS YOUR ORDER</div>
                <p className="order-number">ORDER {order.orderNumber}</p>
                <div className="receipt-list">{order.items.map((item, index) => <div key={`${item.name}-${index}`}><span>{item.quantity} × {item.name}</span><b>{money(item.unitPrice * item.quantity)}</b></div>)}</div>
                <div className="receipt-total"><span>Total</span><b>{money(order.total)}</b></div>
                <div className="pay-note"><span className="pay-dot" /><div><b>Pay in person</b><span>Settle up with our team when you’re ready. No online payment needed.</span></div></div>
                <p className="received-note">Your order is with the café. A team member will call you when it’s ready.</p>
                <button className="button button-dark drawer-submit" onClick={() => setCartOpen(false)}>Back to the menu <ArrowRight size={16} /></button>
              </div>
            ) : (
              <>
                <div className="drawer-items">
                  {cartItems.length ? cartItems.map((item) => (
                    <div className="drawer-item" key={item.id}>
                      <img src={item.image} alt="" />
                      <div className="drawer-item-detail"><b>{item.name}</b><span>{money(item.price)} each</span><div className="drawer-quantity"><button onClick={() => changeQuantity(item.id, -1)} aria-label={`Remove one ${item.name}`}><Minus size={14} /></button><span>{cart[item.id]}</span><button onClick={() => changeQuantity(item.id, 1)} aria-label={`Add one ${item.name}`}><Plus size={14} /></button></div></div>
                      <b className="drawer-line-total">{money(item.price * cart[item.id])}</b>
                    </div>
                  )) : <div className="empty-menu drawer-empty">Your order is empty. Pick a favorite from the menu.</div>}
                </div>
                {error && <div className="inline-error" role="alert">{error}</div>}
                <div className="drawer-bottom">
                  <div className="receipt-total"><span>Subtotal</span><b>{money(cartTotal)}</b></div>
                  <div className="pay-note"><span className="pay-dot" /><div><b>Pay at the café</b><span>In-person payment only. Your total is confirmed by the café.</span></div></div>
                  <button className="button button-dark drawer-submit" onClick={placeOrder} disabled={submitting || !cartCount}>{submitting ? "Sending your order…" : "Place my order"}<ArrowRight size={17} /></button>
                  <span className="drawer-fineprint"><Check size={13} /> No card details. Just good food.</span>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
