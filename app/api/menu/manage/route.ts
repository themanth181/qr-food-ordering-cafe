import { NextResponse } from "next/server";
import { createMenuItem, listMenu, MenuInputError } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ items: listMenu() });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit valid menu details." }, { status: 400 });
  }

  try {
    return NextResponse.json({ item: createMenuItem(payload) }, { status: 201 });
  } catch (error) {
    if (!(error instanceof MenuInputError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
