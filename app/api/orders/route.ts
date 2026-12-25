import { NextResponse } from "next/server";
import { staffSessionFromRequest } from "@/lib/auth";
import { createOrder, listInventory, listOrders, OrderInputError } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (!staffSessionFromRequest(request)) {
    return NextResponse.json({ error: "Staff sign-in required." }, { status: 401 });
  }
  return NextResponse.json({ orders: listOrders(), stock: listInventory() });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Please send a valid order." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null || !("tableId" in payload)) {
    return NextResponse.json({ error: "A table number is required." }, { status: 400 });
  }

  try {
    const tableId = Number(payload.tableId);
    const order = createOrder(tableId, "items" in payload ? payload.items : null);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (!(error instanceof OrderInputError)) throw error;
    const message =
      error instanceof Error ? error.message : "We couldn't place your order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
