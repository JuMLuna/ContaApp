(() => {
  const STORAGE_KEY = 'miconta_finanzas_v1';

  const CURRENCY_CONFIG = {
    MXN: { symbol: '$', locale: 'es-MX' },
    USD: { symbol: '$', locale: 'en-US' },
    EUR: { symbol: '€', locale: 'es-ES' },
    COP: { symbol: '$', locale: 'es-CO' },
    ARS: { symbol: '$', locale: 'es-AR' },
    PEN: { symbol: 'S/', locale: 'es-PE' },
  };

  const DEFAULT_EXPENSE_CATEGORIES = [
    { id: 'comida', name: 'Comida', emoji: '🍔', color: '#fb7185' },
    { id: 'transporte', name: 'Transporte', emoji: '🚌', color: '#38bdf8' },
    { id: 'hogar', name: 'Hogar', emoji: '🏠', color: '#a78bfa' },
    { id: 'servicios', name: 'Servicios', emoji: '💡', color: '#fbbf24' },
    { id: 'salud', name: 'Salud', emoji: '💊', color: '#34d399' },
    { id: 'ocio', name: 'Ocio', emoji: '🎬', color: '#f472b6' },
    { id: 'compras', name: 'Compras', emoji: '🛍️', color: '#fb923c' },
    { id: 'educacion', name: 'Educación', emoji: '📚', color: '#60a5fa' },
    { id: 'otros_gasto', name: 'Otros', emoji: '📦', color: '#94a3b8' },
  ];

  const DEFAULT_INCOME_TYPES = [
    { id: 'sueldo', name: 'Sueldo', emoji: '💼', color: '#10b981' },
    { id: 'freelance', name: 'Freelance', emoji: '💻', color: '#34d399' },
    { id: 'ventas', name: 'Ventas', emoji: '🏷️', color: '#22d3ee' },
    { id: 'negocio', name: 'Negocio', emoji: '🏪', color: '#4ade80' },
    { id: 'bono', name: 'Bono / Propina', emoji: '🎁', color: '#a3e635' },
    { id: 'reembolso', name: 'Reembolso', emoji: '↩️', color: '#38bdf8' },
    { id: 'otro_ingreso', name: 'Otro ingreso', emoji: '✨', color: '#818cf8' },
  ];

  function createDefaultState() {
    return {
      settings: {
        currency: 'MXN',
        weekStart: 1, // 1 = Lunes, 0 = Domingo, 6 = Sábado
        theme: 'dark',
      },
      expenseCategories: structuredClone(DEFAULT_EXPENSE_CATEGORIES),
      incomeTypes: structuredClone(DEFAULT_INCOME_TYPES),
      transactions: [],
      goals: [],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      return {
        settings: { ...base.settings, ...(parsed.settings || {}) },
        expenseCategories:
          Array.isArray(parsed.expenseCategories) && parsed.expenseCategories.length
            ? parsed.expenseCategories
            : base.expenseCategories,
        incomeTypes:
          Array.isArray(parsed.incomeTypes) && parsed.incomeTypes.length
            ? parsed.incomeTypes
            : base.incomeTypes,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      };
    } catch {
      return createDefaultState();
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid(prefix = 'id') {
    if (crypto && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getWeekBounds(offsetWeeks = 0, weekStart = 1) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentDay = today.getDay(); // 0..6
    const diffToStart = (currentDay - weekStart + 7) % 7;

    const start = new Date(today);
    start.setDate(today.getDate() - diffToStart + offsetWeeks * 7);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      start,
      end,
      startISO: toISODate(start),
      endISO: toISODate(end),
    };
  }

  function formatWeekLabel(offsetWeeks) {
    if (offsetWeeks === 0) return 'Esta semana';
    if (offsetWeeks === -1) return 'Semana pasada';
    if (offsetWeeks === 1) return 'Próxima semana';
    if (offsetWeeks < 0) return `Hace ${Math.abs(offsetWeeks)} semanas`;
    return `En ${offsetWeeks} semanas`;
  }

  function formatDateRange(start, end) {
    const fmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });
    return `${fmt.format(start)} – ${fmt.format(end)}`;
  }

  function formatShortDate(iso) {
    const date = parseISODate(iso);
    return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' }).format(date);
  }

  function formatMoney(amount, currencyCode = 'MXN') {
    const cfg = CURRENCY_CONFIG[currencyCode] || CURRENCY_CONFIG.MXN;
    const abs = Math.abs(Number(amount) || 0);
    const formatted = abs.toLocaleString(cfg.locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const sign = amount < 0 ? '-' : '';
    return `${sign}${cfg.symbol}${formatted}`;
  }

  function computeWalletBalances(transactions) {
    let cash = 0;
    let card = 0;

    for (const tx of transactions) {
      const amount = Number(tx.amount) || 0;
      const delta = tx.type === 'income' ? amount : -amount;
      if (tx.method === 'tarjeta') {
        card += delta;
      } else {
        cash += delta;
      }
    }

    return {
      cash,
      card,
      total: cash + card,
    };
  }

  function computePeriodStats(transactions, startISO, endISO) {
    const inPeriod = transactions.filter((t) => t.date >= startISO && t.date <= endISO);

    const summary = {
      incomeTotal: 0,
      incomeCash: 0,
      incomeCard: 0,
      expenseTotal: 0,
      expenseCash: 0,
      expenseCard: 0,
      savingTotal: 0,
      byCategory: {},
      items: inPeriod,
    };

    for (const tx of inPeriod) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        summary.incomeTotal += amt;
        if (tx.method === 'tarjeta') summary.incomeCard += amt;
        else summary.incomeCash += amt;
      } else if (tx.type === 'expense') {
        summary.expenseTotal += amt;
        if (tx.method === 'tarjeta') summary.expenseCard += amt;
        else summary.expenseCash += amt;
        summary.byCategory[tx.categoryId] = (summary.byCategory[tx.categoryId] || 0) + amt;
      } else if (tx.type === 'saving') {
        summary.savingTotal += amt;
      }
    }

    return summary;
  }

  function createDemoData(state) {
    const today = new Date();
    const dayISO = (delta) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + delta);
      return toISODate(d);
    };

    const transactions = [
      {
        id: uid('tx'),
        type: 'income',
        amount: 3800,
        method: 'tarjeta',
        categoryId: 'sueldo',
        concept: 'Pago semanal de nómina',
        date: dayISO(-2),
        createdAt: Date.now() - 500000,
      },
      {
        id: uid('tx'),
        type: 'income',
        amount: 950,
        method: 'efectivo',
        categoryId: 'ventas',
        concept: 'Venta de accesorios',
        date: dayISO(-1),
        createdAt: Date.now() - 400000,
      },
      {
        id: uid('tx'),
        type: 'expense',
        amount: 420,
        method: 'tarjeta',
        categoryId: 'comida',
        concept: 'Despensa semanal',
        date: dayISO(-1),
        createdAt: Date.now() - 300000,
      },
      {
        id: uid('tx'),
        type: 'expense',
        amount: 145,
        method: 'efectivo',
        categoryId: 'comida',
        concept: 'Comida corrida y café',
        date: dayISO(0),
        createdAt: Date.now() - 200000,
      },
      {
        id: uid('tx'),
        type: 'expense',
        amount: 110,
        method: 'efectivo',
        categoryId: 'transporte',
        concept: 'Pasajes y Uber',
        date: dayISO(0),
        createdAt: Date.now() - 100000,
      },
      {
        id: uid('tx'),
        type: 'expense',
        amount: 299,
        method: 'tarjeta',
        categoryId: 'servicios',
        concept: 'Recarga celular e internet',
        date: dayISO(-2),
        createdAt: Date.now() - 80000,
      },
    ];

    const goals = [
      {
        id: uid('goal'),
        name: 'Fondo de emergencia',
        target: 10000,
        current: 3200,
        emoji: '🛡️',
        deadline: '',
      },
      {
        id: uid('goal'),
        name: 'Viaje de fin de año',
        target: 6000,
        current: 1500,
        emoji: '✈️',
        deadline: '2026-12-20',
      },
    ];

    return {
      ...state,
      transactions,
      goals,
    };
  }

  function exportToJSON(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `miconta-respaldo-${toISODate(new Date())}.json`);
  }

  function exportToCSV(state) {
    const catMap = new Map([
      ...state.expenseCategories.map((c) => [c.id, c.name]),
      ...state.incomeTypes.map((c) => [c.id, c.name]),
    ]);

    const rows = [['Fecha', 'Tipo', 'Concepto', 'Categoría / Tipo ingreso', 'Método', 'Monto']];
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));

    for (const tx of sorted) {
      const typeLabel = tx.type === 'income' ? 'Ingreso' : tx.type === 'saving' ? 'Ahorro' : 'Gasto';
      const catName = tx.type === 'saving' ? 'Meta de ahorro' : catMap.get(tx.categoryId) || tx.categoryId;
      const methodLabel = tx.method === 'tarjeta' ? 'Tarjeta' : 'Efectivo';
      rows.push([
        tx.date,
        typeLabel,
        `"${String(tx.concept || '').replace(/"/g, '""')}"`,
        `"${String(catName).replace(/"/g, '""')}"`,
        methodLabel,
        Number(tx.amount).toFixed(2),
      ]);
    }

    const csvContent = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `miconta-movimientos-${toISODate(new Date())}.csv`);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  window.MiContaStorage = {
    CURRENCY_CONFIG,
    createDefaultState,
    loadState,
    saveState,
    uid,
    toISODate,
    getWeekBounds,
    formatWeekLabel,
    formatDateRange,
    formatShortDate,
    formatMoney,
    computeWalletBalances,
    computePeriodStats,
    createDemoData,
    exportToJSON,
    exportToCSV,
  };
})();
