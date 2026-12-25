import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowUpRight, Coffee, QrCode, Store } from "lucide-react";
import LogoutButton from "@/app/LogoutButton";
import { readStaffToken, staffCookieName } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const session = readStaffToken(cookieStore.get(staffCookieName)?.value);
  if (session?.role !== "admin") redirect("/login/admin");

  return (
    <main className="staff-hub">
      <header className="menu-nav">
        <Link href="/" className="brand"><span className="brand-mark"><Coffee size={18} /></span><span>INDIAN CAFE</span></Link>
        <div className="staff-nav-actions"><span className="role-label compact-role">ADMIN</span><LogoutButton /></div>
      </header>
      <section className="staff-hub-intro">
        <h1>Your café,<br /><em>in good hands.</em></h1>
        <p>Update what’s on the menu, keep an eye on stock, and help the tables find their way.</p>
      </section>
      <section className="staff-hub-links">
        <Link href="/vendor/menu" className="staff-hub-card">
          <span className="hub-icon"><Coffee size={20} /></span>
          <span><b>Menu & stock</b><small>Edit items, prices, photos, and availability.</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link href="/vendor" className="staff-hub-card">
          <span className="hub-icon"><Store size={20} /></span>
          <span><b>Live order board</b><small>See incoming orders and take payment in person.</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link href="/qr-codes" className="staff-hub-card">
          <span className="hub-icon"><QrCode size={20} /></span>
          <span><b>Table QR codes</b><small>Download or print the six table codes.</small></span>
          <ArrowUpRight size={17} />
        </Link>
      </section>
    </main>
  );
}
