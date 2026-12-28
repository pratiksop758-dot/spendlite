export const STORAGE_KEY = "spendlite_v1";

export const CURRENCIES = {
  NPR: { code: "NPR", symbol: "NPR ", decimals: 0, quickAdds: [50, 100, 250, 500, 1000], defaultDaily: 1000, defaultMonthly: 25000 },
  USD: { code: "USD", symbol: "$", decimals: 2, quickAdds: [5, 10, 20, 50, 100], defaultDaily: 40, defaultMonthly: 1200 },
  INR: { code: "INR", symbol: "₹", decimals: 0, quickAdds: [50, 100, 250, 500, 1000], defaultDaily: 800, defaultMonthly: 20000 },
  EUR: { code: "EUR", symbol: "€", decimals: 2, quickAdds: [5, 10, 20, 50, 100], defaultDaily: 35, defaultMonthly: 1000 },
  GBP: { code: "GBP", symbol: "£", decimals: 2, quickAdds: [5, 10, 20, 50, 100], defaultDaily: 30, defaultMonthly: 900 }
};

export const CATEGORIES = {
  expense: [
    "Food & Dining",
    "Transport",
    "Groceries",
    "Bills & Utilities",
    "Rent",
    "Shopping",
    "Health",
    "Entertainment",
    "Other"
  ],
  income: [
    "Salary",
    "Freelance",
    "Business",
    "Investment",
    "Other Income"
  ]
};

export const PAYMENT_METHODS = ["Cash", "Card", "Bank", "Wallet"];

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getCurrencyMeta(code) {
  return CURRENCIES[code] || CURRENCIES.NPR;
}

export function formatMoney(amount, currencyCode = "NPR") {
  const meta = getCurrencyMeta(currencyCode);
  const n = Number(amount) || 0;
  const sign = n < 0 ? "-" : "";
  const formatted = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals
  });
  return `${sign}${meta.symbol}${formatted}`;
}

export function defaultState(currencyCode = "NPR") {
  const meta = getCurrencyMeta(currencyCode);
  return {
    settings: {
      currency: meta.code,
      dailyLimit: meta.defaultDaily,
      monthlyBudget: meta.defaultMonthly
    },
    entries: []
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState("NPR");
    const parsed = JSON.parse(raw);
    const currency = CURRENCIES[parsed?.settings?.currency] ? parsed.settings.currency : "NPR";
    const meta = getCurrencyMeta(currency);
    return {
      settings: {
        currency,
        dailyLimit: Number(parsed?.settings?.dailyLimit) > 0 ? Number(parsed.settings.dailyLimit) : meta.defaultDaily,
        monthlyBudget: Number(parsed?.settings?.monthlyBudget) > 0 ? Number(parsed.settings.monthlyBudget) : meta.defaultMonthly
      },
      entries: Array.isArray(parsed?.entries) ? parsed.entries : []
    };
  } catch {
    return defaultState("NPR");
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createEntry({ id, type, amount, category, method, note, date, createdAt }) {
  const cleanAmount = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error("Amount must be greater than 0.");
  }
  const cleanType = type === "income" ? "income" : "expense";
  const resolvedId = id || (
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );

  return {
    id: resolvedId,
    type: cleanType,
    amount: cleanAmount,
    category: String(category || (cleanType === "income" ? "Other Income" : "Other")),
    method: String(method || "Cash"),
    note: String(note || "").trim().slice(0, 140),
    date: date || getTodayISO(),
    createdAt: createdAt || Date.now()
  };
}

export function filterEntries(entries, range = "today", search = "") {
  const todayStr = getTodayISO();
  const todayDate = new Date(`${todayStr}T00:00:00`);
  const q = String(search || "").trim().toLowerCase();

  return entries
    .filter((entry) => {
      if (range === "today" && entry.date !== todayStr) return false;
      if (range === "7d") {
        const entryDate = new Date(`${entry.date}T00:00:00`);
        const diffDays = (todayDate - entryDate) / (1000 * 60 * 60 * 24);
        if (diffDays < 0 || diffDays >= 7) return false;
      }
      if (range === "month") {
        if (!entry.date.startsWith(todayStr.slice(0, 7))) return false;
      }
      if (q) {
        const haystack = `${entry.category} ${entry.method} ${entry.note} ${entry.type}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
}

export function computeSummary(entries) {
  let expense = 0;
  let income = 0;
  const byExpenseCategory = {};
  const byMethod = {};

  for (const e of entries) {
    const amt = Number(e.amount) || 0;
    if (e.type === "income") {
      income += amt;
    } else {
      expense += amt;
      byExpenseCategory[e.category] = (byExpenseCategory[e.category] || 0) + amt;
      byMethod[e.method] = (byMethod[e.method] || 0) + amt;
    }
  }

  const categories = Object.entries(byExpenseCategory)
    .map(([name, total]) => ({
      name,
      total,
      pct: expense > 0 ? (total / expense) * 100 : 0
    }))
    .sort((a, b) => b.total - a.total);

  return {
    expense,
    income,
    net: income - expense,
    categories,
    byMethod
  };
}

export function computeLast7DaysSeries(entries) {
  const days = [];
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const totalsByDate = {};

  for (const e of entries) {
    if (e.type !== "expense") continue;
    totalsByDate[e.date] = (totalsByDate[e.date] || 0) + (Number(e.amount) || 0);
  }

  let maxVal = 0;
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - offset);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    const iso = `${y}-${m}-${d}`;
    const total = totalsByDate[iso] || 0;
    if (total > maxVal) maxVal = total;
    days.push({
      date: iso,
      label: offset === 0 ? "Today" : dayNames[dt.getDay()],
      total
    });
  }

  return { days, maxVal };
}

export function entriesToCSV(entries, currencyCode = "NPR") {
  const header = ["Date", "Type", "Category", `Amount_${currencyCode}`, "Method", "Note"];
  const escapeCell = (val) => {
    const str = String(val ?? "");
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const rows = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0))
    .map((e) => [e.date, e.type, e.category, e.amount, e.method, e.note].map(escapeCell).join(","));
  return [header.join(","), ...rows].join("\n");
}
