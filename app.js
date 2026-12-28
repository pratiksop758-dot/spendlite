import {
  CATEGORIES,
  PAYMENT_METHODS,
  computeLast7DaysSeries,
  computeSummary,
  createEntry,
  defaultState,
  entriesToCSV,
  filterEntries,
  formatMoney,
  getCurrencyMeta,
  getTodayISO,
  loadState,
  saveState
} from "./store.js";

const RANGE_LABELS = {
  today: "Today",
  "7d": "7 Days",
  month: "Month",
  all: "All Time"
};

let state = loadState();
let currentType = "expense";
let selectedCategory = CATEGORIES.expense[0];
let selectedMethod = PAYMENT_METHODS[0];
let editingId = null;
let activeRange = "today";
let searchQuery = "";
let lastDeleted = null;
let toastTimer = null;

// DOM refs
const todayLabel = document.getElementById("todayLabel");
const rangeLabelSpent = document.getElementById("rangeLabelSpent");
const rangeLabelIncome = document.getElementById("rangeLabelIncome");
const metricExpense = document.getElementById("metricExpense");
const metricIncome = document.getElementById("metricIncome");
const metricNet = document.getElementById("metricNet");
const budgetText = document.getElementById("budgetText");
const budgetBar = document.getElementById("budgetBar");
const monthlyBudgetText = document.getElementById("monthlyBudgetText");
const monthlyBudgetBar = document.getElementById("monthlyBudgetBar");

const entryForm = document.getElementById("entryForm");
const editBanner = document.getElementById("editBanner");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const currencyPrefix = document.getElementById("currencyPrefix");
const amountInput = document.getElementById("amountInput");
const quickAmounts = document.getElementById("quickAmounts");
const dateInput = document.getElementById("dateInput");
const noteInput = document.getElementById("noteInput");
const categoryChips = document.getElementById("categoryChips");
const methodChips = document.getElementById("methodChips");
const submitBtn = document.getElementById("submitBtn");

const todayList = document.getElementById("todayList");
const historyList = document.getElementById("historyList");
const searchInput = document.getElementById("searchInput");
const weeklyChart = document.getElementById("weeklyChart");
const weekTotalBadge = document.getElementById("weekTotalBadge");
const breakdownBars = document.getElementById("breakdownBars");
const methodBars = document.getElementById("methodBars");
const breakdownRangeBadge = document.getElementById("breakdownRangeBadge");

const settingsForm = document.getElementById("settingsForm");
const currencySelect = document.getElementById("currencySelect");
const limitInput = document.getElementById("limitInput");
const monthlyInput = document.getElementById("monthlyInput");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const importJsonInput = document.getElementById("importJsonInput");
const clearAllBtn = document.getElementById("clearAllBtn");

const toast = document.getElementById("toast");
const toastMsg = document.getElementById("toastMsg");
const toastAction = document.getElementById("toastAction");

function fmt(amount) {
  return formatMoney(amount, state.settings.currency);
}

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(message, undoCallback = null) {
  clearTimeout(toastTimer);
  toastMsg.textContent = message;
  if (undoCallback) {
    toastAction.hidden = false;
    toastAction.onclick = () => {
      undoCallback();
      toast.classList.remove("show");
    };
  } else {
    toastAction.hidden = true;
    toastAction.onclick = null;
  }
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 4200);
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${tabName}`);
  });
}

function setRange(range) {
  activeRange = range;
  document.querySelectorAll(".range-pill").forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.range === range);
  });
  renderAll();
}

function setType(type) {
  currentType = type === "income" ? "income" : "expense";
  document.querySelectorAll(".type-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.type === currentType);
  });
  renderFormControls();
}

function cancelEdit() {
  editingId = null;
  editBanner.hidden = true;
  amountInput.value = "";
  noteInput.value = "";
  dateInput.value = getTodayISO();
  renderFormControls();
}

function startEdit(id) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  editingId = entry.id;
  editBanner.hidden = false;
  currentType = entry.type;
  selectedCategory = entry.category;
  selectedMethod = entry.method;
  amountInput.value = String(entry.amount);
  dateInput.value = entry.date;
  noteInput.value = entry.note || "";
  document.querySelectorAll(".type-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.type === currentType);
  });
  renderFormControls();
  switchTab("add");
  amountInput.focus();
}

function renderFormControls() {
  const meta = getCurrencyMeta(state.settings.currency);
  currencyPrefix.textContent = meta.symbol.trim();
  quickAmounts.innerHTML = meta.quickAdds
    .map((n) => `<button type="button" class="quick-amt" data-add="${n}">+${n}</button>`)
    .join("");

  const cats = CATEGORIES[currentType];
  if (!cats.includes(selectedCategory)) {
    selectedCategory = cats[0];
  }

  categoryChips.innerHTML = cats
    .map(
      (cat) =>
        `<button type="button" class="chip ${cat === selectedCategory ? "selected" : ""}" data-cat="${escapeHTML(cat)}">${escapeHTML(cat)}</button>`
    )
    .join("");

  methodChips.innerHTML = PAYMENT_METHODS.map(
    (m) =>
      `<button type="button" class="chip ${m === selectedMethod ? "selected" : ""}" data-method="${escapeHTML(m)}">${escapeHTML(m)}</button>`
  ).join("");

  if (editingId) {
    submitBtn.textContent = "Update Transaction";
  } else {
    submitBtn.textContent = currentType === "expense" ? "Save Expense" : "Save Income";
  }
  submitBtn.classList.toggle("expense-mode", currentType === "expense");
}

function renderEntryList(targetEl, entries, emptyText) {
  if (!entries.length) {
    targetEl.innerHTML = `<li class="empty-state">${escapeHTML(emptyText)}</li>`;
    return;
  }

  targetEl.innerHTML = entries
    .map((e) => {
      const sign = e.type === "income" ? "+" : "-";
      const details = [e.method, e.date, e.note].filter(Boolean).join(" • ");
      return `
        <li class="entry-item">
          <div class="entry-left">
            <span class="entry-cat">${escapeHTML(e.category)}</span>
            <span class="entry-meta">${escapeHTML(details)}</span>
          </div>
          <div class="entry-right">
            <span class="entry-amt ${e.type}">${sign}${fmt(e.amount)}</span>
            <button type="button" class="icon-btn edit" data-edit-id="${escapeHTML(e.id)}" aria-label="Edit entry">&#9998;</button>
            <button type="button" class="icon-btn del" data-delete-id="${escapeHTML(e.id)}" aria-label="Delete entry">&times;</button>
          </div>
        </li>
      `;
    })
    .join("");
}

function renderWeeklyChart() {
  const { days, maxVal } = computeLast7DaysSeries(state.entries);
  const weekSum = days.reduce((acc, d) => acc + d.total, 0);
  weekTotalBadge.textContent = fmt(weekSum);

  weeklyChart.innerHTML = days
    .map((d, idx) => {
      const isToday = idx === days.length - 1;
      const pct = maxVal > 0 ? Math.round((d.total / maxVal) * 100) : 0;
      const compactVal = d.total > 0 ? (d.total >= 1000 ? `${(d.total / 1000).toFixed(1)}k` : String(Math.round(d.total))) : "";
      return `
        <div class="chart-col" title="${d.date}: ${fmt(d.total)}">
          <span class="chart-val">${escapeHTML(compactVal)}</span>
          <div class="chart-bar-wrap">
            <div class="chart-bar ${isToday ? "today" : ""} ${d.total === 0 ? "empty" : ""}" style="height: ${pct}%"></div>
          </div>
          <span class="chart-lbl ${isToday ? "today" : ""}">${escapeHTML(d.label)}</span>
        </div>
      `;
    })
    .join("");
}

function renderBreakdown(summary) {
  breakdownRangeBadge.textContent = RANGE_LABELS[activeRange] || "Today";

  if (!summary.categories.length) {
    breakdownBars.innerHTML = `<div class="empty-state">No expenses logged for ${RANGE_LABELS[activeRange].toLowerCase()} yet.</div>`;
  } else {
    breakdownBars.innerHTML = summary.categories
      .map(
        (c) => `
        <div class="bar-row">
          <div class="bar-head">
            <span>${escapeHTML(c.name)}</span>
            <span>${fmt(c.total)} <span class="bar-sub">(${c.pct.toFixed(0)}%)</span></span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${Math.min(100, c.pct).toFixed(1)}%"></div>
          </div>
        </div>
      `
      )
      .join("");
  }

  const methods = Object.entries(summary.byMethod)
    .map(([name, total]) => ({
      name,
      total,
      pct: summary.expense > 0 ? (total / summary.expense) * 100 : 0
    }))
    .sort((a, b) => b.total - a.total);

  if (!methods.length) {
    methodBars.innerHTML = `<div class="empty-state">No payment method data yet.</div>`;
  } else {
    methodBars.innerHTML = methods
      .map(
        (m) => `
        <div class="bar-row">
          <div class="bar-head">
            <span>${escapeHTML(m.name)}</span>
            <span>${fmt(m.total)} <span class="bar-sub">(${m.pct.toFixed(0)}%)</span></span>
          </div>
          <div class="bar-track">
            <div class="bar-fill channel" style="width: ${Math.min(100, m.pct).toFixed(1)}%"></div>
          </div>
        </div>
      `
      )
      .join("");
  }
}

function updateProgressBar(barEl, spent, limit) {
  const safeLimit = limit > 0 ? limit : 1;
  const pct = Math.min(100, (spent / safeLimit) * 100);
  barEl.style.width = `${pct.toFixed(1)}%`;
  barEl.classList.remove("warn", "over");
  if (spent > safeLimit) {
    barEl.classList.add("over");
  } else if (pct >= 75) {
    barEl.classList.add("warn");
  }
}

function renderAll() {
  const todayISO = getTodayISO();
  todayLabel.textContent = todayISO;

  // Top summary mirrors active range
  const rangeEntries = filterEntries(state.entries, activeRange, "");
  const rangeSummary = computeSummary(rangeEntries);
  const label = RANGE_LABELS[activeRange] || "Today";
  rangeLabelSpent.textContent = label;
  rangeLabelIncome.textContent = label;
  metricExpense.textContent = fmt(rangeSummary.expense);
  metricIncome.textContent = fmt(rangeSummary.income);
  metricNet.textContent = fmt(rangeSummary.net);
  metricNet.className = `metric-value ${rangeSummary.net >= 0 ? "income" : "expense"}`;

  // Daily & Monthly budget bars
  const todayEntries = filterEntries(state.entries, "today", "");
  const todaySummary = computeSummary(todayEntries);
  const dailyLimit = state.settings.dailyLimit;
  budgetText.textContent = `${fmt(todaySummary.expense)} / ${fmt(dailyLimit)}`;
  updateProgressBar(budgetBar, todaySummary.expense, dailyLimit);

  const monthEntries = filterEntries(state.entries, "month", "");
  const monthSummary = computeSummary(monthEntries);
  const monthlyBudget = state.settings.monthlyBudget;
  monthlyBudgetText.textContent = `${fmt(monthSummary.expense)} / ${fmt(monthlyBudget)}`;
  updateProgressBar(monthlyBudgetBar, monthSummary.expense, monthlyBudget);

  // Lists & Charts
  renderEntryList(todayList, todayEntries, "No transactions today yet — log your first entry above.");
  const filteredHistory = filterEntries(state.entries, activeRange, searchQuery);
  renderEntryList(historyList, filteredHistory, "No matching transactions in this date range.");
  renderWeeklyChart();
  renderBreakdown(rangeSummary);

  // Settings sync
  currencySelect.value = state.settings.currency;
  limitInput.value = String(dailyLimit);
  monthlyInput.value = String(monthlyBudget);
}

function deleteEntryById(id) {
  const idx = state.entries.findIndex((e) => e.id === id);
  if (idx === -1) return;
  if (editingId === id) cancelEdit();
  lastDeleted = state.entries[idx];
  state.entries.splice(idx, 1);
  saveState(state);
  renderAll();
  showToast(`Deleted ${lastDeleted.category} (${fmt(lastDeleted.amount)})`, () => {
    if (!lastDeleted) return;
    state.entries.push(lastDeleted);
    lastDeleted = null;
    saveState(state);
    renderAll();
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Event Listeners
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("jumpHistoryBtn").addEventListener("click", () => switchTab("history"));
cancelEditBtn.addEventListener("click", cancelEdit);

document.querySelectorAll(".type-btn").forEach((btn) => {
  btn.addEventListener("click", () => setType(btn.dataset.type));
});

quickAmounts.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  const add = Number(btn.dataset.add) || 0;
  const current = Number(amountInput.value) || 0;
  amountInput.value = String(Math.round((current + add) * 100) / 100);
  amountInput.focus();
});

categoryChips.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-cat]");
  if (!chip) return;
  selectedCategory = chip.dataset.cat;
  renderFormControls();
});

methodChips.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-method]");
  if (!chip) return;
  selectedMethod = chip.dataset.method;
  renderFormControls();
});

entryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  try {
    if (editingId) {
      const idx = state.entries.findIndex((item) => item.id === editingId);
      if (idx !== -1) {
        const updated = createEntry({
          id: editingId,
          type: currentType,
          amount: amountInput.value,
          category: selectedCategory,
          method: selectedMethod,
          note: noteInput.value,
          date: dateInput.value || getTodayISO(),
          createdAt: state.entries[idx].createdAt
        });
        state.entries[idx] = updated;
        saveState(state);
        cancelEdit();
        renderAll();
        showToast(`Updated ${updated.category} (${fmt(updated.amount)})`);
        return;
      }
    }

    const entry = createEntry({
      type: currentType,
      amount: amountInput.value,
      category: selectedCategory,
      method: selectedMethod,
      note: noteInput.value,
      date: dateInput.value || getTodayISO()
    });
    state.entries.push(entry);
    saveState(state);
    amountInput.value = "";
    noteInput.value = "";
    renderAll();
    showToast(`Saved ${entry.type === "income" ? "+" : "-"}${fmt(entry.amount)} (${entry.category})`);
  } catch (err) {
    showToast(err.message || "Enter a valid amount.");
  }
});

document.addEventListener("click", (e) => {
  const del = e.target.closest("[data-delete-id]");
  if (del) {
    deleteEntryById(del.dataset.deleteId);
    return;
  }
  const edit = e.target.closest("[data-edit-id]");
  if (edit) {
    startEdit(edit.dataset.editId);
  }
});

document.querySelectorAll(".range-pill").forEach((pill) => {
  pill.addEventListener("click", () => setRange(pill.dataset.range));
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderAll();
});

settingsForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const nextCurrency = currencySelect.value;
  const dailyVal = Number(limitInput.value);
  const monthlyVal = Number(monthlyInput.value);
  if (!Number.isFinite(dailyVal) || dailyVal <= 0 || !Number.isFinite(monthlyVal) || monthlyVal <= 0) {
    showToast("Enter valid positive budget amounts.");
    return;
  }
  state.settings.currency = nextCurrency;
  state.settings.dailyLimit = dailyVal;
  state.settings.monthlyBudget = monthlyVal;
  saveState(state);
  renderFormControls();
  renderAll();
  showToast(`Saved (${nextCurrency} • Daily ${fmt(dailyVal)})`);
});

exportCsvBtn.addEventListener("click", () => {
  if (!state.entries.length) {
    showToast("No transactions to export yet.");
    return;
  }
  const csv = entriesToCSV(state.entries, state.settings.currency);
  downloadFile(`spendlite-${getTodayISO()}.csv`, csv, "text/csv;charset=utf-8");
  showToast("CSV downloaded!");
});

exportJsonBtn.addEventListener("click", () => {
  downloadFile(`spendlite-backup-${getTodayISO()}.json`, JSON.stringify(state, null, 2), "application/json");
  showToast("JSON backup downloaded.");
});

importJsonInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed?.entries)) {
      throw new Error("Invalid backup file format.");
    }
    const curr = parsed?.settings?.currency || state.settings.currency;
    const base = defaultState(curr);
    state = {
      settings: {
        currency: base.settings.currency,
        dailyLimit: Number(parsed?.settings?.dailyLimit) > 0 ? Number(parsed.settings.dailyLimit) : base.settings.dailyLimit,
        monthlyBudget: Number(parsed?.settings?.monthlyBudget) > 0 ? Number(parsed.settings.monthlyBudget) : base.settings.monthlyBudget
      },
      entries: parsed.entries
    };
    saveState(state);
    renderFormControls();
    renderAll();
    showToast(`Restored ${state.entries.length} transactions.`);
  } catch (err) {
    showToast(err.message || "Could not import backup.");
  } finally {
    importJsonInput.value = "";
  }
});

clearAllBtn.addEventListener("click", () => {
  if (!window.confirm("Reset all local SpendLite transactions and budgets on this device?")) return;
  state = defaultState(state.settings.currency);
  saveState(state);
  cancelEdit();
  renderFormControls();
  renderAll();
  showToast("All local data cleared.");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Init
dateInput.value = getTodayISO();
renderFormControls();
renderAll();
