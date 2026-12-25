import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const tempDirectory = mkdtempSync(join(tmpdir(), "morrow-cafe-"));
const databasePath = join(tempDirectory, "cafe.sqlite");
const portProbe = createServer();
await new Promise((resolve, reject) => {
  portProbe.once("error", reject);
  portProbe.listen(0, "127.0.0.1", resolve);
});
const address = portProbe.address();
assert.ok(address && typeof address !== "string");
const port = address.port;
await new Promise((resolve) => portProbe.close(resolve));

const server = spawn(
  process.execPath,
  [join(process.cwd(), "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      CAFE_DATABASE_PATH: databasePath,
      NEXT_TELEMETRY_DISABLED: "1",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      WEBSITE_BASE_URL: "https://morrow.example",
      VENDOR_USERNAME: "test-vendor",
      VENDOR_PASSWORD: "test-vendor-password",
      ADMIN_USERNAME: "test-admin",
      ADMIN_PASSWORD: "test-admin-password",
      AUTH_SECRET: "smoke-test-only-secret-that-is-at-least-32-characters-long",
    },
    stdio: "ignore",
    windowsHide: true,
  },
);

let reader;
let database;
try {
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 30_000;
  let ready = false;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Next.js exited with code ${server.exitCode}.`);
    try {
      const response = await fetch(`${base}/api/menu`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  assert.ok(ready, "Next.js production server becomes ready");

  const menuResponse = await fetch(`${base}/api/menu`);
  assert.equal(menuResponse.status, 200);
  const { items } = await menuResponse.json();
  assert.equal(items.length, 12);
  assert.deepEqual(
    [...new Set(items.map((item) => item.category))].sort(),
    ["Burgers", "Coffee", "Cold Drinks", "Desserts", "Pizza", "Sandwiches"].sort(),
  );

  const unauthorizedOrders = await fetch(`${base}/api/orders`);
  assert.equal(unauthorizedOrders.status, 401);
  const unauthorizedMenu = await fetch(`${base}/api/menu/manage`);
  assert.equal(unauthorizedMenu.status, 401);
  const badLogin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "vendor", username: "wrong", password: "wrong" }),
  });
  assert.equal(badLogin.status, 401);
  const vendorLogin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: "vendor",
      username: "test-vendor",
      password: "test-vendor-password",
    }),
  });
  assert.equal(vendorLogin.status, 200);
  const vendorCookie = vendorLogin.headers.get("set-cookie")?.split(";")[0];
  assert.ok(vendorCookie?.startsWith("morrow_staff="), "vendor login creates a staff session");
  const adminLogin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: "admin",
      username: "test-admin",
      password: "test-admin-password",
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.headers.get("set-cookie")?.split(";")[0];
  assert.ok(adminCookie?.startsWith("morrow_staff="), "admin login creates a staff session");
  assert.equal((await fetch(`${base}/admin`, { headers: { Cookie: adminCookie } })).status, 200);
  assert.equal((await fetch(`${base}/admin`, { headers: { Cookie: vendorCookie } })).url.endsWith("/login/admin"), true);

  for (let table = 1; table <= 6; table += 1) {
    const response = await fetch(`${base}/table/${table}`);
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(/<!--.*?-->/gs, "");
    assert.ok(html.includes(`TABLE ${table}`), `Table ${table} route identifies its table`);
  }
  assert.equal((await fetch(`${base}/table/7`)).status, 404);

  assert.equal((await fetch(`${base}/qr-codes`, { redirect: "manual" })).status, 307);
  const qrResponse = await fetch(`${base}/qr-codes`, { headers: { Cookie: adminCookie } });
  assert.equal(qrResponse.status, 200);
  const qrHtml = await qrResponse.text();
  assert.equal((qrHtml.match(/class="qr-card"/g) ?? []).length, 6);
  assert.ok(qrHtml.includes("https://morrow.example"), "QR manager uses the configured site URL");

  const unauthorizedStream = await fetch(`${base}/api/orders/stream`);
  assert.equal(unauthorizedStream.status, 401);
  const eventResponse = await fetch(`${base}/api/orders/stream`, {
    headers: { Cookie: vendorCookie },
  });
  assert.equal(eventResponse.status, 200);
  assert.match(eventResponse.headers.get("content-type") ?? "", /text\/event-stream/);
  reader = eventResponse.body.getReader();
  let buffered = "";
  const nextEvent = async () => {
    while (!buffered.includes("\n\n")) {
      const chunk = await reader.read();
      assert.equal(chunk.done, false, "order event stream remains open");
      buffered += new TextDecoder().decode(chunk.value);
    }
    const split = buffered.indexOf("\n\n");
    const event = buffered.slice(0, split);
    buffered = buffered.slice(split + 2);
    const dataLine = event.split("\n").find((line) => line.startsWith("data: "));
    return dataLine ? JSON.parse(dataLine.slice(6)) : nextEvent();
  };
  const nextEventWithOrder = async (orderNumber) => {
    while (true) {
      const event = await nextEvent();
      if (event.orders.some((candidate) => candidate.orderNumber === orderNumber)) return event;
    }
  };
  const nextEventWithStock = async (itemId, quantity) => {
    while (true) {
      const event = await nextEvent();
      const item = event.stock.find((candidate) => candidate.id === itemId);
      if (item?.stockQuantity === quantity) return event;
    }
  };
  const staffMenuResponse = await fetch(`${base}/api/menu/manage`, {
    headers: { Cookie: vendorCookie },
  });
  assert.equal(staffMenuResponse.status, 200);
  assert.equal((await staffMenuResponse.json()).items.length, 12);
  const first = items[0];
  const editedPrice = first.price + 1.25;
  const updateFirst = await fetch(`${base}/api/menu/manage/${first.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: vendorCookie },
    body: JSON.stringify({
      ...first,
      price: editedPrice,
      stockQuantity: 2,
      active: true,
    }),
  });
  assert.equal(updateFirst.status, 200);
  assert.equal((await updateFirst.json()).item.price, editedPrice);

  const newMenuItem = await fetch(`${base}/api/menu/manage`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: vendorCookie },
    body: JSON.stringify({
      category: "Desserts",
      name: "Test Cookie",
      description: "A cookie with a freshly uploaded image.",
      price: 3.5,
      image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8ioAAAAASUVORK5CYII=",
      badge: null,
      stockQuantity: 4,
      active: true,
    }),
  });
  assert.equal(newMenuItem.status, 201);
  const { item: addedItem } = await newMenuItem.json();
  assert.equal(addedItem.stockQuantity, 4);
  assert.match(addedItem.image, /^data:image\/png;base64,/);
  const addedMenuResponse = await fetch(`${base}/api/menu`);
  const { items: menuWithAddedItem } = await addedMenuResponse.json();
  assert.equal(menuWithAddedItem.length, 13);
  assert.equal(menuWithAddedItem.find((item) => item.id === addedItem.id).name, "Test Cookie");

  const initialEvent = await nextEvent();
  assert.deepEqual(initialEvent.orders, []);
  assert.equal(initialEvent.stock.find((item) => item.id === first.id).stockQuantity, 25);
  assert.deepEqual((await nextEventWithStock(first.id, 2)).orders, []);

  const second = items[1];
  const expectedTotal = editedPrice * 2 + second.price;
  const invalidOrder = await fetch(`${base}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tableId: 7, items: [{ id: first.id, quantity: 1 }] }),
  });
  assert.equal(invalidOrder.status, 400);
  const createResponse = await fetch(`${base}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tableId: 4,
      total: 0,
      items: [
        { id: first.id, quantity: 2 },
        { id: second.id, quantity: 1 },
      ],
    }),
  });
  assert.equal(createResponse.status, 201);
  const { order } = await createResponse.json();
  assert.equal(order.tableId, 4);
  assert.equal(order.total, expectedTotal);
  assert.match(order.orderNumber, /^CAFE-\d{5}$/);
  assert.equal(order.paymentStatus, "unpaid");
  assert.equal(order.items[0].quantity, 2);
  const orderEvent = await nextEventWithOrder(order.orderNumber);
  assert.equal(orderEvent.orders[0].orderNumber, order.orderNumber);
  assert.equal(orderEvent.stock.find((item) => item.id === first.id).stockQuantity, 0);
  const outOfStockOrder = await fetch(`${base}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tableId: 4, items: [{ id: first.id, quantity: 1 }] }),
  });
  assert.equal(outOfStockOrder.status, 400);
  assert.match((await outOfStockOrder.json()).error, /sold out/i);

  const ackResponse = await fetch(`${base}/api/orders/${order.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: vendorCookie },
    body: JSON.stringify({ action: "acknowledge" }),
  });
  assert.equal((await ackResponse.json()).order.acknowledged, true);
  const paidResponse = await fetch(`${base}/api/orders/${order.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: vendorCookie },
    body: JSON.stringify({ action: "paid" }),
  });
  assert.equal((await paidResponse.json()).order.paymentStatus, "paid");

  database = new DatabaseSync(databasePath);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM orders").get().count, 1);
  assert.equal(
    database.prepare("SELECT stock_quantity AS stock FROM menu_items WHERE id = ?").get(first.id).stock,
    0,
  );
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM menu_items").get().count, 13);
  console.log("Passed: staff login and route guards, six table routes and QR cards, menu CRUD/image uploads, stock validation/decrement, live vendor updates, totals, and SQLite persistence.");
} finally {
  await reader?.cancel();
  database?.close();
  server.kill();
  await new Promise((resolve) => {
    if (server.exitCode !== null) resolve();
    else {
      server.once("exit", resolve);
      setTimeout(resolve, 5_000).unref();
    }
  });
  rmSync(tempDirectory, { recursive: true, force: true });
}
