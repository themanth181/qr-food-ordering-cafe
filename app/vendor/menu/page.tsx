import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readStaffToken, staffCookieName } from "@/lib/auth";
import VendorMenuManager from "./VendorMenuManager";

export const dynamic = "force-dynamic";

export default async function VendorMenuPage() {
  const cookieStore = await cookies();
  const session = readStaffToken(cookieStore.get(staffCookieName)?.value);
  if (!session) redirect("/login/vendor");
  return <VendorMenuManager role={session.role} />;
}
