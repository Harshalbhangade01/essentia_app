# Essentia — full-stack website

A skincare storefront with an AI-style skin quiz, photo analysis, checkout, and an admin
dashboard, wired to a real backend.

## What's inside

```
essentia-app/
  server.js        backend (Express) — serves the site and the API
  db.js             tiny JSON-file database
  package.json
  data/             store.json is created automatically on first run
  public/
    index.html      customer-facing site
    admin.html       admin dashboard
    app.js, admin.js, styles.css, admin.css
```

Every quiz answer, photo analysis, and order placed on the site is saved through the API into
`data/store.json`, and shows up live in `admin.html` — customers, orders, skin reports, and
inventory are no longer just mock data.

## Run it on your own computer

You need [Node.js](https://nodejs.org) version 18 or higher installed.

```
cd essentia-app
npm install
npm start
```

Then open:
- `http://localhost:3000` — the storefront
- `http://localhost:3000/admin.html` — the admin dashboard

Place a test order on the storefront, then open the admin dashboard and refresh — you'll see it
appear under Orders, Customers, and Skin reports.

## How the pieces connect

- `public/app.js` calls `fetch('/api/products')` to load the catalog, and `fetch('/api/checkout')`
  when the customer places an order — this is what actually creates the customer, order, and
  skin report records.
- `public/admin.js` calls `/api/admin/customers`, `/api/admin/orders`, `/api/admin/skin-reports`,
  and `/api/admin/inventory` to fill the dashboard tables.
- `server.js` handles all of that, and `db.js` reads and writes `data/store.json` — a simple
  stand-in database that's easy to swap out later (see below).

## Hosting it so it's live on the internet

The simplest path is **Render** — free to start, gives you a real `https://` URL, works well for
a small Node + Express app like this one.

1. Create a free account at [render.com](https://render.com).
2. Put this project in a GitHub repository (create a new repo, push these files to it).
3. In Render, click **New → Web Service**, and connect that GitHub repo.
4. Set:
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free is fine to start
5. Click **Create Web Service**. Render will build and deploy it, and give you a URL like
   `https://essentia.onrender.com` — that's your live site. The admin dashboard is at
   `https://essentia.onrender.com/admin.html`.

Two things worth knowing before you take real orders on it:

- **Free-tier Render "sleeps"** the app after periods of no traffic, so the first visit after a
  quiet spell takes a few extra seconds to wake up. Paid tiers ($7/month and up) stay always-on.
- **The JSON-file database is fine for testing, not for real order data.** Render's free disk
  isn't guaranteed to persist across redeploys. Once you're ready to take real orders, swap `db.js`
  for a real hosted database — the two easiest options:
  - [MongoDB Atlas](https://www.mongodb.com/atlas) — free tier, works well with Node.
  - [Render's own PostgreSQL](https://render.com/docs/databases) — a few dollars a month, sits
    right next to your web service.
  Because all the reading/writing already goes through `db.js`, this is a contained change — the
  rest of the app (routes, frontend) doesn't need to change.

**Buying a custom domain** (like `essentia.com` instead of `essentia.onrender.com`): buy it from
Namecheap or GoDaddy, then in Render go to your service → Settings → Custom Domain, and follow the
steps to point your domain at it. Render issues the SSL certificate (the padlock/https) for you
automatically, free.

**Alternatives to Render**, if you want to compare: [Railway](https://railway.app) works almost
identically. Vercel and Netlify are excellent for the frontend but don't run a persistent Node
server like this one out of the box, so they're a better fit only if you later split the backend
onto its own service.

## Reasonable next steps, in order

1. Swap the JSON file for MongoDB Atlas once you're ready to accept real orders.
2. Add real payments (Razorpay is the standard choice for India) — Razorpay's checkout can sit
   right in `checkoutForm`'s submit handler in `app.js`.
3. Replace the on-device photo analysis in `app.js` with a real skin-analysis API (Perfect Corp,
   Haut.AI, or similar), called from a new route in `server.js` so your API key never sits in the
   browser.
4. Add an admin login before the dashboard, so it isn't reachable by anyone with the URL.
