import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Coffee } from "lucide-react";
import QrCodeManager from "./QrCodeManager";

export const dynamic = "force-dynamic";

export default function QrCodesPage() {
  const baseUrl = (process.env.WEBSITE_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return (
    <main className="qr-page">
      <header className="menu-nav">
        <Link href="/" className="brand"><span className="brand-mark"><Coffee size={18} /></span><span>INDIAN CAFE</span></Link>
        <Link href="/vendor" className="menu-nav-link">Vendor dashboard <ArrowUpRight size={15} /></Link>
      </header>
      <section className="qr-intro">
        <h1>Good things,<br /><em>right to your table.</em></h1>
        <p>Print a code, pop it on a table, and let guests order from wherever they’re sitting.</p>
        <div className="site-url"><span>YOUR QR LINKS POINT TO</span><code>{baseUrl}</code><span className="site-url-env">Set with WEBSITE_BASE_URL</span></div>
      </section>
      <QrCodeManager baseUrl={baseUrl} />
      <footer className="menu-footer"><Link href="/"><ArrowLeft size={13} /> Indian Cafe</Link><span>ONE CODE PER TABLE · SIX IN ALL</span></footer>
    </main>
  );
}
