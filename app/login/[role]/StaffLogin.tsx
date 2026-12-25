"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Coffee, ShieldCheck } from "lucide-react";
import type { StaffRole } from "@/lib/auth";

const roleCopy = {
  vendor: {
    title: <>Welcome <em>back.</em></>,
    description: "Sign in to see new orders, update the menu, and keep an eye on stock.",
  },
  admin: {
    title: <>A little <em>oversight.</em></>,
    description: "Sign in to manage the café menu, table codes, and staff view.",
  },
} satisfies Record<StaffRole, { title: React.ReactNode; description: string }>;

export default function StaffLogin({ role }: { role: StaffRole }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, username, password }),
      });
      const data = (await response.json()) as { destination?: string; error?: string };
      if (!response.ok || !data.destination) {
        throw new Error(data.error ?? "Sign-in could not be completed.");
      }
      router.replace(data.destination);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in could not be completed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="staff-login-page">
      <header className="menu-nav">
        <Link href="/" className="brand">
          <span className="brand-mark"><Coffee size={18} /></span>
          <span>INDIAN CAFE</span>
        </Link>
        <Link href="/" className="menu-nav-link"><ArrowLeft size={14} /> Back to the café</Link>
      </header>
      <section className="staff-login-wrap">
        <div className="staff-login-art">
          <img src="https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1000&q=78" alt="A calm corner of the café" />
          <span>GOOD THINGS, MADE SLOWLY</span>
        </div>
        <div className="staff-login-card">
          <div className="role-label"><ShieldCheck size={14} /> {role === "admin" ? "ADMIN SIGN IN" : "VENDOR SIGN IN"}</div>
          <h1>{roleCopy[role].title}</h1>
          <p>{roleCopy[role].description}</p>
          <form onSubmit={submit}>
            <label htmlFor="staff-username">Username</label>
            <input
              id="staff-username"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
            <label htmlFor="staff-password">Password</label>
            <input
              id="staff-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error && <div className="inline-error" role="alert">{error}</div>}
            <button className="button button-dark staff-submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
            </button>
          </form>
          <div className="staff-login-switch">
            {role === "admin" ? "Working the floor?" : "Managing the café?"}{" "}
            <Link href={`/login/${role === "admin" ? "vendor" : "admin"}`}>
              {role === "admin" ? "Vendor sign in" : "Admin sign in"}
            </Link>
          </div>
          <div className="staff-login-foot">STAFF ACCESS · IN-PERSON PAYMENTS ONLY</div>
        </div>
      </section>
    </main>
  );
}
