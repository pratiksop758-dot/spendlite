# SpendLite — Fast Daily Expense Tracker (PWA)

An offline-first, mobile-friendly daily expense and income tracker built for speed, privacy, and multi-currency simplicity. Zero dependencies, zero build step, free to host anywhere.

## Features
- **5-Second Logging:** Expense & Income toggle, quick-amount chips, tap-to-select categories & payment channels.
- **Edit & Undo:** Edit any past transaction cleanly or restore accidental deletes with one tap.
- **Visual Insights:** Live Today's Spend Limit bar, Monthly Budget tracker, **7-Day Spending Chart**, Category Breakdown, and Payment Channel summary.
- **Multi-Currency:** Switch seamlessly between `NPR`, `USD ($)`, `INR (₹)`, `EUR (€)`, and `GBP (£)`.
- **Data Ownership:** Works 100% offline via Service Worker; export to CSV (Excel / Google Sheets) or JSON backup anytime.

## Run Locally

```bash
python3 -m http.server 8080
```
Open **http://localhost:8080** in your browser.

## Deploy Free (Static Hosting)
Upload or connect this folder to **Cloudflare Pages**, **Vercel**, **Netlify**, or **GitHub Pages**—no build command required (publish directory: `.`). Once served over HTTPS, users on Android and iOS can tap **Add to Home Screen** to install SpendLite like a native app.
