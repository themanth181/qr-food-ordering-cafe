"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowUpRight, Download, Printer } from "lucide-react";

type QrEntry = { table: number; url: string; dataUrl: string };

export default function QrCodeManager({ baseUrl }: { baseUrl: string }) {
  const [codes, setCodes] = useState<QrEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all(
      Array.from({ length: 6 }, async (_, index) => {
        const table = index + 1;
        const url = `${baseUrl}/table/${table}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 320,
          margin: 1,
          color: { dark: "#38291f", light: "#fffdf8" },
          errorCorrectionLevel: "M",
        });
        return { table, url, dataUrl };
      }),
    )
      .then((entries) => {
        if (active) setCodes(entries);
      })
      .catch(() => {
        if (active) setError("QR codes could not be generated. Check the configured site URL and reload.");
      });
    return () => {
      active = false;
    };
  }, [baseUrl]);

  return (
    <section className="qr-board">
      <div className="qr-board-heading"><div><h2>Your six <em>table codes.</em></h2></div><button className="button button-dark print-button" disabled={codes.length !== 6} onClick={() => window.print()}><Printer size={16} /> {codes.length === 6 ? "Print all six" : "Preparing codes…"}</button></div>
      <div className="qr-grid">
        {Array.from({ length: 6 }, (_, index) => {
          const table = index + 1;
          const entry = codes.find((code) => code.table === table);
          return (
            <article className="qr-card" key={table}>
              <div className="qr-card-top"><span className="qr-table-label">TABLE <b>{table}</b></span></div>
              <div className="qr-image-wrap">{entry ? <img src={entry.dataUrl} alt={`QR code for Table ${table}`} /> : <span className="qr-placeholder">INDIAN CAFE</span>}</div>
              <h3>Pull up a chair.</h3>
              <p>Scan to browse & order</p>
              <div className="qr-card-actions">
                {entry && <a className="button button-outline" href={entry.dataUrl} download={`indian-cafe-table-${table}.png`}><Download size={14} /> Download</a>}
                <Link href={`/table/${table}`} className="qr-preview-link">Preview <ArrowUpRight size={13} /></Link>
              </div>
            </article>
          );
        })}
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="qr-print-footer">INDIAN CAFE <span>·</span> GOOD THINGS, MADE SLOWLY <span>·</span> SCAN TO ORDER</div>
    </section>
  );
}
