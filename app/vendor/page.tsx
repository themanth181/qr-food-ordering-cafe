import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readStaffToken, staffCookieName } from "@/lib/auth";
import VendorDashboard from "./VendorDashboard";

export const dynamic = "force-dynamic";

export default async function VendorPage() {
  const cookieStore = await cookies();
  const session = readStaffToken(cookieStore.get(staffCookieName)?.value);
  if (!session || (session.role !== "vendor" && session.role !== "admin")) {
    redirect("/login/vendor");
  }
  return <VendorDashboard role={session.role} />;
}
