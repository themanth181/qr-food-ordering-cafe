import { EventEmitter } from "node:events";
import { getDatabase } from "@/lib/db";
import { categories, type Category } from "@/lib/menu";

export type OrderItem = {
  id: number;
  name: string;
  quantity: number;
  unitPrice: number;
};

export type CafeOrder = {
  id: number;
  orderNumber: string;
  tableId: number;
  total: number;
  createdAt: string;
  acknowledged: boolean;
  paymentStatus: "unpaid" | "paid";
  items: OrderItem[];
};

export class OrderInputError extends Error {}

declare global {
  // eslint-disable-next-line no-var
  var cafeOrderEvents: EventEmitter | undefined;
}

export function getOrderEvents(): EventEmitter {
  globalThis.cafeOrderEvents ??= new EventEmitter();
  return globalThis.cafeOrderEvents;
}

export function listOrders(): CafeOrder[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT o.id, o.order_number AS orderNumber, o.table_id AS tableId,
              o.total_cents AS totalCents, o.created_at AS createdAt,
              o.acknowledged, o.payment_status AS paymentStatus,
              oi.id AS itemId, oi.item_name AS itemName,
              oi.quantity, oi.unit_price_cents AS unitPriceCents
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       ORDER BY o.id DESC, oi.id`,
    )
    .all() as Array<{
    id: number;
    orderNumber: string;
    tableId: number;
    totalCents: number;
    createdAt: string;
    acknowledged: number;
    paymentStatus: "unpaid" | "paid";
    itemId: number | null;
    itemName: string | null;
    quantity: number | null;
    unitPriceCents: number | null;
  }>;

  const grouped = new Map<number, CafeOrder>();
  for (const row of rows) {
    let order = grouped.get(row.id);
    if (!order) {
      order = {
        id: row.id,
        orderNumber: row.orderNumber,
        tableId: row.tableId,
        total: row.totalCents / 100,
        createdAt: `${row.createdAt}Z`,
        acknowledged: Boolean(row.acknowledged),
        paymentStatus: row.paymentStatus,
        items: [],
      };
      grouped.set(row.id, order);
    }
    if (row.itemId !== null && row.itemName !== null) {
      order.items.push({
        id: row.itemId,
        name: row.itemName,
        quantity: row.quantity ?? 0,
        unitPrice: (row.unitPriceCents ?? 0) / 100,
      });
    }
  }
  return Array.from(grouped.values());
}

export function createOrder(tableId: number, requestedItems: unknown): CafeOrder {
  if (!Number.isInteger(tableId) || tableId < 1 || tableId > 6) {
    throw new OrderInputError("Please choose one of the six valid tables.");
  }
  if (
    !Array.isArray(requestedItems) ||
    requestedItems.length === 0 ||
    requestedItems.length > 100
  ) {
    throw new OrderInputError("Your cart must contain between 1 and 100 menu items.");
  }

  const quantities = new Map<number, number>();
  for (const item of requestedItems) {
    if (
      typeof item !== "object" ||
      item === null ||
      !("id" in item) ||
      !("quantity" in item) ||
      !Number.isInteger(item.id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20
    ) {
      throw new OrderInputError("Your cart contains an invalid item or quantity.");
    }
    const id = item.id as number;
    const quantity = item.quantity as number;
    if (quantities.has(id)) throw new OrderInputError("Your cart contains a duplicate item.");
    quantities.set(id, quantity);
  }

  const db = getDatabase();
  db.exec("BEGIN IMMEDIATE");
  let orderId = 0;
  try {
    const findItem = db.prepare(
      `SELECT mi.id, mi.name, mi.price_cents AS priceCents,
              mi.stock_quantity AS stockQuantity, mi.is_active AS active
       FROM menu_items mi WHERE mi.id = ?`,
    );
    const items = Array.from(quantities, ([id, quantity]) => {
      const menuItem = findItem.get(id) as
        | {
            id: number;
            name: string;
            priceCents: number;
            stockQuantity: number;
            active: number;
          }
        | undefined;
      if (!menuItem || !menuItem.active) {
        throw new OrderInputError("A menu item in your cart is no longer available.");
      }
      if (menuItem.stockQuantity < quantity) {
        throw new OrderInputError(
          menuItem.stockQuantity === 0
            ? `${menuItem.name} is sold out.`
            : `Only ${menuItem.stockQuantity} ${menuItem.name} available.`,
        );
      }
      return { ...menuItem, quantity };
    });
    const totalCents = items.reduce(
      (total, item) => total + item.priceCents * item.quantity,
      0,
    );
    const result = db
      .prepare(
        "INSERT INTO orders (order_number, table_id, total_cents) VALUES ('pending', ?, ?)",
      )
      .run(tableId, totalCents);
    orderId = Number(result.lastInsertRowid);
    const orderNumber = `CAFE-${String(orderId).padStart(5, "0")}`;
    db.prepare("UPDATE orders SET order_number = ? WHERE id = ?").run(
      orderNumber,
      orderId,
    );
    const insertOrderItem = db.prepare(
      `INSERT INTO order_items
        (order_id, menu_item_id, item_name, quantity, unit_price_cents)
       VALUES (?, ?, ?, ?, ?)`,
    );
    const decrementStock = db.prepare(
      `UPDATE menu_items SET stock_quantity = stock_quantity - ?
       WHERE id = ? AND is_active = 1 AND stock_quantity >= ?`,
    );
    for (const item of items) {
      insertOrderItem.run(orderId, item.id, item.name, item.quantity, item.priceCents);
      const update = decrementStock.run(item.quantity, item.id, item.quantity);
      if (Number(update.changes) !== 1) {
        throw new OrderInputError(`${item.name} stock changed. Please review your order.`);
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  getOrderEvents().emit("orders-updated");
  return listOrders().find((order) => order.id === orderId)!;
}

export function updateOrder(
  id: number,
  update: "acknowledge" | "paid",
): CafeOrder | undefined {
  const db = getDatabase();
  const order = db.prepare("SELECT id FROM orders WHERE id = ?").get(id);
  if (!order) return undefined;
  if (update === "acknowledge") {
    db.prepare("UPDATE orders SET acknowledged = 1 WHERE id = ?").run(id);
  } else {
    db.prepare("UPDATE orders SET payment_status = 'paid' WHERE id = ?").run(id);
  }
  getOrderEvents().emit("orders-updated");
  return listOrders().find((candidate) => candidate.id === id);
}

export type MenuRow = {
  id: number;
  category: Category;
  name: string;
  description: string;
  price: number;
  image: string;
  badge: string | null;
  stockQuantity: number;
  active: boolean;
};

export type InventoryRow = Pick<MenuRow, "id" | "category" | "name" | "stockQuantity" | "active">;

export class MenuInputError extends Error {}

type MenuItemInput = Omit<MenuRow, "id">;

function readMenuItemInput(value: unknown): MenuItemInput {
  if (typeof value !== "object" || value === null) {
    throw new MenuInputError("Enter the menu item details.");
  }
  const input = value as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const category = input.category;
  const image = input.image;
  const badge = input.badge;
  const price = input.price;
  const stockQuantity = input.stockQuantity;
  const active = input.active;

  if (!name || name.length > 100) throw new MenuInputError("Name must be 1–100 characters.");
  if (!description || description.length > 400) {
    throw new MenuInputError("Description must be 1–400 characters.");
  }
  if (typeof category !== "string" || !categories.includes(category as Category)) {
    throw new MenuInputError("Choose one of the six menu categories.");
  }
  if (
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 10_000
  ) {
    throw new MenuInputError("Enter a valid price between ₹0 and ₹10,000.");
  }
  if (
    !Number.isSafeInteger(stockQuantity) ||
    (stockQuantity as number) < 0 ||
    (stockQuantity as number) > 100_000
  ) {
    throw new MenuInputError("Stock must be a whole number between 0 and 100,000.");
  }
  if (typeof active !== "boolean") {
    throw new MenuInputError("Choose whether this item is available on the menu.");
  }
  if (badge !== null && badge !== undefined && (typeof badge !== "string" || badge.length > 32)) {
    throw new MenuInputError("The item label must be 32 characters or fewer.");
  }
  if (typeof image !== "string" || image.length > 1_400_000) {
    throw new MenuInputError("Choose a valid menu image no larger than 1 MB.");
  }

  const isAllowedUrl = /^https:\/\/images\.unsplash\.com\/[A-Za-z0-9/?=&._%-]+$/.test(image);
  const dataImage = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    image,
  );
  if (!isAllowedUrl && !dataImage) {
    throw new MenuInputError("Use a trusted Unsplash image URL or upload a PNG, JPEG, or WebP.");
  }
  if (dataImage) {
    const imageBytes = Buffer.from(dataImage[2], "base64");
    if (imageBytes.byteLength > 1_048_576) {
      throw new MenuInputError("Menu images must be 1 MB or smaller.");
    }
    const validSignature =
      (dataImage[1] === "png" &&
        imageBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
      (dataImage[1] === "jpeg" &&
        imageBytes[0] === 0xff &&
        imageBytes[1] === 0xd8 &&
        imageBytes[2] === 0xff) ||
      (dataImage[1] === "webp" &&
        imageBytes.toString("ascii", 0, 4) === "RIFF" &&
        imageBytes.toString("ascii", 8, 12) === "WEBP");
    if (!validSignature) {
      throw new MenuInputError("The uploaded file contents do not match a supported image type.");
    }
  }

  return {
    category: category as Category,
    name,
    description,
    price: Math.round(price * 100) / 100,
    image,
    badge: typeof badge === "string" && badge.trim() ? badge.trim() : null,
    stockQuantity: stockQuantity as number,
    active,
  };
}

function categoryId(category: Category): number {
  const row = getDatabase()
    .prepare("SELECT id FROM categories WHERE name = ?")
    .get(category) as { id: number } | undefined;
  if (!row) throw new Error(`Menu category is missing from the database: ${category}`);
  return row.id;
}

export function createMenuItem(value: unknown): MenuRow {
  const item = readMenuItemInput(value);
  const db = getDatabase();
  const insert = db.prepare(
    `INSERT INTO menu_items
      (category_id, name, description, price_cents, image, badge, stock_quantity, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const created = insert.run(
    categoryId(item.category),
    item.name,
    item.description,
    Math.round(item.price * 100),
    item.image,
    item.badge,
    item.stockQuantity,
    item.active ? 1 : 0,
  );
  const newItem = listMenu().find((candidate) => candidate.id === Number(created.lastInsertRowid));
  if (!newItem) throw new Error("The new menu item could not be read after saving.");
  getOrderEvents().emit("orders-updated");
  return newItem;
}

export function updateMenuItem(id: number, value: unknown): MenuRow | undefined {
  const item = readMenuItemInput(value);
  const db = getDatabase();
  const existing = db.prepare("SELECT id FROM menu_items WHERE id = ?").get(id);
  if (!existing) return undefined;
  db.prepare(
    `UPDATE menu_items
     SET category_id = ?, name = ?, description = ?, price_cents = ?,
         image = ?, badge = ?, stock_quantity = ?, is_active = ?
     WHERE id = ?`,
  ).run(
    categoryId(item.category),
    item.name,
    item.description,
    Math.round(item.price * 100),
    item.image,
    item.badge,
    item.stockQuantity,
    item.active ? 1 : 0,
    id,
  );
  getOrderEvents().emit("orders-updated");
  return listMenu().find((candidate) => candidate.id === id);
}

export function listMenu(): MenuRow[] {
  const rows = getDatabase()
    .prepare(
      `SELECT mi.id, c.name AS category, mi.name, mi.description,
              mi.price_cents / 100.0 AS price, mi.image, mi.badge,
              mi.stock_quantity AS stockQuantity, mi.is_active AS active
       FROM menu_items mi JOIN categories c ON c.id = mi.category_id
       ORDER BY mi.id`,
    )
    .all() as Array<Omit<MenuRow, "active"> & { active: number }>;
  return rows.map((row) => ({ ...row, active: Boolean(row.active) }));
}

export function listInventory(): InventoryRow[] {
  const rows = getDatabase()
    .prepare(
      `SELECT mi.id, c.name AS category, mi.name,
              mi.stock_quantity AS stockQuantity, mi.is_active AS active
       FROM menu_items mi JOIN categories c ON c.id = mi.category_id
       ORDER BY mi.id`,
    )
    .all() as Array<Omit<InventoryRow, "active"> & { active: number }>;
  return rows.map((row) => ({ ...row, active: Boolean(row.active) }));
}
