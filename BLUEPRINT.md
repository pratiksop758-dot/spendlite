# SpendLite — Daily Expense Tracker PWA (1-Page Blueprint)

## 1. Problem & Target Customer
- **Target Customer:** Everyday earners, students, freelancers, and small-business owners who want to track daily spending and income in under 5 seconds without signing up, paying subscriptions, or losing privacy.
- **Core Value:** Ultra-fast mobile-first expense & cashflow logging, instant leak visibility (daily chart + category breakdown), multi-currency support, and 100% private offline-first storage with CSV/JSON portability.

## 2. Core User Flow (v1.5 Customer Release)
1. **Open app** -> Immediately see Spent, Income, Net Balance, and Today's Spend Limit progress bar.
2. **Log in < 5 seconds** -> Toggle `Expense` or `Income` -> Enter amount (or tap quick-add chips) -> Tap Category -> Tap Payment Method -> Save.
3. **Edit / Fix mistakes** -> Tap Edit on any transaction to update it, or Delete with instant Undo.
4. **Analyze** -> Filter by `Today`, `7 Days`, `Month`, `All`, search transactions, inspect the **7-Day Spending Chart**, Category Breakdown, and Payment Channel bars.
5. **Customize & Own Your Data** -> Choose currency (`NPR`, `USD`, `INR`, `EUR`, `GBP`), set Daily & Monthly budgets, export CSV (Excel/Google Sheets), or backup/restore JSON.

## 3. Data Model (`localStorage` key: `spendlite_v1`)
```json
{
  "settings": {
    "currency": "NPR",
    "dailyLimit": 1000,
    "monthlyBudget": 25000
  },
  "entries": [
    {
      "id": "uuid",
      "type": "expense",
      "amount": 250,
      "category": "Food & Dining",
      "method": "Cash",
      "note": "Lunch",
      "date": "2026-12-29",
      "createdAt": 1798500000000
    }
  ]
}
```

## 4. Tech Stack (Zero-Cost, Deploy Anywhere)
- **Frontend:** Semantic HTML5 + Modern CSS + Vanilla JavaScript ES Modules (`store.js`, `app.js`).
- **Storage:** Browser `localStorage` (offline-first, private by default, \$0 backend cost).
- **PWA:** `manifest.webmanifest` + `sw.js` Service Worker (installable on Android Chrome & iOS Safari).
- **Hosting:** Static files deploy free on Cloudflare Pages, Vercel, Netlify, or GitHub Pages.

## 5. Roadmap (v2 Next)
- Optional cloud sync + multi-device login (Supabase).
- Custom user-created categories & recurring bills.
- Dark / Light theme toggle & PDF monthly reports.
