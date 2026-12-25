import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedMenu } from "@/lib/menu";

declare global {
  // eslint-disable-next-line no-var
  var cafeDatabase: DatabaseSync | undefined;
}

export function getDatabase(): DatabaseSync {
  if (globalThis.cafeDatabase) return globalThis.cafeDatabase;

  const dataDirectory = join(process.cwd(), "data");
  mkdirSync(dataDirectory, { recursive: true });
  const db = new DatabaseSync(
    process.env.CAFE_DATABASE_PATH || join(dataDirectory, "cafe.sqlite"),
  );
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS cafe_tables (
      id INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 6),
      label TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      image TEXT NOT NULL,
      badge TEXT,
      stock_quantity INTEGER NOT NULL DEFAULT 25 CHECK (stock_quantity >= 0),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      table_id INTEGER NOT NULL REFERENCES cafe_tables(id),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      acknowledged INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'paid'))
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0)
    );
  `);

  const menuColumns = new Set(
    (db.prepare("PRAGMA table_info(menu_items)").all() as Array<{ name: string }>).map(
      (column) => column.name,
    ),
  );
  if (!menuColumns.has("stock_quantity")) {
    db.exec(
      "ALTER TABLE menu_items ADD COLUMN stock_quantity INTEGER NOT NULL DEFAULT 25 CHECK (stock_quantity >= 0)",
    );
  }
  if (!menuColumns.has("is_active")) {
    db.exec(
      "ALTER TABLE menu_items ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))",
    );
  }

  const insertTable = db.prepare(
    "INSERT OR IGNORE INTO cafe_tables (id, label) VALUES (?, ?)",
  );
  for (let table = 1; table <= 6; table++) insertTable.run(table, `Table ${table}`);

  const categoryInsert = db.prepare(
    "INSERT OR IGNORE INTO categories (name) VALUES (?)",
  );
  for (const name of ["Burgers", "Pizza", "Sandwiches", "Coffee", "Cold Drinks", "Desserts"]) {
    categoryInsert.run(name);
  }

  const itemCount = db.prepare("SELECT COUNT(*) AS count FROM menu_items").get() as {
    count: number;
  };
  if (itemCount.count === 0) {
    const getCategory = db.prepare("SELECT id FROM categories WHERE name = ?");
    const insertItem = db.prepare(
      `INSERT INTO menu_items
        (category_id, name, description, price_cents, image, badge, stock_quantity, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 25, 1)`,
    );
    for (const item of seedMenu) {
      const category = getCategory.get(item.category) as { id: number };
      insertItem.run(
        category.id,
        item.name,
        item.description,
        Math.round(item.price * 100),
        item.image,
        item.badge ?? null,
      );
    }
  }

  globalThis.cafeDatabase = db;
  return db;
}
