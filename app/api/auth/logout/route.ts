import { NextResponse } from "next/server";
import { clearStaffSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST() {
  const response = NextResponse.json({ signedOut: true });
  response.headers.set("Set-Cookie", clearStaffSessionCookie());
  response.headers.set("Cache-Control", "no-store");
  return response;
}
