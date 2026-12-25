"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, Coffee, Plus, Save, Upload } from "lucide-react";
import type { MenuRow } from "@/lib/orders";
import { categories, type Category } from "@/lib/menu";
import type { StaffRole } from "@/lib/auth";
import LogoutButton from "@/app/LogoutButton";

type NewItem = Omit<MenuRow, "id">;

const blankItem = (): NewItem => ({
  category: "Coffee",
  name: "",
  description: "",
  price: 0,
  image: "",
  badge: null,
  stockQuantity: 25,
  active: true,
});
const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);

function ImagePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (image: string) => void;
}) {
  const [error, setError] = useState("");

  const selectImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 1_048_576) {
      setError("Images must be 1 MB or smaller.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("This image could not be read. Try a different file.");
        return;
      }
      onChange(reader.result);
    };
    reader.onerror = () => setError("This image could not be read. Try a different file.");
    reader.readAsDataURL(file);
  };

  return (
    <div className="image-picker">
      <div className="image-preview">
        {value ? <img src={value} alt="Menu item preview" /> : <span><Coffee size={22} /> Add a photo</span>}
      </div>
      <label className="button button-outline image-upload-button">
        <Upload size={14} /> Upload photo
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectImage} />
      </label>
      <small>PNG, JPEG, or WebP · max 1 MB</small>
      {error && <span className="image-error" role="alert">{error}</span>}
    </div>
  );
}

export default function VendorMenuManager({ role }: { role: StaffRole }) {
  const [items, setItems] = useState<MenuRow[]>([]);
  const [newItem, setNewItem] = useState<NewItem>(blankItem);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/menu/manage")
      .then(async (response) => {
        const data = (await response.json()) as { items?: MenuRow[]; error?: string };
        if (!response.ok || !data.items) throw new Error(data.error ?? "Menu items could not be loaded.");
        if (active) setItems(data.items);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Menu items could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateItem<K extends keyof NewItem>(id: number, key: K, value: NewItem[K]) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    );
  }

  const submitNewItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newItem.image) {
      setError("Add a photo before saving the new menu item.");
      return;
    }
    await saveItem("new", "/api/menu/manage", "POST", newItem);
  };

  const saveExistingItem = async (event: FormEvent<HTMLFormElement>, item: MenuRow) => {
    event.preventDefault();
    const { id, ...draft } = item;
    await saveItem(id, `/api/menu/manage/${id}`, "PATCH", draft);
  };

  const saveItem = async (
    key: number | "new",
    url: string,
    method: "POST" | "PATCH",
    draft: NewItem,
  ) => {
    setSavingId(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await response.json()) as { item?: MenuRow; error?: string };
      if (!response.ok || !data.item) throw new Error(data.error ?? "Menu changes could not be saved.");
      if (key === "new") {
        setItems((current) => [...current, data.item!]);
        setNewItem(blankItem());
        setNotice(`${data.item.name} was added to the menu.`);
      } else {
        setItems((current) =>
          current.map((item) => (item.id === key ? data.item! : item)),
        );
        setNotice(`${data.item.name} was saved. Stock and menu changes are live.`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Menu changes could not be saved.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main className="menu-editor-page">
      <header className="menu-nav vendor-nav">
        <Link href="/" className="brand"><span className="brand-mark"><Coffee size={18} /></span><span>INDIAN CAFE</span></Link>
        <div className="staff-nav-actions"><span className="role-label compact-role">{role === "admin" ? "ADMIN" : "VENDOR"}</span><LogoutButton /></div>
      </header>
      <section className="menu-editor-intro">
        <Link href={role === "admin" ? "/admin" : "/vendor"} className="back-link"><ArrowLeft size={14} /> {role === "admin" ? "Admin home" : "Order board"}</Link>
        <h1>Menu & <em>stock.</em></h1>
        <p>Changes show up on every table menu straight away. Stock only comes down when an order is placed.</p>
        <div className="menu-editor-links"><Link href="/vendor">Live orders <ArrowUpRight size={14} /></Link><Link href="/qr-codes">Table QR codes <ArrowUpRight size={14} /></Link></div>
      </section>

      <section className="menu-editor-content">
        {error && <div className="inline-error" role="alert">{error}</div>}
        {notice && <div className="editor-success" role="status"><Check size={15} /> {notice}</div>}
        <form className="new-menu-card" onSubmit={submitNewItem}>
          <div className="new-menu-heading"><span className="hub-icon"><Plus size={19} /></span><div><h2>Add something <em>good.</em></h2><p>New items are saved with their image and current stock.</p></div></div>
          <div className="new-menu-grid">
            <ImagePicker value={newItem.image} onChange={(image) => setNewItem((current) => ({ ...current, image }))} />
            <div className="editor-fields">
              <div className="editor-field-row">
                <label>Item name<input value={newItem.name} maxLength={100} onChange={(event) => setNewItem((current) => ({ ...current, name: event.target.value }))} required /></label>
                <label>Category<select value={newItem.category} onChange={(event) => setNewItem((current) => ({ ...current, category: event.target.value as Category }))}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              </div>
              <label>Description<textarea value={newItem.description} maxLength={400} onChange={(event) => setNewItem((current) => ({ ...current, description: event.target.value }))} required rows={2} /></label>
              <div className="editor-field-row">
                <label>Price (₹)<input type="number" min="0" max="10000" step="0.01" value={newItem.price} onChange={(event) => setNewItem((current) => ({ ...current, price: Number(event.target.value) }))} required /></label>
                <label>Starting stock<input type="number" min="0" max="100000" step="1" value={newItem.stockQuantity} onChange={(event) => setNewItem((current) => ({ ...current, stockQuantity: Number(event.target.value) }))} required /></label>
              </div>
              <label>Small label <span className="optional-label">OPTIONAL</span><input value={newItem.badge ?? ""} maxLength={32} onChange={(event) => setNewItem((current) => ({ ...current, badge: event.target.value || null }))} placeholder="e.g. House favorite" /></label>
              <label className="availability-toggle"><input type="checkbox" checked={newItem.active} onChange={(event) => setNewItem((current) => ({ ...current, active: event.target.checked }))} /><span><b>Show on customer menu</b><small>Customers can order items while stock is available.</small></span></label>
              <button className="button button-dark save-menu-button" disabled={savingId !== null}><Plus size={15} /> {savingId === "new" ? "Adding item…" : "Add to menu"}</button>
            </div>
          </div>
        </form>

        <div className="existing-menu-heading"><h2>On the menu <span>{items.length}</span></h2><p>Edit any item below. Sold-out items stay visible as unavailable until stock is updated.</p></div>
        {loading ? <div className="menu-loading"><span className="loading-dot" /> Loading menu items…</div> : (
          <div className="menu-editor-list">
            {items.map((item) => (
              <form className={`menu-edit-card ${item.active ? "" : "is-inactive"}`} key={item.id} onSubmit={(event) => saveExistingItem(event, item)}>
                <div className="menu-edit-card-top"><span className="edit-item-category">{item.category}</span><span className={`edit-item-stock ${item.stockQuantity === 0 ? "out" : item.stockQuantity <= 5 ? "low" : ""}`}>{item.stockQuantity === 0 ? "SOLD OUT" : `${item.stockQuantity} IN STOCK`}</span></div>
                <div className="menu-edit-main">
                  <ImagePicker value={item.image} onChange={(image) => updateItem(item.id, "image", image)} />
                  <div className="editor-fields">
                    <div className="editor-field-row">
                      <label>Item name<input value={item.name} maxLength={100} onChange={(event) => updateItem(item.id, "name", event.target.value)} required /></label>
                      <label>Category<select value={item.category} onChange={(event) => updateItem(item.id, "category", event.target.value as Category)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                    </div>
                    <label>Description<textarea value={item.description} maxLength={400} onChange={(event) => updateItem(item.id, "description", event.target.value)} required rows={2} /></label>
                    <div className="editor-field-row">
                      <label>Price (₹)<input type="number" min="0" max="10000" step="0.01" value={item.price} onChange={(event) => updateItem(item.id, "price", Number(event.target.value))} required /></label>
                      <label>Stock quantity<input type="number" min="0" max="100000" step="1" value={item.stockQuantity} onChange={(event) => updateItem(item.id, "stockQuantity", Number(event.target.value))} required /></label>
                    </div>
                    <label>Small label <span className="optional-label">OPTIONAL</span><input value={item.badge ?? ""} maxLength={32} onChange={(event) => updateItem(item.id, "badge", event.target.value || null)} /></label>
                    <div className="menu-edit-actions">
                      <label className="availability-toggle"><input type="checkbox" checked={item.active} onChange={(event) => updateItem(item.id, "active", event.target.checked)} /><span><b>{item.active ? "On customer menu" : "Hidden from customers"}</b><small>Turn off to pause ordering this item.</small></span></label>
                      <button className="button button-dark save-menu-button" disabled={savingId !== null}><Save size={15} /> {savingId === item.id ? "Saving…" : `Save · ${money(item.price)}`}</button>
                    </div>
                  </div>
                </div>
              </form>
            ))}
          </div>
        )}
      </section>
      <footer className="menu-footer"><span>INDIAN CAFE · MENU & STOCK</span><Link href="/vendor"><ArrowLeft size={13} /> Order board</Link></footer>
    </main>
  );
}
