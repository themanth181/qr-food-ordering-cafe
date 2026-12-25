# Indian Cafe QR ordering

A mobile-first café ordering demo with six table-specific menus, an editable menu and inventory, a live vendor order board, and downloadable/printable table QR codes. Orders, menu prices, uploaded images, and stock are stored in SQLite; the server calculates order totals and deducts stock when an order is placed. Payment is in person only.

Menu names, INR-formatted sample prices, and Unsplash food photos are illustrative demo content and should be replaced with the café's actual menu and rupee prices before use.

## Public demo

There are no usernames or passwords. The vendor dashboard, admin demo, menu editor, QR manager, and their APIs are open to visitors so the site can be explored without setup. Anyone can change the sample menu, stock, and orders. Do not use this public demo for real café operations or enter private information.

## Run locally

Use Node.js 22.13 or newer. No login credentials or auth secrets are needed. Optionally set `WEBSITE_BASE_URL` in `.env.local` so generated QR codes point to an address reachable by your phone.

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. The start page links directly to the **Vendor dashboard** (`/vendor`) and **Admin demo** (`/admin`). Menu and stock editing is at `/vendor/menu`; QR management is at `/qr-codes`. Guest menus are at `/table/1` through `/table/6`. Data is saved to `data/cafe.sqlite`.

Vendors and admins can add or edit menu descriptions, categories, prices, photos, visibility, and stock. Image uploads accept PNG, JPEG, or WebP files up to 1 MB. Stock is reserved and deducted atomically when a customer places an order—not when they add something to an unsubmitted cart. The vendor order board receives the new order and updated stock automatically; customers see sold-out and low-stock items.

## Open on a phone on the same Wi-Fi

1. Find the computer's local IPv4 address (on Windows, run `ipconfig` and use the IPv4 Address for the connected Wi-Fi adapter).
2. Note the port printed by `npm run dev` (usually `3000`) and set `WEBSITE_BASE_URL=http://<computer-ip>:<port>` in `.env.local`, for example `WEBSITE_BASE_URL=http://192.168.1.42:3000`. Also use this reachable address when opening the staff and guest pages from the phone.
3. Restart `npm run dev`, then open that same address on the phone. If Windows Firewall prompts, allow Node.js on the private network.
4. Visit `/qr-codes` to download individual table codes or print the six-code sheet. Each code opens its matching `/table/1`–`/table/6` route.

Keep the computer and phone on the same Wi-Fi. The configured QR base URL must be reachable from the phone; `localhost` only works on the computer itself. No sign-in is required.

## Vercel deployment

`vercel.json` selects the Next.js framework and leaves output handling to Vercel, avoiding a static `public` output-directory check. No staff credentials or auth secrets are needed. Optionally configure `WEBSITE_BASE_URL` with the deployed HTTPS URL in the Vercel project settings.

This prototype stores data in a local SQLite file and sends live updates through a process-local event stream. Vercel functions use ephemeral, isolated instances, so menu edits, orders, stock, and live updates are not reliably shared or persistent there. Before using a Vercel deployment for real café orders, replace SQLite with a managed persistent database and the in-process event stream with a shared realtime service or polling.

## Verify

```powershell
npm run lint
npm run build
npm run test:smoke
```

The smoke test starts a temporary production server and uses an isolated temporary SQLite database.
