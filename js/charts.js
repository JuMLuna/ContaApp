(() => {
  function renderCategoryDonut(container, byCategory, categories, currency) {
    const entries = Object.entries(byCategory)
      .map(([catId, amount]) => {
        const cat = categories.find((c) => c.id === catId) || {
          id: catId,
          name: 'Otros',
          emoji: '📦',
          color: '#94a3b8',
        };
        return { ...cat, amount };
      })
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const total = entries.reduce((acc, item) => acc + item.amount, 0);

    if (!entries.length || total <= 0) {
      container.innerHTML = `<div class="empty-state">Aún no hay gastos registrados en esta semana.</div>`;
      return;
    }

    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const segments = entries
      .map((item) => {
        const pct = item.amount / total;
        const dash = pct * circumference;
        const segment = `<circle
          cx="66"
          cy="66"
          r="${radius}"
          fill="transparent"
          stroke="${item.color || '#38bdf8'}"
          stroke-width="18"
          stroke-dasharray="${dash} ${circumference - dash}"
          stroke-dashoffset="${-offset}"
          stroke-linecap="butt"
        />`;
        offset += dash;
        return segment;
      })
      .join('');

    const legendHTML = entries
      .slice(0, 5)
      .map((item) => {
        const pct = Math.round((item.amount / total) * 100);
        return `
          <div class="legend-item">
            <div class="legend-left">
              <span class="legend-dot" style="background:${item.color || '#38bdf8'}"></span>
              <span class="legend-name">${item.emoji} ${escapeHtml(item.name)} (${pct}%)</span>
            </div>
            <span class="legend-val">${window.MiContaStorage.formatMoney(item.amount, currency)}</span>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 132 132" width="132" height="132" style="transform: rotate(-90deg);">
            <circle cx="66" cy="66" r="${radius}" fill="transparent" stroke="rgba(148,163,184,0.14)" stroke-width="18" />
            ${segments}
          </svg>
          <div class="donut-center">
            <span>Total gasto</span>
            <strong>${window.MiContaStorage.formatMoney(total, currency)}</strong>
          </div>
        </div>
        <div class="chart-legend">${legendHTML}</div>
      </div>
    `;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.MiContaCharts = {
    renderCategoryDonut,
    escapeHtml,
  };
})();
