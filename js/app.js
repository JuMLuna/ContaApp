(() => {
  const S = window.MiContaStorage;
  const C = window.MiContaCharts;

  let state = S.loadState();
  let activeTab = 'home';
  let weekOffset = 0;

  // Filters state for Movements tab
  const filters = {
    search: '',
    type: 'all',
    method: 'all',
    period: 'week',
    categoryId: 'all',
  };

  // Modal form local states
  let txFormType = 'expense';
  let txFormMethod = 'efectivo';
  let txFormCategoryId = '';
  let goalSelectedEmoji = '🎯';
  let contribMethod = 'efectivo';
  let tagSelectedEmoji = '🏷️';
  let deferredInstallPrompt = null;

  const GOAL_EMOJIS = ['🎯', '🛡️', '✈️', '📱', '🚗', '🏠', '🎓', '💍', '💻', '🏥'];
  const TAG_EMOJIS = ['🏷️', '🐶', '🏋️', '☕', '🎮', '🎵', '⚡', '🎁', '📈', '🛠️'];
  const TAG_COLORS = ['#1078b9', '#38bdf8', '#fb7185', '#fbbf24', '#a78bfa', '#fb923c', '#22d3ee', '#f472b6'];

  // DOM Shortcuts
  const $ = (id) => document.getElementById(id);

  function init() {
    applyTheme(state.settings.theme);
    bindNavigation();
    bindHomeControls();
    bindMovementsFilters();
    bindTransactionSheet();
    bindGoalSheets();
    bindSettingsControls();
    bindSheetClosers();
    setupPWA();
    renderAll();
  }

  function persistAndRender(toastMsg) {
    S.saveState(state);
    renderAll();
    if (toastMsg) showToast(toastMsg);
  }

  // ---------------- THEME & NAVIGATION ----------------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = $('metaThemeColor');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f1f5f9' : '#0b1120');
    $('iconSun').hidden = theme === 'light';
    $('iconMoon').hidden = theme !== 'light';
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${tab}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    const titles = {
      home: ['MiConta', 'Resumen financiero'],
      movements: ['Movimientos', 'Ingresos, gastos y ahorros'],
      goals: ['Metas de ahorro', 'Construye tus objetivos'],
      settings: ['Ajustes', 'Categorías, moneda y respaldo'],
    };
    const [title, sub] = titles[tab] || titles.home;
    $('headerTitle').textContent = title;
    $('headerSubtitle').textContent = sub;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindNavigation() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('btnToggleTheme').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme(state.settings.theme);
      S.saveState(state);
    });

    $('btnSeeAllGoals').addEventListener('click', () => switchTab('goals'));
    $('btnSeeAllMovements').addEventListener('click', () => switchTab('movements'));
    $('btnMainFab').addEventListener('click', () => openTransactionSheet('expense'));
  }

  // ---------------- HOME ----------------
  function bindHomeControls() {
    $('btnPrevWeek').addEventListener('click', () => {
      weekOffset -= 1;
      renderAll();
    });
    $('btnNextWeek').addEventListener('click', () => {
      weekOffset += 1;
      renderAll();
    });
    $('btnQuickIncome').addEventListener('click', () => openTransactionSheet('income'));
    $('btnQuickExpense').addEventListener('click', () => openTransactionSheet('expense'));
  }

  function renderHome() {
    const cur = state.settings.currency;
    const balances = S.computeWalletBalances(state.transactions);

    $('totalBalanceAmount').textContent = S.formatMoney(balances.total, cur);
    $('cashBalanceAmount').textContent = S.formatMoney(balances.cash, cur);
    $('cardBalanceAmount').textContent = S.formatMoney(balances.card, cur);

    const badge = $('balanceStatusBadge');
    if (balances.total < 0) {
      badge.textContent = 'Saldo negativo';
      badge.classList.add('negative');
    } else if (balances.total === 0) {
      badge.textContent = 'Sin movimientos';
      badge.classList.remove('negative');
    } else {
      badge.textContent = 'Disponible';
      badge.classList.remove('negative');
    }

    const bounds = S.getWeekBounds(weekOffset, Number(state.settings.weekStart));
    $('weekBadgeLabel').textContent = S.formatWeekLabel(weekOffset);
    $('weekRangeLabel').textContent = S.formatDateRange(bounds.start, bounds.end);

    const stats = S.computePeriodStats(state.transactions, bounds.startISO, bounds.endISO);

    $('weekIncomeAmount').textContent = S.formatMoney(stats.incomeTotal, cur);
    $('weekIncomeBreakdown').textContent = `💵 ${S.formatMoney(stats.incomeCash, cur)} · 💳 ${S.formatMoney(stats.incomeCard, cur)}`;

    $('weekExpenseAmount').textContent = S.formatMoney(stats.expenseTotal, cur);
    $('weekExpenseBreakdown').textContent = `💵 ${S.formatMoney(stats.expenseCash, cur)} · 💳 ${S.formatMoney(stats.expenseCard, cur)}`;

    const net = stats.incomeTotal - stats.expenseTotal;
    $('weekNetSummary').textContent = `Saldo neto semanal: ${net >= 0 ? '+' : ''}${S.formatMoney(net, cur)}`;

    let ratioPct = 0;
    if (stats.incomeTotal > 0) {
      ratioPct = Math.round((stats.expenseTotal / stats.incomeTotal) * 100);
    } else if (stats.expenseTotal > 0) {
      ratioPct = 100;
    }

    $('weekSpendRatio').textContent =
      stats.incomeTotal > 0 ? `${ratioPct}% gastado` : stats.expenseTotal > 0 ? 'Sin ingresos aún' : '0% gastado';

    const bar = $('weekSpendProgressBar');
    bar.style.width = `${Math.min(100, ratioPct)}%`;
    bar.classList.remove('warn', 'over');
    if (ratioPct >= 100 && stats.expenseTotal > 0) bar.classList.add('over');
    else if (ratioPct >= 75) bar.classList.add('warn');

    const expenseCount = stats.items.filter((i) => i.type === 'expense').length;
    $('weekCategoryCount').textContent = `${expenseCount} ${expenseCount === 1 ? 'gasto' : 'gastos'}`;

    C.renderCategoryDonut($('categoryChartContainer'), stats.byCategory, state.expenseCategories, cur);

    renderHomeGoalsPreview();
    renderHomeRecentMovements();
  }

  function renderHomeGoalsPreview() {
    const container = $('homeGoalsPreview');
    if (!state.goals.length) {
      container.innerHTML = `<div class="empty-state">Aún no tienes metas de ahorro. Toca <strong>Metas</strong> para crear una.</div>`;
      return;
    }
    container.innerHTML = state.goals
      .slice(0, 2)
      .map((goal) => buildGoalCardHTML(goal, true))
      .join('');
    attachGoalCardEvents(container);
  }

  function renderHomeRecentMovements() {
    const container = $('homeRecentList');
    const sorted = [...state.transactions].sort(sortTxDesc).slice(0, 5);
    if (!sorted.length) {
      container.innerHTML = `<div class="empty-state">Presiona <strong>+</strong> para registrar tu primer ingreso o gasto.</div>`;
      return;
    }
    container.innerHTML = sorted.map(buildTxItemHTML).join('');
    attachTxItemEvents(container);
  }

  // ---------------- MOVEMENTS ----------------
  function bindMovementsFilters() {
    $('txSearchInput').addEventListener('input', (e) => {
      filters.search = e.target.value.trim().toLowerCase();
      renderMovements();
    });

    $('txTypeFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      filters.type = btn.dataset.filterType;
      document.querySelectorAll('#txTypeFilters .filter-chip').forEach((chip) => {
        chip.classList.toggle('active', chip === btn);
      });
      renderCategoryFilterOptions();
      renderMovements();
    });

    $('txFilterMethod').addEventListener('change', (e) => {
      filters.method = e.target.value;
      renderMovements();
    });

    $('txFilterPeriod').addEventListener('change', (e) => {
      filters.period = e.target.value;
      renderMovements();
    });

    $('txFilterCategory').addEventListener('change', (e) => {
      filters.categoryId = e.target.value;
      renderMovements();
    });
  }

  function renderCategoryFilterOptions() {
    const select = $('txFilterCategory');
    const prev = filters.categoryId;
    let opts = `<option value="all">Todas las categorías / tipos</option>`;

    if (filters.type === 'all' || filters.type === 'expense') {
      opts += `<optgroup label="Categorías de gasto">`;
      for (const cat of state.expenseCategories) {
        opts += `<option value="exp:${cat.id}">${cat.emoji} ${C.escapeHtml(cat.name)}</option>`;
      }
      opts += `</optgroup>`;
    }

    if (filters.type === 'all' || filters.type === 'income') {
      opts += `<optgroup label="Tipos de ingreso">`;
      for (const inc of state.incomeTypes) {
        opts += `<option value="inc:${inc.id}">${inc.emoji} ${C.escapeHtml(inc.name)}</option>`;
      }
      opts += `</optgroup>`;
    }

    select.innerHTML = opts;
    if ([...select.options].some((o) => o.value === prev)) {
      select.value = prev;
    } else {
      filters.categoryId = 'all';
      select.value = 'all';
    }
  }

  function renderMovements() {
    const bounds = S.getWeekBounds(weekOffset, Number(state.settings.weekStart));
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const list = state.transactions
      .filter((tx) => {
        if (filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.method !== 'all' && tx.method !== filters.method) return false;
        if (filters.period === 'week' && (tx.date < bounds.startISO || tx.date > bounds.endISO)) return false;
        if (filters.period === 'month' && !tx.date.startsWith(monthPrefix)) return false;

        if (filters.categoryId !== 'all') {
          const [kind, id] = filters.categoryId.split(':');
          if (kind === 'exp' && (tx.type !== 'expense' || tx.categoryId !== id)) return false;
          if (kind === 'inc' && (tx.type !== 'income' || tx.categoryId !== id)) return false;
        }

        if (filters.search) {
          const catObj = resolveTxCategory(tx);
          const hay = `${tx.concept} ${catObj.name} ${tx.method}`.toLowerCase();
          if (!hay.includes(filters.search)) return false;
        }

        return true;
      })
      .sort(sortTxDesc);

    const net = list.reduce((acc, tx) => {
      const amt = Number(tx.amount) || 0;
      return tx.type === 'income' ? acc + amt : acc - amt;
    }, 0);

    $('movementsSummaryStrip').innerHTML = `
      <span>${list.length} ${list.length === 1 ? 'movimiento' : 'movimientos'}</span>
      <strong>Neto: ${net >= 0 ? '+' : ''}${S.formatMoney(net, state.settings.currency)}</strong>
    `;

    const container = $('fullTxList');
    if (!list.length) {
      container.innerHTML = `<div class="empty-state">No hay movimientos que coincidan con tus filtros.</div>`;
      return;
    }
    container.innerHTML = list.map(buildTxItemHTML).join('');
    attachTxItemEvents(container);
  }

  function resolveTxCategory(tx) {
    if (tx.type === 'saving') {
      return { name: 'Meta de ahorro', emoji: '🎯', color: '#38bdf8' };
    }
    const source = tx.type === 'income' ? state.incomeTypes : state.expenseCategories;
    return (
      source.find((c) => c.id === tx.categoryId) || {
        name: tx.type === 'income' ? 'Ingreso' : 'Gasto',
        emoji: tx.type === 'income' ? '💵' : '📦',
        color: '#94a3b8',
      }
    );
  }

  function buildTxItemHTML(tx) {
    const cat = resolveTxCategory(tx);
    const cur = state.settings.currency;
    const sign = tx.type === 'income' ? '+' : '-';
    const methodLabel = tx.method === 'tarjeta' ? '💳 Tarjeta' : '💵 Efectivo';
    const conceptText = tx.concept ? C.escapeHtml(tx.concept) : C.escapeHtml(cat.name);

    return `
      <div class="tx-item" data-tx-id="${tx.id}" role="button" tabindex="0">
        <div class="tx-icon-box">${cat.emoji}</div>
        <div class="tx-body">
          <div class="tx-concept">${conceptText}</div>
          <div class="tx-meta">
            <span>${C.escapeHtml(cat.name)}</span>
            <span>·</span>
            <span>${S.formatShortDate(tx.date)}</span>
            <span class="method-pill">${methodLabel}</span>
          </div>
        </div>
        <div class="tx-amount ${tx.type}">${sign}${S.formatMoney(tx.amount, cur)}</div>
      </div>
    `;
  }

  function attachTxItemEvents(container) {
    container.querySelectorAll('.tx-item').forEach((el) => {
      el.addEventListener('click', () => {
        const tx = state.transactions.find((t) => t.id === el.dataset.txId);
        if (!tx) return;
        if (tx.type === 'saving') {
          if (confirm(`¿Eliminar este abono a meta (${S.formatMoney(tx.amount, state.settings.currency)}) del historial?`)) {
            if (tx.goalId) {
              const goal = state.goals.find((g) => g.id === tx.goalId);
              if (goal) goal.current = Math.max(0, Number(goal.current) - Number(tx.amount));
            }
            state.transactions = state.transactions.filter((t) => t.id !== tx.id);
            persistAndRender('Abono eliminado');
          }
          return;
        }
        openTransactionSheet(tx.type, tx);
      });
    });
  }

  // ---------------- TRANSACTION SHEET ----------------
  function bindTransactionSheet() {
    $('txTypeSegment').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      setTxFormType(btn.dataset.txType);
    });

    document.querySelectorAll('#txForm .method-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        txFormMethod = btn.dataset.method;
        document.querySelectorAll('#txForm .method-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    $('btnDeleteTx').addEventListener('click', () => {
      const editId = $('txEditId').value;
      if (!editId) return;
      if (!confirm('¿Eliminar este movimiento?')) return;
      state.transactions = state.transactions.filter((t) => t.id !== editId);
      closeSheet('txSheetBackdrop');
      persistAndRender('Movimiento eliminado');
    });

    $('txForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseFloat($('txAmount').value);
      if (!amount || amount <= 0) {
        showToast('Ingresa un monto válido mayor a 0');
        return;
      }
      const concept = $('txConcept').value.trim();
      if (!concept) {
        showToast('Escribe un concepto');
        return;
      }
      const date = $('txDate').value || S.toISODate(new Date());
      const editId = $('txEditId').value;

      if (editId) {
        const idx = state.transactions.findIndex((t) => t.id === editId);
        if (idx !== -1) {
          state.transactions[idx] = {
            ...state.transactions[idx],
            type: txFormType,
            amount,
            method: txFormMethod,
            categoryId: txFormCategoryId,
            concept,
            date,
          };
        }
        closeSheet('txSheetBackdrop');
        persistAndRender('Movimiento actualizado');
      } else {
        state.transactions.push({
          id: S.uid('tx'),
          type: txFormType,
          amount,
          method: txFormMethod,
          categoryId: txFormCategoryId,
          concept,
          date,
          createdAt: Date.now(),
        });
        closeSheet('txSheetBackdrop');
        persistAndRender(txFormType === 'income' ? 'Ingreso guardado' : 'Gasto guardado');
      }
    });
  }

  function openTransactionSheet(defaultType = 'expense', txToEdit = null) {
    const cfg = S.CURRENCY_CONFIG[state.settings.currency] || S.CURRENCY_CONFIG.MXN;
    $('txCurrencyPrefix').textContent = cfg.symbol;

    if (txToEdit) {
      $('txSheetTitle').textContent = 'Editar movimiento';
      $('txEditId').value = txToEdit.id;
      $('txAmount').value = txToEdit.amount;
      $('txConcept').value = txToEdit.concept || '';
      $('txDate').value = txToEdit.date;
      $('btnDeleteTx').hidden = false;
      txFormMethod = txToEdit.method || 'efectivo';
      setTxFormType(txToEdit.type, txToEdit.categoryId);
    } else {
      $('txSheetTitle').textContent = 'Registrar movimiento';
      $('txEditId').value = '';
      $('txAmount').value = '';
      $('txConcept').value = '';
      $('txDate').value = S.toISODate(new Date());
      $('btnDeleteTx').hidden = true;
      txFormMethod = 'efectivo';
      setTxFormType(defaultType);
    }

    document.querySelectorAll('#txForm .method-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.method === txFormMethod);
    });

    openSheet('txSheetBackdrop');
    setTimeout(() => $('txAmount').focus(), 180);
  }

  function setTxFormType(type, preferredCatId = null) {
    txFormType = type;
    document.querySelectorAll('#txTypeSegment .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.txType === type);
    });

    const isIncome = type === 'income';
    $('txConceptLabel').textContent = isIncome ? 'Concepto o nota del ingreso' : 'Concepto del gasto';
    $('txConcept').placeholder = isIncome
      ? 'Ej. Nómina semana 4, Venta cliente...'
      : 'Ej. Tacos, Uber, Despensa...';
    $('txCategoryLabel').textContent = isIncome ? 'Tipo de ingreso' : 'Categoría del gasto';

    const items = isIncome ? state.incomeTypes : state.expenseCategories;
    txFormCategoryId =
      preferredCatId && items.some((i) => i.id === preferredCatId) ? preferredCatId : items[0]?.id || '';

    renderTxCategoryPicker(items);
    renderRecentConcepts(type);
  }

  function renderTxCategoryPicker(items) {
    const container = $('txCategoryPicker');
    container.innerHTML = items
      .map(
        (item) => `
      <button type="button" class="cat-pick-btn ${item.id === txFormCategoryId ? 'active' : ''}" data-cat-id="${item.id}">
        <span class="cat-emoji">${item.emoji}</span>
        <span>${C.escapeHtml(item.name)}</span>
      </button>
    `
      )
      .join('');

    container.querySelectorAll('.cat-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        txFormCategoryId = btn.dataset.catId;
        container.querySelectorAll('.cat-pick-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  }

  function renderRecentConcepts(type) {
    const row = $('recentConceptsRow');
    const seen = new Set();
    const concepts = [];
    const sorted = [...state.transactions].filter((t) => t.type === type && t.concept).sort(sortTxDesc);
    for (const tx of sorted) {
      const key = tx.concept.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        concepts.push(tx.concept);
        if (concepts.length >= 4) break;
      }
    }

    if (!concepts.length) {
      row.innerHTML = '';
      return;
    }

    row.innerHTML = concepts
      .map((c) => `<button type="button" class="concept-suggestion">${C.escapeHtml(c)}</button>`)
      .join('');

    row.querySelectorAll('.concept-suggestion').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('txConcept').value = btn.textContent;
      });
    });
  }

  // ---------------- GOALS ----------------
  function bindGoalSheets() {
    $('btnOpenNewGoal').addEventListener('click', () => openGoalSheet());

    $('btnDeleteGoal').addEventListener('click', () => {
      const id = $('goalEditId').value;
      if (!id) return;
      if (!confirm('¿Eliminar esta meta de ahorro?')) return;
      state.goals = state.goals.filter((g) => g.id !== id);
      closeSheet('goalSheetBackdrop');
      persistAndRender('Meta eliminada');
    });

    $('goalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('goalName').value.trim();
      const target = parseFloat($('goalTarget').value);
      const current = parseFloat($('goalCurrent').value) || 0;
      const deadline = $('goalDeadline').value || '';
      const editId = $('goalEditId').value;

      if (!name || !target || target <= 0) {
        showToast('Completa el nombre y el monto objetivo');
        return;
      }

      if (editId) {
        const idx = state.goals.findIndex((g) => g.id === editId);
        if (idx !== -1) {
          state.goals[idx] = {
            ...state.goals[idx],
            name,
            target,
            current,
            deadline,
            emoji: goalSelectedEmoji,
          };
        }
        closeSheet('goalSheetBackdrop');
        persistAndRender('Meta actualizada');
      } else {
        state.goals.push({
          id: S.uid('goal'),
          name,
          target,
          current,
          deadline,
          emoji: goalSelectedEmoji,
        });
        closeSheet('goalSheetBackdrop');
        persistAndRender('Meta de ahorro creada');
      }
    });

    document.querySelectorAll('#contributeMethodToggle .method-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        contribMethod = btn.dataset.contribMethod;
        document
          .querySelectorAll('#contributeMethodToggle .method-btn')
          .forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    $('contributeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const goalId = $('contributeGoalId').value;
      const amount = parseFloat($('contributeAmount').value);
      const deduct = $('contributeDeductBalance').checked;

      const goal = state.goals.find((g) => g.id === goalId);
      if (!goal || !amount || amount <= 0) {
        showToast('Ingresa un monto válido');
        return;
      }

      goal.current = Number(goal.current || 0) + amount;

      if (deduct) {
        state.transactions.push({
          id: S.uid('tx'),
          type: 'saving',
          amount,
          method: contribMethod,
          categoryId: 'ahorro',
          goalId: goal.id,
          concept: `Abono a ${goal.name}`,
          date: S.toISODate(new Date()),
          createdAt: Date.now(),
        });
      }

      const completed = goal.current >= goal.target;
      closeSheet('contributeSheetBackdrop');
      persistAndRender(completed ? `¡Meta "${goal.name}" completada!` : 'Abono registrado en tu meta');
    });
  }

  function renderGoals() {
    const cur = state.settings.currency;
    const totalSaved = state.goals.reduce((acc, g) => acc + (Number(g.current) || 0), 0);
    $('totalSavedInGoals').textContent = S.formatMoney(totalSaved, cur);

    const container = $('goalsFullList');
    if (!state.goals.length) {
      container.innerHTML = `<div class="empty-state">Todavía no has creado metas de ahorro. Presiona <strong>+ Nueva meta</strong> para empezar.</div>`;
      return;
    }

    container.innerHTML = state.goals.map((g) => buildGoalCardHTML(g, false)).join('');
    attachGoalCardEvents(container);
  }

  function buildGoalCardHTML(goal, compact) {
    const cur = state.settings.currency;
    const target = Math.max(1, Number(goal.target) || 1);
    const current = Math.max(0, Number(goal.current) || 0);
    const pct = Math.min(100, Math.round((current / target) * 100));
    const isDone = current >= target;
    const remaining = Math.max(0, target - current);

    return `
      <div class="goal-card ${compact ? 'compact' : ''}">
        <div class="goal-top">
          <div class="goal-title-wrap">
            <div class="goal-emoji">${goal.emoji || '🎯'}</div>
            <div>
              <div class="goal-name">${C.escapeHtml(goal.name)}</div>
              <div class="goal-deadline">${
                goal.deadline
                  ? `Meta: ${S.formatShortDate(goal.deadline)}`
                  : isDone
                  ? '¡Objetivo alcanzado!'
                  : `Faltan ${S.formatMoney(remaining, cur)}`
              }</div>
            </div>
          </div>
          <span class="goal-pct ${isDone ? 'done' : ''}">${pct}%</span>
        </div>
        <div class="goal-bar-track">
          <div class="goal-bar-fill ${isDone ? 'done' : ''}" style="width: ${pct}%"></div>
        </div>
        <div class="goal-bottom">
          <span>${S.formatMoney(current, cur)} / ${S.formatMoney(target, cur)}</span>
          <div class="goal-actions">
            <button type="button" class="goal-btn contrib" data-goal-contrib="${goal.id}">+ Abonar</button>
            ${
              compact
                ? ''
                : `<button type="button" class="goal-btn edit" data-goal-edit="${goal.id}">Editar</button>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function attachGoalCardEvents(container) {
    container.querySelectorAll('[data-goal-contrib]').forEach((btn) => {
      btn.addEventListener('click', () => openContributeSheet(btn.dataset.goalContrib));
    });
    container.querySelectorAll('[data-goal-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goal = state.goals.find((g) => g.id === btn.dataset.goalEdit);
        if (goal) openGoalSheet(goal);
      });
    });
  }

  function openGoalSheet(goal = null) {
    if (goal) {
      $('goalSheetTitle').textContent = 'Editar meta';
      $('goalEditId').value = goal.id;
      $('goalName').value = goal.name;
      $('goalTarget').value = goal.target;
      $('goalCurrent').value = goal.current;
      $('goalDeadline').value = goal.deadline || '';
      $('btnDeleteGoal').hidden = false;
      goalSelectedEmoji = goal.emoji || '🎯';
    } else {
      $('goalSheetTitle').textContent = 'Nueva meta de ahorro';
      $('goalEditId').value = '';
      $('goalName').value = '';
      $('goalTarget').value = '';
      $('goalCurrent').value = '0';
      $('goalDeadline').value = '';
      $('btnDeleteGoal').hidden = true;
      goalSelectedEmoji = '🎯';
    }
    renderEmojiPicker('goalEmojiPicker', GOAL_EMOJIS, goalSelectedEmoji, (em) => {
      goalSelectedEmoji = em;
    });
    openSheet('goalSheetBackdrop');
  }

  function openContributeSheet(goalId) {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    const cur = state.settings.currency;
    const cfg = S.CURRENCY_CONFIG[cur] || S.CURRENCY_CONFIG.MXN;

    $('contributeCurrencyPrefix').textContent = cfg.symbol;
    $('contributeGoalId').value = goal.id;
    $('contributeAmount').value = '';
    $('contributeGoalInfo').textContent = `${goal.emoji || '🎯'} ${goal.name} · Llevas ${S.formatMoney(
      goal.current,
      cur
    )} de ${S.formatMoney(goal.target, cur)}`;

    contribMethod = 'efectivo';
    document.querySelectorAll('#contributeMethodToggle .method-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.contribMethod === 'efectivo');
    });

    openSheet('contributeSheetBackdrop');
    setTimeout(() => $('contributeAmount').focus(), 180);
  }

  // ---------------- SETTINGS & TAGS ----------------
  function bindSettingsControls() {
    $('settingCurrency').addEventListener('change', (e) => {
      state.settings.currency = e.target.value;
      persistAndRender(`Moneda cambiada a ${e.target.value}`);
    });

    $('settingWeekStart').addEventListener('change', (e) => {
      state.settings.weekStart = Number(e.target.value);
      persistAndRender('Inicio de semana actualizado');
    });

    $('btnAddExpenseCat').addEventListener('click', () => openTagSheet('expense'));
    $('btnAddIncomeType').addEventListener('click', () => openTagSheet('income'));

    $('tagForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const kind = $('tagKind').value;
      const name = $('tagName').value.trim();
      if (!name) return;

      const list = kind === 'income' ? state.incomeTypes : state.expenseCategories;
      const color = TAG_COLORS[list.length % TAG_COLORS.length];
      list.push({
        id: S.uid(kind === 'income' ? 'inc' : 'cat'),
        name,
        emoji: tagSelectedEmoji,
        color,
      });

      closeSheet('tagSheetBackdrop');
      persistAndRender(kind === 'income' ? 'Tipo de ingreso agregado' : 'Categoría agregada');
    });

    $('btnExportJson').addEventListener('click', () => {
      S.exportToJSON(state);
      showToast('Respaldo JSON descargado');
    });

    $('btnExportCsv').addEventListener('click', () => {
      S.exportToCSV(state);
      showToast('Archivo CSV descargado');
    });

    $('inputImportJson').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = JSON.parse(text);
        if (!imported || !Array.isArray(imported.transactions)) {
          throw new Error('Formato inválido');
        }
        const base = S.createDefaultState();
        state = {
          settings: { ...base.settings, ...(imported.settings || {}) },
          expenseCategories: imported.expenseCategories || base.expenseCategories,
          incomeTypes: imported.incomeTypes || base.incomeTypes,
          transactions: imported.transactions || [],
          goals: imported.goals || [],
        };
        applyTheme(state.settings.theme);
        persistAndRender('Respaldo restaurado correctamente');
      } catch {
        showToast('No se pudo leer el archivo JSON');
      } finally {
        e.target.value = '';
      }
    });

    $('btnLoadDemoData').addEventListener('click', () => {
      if (state.transactions.length && !confirm('¿Reemplazar tus datos actuales con datos de ejemplo?')) return;
      state = S.createDemoData(S.createDefaultState());
      applyTheme(state.settings.theme);
      persistAndRender('Datos de ejemplo cargados');
      switchTab('home');
    });

    $('btnResetAllData').addEventListener('click', () => {
      if (!confirm('¿Seguro que quieres borrar todos tus movimientos y metas? Esta acción no se puede deshacer.')) {
        return;
      }
      state = S.createDefaultState();
      applyTheme(state.settings.theme);
      persistAndRender('Todos los datos fueron borrados');
    });
  }

  function openTagSheet(kind) {
    $('tagKind').value = kind;
    $('tagSheetTitle').textContent = kind === 'income' ? 'Nuevo tipo de ingreso' : 'Nueva categoría de gasto';
    $('tagName').value = '';
    tagSelectedEmoji = TAG_EMOJIS[0];
    renderEmojiPicker('tagEmojiPicker', TAG_EMOJIS, tagSelectedEmoji, (em) => {
      tagSelectedEmoji = em;
    });
    openSheet('tagSheetBackdrop');
  }

  function renderSettings() {
    $('settingCurrency').value = state.settings.currency;
    $('settingWeekStart').value = String(state.settings.weekStart);

    renderCatalogChips('expenseCategoriesChips', state.expenseCategories, 'expense');
    renderCatalogChips('incomeTypesChips', state.incomeTypes, 'income');
  }

  function renderCatalogChips(containerId, items, kind) {
    const container = $(containerId);
    container.innerHTML = items
      .map(
        (item) => `
      <span class="tag-chip">
        <span>${item.emoji} ${C.escapeHtml(item.name)}</span>
        ${
          items.length > 1
            ? `<button type="button" class="tag-remove" data-remove-kind="${kind}" data-remove-id="${item.id}" aria-label="Quitar ${C.escapeHtml(item.name)}">✕</button>`
            : ''
        }
      </span>
    `
      )
      .join('');

    container.querySelectorAll('.tag-remove').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.removeId;
        if (btn.dataset.removeKind === 'income') {
          state.incomeTypes = state.incomeTypes.filter((x) => x.id !== id);
        } else {
          state.expenseCategories = state.expenseCategories.filter((x) => x.id !== id);
        }
        persistAndRender('Elemento eliminado');
      });
    });
  }

  // ---------------- SHARED UI HELPERS ----------------
  function renderEmojiPicker(containerId, emojis, selected, onSelect) {
    const container = $(containerId);
    container.innerHTML = emojis
      .map(
        (em) =>
          `<button type="button" class="emoji-opt-btn ${em === selected ? 'active' : ''}" data-emoji="${em}">${em}</button>`
      )
      .join('');

    container.querySelectorAll('.emoji-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelect(btn.dataset.emoji);
        container.querySelectorAll('.emoji-opt-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  }

  function bindSheetClosers() {
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => closeSheet(btn.dataset.closeSheet));
    });
    document.querySelectorAll('.sheet-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeSheet(backdrop.id);
      });
    });
  }

  function openSheet(id) {
    $(id).hidden = false;
  }

  function closeSheet(id) {
    $(id).hidden = true;
  }

  function sortTxDesc(a, b) {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.createdAt || 0) - (a.createdAt || 0);
  }

  let toastTimer = null;
  function showToast(message) {
    const el = $('appToast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  function renderAll() {
    renderHome();
    renderCategoryFilterOptions();
    renderMovements();
    renderGoals();
    renderSettings();
  }

  // ---------------- PWA ----------------
  function setupPWA() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btnInstallApp').hidden = false;
    });

    $('btnInstallApp').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $('btnInstallApp').hidden = true;
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
