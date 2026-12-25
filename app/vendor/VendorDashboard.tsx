"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, CircleDollarSign, Coffee, Radio, ReceiptText } from "lucide-react";
import type { CafeOrder, InventoryRow } from "@/lib/orders";
import type { StaffRole } from "@/lib/auth";
import LogoutButton from "@/app/LogoutButton";

type View = "all" | "unpaid" | "paid";
const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);

export default function VendorDashboard({ role }: { role: StaffRole }) {
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [stock, setStock] = useState<InventoryRow[]>([]);
  const [view, setView] = useState<View>("all");
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let events: EventSource | undefined;
    fetch("/api/orders")
      .then(async (response) => {
        if (!response.ok) throw new Error("Orders couldn’t be loaded.");
        return (await response.json()) as { orders: CafeOrder[]; stock: InventoryRow[] };
      })
      .then(({ orders: initialOrders, stock: initialStock }) => {
        if (!active) return;
        setOrders(initialOrders);
        setStock(initialStock);
        events = new EventSource("/api/orders/stream");
        events.onopen = () => setConnected(true);
        events.onerror = () => setConnected(false);
        events.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data) as { orders: CafeOrder[]; stock: InventoryRow[] };
            setOrders(data.orders);
            setStock(data.stock);
            setError("");
          } catch {
            setError("A live order update could not be read.");
          }
        };
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Orders couldn’t be loaded.");
      });
    return () => {
      active = false;
      events?.close();
    };
  }, []);

  const shownOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (view === "unpaid") return order.paymentStatus === "unpaid";
        if (view === "paid") return order.paymentStatus === "paid";
        return true;
      }),
    [orders, view],
  );
  const unpaidCount = orders.filter((order) => order.paymentStatus === "unpaid").length;
  const totalSales = orders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + order.total, 0);
  const lowStockCount = stock.filter((item) => item.stockQuantity <= 5).length;

  const update = async (orderId: number, action: "acknowledge" | "paid") => {
    setBusyId(orderId);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json()) as { order?: CafeOrder; error?: string };
      if (!response.ok || !data.order) throw new Error(data.error ?? "The order could not be updated.");
      const updatedOrder = data.order;
      setOrders((current) =>
        current.map((order) => (order.id === orderId ? updatedOrder : order)),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The order could not be updated.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="vendor-page">
      <header className="menu-nav vendor-nav">
        <Link href="/" className="brand"><span className="brand-mark"><Coffee size={18} /></span><span>INDIAN CAFE</span></Link>
        <div className={`live-pill ${connected ? "is-live" : ""}`}><span />{connected ? "LIVE ORDER FEED" : "CONNECTING TO ORDERS"}</div>
        <div className="vendor-header-links"><Link href="/vendor/menu" className="menu-nav-link">Menu & stock <ArrowUpRight size={15} /></Link><Link href="/qr-codes" className="menu-nav-link">Table QR codes <ArrowUpRight size={15} /></Link>{role === "admin" && <Link href="/admin" className="menu-nav-link">Admin</Link>}<span className="role-label compact-role">{role === "admin" ? "ADMIN" : "VENDOR"}</span><LogoutButton /></div>
      </header>

      <section className="vendor-intro">
        <h1>Good to see you,<br /><em>good orders.</em></h1>
        <p>Every new order arrives here automatically. Take a look, say hello to the table, and keep the good things moving.</p>
      </section>

      <section className="vendor-stats">
        <div className="stat-card"><span className="stat-icon"><ReceiptText size={18} /></span><div><span>ALL ORDERS</span><b>{orders.length}</b></div></div>
        <div className="stat-card"><span className="stat-icon stat-orange"><CircleDollarSign size={18} /></span><div><span>AWAITING PAYMENT</span><b>{unpaidCount}</b></div></div>
        <div className="stat-card"><span className="stat-icon stat-green"><Check size={18} /></span><div><span>PAID TOTAL</span><b>{money(totalSales)}</b></div></div>
      </section>

      <section className="inventory-section">
        <div className="inventory-heading"><div><h2>Stock, <em>at a glance.</em></h2><p>Inventory updates as soon as a table places an order.</p></div><span className={`inventory-count ${lowStockCount ? "has-low-stock" : ""}`}>{lowStockCount ? `${lowStockCount} LOW OR OUT` : "ALL STOCKED"}</span></div>
        <div className="inventory-grid">
          {stock.map((item) => <div className="inventory-item" key={item.id}><div><span className="inventory-category">{item.category}</span><b>{item.name}</b></div><span className={`inventory-quantity ${item.stockQuantity === 0 ? "out" : item.stockQuantity <= 5 ? "low" : ""}`}>{item.stockQuantity}<small> left</small></span></div>)}
        </div>
        <Link href="/vendor/menu" className="inventory-manage">Edit menu or restock <ArrowUpRight size={14} /></Link>
      </section>

      <section className="orders-section">
        <div className="orders-heading">
          <div><h2>At your <em>service.</em></h2></div>
          <div className="order-filters" aria-label="Filter orders">
            {(["all", "unpaid", "paid"] as const).map((filter) => <button key={filter} className={view === filter ? "active" : ""} onClick={() => setView(filter)}>{filter === "all" ? `All orders · ${orders.length}` : filter === "unpaid" ? `To be paid · ${unpaidCount}` : "Paid"}</button>)}
          </div>
        </div>
        {error && <div className="inline-error" role="alert">{error}</div>}
        {!orders.length ? (
          <div className="orders-empty"><span className="empty-coffee"><Coffee size={25} /></span><h3>The first good thing is yet to come.</h3><p>New orders show up here as soon as someone places one at their table.</p><div className="live-caption"><Radio size={15} /> You’re all set for live updates</div></div>
        ) : !shownOrders.length ? (
          <div className="orders-empty small-empty"><h3>No {view} orders just yet.</h3><p>Try another filter to browse your order history.</p></div>
        ) : (
          <div className="order-list">
            {shownOrders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card-head">
                  <div><div className="order-ref">{order.orderNumber}<span className="order-table">TABLE {order.tableId}</span></div><span className="order-time">{new Date(order.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span></div>
                  <div className={`payment-status ${order.paymentStatus}`}>{order.paymentStatus === "paid" ? <Check size={13} /> : <span />} {order.paymentStatus === "paid" ? "PAID IN PERSON" : "PAY IN PERSON"}</div>
                </div>
                <div className="order-items">
                  {order.items.map((item) => <div key={item.id}><span><b>{item.quantity} ×</b> {item.name}</span><strong>{money(item.unitPrice * item.quantity)}</strong><small>{money(item.unitPrice)} each</small></div>)}
                </div>
                <div className="order-card-total"><span>Order total</span><b>{money(order.total)}</b></div>
                <div className="order-card-actions">
                  <div className={order.acknowledged ? "acknowledged-copy" : "acknowledge-hint"}>{order.acknowledged ? <><Check size={14} /> Order acknowledged</> : "Let the table know you’ve got it."}</div>
                  {!order.acknowledged && <button className="button button-outline" disabled={busyId === order.id} onClick={() => update(order.id, "acknowledge")}>{busyId === order.id ? "Updating…" : "Acknowledge"}<Check size={15} /></button>}
                  {order.paymentStatus === "unpaid" && <button className="button button-dark mark-paid" disabled={busyId === order.id} onClick={() => update(order.id, "paid")}>{busyId === order.id ? "Updating…" : "Mark paid"}<Check size={15} /></button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <aside className="vendor-note"><span className="note-spark">✳</span><div><b>Now, the human part.</b><p>Tell your team what to make. When it’s ready, they’ll call the guest over. We keep the rest refreshingly simple.</p></div></aside>
      <footer className="menu-footer"><span>INDIAN CAFE · GOOD THINGS, MADE SLOWLY</span><Link href="/"><ArrowLeft size={13} /> Guest menu</Link></footer>
    </main>
  );
}
