import { NextResponse } from "next/server";
import { MenuInputError, updateMenuItem } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid menu item." }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit valid menu details." }, { status: 400 });
  }

  try {
    const item = updateMenuItem(id, payload);
    if (!item) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    return NextResponse.json({ item });
  } catch (error) {
    if (!(error instanceof MenuInputError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
