import { NextResponse } from "next/server";
import { listMenu } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ items: listMenu().filter((item) => item.active) });
}
