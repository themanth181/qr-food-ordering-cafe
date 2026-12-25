import { NextResponse } from "next/server";
import { staffSessionFromRequest } from "@/lib/auth";
import { createMenuItem, listMenu, MenuInputError } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (!staffSessionFromRequest(request)) {
    return NextResponse.json({ error: "Staff sign-in required." }, { status: 401 });
  }
  return NextResponse.json({ items: listMenu() });
}

export async function POST(request: Request) {
  if (!staffSessionFromRequest(request)) {
    return NextResponse.json({ error: "Staff sign-in required." }, { status: 401 });
  }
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
