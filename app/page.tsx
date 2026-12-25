import Link from "next/link";
import { ArrowDown, ArrowUpRight, Coffee, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="landing">
      <nav className="topbar landing-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><Coffee size={18} strokeWidth={2.2} /></span>
          <span>INDIAN CAFE</span>
        </Link>
        <span className="nav-note">DEMO MENU · SAMPLE PRICES</span>
        <div className="staff-entry-links">
          <Link href="/login/vendor" className="quiet-link">Vendor login <ArrowUpRight size={14} /></Link>
          <Link href="/login/admin" className="quiet-link">Admin login <ShieldCheck size={14} /></Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-copy">
          <h1>Good things,<br /><em>made slowly.</em></h1>
          <p>Thoughtful coffee, familiar favorites, and one more reason to stay a little longer.</p>
          <Link href="/table/1" className="button button-dark landing-cta">Find your table <ArrowUpRight size={17} /></Link>
          <div className="landing-hint"><ArrowDown size={15} /> SCAN THE QR AT YOUR TABLE TO ORDER</div>
        </div>
        <div className="landing-photo-wrap">
          <img
            src="https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1500&q=82"
            className="landing-photo"
            alt="Sunlight falling across a warm, welcoming neighborhood café"
          />
          <div className="photo-sticker"><span>MADE WITH</span><b>A LITTLE<br />MORE HEART</b><span>GOOD DAYS · RIGHT HERE</span></div>
        </div>
      </section>
      <section className="landing-bottom">
        <span>GOOD FOOD. GOOD COMPANY. NO RUSH.</span>
        <div><Link href="/table/1">Explore the menu <ArrowUpRight size={14} /></Link><Link href="/qr-codes">Table QR codes <ArrowUpRight size={14} /></Link></div>
      </section>
    </main>
  );
}
