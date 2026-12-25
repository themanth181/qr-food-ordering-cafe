import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Indian Cafe — Good things, made slowly",
  description: "A little neighborhood café. Find your favorite, order from your table.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
