import { NextResponse } from "next/server";
import {
  authenticateStaff,
  AuthConfigurationError,
  createStaffToken,
  staffSessionCookie,
  type StaffRole,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit a valid sign-in form." }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("role" in payload) ||
    !("username" in payload) ||
    !("password" in payload) ||
    (payload.role !== "vendor" && payload.role !== "admin") ||
    typeof payload.username !== "string" ||
    typeof payload.password !== "string" ||
    payload.username.length > 200 ||
    payload.password.length > 1000
  ) {
    return NextResponse.json({ error: "Enter a valid username and password." }, { status: 400 });
  }

  try {
    const role: StaffRole = payload.role;
    if (!authenticateStaff(role, payload.username, payload.password)) {
      return NextResponse.json(
        { error: "Those sign-in details don’t match this account." },
        { status: 401 },
      );
    }
    const response = NextResponse.json({
      role,
      destination: role === "admin" ? "/admin" : "/vendor",
    });
    response.headers.set("Set-Cookie", staffSessionCookie(createStaffToken(role)));
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (!(error instanceof AuthConfigurationError)) throw error;
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
}
