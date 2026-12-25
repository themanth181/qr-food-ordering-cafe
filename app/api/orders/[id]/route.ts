import { NextResponse } from "next/server";
import { staffSessionFromRequest } from "@/lib/auth";
import { updateOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!staffSessionFromRequest(request)) {
    return NextResponse.json({ error: "Staff sign-in required." }, { status: 401 });
  }
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid order." }, { status: 400 });
  }

  let action: unknown;
  try {
    const body: unknown = await request.json();
    action =
      typeof body === "object" && body !== null && "action" in body
        ? body.action
        : null;
  } catch {
    return NextResponse.json({ error: "Please send a valid update." }, { status: 400 });
  }

  if (action !== "acknowledge" && action !== "paid") {
    return NextResponse.json({ error: "Unsupported order update." }, { status: 400 });
  }
  const order = updateOrder(id, action);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  return NextResponse.json({ order });
}
