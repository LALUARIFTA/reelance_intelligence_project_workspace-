/* =========================================================================
   HEROES FREELANCE DASHBOARD — ZERO-ERROR STATE & INTERACTIVE ENGINE
   ========================================================================= */

const STORAGE_KEY = 'heroes_dashboard_state_v2';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.projects) || !Array.isArray(parsed.contacts)) {
      return getDefaultState();
    }
    return { ...getDefaultState(), ...parsed };
  } catch (e) {
    return getDefaultState();
  }
}

let state = loadState();
let activeConversationId = state.conversations[0] ? state.conversations[0].id : null;
let messageFilter = 'all';

// Table UI state (sorting, pagination, selection)
const tableUI = {
  home: { search: '', status: 'all', sortKey: 'title', sortDir: 'asc', page: 1, selected: new Set() },
  projects: { search: '', status: 'all', sortKey: 'title', sortDir: 'asc', page: 1, selected: new Set() },
  contacts: { search: '', level: 'all', sortKey: 'name', sortDir: 'asc', page: 1, selected: new Set() },
  transactions: { search: '', status: 'all', sortKey: 'date', sortDir: 'desc', page: 1, selected: new Set() }
};

// Safe Chart.js instance registry
const charts = {};
function destroyChart(key) {
  if (charts[key]) {
    try { charts[key].destroy(); } catch (e) {}
    delete charts[key];
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Ignore storage quota errors in sandboxed iframes
  }
}

/* =========================================================================
   UTILITIES: ESCAPING, FORMATTING, AVATAR FALLBACK, TOASTS
   ========================================================================= */
function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCurrency(val) {
  const num = Number(val) || 0;
  const sym = state.currency === 'EUR' ? '€' : state.currency === 'GBP' ? '£' : '$';
  return sym + num.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function handleAvatarError(imgEl, initials) {
  const safe = escapeHTML((initials || 'HR').slice(0, 2).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#E0E7FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600" font-size="26" fill="#4F46E5">${safe}</text></svg>`;
  imgEl.onerror = null;
  imgEl.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const styles = {
    success: 'bg-brand-900 text-white border-brand-800',
    info: 'bg-white text-slate-800 border-slate-200',
    error: 'bg-rose-600 text-white border-rose-700'
  };
  const iconName = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle-2';
  const toast = document.createElement('div');
  toast.className = `toast-item pointer-events-auto px-4 py-3 rounded-2xl border shadow-lg flex items-center gap-2.5 text-[13px] font-medium ${styles[type] || styles.success}`;
  toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i><span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);
  if (window.lucide) lucide.createIcons();
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.22s ease';
    setTimeout(() => toast.remove(), 240);
  }, 3000);
}

function animateCountUp(el, target, prefix = '', suffix = '') {
  if (!el) return;
  const startVal = 0;
  const duration = 520;
  const startTime = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    const current = Math.round(startVal + (target - startVal) * eased);
    el.textContent = `${prefix}${current.toLocaleString('en-US')}${suffix}`;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* =========================================================================
   NAVIGATION & DROPDOWN / MODAL / DRAWER MANAGEMENT
   ========================================================================= */
function navigateTo(view) {
  state.activeView = view;
  saveState();

  document.querySelectorAll('.spa-view').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(`view-${view}`);
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === view);
  });
  document.querySelectorAll('[data-mobile-nav]').forEach(btn => {
    const active = btn.dataset.mobileNav === view;
    btn.className = active
      ? 'w-full px-3.5 py-2.5 rounded-xl text-left text-[14px] font-semibold flex items-center gap-3 bg-brand-50 text-brand-700'
      : 'w-full px-3.5 py-2.5 rounded-xl text-left text-[14px] font-medium flex items-center gap-3 text-slate-600 hover:bg-slate-50';
  });

  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeAllDropdowns() {
  const ids = ['notif-dropdown', 'profile-dropdown', 'global-search-results'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

function openModal(title, bodyHTML) {
  const backdrop = document.getElementById('app-modal-backdrop');
  const titleEl = document.getElementById('app-modal-title');
  const bodyEl = document.getElementById('app-modal-body');
  if (!backdrop || !titleEl || !bodyEl) return;
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHTML;
  backdrop.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeModal() {
  const backdrop = document.getElementById('app-modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

function openDrawer(title, bodyHTML) {
  const backdrop = document.getElementById('detail-drawer-backdrop');
  const titleEl = document.getElementById('detail-drawer-title');
  const bodyEl = document.getElementById('detail-drawer-body');
  if (!backdrop || !titleEl || !bodyEl) return;
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHTML;
  backdrop.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeDrawer() {
  const backdrop = document.getElementById('detail-drawer-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

function openMobileDrawer() {
  const el = document.getElementById('mobile-drawer');
  if (el) el.classList.remove('hidden');
}
function closeMobileDrawer() {
  const el = document.getElementById('mobile-drawer');
  if (el) el.classList.add('hidden');
}

/* =========================================================================
   HOME VIEW: INCOME TRACKER LOLLIPOP CHART (1:1 CHART.JS CLONE)
   ========================================================================= */
function getSyncedIncomeValues() {
  const base = state.incomeSeries[state.incomePeriod] || state.incomeSeries.week;
  // Add live delta from Paid projects so CRUD immediately updates the chart!
  const values = base.values.slice();
  const paidBonus = state.projects
    .filter(p => p.status === 'Paid')
    .reduce((acc, p) => acc + (Number(p.total) || 0), 0);
  const baselinePaid = 3680; // initial sum of paid projects (1280+960+1440)
  const delta = paidBonus - baselinePaid;
  if (delta !== 0) {
    values[state.selectedDayIndex] = Math.max(200, values[state.selectedDayIndex] + delta);
  }
  return { ...base, values };
}

function renderIncomeTracker() {
  const canvas = document.getElementById('incomeTrackerChart');
  if (!canvas) return;
  destroyChart('incomeTracker');

  const dataObj = getSyncedIncomeValues();
  const activeIdx = Math.min(state.selectedDayIndex, dataObj.values.length - 1);
  const maxVal = Math.max(...dataObj.values, 1000) * 1.24;

  // Update KPI & caption
  const kpiEl = document.getElementById('income-growth-kpi');
  const capEl = document.getElementById('income-growth-caption');
  const paidRatioBoost = Math.round((state.projects.filter(p => p.status === 'Paid').length - 3) * 3);
  const displayGrowth = Math.max(1, dataObj.growthPct + paidRatioBoost);
  animateCountUp(kpiEl, displayGrowth, '+', '%');
  if (capEl) capEl.textContent = dataObj.caption;

  const clearBtn = document.getElementById('income-drill-clear');
  if (clearBtn) clearBtn.classList.toggle('hidden', state.incomeDayFilter === null);

  // Custom plugin: draws vertical lollipop stems, soft pill highlight on selected day, and dark value pill above dot
  const lollipopPlugin = {
    id: 'lollipopPlugin',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, scales: { x, y } } = chart;
      const meta = chart.getDatasetMeta(0);
      if (!meta || !meta.data || !meta.data.length) return;

      ctx.save();
      // 1. Soft vertical pill backdrop for active day
      const activePt = meta.data[activeIdx];
      if (activePt) {
        const pillW = 40;
        const pillTop = activePt.y - 12;
        const pillH = chartArea.bottom - pillTop + 6;
        const pillX = activePt.x - pillW / 2;
        const grad = ctx.createLinearGradient(0, pillTop, 0, chartArea.bottom);
        grad.addColorStop(0, 'rgba(79, 70, 229, 0.11)');
        grad.addColorStop(1, 'rgba(79, 70, 229, 0.02)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(pillX, pillTop, pillW, pillH, 20);
        ctx.fill();
      }

      // 2. Vertical stems from baseline to dot
      meta.data.forEach((pt, i) => {
        ctx.beginPath();
        ctx.moveTo(pt.x, chartArea.bottom - 2);
        ctx.lineTo(pt.x, pt.y + 6);
        ctx.lineWidth = i === activeIdx ? 2 : 1.5;
        ctx.strokeStyle = i === activeIdx ? '#A5B4FC' : '#CBD5E1';
        ctx.stroke();
      });
      ctx.restore();
    },
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(0);
      const activePt = meta.data[activeIdx];
      if (!activePt) return;

      const labelText = formatCurrency(dataObj.values[activeIdx]);
      ctx.save();
      ctx.font = '600 12px Inter, sans-serif';
      const textW = ctx.measureText(labelText).width;
      const boxW = textW + 20;
      const boxH = 26;
      const boxX = Math.max(4, Math.min(chart.width - boxW - 4, activePt.x - boxW / 2));
      const boxY = Math.max(4, activePt.y - boxH - 14);

      ctx.fillStyle = '#1E1B4B';
      ctx.shadowColor = 'rgba(30, 27, 75, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 13);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, boxX + boxW / 2, boxY + boxH / 2 + 0.5);
      ctx.restore();
    }
  };

  charts.incomeTracker = new Chart(canvas, {
    type: 'line',
    data: {
      labels: dataObj.fullLabels,
      datasets: [{
        label: 'Income',
        data: dataObj.values,
        showLine: false,
        pointRadius: dataObj.values.map((_, i) => i === activeIdx ? 5.5 : 4.5),
        pointHoverRadius: 7.5,
        pointBackgroundColor: dataObj.values.map((_, i) => i === activeIdx ? '#4F46E5' : '#6366F1'),
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 550, easing: 'easeOutQuart' },
      layout: { padding: { top: 38, bottom: 4, left: 12, right: 12 } },
      onClick: (_, elements) => {
        if (elements && elements.length > 0) {
          selectIncomeDay(elements[0].index);
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1E1B4B',
          titleColor: '#C7D2FE',
          bodyColor: '#FFFFFF',
          padding: 10,
          cornerRadius: 12,
          displayColors: false,
          callbacks: {
            label: ctx => `Revenue: ${formatCurrency(ctx.parsed.y)}`
          }
        }
      },
      scales: {
        x: { display: false },
        y: { display: false, min: 0, max: maxVal }
      }
    },
    plugins: [lollipopPlugin]
  });

  // Render interactive circular day pills beneath the chart
  const pillsEl = document.getElementById('income-day-pills');
  if (pillsEl) {
    pillsEl.innerHTML = dataObj.labels.map((lbl, idx) => `
      <div class="flex justify-center">
        <button type="button" onclick="selectIncomeDay(${idx})"
          title="${escapeHTML(dataObj.fullLabels[idx])}: ${formatCurrency(dataObj.values[idx])}"
          class="day-pill ${idx === activeIdx ? 'is-active' : ''}">
          ${escapeHTML(lbl)}
        </button>
      </div>
    `).join('');
  }
}

function selectIncomeDay(idx) {
  state.selectedDayIndex = idx;
  state.incomeDayFilter = idx;
  saveState();
  renderIncomeTracker();
  renderHomeTable();
  const dataObj = getSyncedIncomeValues();
  showToast(`Selected ${dataObj.fullLabels[idx]} (${formatCurrency(dataObj.values[idx])})`, 'info');
}

function clearIncomeDrillFilter() {
  state.incomeDayFilter = null;
  saveState();
  renderIncomeTracker();
  renderHomeTable();
}

/* =========================================================================
   HOME VIEW: PROPOSAL PROGRESS BARCODE TICK-BAR CHART (1:1 CHART.JS)
   ========================================================================= */
function renderProposalProgress() {
  const canvas = document.getElementById('proposalProgressChart');
  if (!canvas) return;
  destroyChart('proposalProgress');

  const base = state.proposalsByDate[state.proposalDate] || state.proposalsByDate.apr11;
  // Dynamically reflect live project count changes in Hires
  const extraHires = Math.max(0, state.projects.length - 6);
  const sent = base.sent + extraHires * 2;
  const interviews = base.interviews + extraHires;
  const hires = base.hires + extraHires;

  animateCountUp(document.getElementById('prop-sent-val'), sent);
  animateCountUp(document.getElementById('prop-int-val'), interviews);
  animateCountUp(document.getElementById('prop-hire-val'), hires);

  // 30 vertical thin tick bars divided into 3 visual segments matching screenshot
  const totalTicks = 30;
  const labels = [];
  const barData = [];
  const barColors = [];
  const segInfo = [];

  for (let i = 0; i < totalTicks; i++) {
    if (i < 10) {
      labels.push(`Proposals Sent`);
      barData.push(100);
      barColors.push('#D8DEE9');
      segInfo.push({ stage: 'Proposals sent', count: sent, pct: '100%' });
    } else if (i < 20) {
      labels.push(`Interviews`);
      barData.push(100);
      barColors.push('#F59E0B'); // Amber Gold accent matching screenshot's warm middle ticks
      segInfo.push({ stage: 'Interviews', count: interviews, pct: `${Math.round((interviews / sent) * 100)}% conversion` });
    } else {
      labels.push(`Hires`);
      barData.push(100);
      barColors.push('#1E1B4B'); // Deep Royal Indigo matching screenshot's dark right ticks
      segInfo.push({ stage: 'Hires', count: hires, pct: `${Math.round((hires / sent) * 100)}% hire rate` });
    }
  }

  charts.proposalProgress = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: barData,
        backgroundColor: barColors,
        hoverBackgroundColor: '#4F46E5',
        borderRadius: 4,
        barThickness: 3,
        maxBarThickness: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 480 },
      onClick: (_, elements) => {
        if (elements && elements.length > 0) {
          navigateTo('projects');
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1E1B4B',
          padding: 9,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            title: items => segInfo[items[0].dataIndex].stage,
            label: item => {
              const info = segInfo[item.dataIndex];
              return `${info.count} total (${info.pct})`;
            }
          }
        }
      },
      scales: {
        x: { display: false },
        y: { display: false, min: 0, max: 110 }
      }
    }
  });
}

/* =========================================================================
   HOME VIEW: YOUR RECENT PROJECTS (ACCORDION LIST) & LET'S CONNECT
   ========================================================================= */
function renderHomeRecentProjects() {
  const container = document.getElementById('home-recent-projects');
  if (!container) return;
  const topProjects = state.projects.slice(0, 3);

  if (!topProjects.length) {
    container.innerHTML = `<div class="py-8 text-center text-[13px] text-slate-500">No projects yet. Click + to add one.</div>`;
    return;
  }

  container.innerHTML = topProjects.map(p => {
    const isOpen = state.expandedProjectId === p.id;
    const badgeStyle = p.status === 'Paid'
      ? 'bg-brand-900 text-white hover:bg-brand-700'
      : p.status === 'In Review'
        ? 'bg-accent-100 text-accent-600 hover:bg-accent-200'
        : 'bg-slate-200/80 text-slate-600 hover:bg-slate-300';

    return `
      <div class="py-4 first:pt-1">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3.5 min-w-0">
            <button type="button" onclick="openProjectDetail('${escapeHTML(p.id)}')"
              class="w-11 h-11 rounded-2xl ${escapeHTML(p.iconBg)} flex items-center justify-center shrink-0 shadow-xs hover:scale-105 transition">
              <i data-lucide="${escapeHTML(p.iconName || 'layers')}" class="w-5 h-5"></i>
            </button>
            <div class="min-w-0">
              <div class="flex items-center flex-wrap gap-2">
                <button type="button" onclick="toggleProjectAccordion('${escapeHTML(p.id)}')"
                  class="text-[14.5px] font-medium text-slate-900 hover:text-brand-600 transition truncate">
                  ${escapeHTML(p.title)}
                </button>
                <button type="button" onclick="cycleProjectStatus('${escapeHTML(p.id)}')" title="Click to toggle status"
                  class="px-2.5 py-0.5 rounded-full text-[11px] font-medium transition cursor-pointer ${badgeStyle}">
                  ${escapeHTML(p.status)}
                </button>
              </div>
              <p class="text-[12.5px] text-slate-500 mt-0.5">${formatCurrency(p.rate)}/hour</p>
            </div>
          </div>

          <button type="button" onclick="toggleProjectAccordion('${escapeHTML(p.id)}')" aria-label="Toggle details"
            class="w-8 h-8 rounded-full bg-slate-200/70 hover:bg-brand-100 text-slate-600 hover:text-brand-700 flex items-center justify-center shrink-0 transition">
            <i data-lucide="${isOpen ? 'chevron-up' : 'chevron-down'}" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="accordion-body ${isOpen ? 'is-open' : ''}">
          <div class="accordion-inner">
            <div class="pt-3.5 pl-1 space-y-3">
              <div class="flex flex-wrap items-center gap-2">
                ${(p.tags || ['Remote']).map(t => `<span class="px-3 py-1 rounded-full bg-slate-200/75 text-slate-700 text-[11.5px] font-medium">${escapeHTML(t)}</span>`).join('')}
              </div>
              <p class="text-[12.5px] leading-[1.55] text-slate-600">${escapeHTML(p.description)}</p>
              <div class="flex items-center justify-between pt-0.5 text-[12px] text-slate-500">
                <div class="flex items-center gap-3">
                  <span class="inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400"></i> ${escapeHTML(p.location)}</span>
                  <span class="text-slate-300">|</span>
                  <span>${escapeHTML(p.timeAgo || 'Just now')}</span>
                </div>
                <div class="flex items-center gap-2">
                  <button type="button" onclick="openProjectDetail('${escapeHTML(p.id)}')" class="text-brand-600 hover:underline font-medium">Details</button>
                  <button type="button" onclick="openProjectModal('${escapeHTML(p.id)}')" class="text-slate-500 hover:text-slate-800 font-medium">Edit</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleProjectAccordion(id) {
  state.expandedProjectId = state.expandedProjectId === id ? null : id;
  saveState();
  renderHomeRecentProjects();
  if (window.lucide) lucide.createIcons();
}

function renderHomeConnect() {
  const container = document.getElementById('home-connect-list');
  if (!container) return;
  const featured = state.contacts.slice(0, 2);

  container.innerHTML = featured.map(c => {
    const levelClass = c.level === 'Senior'
      ? 'bg-accent-500 text-white'
      : c.level === 'Lead'
        ? 'bg-brand-900 text-white'
        : 'bg-brand-600 text-white';

    return `
      <div class="flex items-center justify-between gap-3 px-3.5 py-3 rounded-full border border-slate-200/90 bg-white/55 hover:bg-white hover:border-brand-200 hover:shadow-soft transition">
        <button type="button" onclick="openContactDetail('${escapeHTML(c.id)}')" class="flex items-center gap-3 min-w-0 text-left">
          <img src="${escapeHTML(c.avatar)}" alt="${escapeHTML(c.name)}"
            onerror="handleAvatarError(this, '${escapeHTML(c.name.slice(0,2))}')"
            class="w-11 h-11 rounded-full object-cover shrink-0 bg-brand-50" />
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-[13.5px] font-medium text-slate-900 truncate">${escapeHTML(c.name)}</span>
              <span class="px-2 py-0.5 rounded-full text-[10.5px] font-medium ${levelClass}">${escapeHTML(c.level)}</span>
            </div>
            <p class="text-[12px] text-slate-500 truncate mt-0.5">${escapeHTML(c.role)}</p>
          </div>
        </button>
        <button type="button" onclick="toggleConnect('${escapeHTML(c.id)}')"
          data-tooltip="${c.connected ? 'Connected' : 'Connect'}"
          aria-label="${c.connected ? 'Disconnect' : 'Connect'} ${escapeHTML(c.name)}"
          class="w-9 h-9 rounded-full shrink-0 flex items-center justify-center transition ${c.connected ? 'bg-brand-600 text-white shadow-sm' : 'bg-white border border-slate-200/80 text-slate-700 hover:border-brand-400 hover:text-brand-600'}">
          <i data-lucide="${c.connected ? 'check' : 'plus'}" class="w-4 h-4"></i>
        </button>
      </div>
    `;
  }).join('');
}

function toggleConnect(id) {
  const c = state.contacts.find(x => x.id === id);
  if (!c) return;
  c.connected = !c.connected;
  saveState();
  renderCurrentView();
  showToast(c.connected ? `Connected with ${c.name}` : `Removed connection with ${c.name}`, c.connected ? 'success' : 'info');
}

/* =========================================================================
   INTERACTIVE PROJECTS TABLE (SHARED BY HOME & PROJECTS VIEWS)
   ========================================================================= */
function getFilteredProjects(scope) {
  const ui = tableUI[scope];
  let list = state.projects.slice();

  if (scope === 'home' && state.incomeDayFilter !== null) {
    const matched = list.filter(p => p.dayIdx === state.incomeDayFilter);
    if (matched.length) list = matched;
  }
  if (ui.search.trim()) {
    const q = ui.search.trim().toLowerCase();
    list = list.filter(p =>
      p.title.toLowerCase().includes(q) ||
      (p.client || '').toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q)
    );
  }
  if (ui.status !== 'all') {
    list = list.filter(p => p.status === ui.status);
  }
  list.sort((a, b) => {
    const va = a[ui.sortKey];
    const vb = b[ui.sortKey];
    if (typeof va === 'number' && typeof vb === 'number') {
      return ui.sortDir === 'asc' ? va - vb : vb - va;
    }
    return ui.sortDir === 'asc'
      ? String(va || '').localeCompare(String(vb || ''))
      : String(vb || '').localeCompare(String(va || ''));
  });
  return list;
}

function renderProjectsTable(scope) {
  const isHome = scope === 'home';
  const tbody = document.getElementById(isHome ? 'home-proj-tbody' : 'proj-page-tbody');
  const pagEl = document.getElementById(isHome ? 'home-proj-pagination' : 'proj-page-pagination');
  const bulkBar = document.getElementById(isHome ? 'home-bulk-bar' : 'proj-bulk-bar');
  const bulkCount = document.getElementById(isHome ? 'home-bulk-count' : 'proj-bulk-count');
  const selectAllEl = document.getElementById(isHome ? 'home-select-all' : 'proj-select-all');
  if (!tbody || !pagEl) return;

  const ui = tableUI[scope];
  const filtered = getFilteredProjects(scope);
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / state.rowsPerPage));
  if (ui.page > totalPages) ui.page = totalPages;

  const startIdx = (ui.page - 1) * state.rowsPerPage;
  const pageItems = filtered.slice(startIdx, startIdx + state.rowsPerPage);

  if (isHome) {
    const pill = document.getElementById('home-table-count-pill');
    if (pill) pill.textContent = `${totalItems} projects`;
  }

  if (bulkBar && bulkCount) {
    const validSelected = [...ui.selected].filter(id => state.projects.some(p => p.id === id));
    ui.selected = new Set(validSelected);
    bulkBar.classList.toggle('hidden', ui.selected.size === 0);
    bulkCount.textContent = ui.selected.size;
  }
  if (selectAllEl) {
    selectAllEl.checked = pageItems.length > 0 && pageItems.every(p => ui.selected.has(p.id));
  }

  if (!pageItems.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-12 text-center">
          <div class="inline-flex flex-col items-center gap-2">
            <div class="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
              <i data-lucide="search-x" class="w-5 h-5"></i>
            </div>
            <p class="text-[14px] font-medium text-slate-700">No matching projects found</p>
            <p class="text-[12.5px] text-slate-500">Try adjusting your search or filter criteria.</p>
            <button type="button" onclick="resetProjectFilters('${scope}')"
              class="mt-1 px-4 py-1.5 rounded-full bg-brand-50 text-brand-700 text-[12.5px] font-medium hover:bg-brand-100 transition">
              Reset Filter
            </button>
          </div>
        </td>
      </tr>
    `;
  } else {
    tbody.innerHTML = pageItems.map(p => {
      const checked = ui.selected.has(p.id) ? 'checked' : '';
      const statusCls = p.status === 'Paid'
        ? 'bg-brand-900 text-white'
        : p.status === 'In Review'
          ? 'bg-accent-100 text-accent-600'
          : 'bg-slate-200/80 text-slate-600';

      return `
        <tr class="hover:bg-brand-50/35 transition-colors">
          <td class="py-3.5 pl-4 pr-2">
            <input type="checkbox" ${checked} onchange="toggleRowSelect('${scope}', '${escapeHTML(p.id)}', this.checked)"
              class="rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer" />
          </td>
          <td class="py-3.5 px-3">
            <div class="flex items-center gap-3">
              <span class="w-9 h-9 rounded-xl ${escapeHTML(p.iconBg)} flex items-center justify-center shrink-0">
                <i data-lucide="${escapeHTML(p.iconName || 'layers')}" class="w-4 h-4"></i>
              </span>
              <div class="min-w-0">
                <button type="button" onclick="openProjectDetail('${escapeHTML(p.id)}')" class="font-medium text-slate-900 hover:text-brand-600 transition text-left">
                  ${escapeHTML(p.title)}
                </button>
                <p class="text-[12px] text-slate-500 truncate">${escapeHTML(p.client || 'Direct Client')}</p>
              </div>
            </div>
          </td>
          <td class="py-3.5 px-3 text-slate-600">${escapeHTML(p.location)}</td>
          <td class="py-3.5 px-3 font-medium text-slate-700">${formatCurrency(p.rate)}/hr</td>
          <td class="py-3.5 px-3 font-semibold text-slate-900">${formatCurrency(p.total)}</td>
          <td class="py-3.5 px-3">
            <button type="button" onclick="cycleProjectStatus('${escapeHTML(p.id)}')" title="Click to change status"
              class="px-2.5 py-1 rounded-full text-[11.5px] font-medium cursor-pointer transition hover:opacity-90 ${statusCls}">
              ${escapeHTML(p.status)}
            </button>
          </td>
          <td class="py-3.5 pl-3 pr-4 text-right">
            <div class="inline-flex items-center gap-1">
              <button type="button" onclick="openProjectDetail('${escapeHTML(p.id)}')" data-tooltip="View Detail"
                class="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-brand-600 inline-flex items-center justify-center transition">
                <i data-lucide="eye" class="w-4 h-4"></i>
              </button>
              <button type="button" onclick="openProjectModal('${escapeHTML(p.id)}')" data-tooltip="Edit"
                class="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-brand-600 inline-flex items-center justify-center transition">
                <i data-lucide="pencil" class="w-4 h-4"></i>
              </button>
              <button type="button" onclick="confirmDeleteProject('${escapeHTML(p.id)}')" data-tooltip="Delete"
                class="w-8 h-8 rounded-full hover:bg-rose-50 text-slate-500 hover:text-rose-600 inline-flex items-center justify-center transition">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderPaginationControls(pagEl, totalItems, startIdx, pageItems.length, ui.page, totalPages, newPage => {
    ui.page = newPage;
    renderProjectsTable(scope);
  });
  if (window.lucide) lucide.createIcons();
}

function renderHomeTable() {
  renderProjectsTable('home');
}

function renderPaginationControls(container, total, startIdx, shown, currentPage, totalPages, onPage) {
  const from = total === 0 ? 0 : startIdx + 1;
  const to = startIdx + shown;
  container.innerHTML = `
    <div class="flex items-center gap-3">
      <span>Showing <strong class="text-slate-800">${from}–${to}</strong> of <strong class="text-slate-800">${total}</strong> records</span>
      <select onchange="changeRowsPerPage(this.value)" class="h-8 px-2.5 rounded-full bg-slate-50 border border-slate-200 text-[12px] text-slate-700 cursor-pointer">
        <option value="5" ${state.rowsPerPage === 5 ? 'selected' : ''}>5 / page</option>
        <option value="10" ${state.rowsPerPage === 10 ? 'selected' : ''}>10 / page</option>
        <option value="20" ${state.rowsPerPage === 20 ? 'selected' : ''}>20 / page</option>
      </select>
    </div>
    <div class="flex items-center gap-1.5">
      <button type="button" ${currentPage <= 1 ? 'disabled' : ''} data-pg="prev"
        class="px-3 h-8 rounded-full border border-slate-200 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">Previous</button>
      <span class="px-3 text-[12px] font-medium text-slate-700">Page ${currentPage} / ${totalPages}</span>
      <button type="button" ${currentPage >= totalPages ? 'disabled' : ''} data-pg="next"
        class="px-3 h-8 rounded-full border border-slate-200 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">Next</button>
    </div>
  `;
  const prevBtn = container.querySelector('[data-pg="prev"]');
  const nextBtn = container.querySelector('[data-pg="next"]');
  if (prevBtn) prevBtn.addEventListener('click', () => onPage(Math.max(1, currentPage - 1)));
  if (nextBtn) nextBtn.addEventListener('click', () => onPage(Math.min(totalPages, currentPage + 1)));
}

function changeRowsPerPage(val) {
  state.rowsPerPage = Number(val) || 5;
  Object.values(tableUI).forEach(u => u.page = 1);
  saveState();
  renderCurrentView();
}

function sortTable(scope, key) {
  const ui = tableUI[scope];
  if (ui.sortKey === key) ui.sortDir = ui.sortDir === 'asc' ? 'desc' : 'asc';
  else { ui.sortKey = key; ui.sortDir = 'asc'; }
  renderProjectsTable(scope);
}

function toggleRowSelect(scope, id, checked) {
  if (checked) tableUI[scope].selected.add(id);
  else tableUI[scope].selected.delete(id);
  renderProjectsTable(scope);
}

function resetProjectFilters(scope) {
  tableUI[scope].search = '';
  tableUI[scope].status = 'all';
  tableUI[scope].page = 1;
  if (scope === 'home') state.incomeDayFilter = null;
  const sInput = document.getElementById(scope === 'home' ? 'home-proj-search' : 'proj-page-search');
  const sSel = document.getElementById(scope === 'home' ? 'home-proj-status-filter' : 'proj-page-status-filter');
  if (sInput) sInput.value = '';
  if (sSel) sSel.value = 'all';
  renderCurrentView();
}

function cycleProjectStatus(id) {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  const order = ['Paid', 'Not Paid', 'In Review'];
  p.status = order[(order.indexOf(p.status) + 1) % order.length];
  saveState();
  renderCurrentView();
  showToast(`"${p.title}" marked as ${p.status}`);
}

function bulkUpdateProjectStatus(scope, newStatus) {
  const ids = tableUI[scope].selected;
  if (!ids.size) return;
  state.projects.forEach(p => { if (ids.has(p.id)) p.status = newStatus; });
  ids.clear();
  saveState();
  renderCurrentView();
  showToast(`Updated selected projects to ${newStatus}`);
}

function bulkDeleteProjects(scope) {
  const ids = [...tableUI[scope].selected];
  if (!ids.length) return;
  openConfirmDialog(
    'Delete Selected Projects',
    `Are you sure you want to permanently remove ${ids.length} selected project(s)?`,
    () => {
      state.projects = state.projects.filter(p => !ids.includes(p.id));
      tableUI[scope].selected.clear();
      saveState();
      renderCurrentView();
      showToast(`Deleted ${ids.length} project(s)`);
    }
  );
}

/* =========================================================================
   PROJECTS CRUD MODALS & DETAIL DRAWER
   ========================================================================= */
function openProjectModal(editId = null) {
  const existing = editId ? state.projects.find(p => p.id === editId) : null;
  openModal(existing ? 'Edit Project' : 'Create New Project', `
    <form id="project-crud-form" class="space-y-4">
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Project Title *</label>
        <input name="title" type="text" value="${escapeHTML(existing ? existing.title : '')}" placeholder="e.g. SaaS Platform Redesign"
          class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
        <p class="form-err text-[11.5px] text-rose-600 mt-1 hidden" data-err="title"></p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Client Name *</label>
          <input name="client" type="text" value="${escapeHTML(existing ? existing.client : '')}" placeholder="e.g. Acme Studio"
            class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
          <p class="form-err text-[11.5px] text-rose-600 mt-1 hidden" data-err="client"></p>
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Location *</label>
          <input name="location" type="text" value="${escapeHTML(existing ? existing.location : 'Germany')}" placeholder="e.g. Germany"
            class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Hourly Rate ($) *</label>
          <input name="rate" type="number" min="1" value="${existing ? existing.rate : 25}"
            class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Total Hours *</label>
          <input name="hours" type="number" min="1" value="${existing ? existing.hours : 40}"
            class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Status</label>
          <select name="status" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13.5px] bg-white">
            <option value="Paid" ${existing && existing.status === 'Paid' ? 'selected' : ''}>Paid</option>
            <option value="Not Paid" ${existing && existing.status === 'Not Paid' ? 'selected' : ''}>Not Paid</option>
            <option value="In Review" ${existing && existing.status === 'In Review' ? 'selected' : ''}>In Review</option>
          </select>
        </div>
      </div>
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Tags (comma separated)</label>
        <input name="tags" type="text" value="${escapeHTML(existing ? (existing.tags || []).join(', ') : 'Remote, Part-time')}"
          class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Description</label>
        <textarea name="description" rows="3" placeholder="Brief project scope..."
          class="w-full p-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-brand-500">${escapeHTML(existing ? existing.description : '')}</textarea>
      </div>
      <div class="pt-2 flex justify-end gap-2.5">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="submit" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700 transition">
          ${existing ? 'Save Changes' : 'Create Project'}
        </button>
      </div>
    </form>
  `);

  const form = document.getElementById('project-crud-form');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim();
      const client = String(fd.get('client') || '').trim();
      const location = String(fd.get('location') || 'Remote').trim();
      const rate = Number(fd.get('rate')) || 0;
      const hours = Number(fd.get('hours')) || 0;
      const status = String(fd.get('status') || 'Paid');
      const tags = String(fd.get('tags') || 'Remote').split(',').map(s => s.trim()).filter(Boolean);
      const description = String(fd.get('description') || 'Custom freelance engagement managed via HEROES.').trim();

      let valid = true;
      form.querySelectorAll('.form-err').forEach(el => el.classList.add('hidden'));
      if (!title) {
        const err = form.querySelector('[data-err="title"]');
        if (err) { err.textContent = 'Project title is required.'; err.classList.remove('hidden'); }
        valid = false;
      }
      if (!client) {
        const err = form.querySelector('[data-err="client"]');
        if (err) { err.textContent = 'Client name is required.'; err.classList.remove('hidden'); }
        valid = false;
      }
      if (!valid) return;

      const total = Math.max(1, rate * hours);
      if (existing) {
        Object.assign(existing, { title, client, location, rate, hours, total, status, tags, description });
        showToast(`Updated "${title}"`);
      } else {
        const newProj = {
          id: 'proj-' + Date.now(),
          title, client, location, rate, hours, total, status, tags, description,
          timeAgo: 'Just now',
          dayIdx: state.selectedDayIndex,
          iconBg: 'bg-brand-600 text-white',
          iconName: 'briefcase'
        };
        state.projects.unshift(newProj);
        state.expandedProjectId = newProj.id;
        showToast(`Created "${title}"`);
      }
      saveState();
      closeModal();
      renderCurrentView();
    });
  }
}

function openProjectDetail(id) {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  openDrawer('Project Overview', `
    <div class="flex items-center gap-3.5">
      <span class="w-12 h-12 rounded-2xl ${escapeHTML(p.iconBg)} flex items-center justify-center shrink-0">
        <i data-lucide="${escapeHTML(p.iconName || 'layers')}" class="w-6 h-6"></i>
      </span>
      <div>
        <h4 class="text-[17px] font-semibold text-slate-900">${escapeHTML(p.title)}</h4>
        <p class="text-[13px] text-slate-500">${escapeHTML(p.client || 'Direct Client')}</p>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
        <p class="text-[11.5px] text-slate-500">Total Billed</p>
        <p class="text-[20px] font-semibold text-slate-900 mt-0.5">${formatCurrency(p.total)}</p>
      </div>
      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
        <p class="text-[11.5px] text-slate-500">Hourly Rate</p>
        <p class="text-[20px] font-semibold text-brand-600 mt-0.5">${formatCurrency(p.rate)}/hr</p>
      </div>
    </div>
    <div class="space-y-2">
      <p class="text-[12px] font-semibold uppercase tracking-wider text-slate-400">Scope &amp; Deliverables</p>
      <p class="text-[13.5px] leading-relaxed text-slate-600">${escapeHTML(p.description)}</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <span class="px-3 py-1 rounded-full bg-brand-900 text-white text-[12px] font-medium">${escapeHTML(p.status)}</span>
      ${(p.tags || []).map(t => `<span class="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[12px] font-medium">${escapeHTML(t)}</span>`).join('')}
    </div>
    <div class="pt-4 border-t border-slate-100 flex items-center gap-2.5">
      <button type="button" onclick="closeDrawer(); openProjectModal('${escapeHTML(p.id)}');" class="flex-1 h-10 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700 transition">Edit Project</button>
      <button type="button" onclick="closeDrawer(); confirmDeleteProject('${escapeHTML(p.id)}');" class="h-10 px-4 rounded-full border border-rose-200 text-rose-600 text-[13px] font-medium hover:bg-rose-50 transition">Delete</button>
    </div>
  `);
}

function confirmDeleteProject(id) {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  openConfirmDialog('Delete Project', `Are you sure you want to delete "${p.title}"? This will immediately update your charts.`, () => {
    state.projects = state.projects.filter(x => x.id !== id);
    saveState();
    renderCurrentView();
    showToast(`Deleted "${p.title}"`);
  });
}

/* =========================================================================
   PROJECTS PAGE VIEW (BAR CHART + TABLE)
   ========================================================================= */
function renderProjectsView() {
  const totalVal = state.projects.reduce((s, p) => s + (Number(p.total) || 0), 0);
  const paidCount = state.projects.filter(p => p.status === 'Paid').length;
  const pct = state.projects.length ? Math.round((paidCount / state.projects.length) * 100) : 0;

  const k1 = document.getElementById('proj-total-val-kpi');
  const k2 = document.getElementById('proj-paid-rate-kpi');
  const k3 = document.getElementById('proj-paid-sub-kpi');
  if (k1) k1.textContent = formatCurrency(totalVal);
  if (k2) k2.textContent = `${pct}%`;
  if (k3) k3.textContent = `${paidCount} of ${state.projects.length} settled`;

  const canvas = document.getElementById('projectsBarChart');
  if (canvas) {
    destroyChart('projectsBar');
    charts.projectsBar = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: state.projects.map(p => p.title.length > 18 ? p.title.slice(0, 16) + '…' : p.title),
        datasets: [{
          label: 'Billed Value',
          data: state.projects.map(p => p.total),
          backgroundColor: state.projects.map(p => p.status === 'Paid' ? '#4F46E5' : p.status === 'In Review' ? '#F59E0B' : '#CBD5E1'),
          borderRadius: 10,
          maxBarThickness: 38
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, els) => {
          if (els && els.length && state.projects[els[0].index]) {
            openProjectDetail(state.projects[els[0].index].id);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1E1B4B',
            cornerRadius: 10,
            padding: 10,
            callbacks: { label: ctx => `Billed: ${formatCurrency(ctx.parsed.y)}` }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
          y: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', callback: v => formatCurrency(v) } }
        }
      }
    });
  }
  renderProjectsTable('projects');
}

/* =========================================================================
   MESSAGES VIEW (FULL LIVE CHAT WORKSPACE)
   ========================================================================= */
function renderMessagesView() {
  const listEl = document.getElementById('msg-thread-list');
  const headerEl = document.getElementById('msg-active-header');
  const bodyEl = document.getElementById('msg-active-body');
  if (!listEl || !headerEl || !bodyEl) return;

  const searchVal = (document.getElementById('msg-search-input')?.value || '').trim().toLowerCase();
  let threads = state.conversations.filter(c => {
    if (messageFilter === 'unread' && c.unread === 0) return false;
    if (searchVal && !c.name.toLowerCase().includes(searchVal) && !c.role.toLowerCase().includes(searchVal)) return false;
    return true;
  });

  if (!activeConversationId && state.conversations.length) activeConversationId = state.conversations[0].id;
  const active = state.conversations.find(c => c.id === activeConversationId) || state.conversations[0];

  listEl.innerHTML = threads.length ? threads.map(c => {
    const isActive = active && active.id === c.id;
    const lastMsg = c.messages[c.messages.length - 1]?.text || 'Start a conversation';
    return `
      <button type="button" onclick="selectConversation('${escapeHTML(c.id)}')"
        class="w-full p-4 text-left flex items-center gap-3 hover:bg-slate-50 transition ${isActive ? 'bg-brand-50/70 border-l-4 border-l-brand-600' : ''}">
        <div class="relative shrink-0">
          <img src="${escapeHTML(c.avatar)}" alt="${escapeHTML(c.name)}" onerror="handleAvatarError(this, '${escapeHTML(c.name.slice(0,2))}')"
            class="w-11 h-11 rounded-full object-cover bg-brand-100" />
          <span class="w-2.5 h-2.5 rounded-full ring-2 ring-white absolute bottom-0 right-0 ${c.online ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[13.5px] font-semibold text-slate-900 truncate">${escapeHTML(c.name)}</span>
            <span class="text-[11px] text-slate-400 shrink-0">${escapeHTML(c.lastTime)}</span>
          </div>
          <div class="flex items-center justify-between gap-2 mt-0.5">
            <p class="text-[12px] text-slate-500 truncate">${escapeHTML(lastMsg)}</p>
            ${c.unread > 0 ? `<span class="min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-semibold flex items-center justify-center">${c.unread}</span>` : ''}
          </div>
        </div>
      </button>
    `;
  }).join('') : `<div class="p-8 text-center text-[13px] text-slate-400">No conversations found.</div>`;

  if (!active) {
    headerEl.innerHTML = `<span class="text-[13.5px] text-slate-500">Select or create a conversation</span>`;
    bodyEl.innerHTML = '';
    return;
  }

  headerEl.innerHTML = `
    <div class="flex items-center gap-3">
      <img src="${escapeHTML(active.avatar)}" alt="${escapeHTML(active.name)}" onerror="handleAvatarError(this, '${escapeHTML(active.name.slice(0,2))}')"
        class="w-10 h-10 rounded-full object-cover" />
      <div>
        <p class="text-[14.5px] font-semibold text-slate-900">${escapeHTML(active.name)}</p>
        <p class="text-[12px] text-slate-500">${escapeHTML(active.role)} &bull; ${active.online ? '<span class="text-emerald-600">Online</span>' : 'Offline'}</p>
      </div>
    </div>
    <button type="button" onclick="deleteConversation('${escapeHTML(active.id)}')" data-tooltip="Delete Thread"
      class="w-8 h-8 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition">
      <i data-lucide="trash-2" class="w-4 h-4"></i>
    </button>
  `;

  bodyEl.innerHTML = active.messages.map(m => `
    <div class="flex ${m.sender === 'me' ? 'justify-end' : 'justify-start'}">
      <div class="max-w-[78%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed ${m.sender === 'me' ? 'bg-brand-600 text-white rounded-br-sm' : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-sm shadow-xs'}">
        <p>${escapeHTML(m.text)}</p>
        <p class="text-[10.5px] mt-1 ${m.sender === 'me' ? 'text-brand-200 text-right' : 'text-slate-400'}">${escapeHTML(m.time)}</p>
      </div>
    </div>
  `).join('');
  bodyEl.scrollTop = bodyEl.scrollHeight;
  updateUnreadBadge();
  if (window.lucide) lucide.createIcons();
}

function selectConversation(id) {
  activeConversationId = id;
  const c = state.conversations.find(x => x.id === id);
  if (c) c.unread = 0;
  saveState();
  renderMessagesView();
}

function setMessageFilter(filter) {
  messageFilter = filter;
  document.querySelectorAll('.msg-filter-btn').forEach(b => {
    const active = b.dataset.msgFilter === filter;
    b.className = active
      ? 'msg-filter-btn px-3 py-1 rounded-full text-[12px] font-medium bg-brand-900 text-white'
      : 'msg-filter-btn px-3 py-1 rounded-full text-[12px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200';
  });
  renderMessagesView();
}

function openNewMessageModal() {
  openModal('New Conversation', `
    <form id="new-conv-form" class="space-y-4">
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Recipient Name *</label>
        <input name="name" type="text" required placeholder="e.g. Marcus Chen" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
      </div>
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Role / Company</label>
        <input name="role" type="text" placeholder="e.g. Engineering Manager" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
      </div>
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Initial Message *</label>
        <textarea name="text" rows="3" required placeholder="Hi! Let's discuss the project timeline..." class="w-full p-3.5 rounded-xl border border-slate-200 text-[13.5px]"></textarea>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px]">Cancel</button>
        <button type="submit" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700">Start Chat</button>
      </div>
    </form>
  `);
  document.getElementById('new-conv-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const newConv = {
      id: 'conv-' + Date.now(),
      name: String(fd.get('name')).trim(),
      role: String(fd.get('role') || 'Client Partner').trim(),
      avatar: AVATARS.kevin,
      online: true,
      unread: 0,
      lastTime: 'Just now',
      messages: [{ sender: 'me', text: String(fd.get('text')).trim(), time: 'Just now' }]
    };
    state.conversations.unshift(newConv);
    activeConversationId = newConv.id;
    saveState();
    closeModal();
    renderMessagesView();
    showToast(`Started conversation with ${newConv.name}`);
  });
}

function deleteConversation(id) {
  openConfirmDialog('Delete Conversation', 'Remove this conversation thread permanently?', () => {
    state.conversations = state.conversations.filter(c => c.id !== id);
    activeConversationId = state.conversations[0]?.id || null;
    saveState();
    renderMessagesView();
    showToast('Conversation deleted');
  });
}

/* =========================================================================
   DISCOVER VIEW (SPECIALISTS CRUD + DOUGHNUT CHART)
   ========================================================================= */
function renderDiscoverView() {
  const total = state.contacts.length;
  const connected = state.contacts.filter(c => c.connected).length;
  const avgRate = total ? Math.round(state.contacts.reduce((s, c) => s + (Number(c.rate) || 0), 0) / total) : 0;

  const k1 = document.getElementById('disc-total-kpi');
  const k2 = document.getElementById('disc-connected-kpi');
  const k3 = document.getElementById('disc-rate-kpi');
  if (k1) k1.textContent = total;
  if (k2) k2.textContent = connected;
  if (k3) k3.textContent = formatCurrency(avgRate) + '/hr';

  // Doughnut Chart
  const canvas = document.getElementById('discoverChart');
  if (canvas) {
    destroyChart('discover');
    const levels = ['Senior', 'Middle', 'Lead'];
    const counts = levels.map(l => state.contacts.filter(c => c.level === l).length);
    charts.discover = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: levels,
        datasets: [{
          data: counts,
          backgroundColor: ['#F59E0B', '#4F46E5', '#1E1B4B'],
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        onClick: (_, els) => {
          if (els && els.length) {
            const lvl = levels[els[0].index];
            tableUI.contacts.level = tableUI.contacts.level === lvl ? 'all' : lvl;
            const sel = document.getElementById('disc-level-filter');
            if (sel) sel.value = tableUI.contacts.level;
            renderDiscoverTable();
          }
        },
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 10, font: { size: 11 } } }
        }
      }
    });
  }
  renderDiscoverTable();
}

function renderDiscoverTable() {
  const tbody = document.getElementById('disc-tbody');
  const pagEl = document.getElementById('disc-pagination');
  const bulkBar = document.getElementById('disc-bulk-bar');
  const bulkCount = document.getElementById('disc-bulk-count');
  if (!tbody || !pagEl) return;

  const ui = tableUI.contacts;
  let list = state.contacts.filter(c => {
    if (ui.level !== 'all' && c.level !== ui.level) return false;
    if (ui.search.trim()) {
      const q = ui.search.trim().toLowerCase();
      return c.name.toLowerCase().includes(q) || c.role.toLowerCase().includes(q);
    }
    return true;
  });
  list.sort((a, b) => ui.sortDir === 'asc'
    ? String(a[ui.sortKey] || '').localeCompare(String(b[ui.sortKey] || ''))
    : String(b[ui.sortKey] || '').localeCompare(String(a[ui.sortKey] || '')));

  const totalPages = Math.max(1, Math.ceil(list.length / state.rowsPerPage));
  if (ui.page > totalPages) ui.page = totalPages;
  const start = (ui.page - 1) * state.rowsPerPage;
  const items = list.slice(start, start + state.rowsPerPage);

  if (bulkBar && bulkCount) {
    bulkBar.classList.toggle('hidden', ui.selected.size === 0);
    bulkCount.textContent = ui.selected.size;
  }

  tbody.innerHTML = items.length ? items.map(c => {
    const lvlCls = c.level === 'Senior' ? 'bg-accent-500 text-white' : c.level === 'Lead' ? 'bg-brand-900 text-white' : 'bg-brand-600 text-white';
    return `
      <tr class="hover:bg-brand-50/35 transition">
        <td class="py-3.5 pl-4 pr-2">
          <input type="checkbox" ${ui.selected.has(c.id) ? 'checked' : ''} onchange="toggleGenericSelect('contacts', '${escapeHTML(c.id)}', this.checked)"
            class="rounded border-slate-300 text-brand-600 cursor-pointer" />
        </td>
        <td class="py-3.5 px-3">
          <div class="flex items-center gap-3">
            <img src="${escapeHTML(c.avatar)}" alt="${escapeHTML(c.name)}" onerror="handleAvatarError(this, '${escapeHTML(c.name.slice(0,2))}')"
              class="w-10 h-10 rounded-full object-cover" />
            <div>
              <button type="button" onclick="openContactDetail('${escapeHTML(c.id)}')" class="font-medium text-slate-900 hover:text-brand-600">${escapeHTML(c.name)}</button>
              <p class="text-[12px] text-slate-500">${escapeHTML(c.role)}</p>
            </div>
          </div>
        </td>
        <td class="py-3.5 px-3"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-medium ${lvlCls}">${escapeHTML(c.level)}</span></td>
        <td class="py-3.5 px-3 font-medium text-slate-800">${formatCurrency(c.rate)}/hr</td>
        <td class="py-3.5 px-3">
          <button type="button" onclick="toggleConnect('${escapeHTML(c.id)}')"
            class="px-3 py-1 rounded-full text-[12px] font-medium transition ${c.connected ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 hover:bg-brand-600 hover:text-white'}">
            ${c.connected ? 'Connected' : '+ Connect'}
          </button>
        </td>
        <td class="py-3.5 pl-3 pr-4 text-right">
          <button type="button" onclick="openContactModal('${escapeHTML(c.id)}')" class="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-brand-600 inline-flex items-center justify-center"><i data-lucide="pencil" class="w-4 h-4"></i></button>
          <button type="button" onclick="confirmDeleteContact('${escapeHTML(c.id)}')" class="w-8 h-8 rounded-full hover:bg-rose-50 text-slate-500 hover:text-rose-600 inline-flex items-center justify-center"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </td>
      </tr>
    `;
  }).join('') : `<tr><td colspan="6" class="py-10 text-center text-[13px] text-slate-500">No specialists found.</td></tr>`;

  renderPaginationControls(pagEl, list.length, start, items.length, ui.page, totalPages, p => { ui.page = p; renderDiscoverTable(); });
  if (window.lucide) lucide.createIcons();
}

function openContactDetail(id) {
  const c = state.contacts.find(x => x.id === id);
  if (!c) return;
  openDrawer('Specialist Profile', `
    <div class="flex items-center gap-4">
      <img src="${escapeHTML(c.avatar)}" alt="${escapeHTML(c.name)}" onerror="handleAvatarError(this, '${escapeHTML(c.name.slice(0,2))}')"
        class="w-16 h-16 rounded-full object-cover ring-4 ring-brand-50" />
      <div>
        <h4 class="text-[18px] font-semibold text-slate-900">${escapeHTML(c.name)}</h4>
        <p class="text-[13px] text-slate-500">${escapeHTML(c.role)}</p>
        <p class="text-[12px] text-slate-400 mt-0.5">${escapeHTML(c.location || 'Remote')}</p>
      </div>
    </div>
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
      <div><p class="text-[11.5px] text-slate-500">Level</p><p class="text-[15px] font-semibold text-slate-900">${escapeHTML(c.level)}</p></div>
      <div><p class="text-[11.5px] text-slate-500">Hourly Rate</p><p class="text-[15px] font-semibold text-brand-600">${formatCurrency(c.rate)}/hr</p></div>
    </div>
    <p class="text-[13.5px] leading-relaxed text-slate-600">${escapeHTML(c.bio || 'Verified HEROES network specialist.')}</p>
    <div class="pt-4 border-t border-slate-100 flex gap-2.5">
      <button type="button" onclick="toggleConnect('${escapeHTML(c.id)}'); closeDrawer();" class="flex-1 h-10 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700">
        ${c.connected ? 'Disconnect' : 'Connect Now'}
      </button>
      <button type="button" onclick="closeDrawer(); openContactModal('${escapeHTML(c.id)}');" class="h-10 px-4 rounded-full border border-slate-200 text-[13px] font-medium">Edit</button>
    </div>
  `);
}

function openContactModal(editId = null) {
  const ex = editId ? state.contacts.find(c => c.id === editId) : null;
  openModal(ex ? 'Edit Specialist' : 'Add Specialist', `
    <form id="contact-crud-form" class="space-y-4">
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Full Name *</label>
        <input name="name" type="text" required value="${escapeHTML(ex ? ex.name : '')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Role *</label>
          <input name="role" type="text" required value="${escapeHTML(ex ? ex.role : '')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Level</label>
          <select name="level" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13.5px] bg-white">
            <option value="Senior" ${ex && ex.level === 'Senior' ? 'selected' : ''}>Senior</option>
            <option value="Middle" ${ex && ex.level === 'Middle' ? 'selected' : ''}>Middle</option>
            <option value="Lead" ${ex && ex.level === 'Lead' ? 'selected' : ''}>Lead</option>
          </select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Hourly Rate ($)</label>
          <input name="rate" type="number" min="5" value="${ex ? ex.rate : 70}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Location</label>
          <input name="location" type="text" value="${escapeHTML(ex ? ex.location : 'Remote')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px]">Cancel</button>
        <button type="submit" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700">${ex ? 'Save' : 'Add Specialist'}</button>
      </div>
    </form>
  `);
  document.getElementById('contact-crud-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: String(fd.get('name')).trim(),
      role: String(fd.get('role')).trim(),
      level: String(fd.get('level') || 'Middle'),
      rate: Number(fd.get('rate')) || 60,
      location: String(fd.get('location') || 'Remote').trim()
    };
    if (ex) {
      Object.assign(ex, payload);
      showToast(`Updated ${payload.name}`);
    } else {
      state.contacts.unshift({ id: 'cnt-' + Date.now(), ...payload, avatar: AVATARS.kevin, connected: true, bio: 'Added to your HEROES specialist network.' });
      showToast(`Added ${payload.name}`);
    }
    saveState();
    closeModal();
    renderCurrentView();
  });
}

function confirmDeleteContact(id) {
  const c = state.contacts.find(x => x.id === id);
  if (!c) return;
  openConfirmDialog('Remove Specialist', `Remove ${c.name} from your directory?`, () => {
    state.contacts = state.contacts.filter(x => x.id !== id);
    saveState();
    renderCurrentView();
    showToast(`Removed ${c.name}`);
  });
}

function bulkDeleteContacts() {
  const ids = [...tableUI.contacts.selected];
  if (!ids.length) return;
  openConfirmDialog('Remove Selected Specialists', `Delete ${ids.length} specialist(s)?`, () => {
    state.contacts = state.contacts.filter(c => !ids.includes(c.id));
    tableUI.contacts.selected.clear();
    saveState();
    renderCurrentView();
    showToast(`Deleted ${ids.length} specialist(s)`);
  });
}

/* =========================================================================
   WALLET VIEW (CASHFLOW CHART + TRANSACTIONS CRUD)
   ========================================================================= */
function renderWalletView() {
  const income = state.transactions.filter(t => t.type === 'Income' && t.status === 'Completed').reduce((s, t) => s + Number(t.amount), 0);
  const payouts = state.transactions.filter(t => t.type === 'Payout' && t.status === 'Completed').reduce((s, t) => s + Number(t.amount), 0);
  const pending = state.transactions.filter(t => t.status === 'Pending').reduce((s, t) => s + Number(t.amount), 0);

  const bEl = document.getElementById('wallet-balance-kpi');
  const iEl = document.getElementById('wallet-income-kpi');
  const pEl = document.getElementById('wallet-pending-kpi');
  if (bEl) bEl.textContent = formatCurrency(Math.max(0, income - payouts));
  if (iEl) iEl.textContent = formatCurrency(income);
  if (pEl) pEl.textContent = formatCurrency(pending);

  const canvas = document.getElementById('walletCashflowChart');
  const range = document.getElementById('wallet-chart-range')?.value || '6m';
  if (canvas) {
    destroyChart('walletCashflow');
    const labels = range === '1y'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revData = range === '1y'
      ? [2400, 2900, 3100, 3600, 3400, 4100, 3900, 4400, 4800, 4600, 5200, Math.max(3680, income)]
      : [3900, 4400, 4800, 4600, 5200, Math.max(3680, income)];
    const payData = range === '1y'
      ? [1200, 1400, 1500, 1800, 1600, 2000, 1900, 2100, 2200, 2000, 2400, Math.max(850, payouts)]
      : [1900, 2100, 2200, 2000, 2400, Math.max(850, payouts)];

    charts.walletCashflow = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Settled Income',
            data: revData,
            borderColor: '#4F46E5',
            backgroundColor: 'rgba(79, 70, 229, 0.12)',
            fill: true,
            tension: 0.38,
            pointRadius: 4,
            pointBackgroundColor: '#4F46E5'
          },
          {
            label: 'Payouts',
            data: payData,
            borderColor: '#F59E0B',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            fill: true,
            tension: 0.38,
            pointRadius: 4,
            pointBackgroundColor: '#F59E0B'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            backgroundColor: '#1E1B4B',
            cornerRadius: 10,
            padding: 10,
            callbacks: { label: ctx => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}` }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#F1F5F9' }, ticks: { callback: v => formatCurrency(v) } }
        }
      }
    });
  }
  renderWalletTable();
}

function renderWalletTable() {
  const tbody = document.getElementById('wallet-tbody');
  const pagEl = document.getElementById('wallet-pagination');
  const bulkBar = document.getElementById('wallet-bulk-bar');
  const bulkCount = document.getElementById('wallet-bulk-count');
  if (!tbody || !pagEl) return;

  const ui = tableUI.transactions;
  let list = state.transactions.filter(t => {
    if (ui.status !== 'all' && t.status !== ui.status) return false;
    if (ui.search.trim()) {
      const q = ui.search.trim().toLowerCase();
      return t.title.toLowerCase().includes(q) || (t.client || '').toLowerCase().includes(q);
    }
    return true;
  });
  list.sort((a, b) => ui.sortDir === 'asc'
    ? String(a[ui.sortKey] || '').localeCompare(String(b[ui.sortKey] || ''))
    : String(b[ui.sortKey] || '').localeCompare(String(a[ui.sortKey] || '')));

  const totalPages = Math.max(1, Math.ceil(list.length / state.rowsPerPage));
  if (ui.page > totalPages) ui.page = totalPages;
  const start = (ui.page - 1) * state.rowsPerPage;
  const items = list.slice(start, start + state.rowsPerPage);

  if (bulkBar && bulkCount) {
    bulkBar.classList.toggle('hidden', ui.selected.size === 0);
    bulkCount.textContent = ui.selected.size;
  }

  tbody.innerHTML = items.length ? items.map(t => `
    <tr class="hover:bg-brand-50/35 transition">
      <td class="py-3.5 pl-4 pr-2">
        <input type="checkbox" ${ui.selected.has(t.id) ? 'checked' : ''} onchange="toggleGenericSelect('transactions', '${escapeHTML(t.id)}', this.checked)"
          class="rounded border-slate-300 text-brand-600 cursor-pointer" />
      </td>
      <td class="py-3.5 px-3">
        <p class="font-medium text-slate-900">${escapeHTML(t.title)}</p>
        <p class="text-[12px] text-slate-500">${escapeHTML(t.client)}</p>
      </td>
      <td class="py-3.5 px-3 text-slate-600">${escapeHTML(t.date)}</td>
      <td class="py-3.5 px-3"><span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${t.type === 'Income' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-700'}">${escapeHTML(t.type)}</span></td>
      <td class="py-3.5 px-3 font-semibold ${t.type === 'Income' ? 'text-emerald-600' : 'text-slate-900'}">${t.type === 'Income' ? '+' : '-'}${formatCurrency(t.amount)}</td>
      <td class="py-3.5 px-3">
        <button type="button" onclick="toggleTxStatus('${escapeHTML(t.id)}')" class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium cursor-pointer ${t.status === 'Completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-accent-100 text-accent-600'}">
          ${escapeHTML(t.status)}
        </button>
      </td>
      <td class="py-3.5 pl-3 pr-4 text-right">
        <button type="button" onclick="openTransactionModal('${escapeHTML(t.id)}')" class="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 hover:text-brand-600 inline-flex items-center justify-center"><i data-lucide="pencil" class="w-4 h-4"></i></button>
        <button type="button" onclick="confirmDeleteTransaction('${escapeHTML(t.id)}')" class="w-8 h-8 rounded-full hover:bg-rose-50 text-slate-500 hover:text-rose-600 inline-flex items-center justify-center"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="7" class="py-10 text-center text-[13px] text-slate-500">No transactions found.</td></tr>`;

  renderPaginationControls(pagEl, list.length, start, items.length, ui.page, totalPages, p => { ui.page = p; renderWalletTable(); });
  if (window.lucide) lucide.createIcons();
}

function toggleTxStatus(id) {
  const t = state.transactions.find(x => x.id === id);
  if (!t) return;
  t.status = t.status === 'Completed' ? 'Pending' : 'Completed';
  saveState();
  renderWalletView();
  showToast(`Transaction marked as ${t.status}`);
}

function openTransactionModal(editId = null) {
  const ex = editId ? state.transactions.find(t => t.id === editId) : null;
  openModal(ex ? 'Edit Transaction' : 'Record Transaction', `
    <form id="tx-crud-form" class="space-y-4">
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Description *</label>
        <input name="title" type="text" required value="${escapeHTML(ex ? ex.title : '')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Client / Counterparty *</label>
          <input name="client" type="text" required value="${escapeHTML(ex ? ex.client : '')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Date</label>
          <input name="date" type="date" value="${escapeHTML(ex ? ex.date : '2026-12-25')}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Type</label>
          <select name="type" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13.5px] bg-white">
            <option value="Income" ${ex && ex.type === 'Income' ? 'selected' : ''}>Income</option>
            <option value="Payout" ${ex && ex.type === 'Payout' ? 'selected' : ''}>Payout</option>
          </select>
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Amount ($) *</label>
          <input name="amount" type="number" min="1" required value="${ex ? ex.amount : 500}" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px]" />
        </div>
        <div>
          <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Status</label>
          <select name="status" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-[13.5px] bg-white">
            <option value="Completed" ${ex && ex.status === 'Completed' ? 'selected' : ''}>Completed</option>
            <option value="Pending" ${ex && ex.status === 'Pending' ? 'selected' : ''}>Pending</option>
          </select>
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px]">Cancel</button>
        <button type="submit" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700">${ex ? 'Save' : 'Add Record'}</button>
      </div>
    </form>
  `);
  document.getElementById('tx-crud-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      title: String(fd.get('title')).trim(),
      client: String(fd.get('client')).trim(),
      date: String(fd.get('date') || '2026-12-25'),
      type: String(fd.get('type') || 'Income'),
      amount: Number(fd.get('amount')) || 0,
      status: String(fd.get('status') || 'Completed')
    };
    if (ex) { Object.assign(ex, payload); showToast('Transaction updated'); }
    else { state.transactions.unshift({ id: 'tx-' + Date.now(), ...payload }); showToast('Transaction recorded'); }
    saveState();
    closeModal();
    renderWalletView();
  });
}

function confirmDeleteTransaction(id) {
  openConfirmDialog('Delete Transaction', 'Permanently delete this wallet record?', () => {
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderWalletView();
    showToast('Transaction deleted');
  });
}

function bulkDeleteTransactions() {
  const ids = [...tableUI.transactions.selected];
  if (!ids.length) return;
  openConfirmDialog('Delete Selected Transactions', `Delete ${ids.length} transaction(s)?`, () => {
    state.transactions = state.transactions.filter(t => !ids.includes(t.id));
    tableUI.transactions.selected.clear();
    saveState();
    renderWalletView();
    showToast(`Deleted ${ids.length} transaction(s)`);
  });
}

function sortGeneric(scope, key) {
  const ui = tableUI[scope];
  if (ui.sortKey === key) ui.sortDir = ui.sortDir === 'asc' ? 'desc' : 'asc';
  else { ui.sortKey = key; ui.sortDir = 'asc'; }
  if (scope === 'contacts') renderDiscoverTable();
  if (scope === 'transactions') renderWalletTable();
}

function toggleGenericSelect(scope, id, checked) {
  if (checked) tableUI[scope].selected.add(id);
  else tableUI[scope].selected.delete(id);
  if (scope === 'contacts') renderDiscoverTable();
  if (scope === 'transactions') renderWalletTable();
}

/* =========================================================================
   NOTIFICATIONS, GLOBAL SEARCH, SETTINGS, UPGRADE & CONFIRM DIALOGS
   ========================================================================= */
function renderNotifications() {
  const list = document.getElementById('notif-list');
  const dot = document.getElementById('notif-dot');
  const pill = document.getElementById('notif-count-pill');
  if (!list) return;

  const unread = state.notifications.filter(n => !n.read).length;
  if (dot) dot.classList.toggle('hidden', unread === 0);
  if (pill) pill.textContent = unread > 0 ? `${unread} new` : 'All read';

  list.innerHTML = state.notifications.map(n => `
    <button type="button" onclick="markNotificationRead('${escapeHTML(n.id)}')"
      class="w-full px-4 py-3 text-left flex items-start gap-3 hover:bg-slate-50 transition ${n.read ? 'opacity-65' : 'bg-brand-50/25'}">
      <span class="w-8 h-8 rounded-xl ${escapeHTML(n.color)} flex items-center justify-center shrink-0 mt-0.5">
        <i data-lucide="${escapeHTML(n.icon)}" class="w-4 h-4"></i>
      </span>
      <div class="flex-1 min-w-0">
        <p class="text-[13px] font-medium text-slate-900">${escapeHTML(n.title)}</p>
        <p class="text-[12px] text-slate-500 mt-0.5">${escapeHTML(n.desc)}</p>
        <p class="text-[11px] text-slate-400 mt-1">${escapeHTML(n.time)}</p>
      </div>
      ${!n.read ? '<span class="w-2 h-2 rounded-full bg-brand-600 mt-2 shrink-0"></span>' : ''}
    </button>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function markNotificationRead(id) {
  const n = state.notifications.find(x => x.id === id);
  if (n) n.read = true;
  saveState();
  renderNotifications();
}

function markAllNotificationsRead() {
  state.notifications.forEach(n => n.read = true);
  saveState();
  renderNotifications();
  showToast('All notifications marked as read', 'info');
}

function updateUnreadBadge() {
  const badge = document.getElementById('nav-unread-badge');
  if (!badge) return;
  const totalUnread = state.conversations.reduce((s, c) => s + (c.unread || 0), 0);
  badge.textContent = totalUnread;
  badge.classList.toggle('hidden', totalUnread === 0);
  badge.classList.toggle('inline-flex', totalUnread > 0);
}

function openUpgradeModal() {
  openModal('Upgrade to HEROES Pro', `
    <div class="space-y-4">
      <div class="p-5 rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 text-white">
        <div class="flex items-center justify-between">
          <span class="px-2.5 py-0.5 rounded-full bg-accent-500 text-brand-950 text-[11px] font-bold uppercase">Pro Freelancer</span>
          <span class="text-[24px] font-bold">$19<span class="text-[13px] font-normal text-brand-200">/mo</span></span>
        </div>
        <h4 class="text-[17px] font-semibold mt-3">Unlock Unlimited Proposals &amp; Zero Payout Fees</h4>
        <ul class="mt-3 space-y-2 text-[13px] text-brand-100">
          <li class="flex items-center gap-2"><i data-lucide="check" class="w-4 h-4 text-accent-400"></i> Priority placement in client Discover feeds</li>
          <li class="flex items-center gap-2"><i data-lucide="check" class="w-4 h-4 text-accent-400"></i> Instant multi-currency Wise &amp; Stripe payouts</li>
          <li class="flex items-center gap-2"><i data-lucide="check" class="w-4 h-4 text-accent-400"></i> Automated tax &amp; quarterly income exports</li>
        </ul>
      </div>
      <div class="flex justify-end gap-2.5">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px]">Maybe later</button>
        <button type="button" onclick="activateProPlan()" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700 transition">
          ${state.proPlan ? 'Pro Active ✓' : 'Activate 14-Day Free Trial'}
        </button>
      </div>
    </div>
  `);
}

function activateProPlan() {
  state.proPlan = true;
  saveState();
  closeModal();
  showToast('HEROES Pro trial activated! Welcome aboard.');
}

function openSettingsModal() {
  openModal('Workspace Settings', `
    <div class="space-y-4">
      <div>
        <label class="block text-[12.5px] font-medium text-slate-700 mb-1">Display Currency</label>
        <select id="setting-currency" class="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-[13.5px] bg-white">
          <option value="USD" ${state.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
          <option value="EUR" ${state.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
          <option value="GBP" ${state.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
        </select>
      </div>
      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
        <div>
          <p class="text-[13px] font-medium text-slate-900">Reset Local Data</p>
          <p class="text-[12px] text-slate-500">Restore original sample projects, contacts &amp; charts</p>
        </div>
        <button type="button" onclick="closeModal(); confirmResetData();" class="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-600 text-[12px] font-medium hover:bg-rose-100">Reset</button>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px]">Close</button>
        <button type="button" onclick="saveSettings()" class="h-10 px-5 rounded-full bg-brand-600 text-white text-[13px] font-medium hover:bg-brand-700">Save Preferences</button>
      </div>
    </div>
  `);
}

function saveSettings() {
  const cur = document.getElementById('setting-currency')?.value;
  if (cur) state.currency = cur;
  saveState();
  closeModal();
  renderCurrentView();
  showToast('Workspace preferences saved');
}

function openConfirmDialog(title, message, onConfirm) {
  openModal(title, `
    <div class="space-y-5">
      <p class="text-[13.5px] text-slate-600 leading-relaxed">${escapeHTML(message)}</p>
      <div class="flex justify-end gap-2.5">
        <button type="button" onclick="closeModal()" class="h-10 px-4 rounded-full border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="button" id="confirm-modal-ok" class="h-10 px-5 rounded-full bg-rose-600 text-white text-[13px] font-medium hover:bg-rose-700 transition">Confirm</button>
      </div>
    </div>
  `);
  document.getElementById('confirm-modal-ok')?.addEventListener('click', () => {
    closeModal();
    onConfirm();
  });
}

function confirmResetData() {
  openConfirmDialog('Reset Default Data', 'This will clear all local changes and restore the original HEROES workspace dataset.', () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state = getDefaultState();
    activeConversationId = state.conversations[0]?.id || null;
    Object.values(tableUI).forEach(u => { u.page = 1; u.selected.clear(); });
    saveState();
    navigateTo('home');
    showToast('Workspace restored to default data');
  });
}

/* =========================================================================
   MASTER RENDER DISPATCHER & EVENT BINDING
   ========================================================================= */
function renderCurrentView() {
  renderNotifications();
  updateUnreadBadge();

  if (state.activeView === 'home') {
    const pSel = document.getElementById('income-period-select');
    const dSel = document.getElementById('proposal-date-select');
    if (pSel) pSel.value = state.incomePeriod;
    if (dSel) dSel.value = state.proposalDate;
    renderIncomeTracker();
    renderHomeRecentProjects();
    renderHomeConnect();
    renderProposalProgress();
    renderHomeTable();
  } else if (state.activeView === 'messages') {
    renderMessagesView();
  } else if (state.activeView === 'discover') {
    renderDiscoverView();
  } else if (state.activeView === 'wallet') {
    renderWalletView();
  } else if (state.activeView === 'projects') {
    renderProjectsView();
  }
  if (window.lucide) lucide.createIcons();
}

function bindEvents() {
  // Mobile drawer
  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileDrawer);
  document.getElementById('mobile-drawer-backdrop')?.addEventListener('click', closeMobileDrawer);

  // Topbar controls
  document.getElementById('btn-open-settings')?.addEventListener('click', () => { closeAllDropdowns(); openSettingsModal(); });
  document.getElementById('btn-toggle-notif')?.addEventListener('click', e => {
    e.stopPropagation();
    const dd = document.getElementById('notif-dropdown');
    const wasHidden = dd?.classList.contains('hidden');
    closeAllDropdowns();
    if (wasHidden && dd) dd.classList.remove('hidden');
  });
  document.getElementById('btn-toggle-profile')?.addEventListener('click', e => {
    e.stopPropagation();
    const dd = document.getElementById('profile-dropdown');
    const wasHidden = dd?.classList.contains('hidden');
    closeAllDropdowns();
    if (wasHidden && dd) dd.classList.remove('hidden');
  });

  // Global Search live popover
  const gSearch = document.getElementById('global-search-input');
  const gResults = document.getElementById('global-search-results');
  if (gSearch && gResults) {
    gSearch.addEventListener('input', () => {
      const q = gSearch.value.trim().toLowerCase();
      if (!q) { gResults.classList.add('hidden'); return; }
      const pMatches = state.projects.filter(p => p.title.toLowerCase().includes(q) || (p.client || '').toLowerCase().includes(q)).slice(0, 3);
      const cMatches = state.contacts.filter(c => c.name.toLowerCase().includes(q) || c.role.toLowerCase().includes(q)).slice(0, 3);
      const rows = [
        ...pMatches.map(p => `<button type="button" onclick="closeAllDropdowns(); openProjectDetail('${escapeHTML(p.id)}');" class="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between"><span class="text-[13px] font-medium text-slate-800">${escapeHTML(p.title)}</span><span class="text-[11px] text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">Project</span></button>`),
        ...cMatches.map(c => `<button type="button" onclick="closeAllDropdowns(); openContactDetail('${escapeHTML(c.id)}');" class="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between"><span class="text-[13px] font-medium text-slate-800">${escapeHTML(c.name)}</span><span class="text-[11px] text-accent-600 bg-accent-50 px-2 py-0.5 rounded-full">Specialist</span></button>`)
      ];
      gResults.innerHTML = rows.length ? rows.join('') : `<div class="px-4 py-3 text-[12.5px] text-slate-500">No results for "${escapeHTML(q)}"</div>`;
      gResults.classList.remove('hidden');
    });
  }

  // Close dropdowns / modals / drawers on outside click or Escape
  document.addEventListener('click', e => {
    if (!e.target.closest('#notif-wrapper') && !e.target.closest('#profile-wrapper') && !e.target.closest('#global-search-wrapper')) {
      closeAllDropdowns();
    }
  });
  document.getElementById('app-modal-backdrop')?.addEventListener('click', e => {
    if (e.target.id === 'app-modal-backdrop') closeModal();
  });
  document.getElementById('detail-drawer-backdrop')?.addEventListener('click', e => {
    if (e.target.id === 'detail-drawer-backdrop') closeDrawer();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeAllDropdowns();
      closeModal();
      closeDrawer();
      closeMobileDrawer();
    }
  });

  // Home chart filters
  document.getElementById('income-period-select')?.addEventListener('change', e => {
    state.incomePeriod = e.target.value;
    saveState();
    renderIncomeTracker();
  });
  document.getElementById('proposal-date-select')?.addEventListener('change', e => {
    state.proposalDate = e.target.value;
    saveState();
    renderProposalProgress();
  });

  // Home & Projects table filters
  ['home', 'projects'].forEach(scope => {
    const sIn = document.getElementById(scope === 'home' ? 'home-proj-search' : 'proj-page-search');
    const sFl = document.getElementById(scope === 'home' ? 'home-proj-status-filter' : 'proj-page-status-filter');
    const sAll = document.getElementById(scope === 'home' ? 'home-select-all' : 'proj-select-all');
    sIn?.addEventListener('input', e => { tableUI[scope].search = e.target.value; tableUI[scope].page = 1; renderProjectsTable(scope); });
    sFl?.addEventListener('change', e => { tableUI[scope].status = e.target.value; tableUI[scope].page = 1; renderProjectsTable(scope); });
    sAll?.addEventListener('change', e => {
      const filtered = getFilteredProjects(scope);
      const start = (tableUI[scope].page - 1) * state.rowsPerPage;
      const pageItems = filtered.slice(start, start + state.rowsPerPage);
      pageItems.forEach(p => e.target.checked ? tableUI[scope].selected.add(p.id) : tableUI[scope].selected.delete(p.id));
      renderProjectsTable(scope);
    });
  });

  // Messages form & search
  document.getElementById('msg-search-input')?.addEventListener('input', renderMessagesView);
  document.getElementById('msg-send-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const inp = document.getElementById('msg-reply-input');
    const text = (inp?.value || '').trim();
    const active = state.conversations.find(c => c.id === activeConversationId);
    if (!text || !active) return;
    active.messages.push({ sender: 'me', text, time: 'Just now' });
    active.lastTime = 'Just now';
    inp.value = '';
    saveState();
    renderMessagesView();
  });

  // Discover filters
  document.getElementById('disc-search-input')?.addEventListener('input', e => { tableUI.contacts.search = e.target.value; tableUI.contacts.page = 1; renderDiscoverTable(); });
  document.getElementById('disc-level-filter')?.addEventListener('change', e => { tableUI.contacts.level = e.target.value; tableUI.contacts.page = 1; renderDiscoverTable(); });
  document.getElementById('disc-select-all')?.addEventListener('change', e => {
    state.contacts.forEach(c => e.target.checked ? tableUI.contacts.selected.add(c.id) : tableUI.contacts.selected.delete(c.id));
    renderDiscoverTable();
  });

  // Wallet filters
  document.getElementById('wallet-chart-range')?.addEventListener('change', renderWalletView);
  document.getElementById('wallet-search-input')?.addEventListener('input', e => { tableUI.transactions.search = e.target.value; tableUI.transactions.page = 1; renderWalletTable(); });
  document.getElementById('wallet-status-filter')?.addEventListener('change', e => { tableUI.transactions.status = e.target.value; tableUI.transactions.page = 1; renderWalletTable(); });
  document.getElementById('wallet-select-all')?.addEventListener('change', e => {
    state.transactions.forEach(t => e.target.checked ? tableUI.transactions.selected.add(t.id) : tableUI.transactions.selected.delete(t.id));
    renderWalletTable();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  navigateTo(state.activeView || 'home');
});
