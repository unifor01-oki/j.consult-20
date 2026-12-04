/**
 * P07 상품 포트폴리오 수익성 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 25-3. 상품 포트폴리오 수익성 시뮬레이션 / 146–149쪽
 * 제안 경로: /tools/07-product-portfolio/
 */
(function () {
  'use strict';

  const CATEGORIES = [
    { key: 'gold', name: '순금', colorVar: 'var(--cat-gold)' },
    { key: 'k18', name: '18K', colorVar: 'var(--cat-18k)' },
    { key: 'k14', name: '14K', colorVar: 'var(--cat-14k)' },
    { key: 'silver', name: '실버·기타', colorVar: 'var(--cat-silver)' },
  ];

  const DEFAULT_STATE = {
    totalInventory: 5000,
    items: {
      gold: { alloc: 40, margin: 6, turnover: 6 },
      k18: { alloc: 30, margin: 20, turnover: 3 },
      k14: { alloc: 20, margin: 25, turnover: 4 },
      silver: { alloc: 10, margin: 40, turnover: 5 },
    },
  };

  const PRESETS = [
    {
      id: 'default',
      name: '교재 기본형 (40/30/20/10)',
      totalInventory: 5000,
      items: {
        gold: { alloc: 40, margin: 6, turnover: 6 },
        k18: { alloc: 30, margin: 20, turnover: 3 },
        k14: { alloc: 20, margin: 25, turnover: 4 },
        silver: { alloc: 10, margin: 40, turnover: 5 },
      },
    },
    {
      id: 'fashion',
      name: '고마진 패션 강화형 (20/30/30/20)',
      totalInventory: 5000,
      items: {
        gold: { alloc: 20, margin: 6, turnover: 6 },
        k18: { alloc: 30, margin: 20, turnover: 3 },
        k14: { alloc: 30, margin: 25, turnover: 4 },
        silver: { alloc: 20, margin: 40, turnover: 5 },
      },
    },
    {
      id: 'gold-heavy',
      name: '순금 중심 거래소형 (60/20/15/5)',
      totalInventory: 5000,
      items: {
        gold: { alloc: 60, margin: 6, turnover: 6 },
        k18: { alloc: 20, margin: 20, turnover: 3 },
        k14: { alloc: 15, margin: 25, turnover: 4 },
        silver: { alloc: 5, margin: 40, turnover: 5 },
      },
    },
    {
      id: 'scale-up',
      name: '재고 확대형 (8,000만원)',
      totalInventory: 8000,
      items: {
        gold: { alloc: 35, margin: 6, turnover: 6 },
        k18: { alloc: 30, margin: 20, turnover: 3.5 },
        k14: { alloc: 20, margin: 25, turnover: 4.5 },
        silver: { alloc: 15, margin: 40, turnover: 5 },
      },
    },
  ];

  const STORAGE_COMPARE_KEY = 'p07_product_portfolio_compare_v1';
  const STORAGE_THEME_KEY = 'p07_product_portfolio_theme_v1';

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),
    presetBar: document.getElementById('preset-bar'),

    kpiSalesVal: document.getElementById('kpi-sales-val'),
    kpiSalesSub: document.getElementById('kpi-sales-sub'),
    kpiProfitVal: document.getElementById('kpi-profit-val'),
    kpiProfitSub: document.getElementById('kpi-profit-sub'),
    kpiMarginVal: document.getElementById('kpi-margin-val'),
    kpiMarginSub: document.getElementById('kpi-margin-sub'),
    kpiGmroiVal: document.getElementById('kpi-gmroi-val'),
    kpiGmroiSub: document.getElementById('kpi-gmroi-sub'),

    totalInvInput: document.getElementById('total-inv-input'),
    totalInvSlider: document.getElementById('total-inv-slider'),
    totalInvHelper: document.getElementById('total-inv-helper'),

    allocBar: document.getElementById('alloc-bar'),
    allocStatusText: document.getElementById('alloc-status-text'),
    normalizeBtn: document.getElementById('normalize-alloc-btn'),

    catRows: document.getElementById('cat-rows'),
    statusNotice: document.getElementById('status-notice'),
    statusNoticeTitle: document.getElementById('status-notice-title'),
    statusNoticeBody: document.getElementById('status-notice-body'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    vizContainer: document.getElementById('viz-container'),
    insightBox: document.getElementById('insight-box'),

    breakdownBody: document.getElementById('breakdown-body'),
    breakdownFoot: document.getElementById('breakdown-foot'),

    compareNameInput: document.getElementById('compare-name-input'),
    compareSaveBtn: document.getElementById('compare-save-btn'),
    compareTableWrap: document.getElementById('compare-table-wrap'),
  };

  /* ---------- App State ---------- */
  function cloneItems(items) {
    const out = {};
    CATEGORIES.forEach(function (c) {
      out[c.key] = {
        alloc: String(items[c.key].alloc),
        margin: String(items[c.key].margin),
        turnover: String(items[c.key].turnover),
      };
    });
    return out;
  }

  const state = {
    totalInventoryRaw: String(DEFAULT_STATE.totalInventory),
    items: cloneItems(DEFAULT_STATE.items),
    savedPortfolios: loadSavedPortfolios(),
    copyTimer: null,
  };

  /* ---------- Formatting & Calculation Helpers ---------- */
  function roundPrecision(num, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((num + Number.EPSILON) * factor) / factor;
  }

  function formatInt(num) {
    return Math.round(num).toLocaleString('ko-KR');
  }

  function formatCleanNum(num) {
    const rounded = roundPrecision(num, 2);
    return Number.isInteger(rounded)
      ? rounded.toLocaleString('ko-KR')
      : rounded.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseNum(raw) {
    const t = String(raw).trim();
    if (t === '') return { empty: true, val: NaN };
    const n = Number(t);
    if (!Number.isFinite(n)) return { empty: true, val: NaN };
    return { empty: false, val: n };
  }

  function evaluatePortfolio(totalInvRaw, itemsMap) {
    const invParsed = parseNum(totalInvRaw);
    const invValid = !invParsed.empty && invParsed.val >= 0;

    let allocSum = 0;
    let allocAllValid = true;
    let hasError = !invValid;
    const errors = [];

    if (!invValid) {
      errors.push('총 재고 금액은 0 이상의 숫자로 입력해 주세요.');
    }

    const rows = CATEGORIES.map(function (cat) {
      const raw = itemsMap[cat.key];
      const a = parseNum(raw.alloc);
      const m = parseNum(raw.margin);
      const t = parseNum(raw.turnover);

      const allocOk = !a.empty && a.val >= 0;
      const marginOk = !m.empty && m.val >= 0 && m.val < 100;
      const turnoverOk = !t.empty && t.val >= 0;

      if (allocOk) {
        allocSum += a.val;
      } else {
        allocAllValid = false;
        hasError = true;
        errors.push(cat.name + ' 배분율은 0 이상의 숫자를 입력해 주세요.');
      }

      if (!marginOk) {
        hasError = true;
        if (!m.empty && m.val >= 100) {
          errors.push(
            cat.name +
              ' 이익률(' +
              formatCleanNum(m.val) +
              '%)은 100% 이상이므로 연 매출을 산정할 수 없습니다. 100% 미만으로 입력해 주세요.'
          );
        } else {
          errors.push(cat.name + ' 이익률은 0% 이상 100% 미만으로 입력해 주세요.');
        }
      }

      if (!turnoverOk) {
        hasError = true;
        errors.push(cat.name + ' 회전율은 0 이상의 숫자를 입력해 주세요.');
      }

      const rowValid = invValid && allocOk && marginOk && turnoverOk;
      if (!rowValid) {
        return {
          cat: cat,
          valid: false,
          allocOk: allocOk,
          marginOk: marginOk,
          turnoverOk: turnoverOk,
          alloc: a.val,
          margin: m.val,
          turnover: t.val,
          inventory: invValid && allocOk ? (invParsed.val * a.val) / 100 : NaN,
          cogs: NaN,
          sales: NaN,
          profit: NaN,
          gmroi: NaN,
        };
      }

      const inventory = (invParsed.val * a.val) / 100;
      const cogs = inventory * t.val;
      const sales = cogs / (1 - m.val / 100);
      const profit = sales - cogs;
      const gmroi = inventory > 0 ? (profit / inventory) * 100 : 0;

      return {
        cat: cat,
        valid: true,
        allocOk: true,
        marginOk: true,
        turnoverOk: true,
        alloc: a.val,
        margin: m.val,
        turnover: t.val,
        inventory: inventory,
        cogs: cogs,
        sales: sales,
        profit: profit,
        gmroi: gmroi,
      };
    });

    allocSum = roundPrecision(allocSum, 2);
    const allocExact100 = allocAllValid && Math.abs(allocSum - 100) < 0.001;

    if (hasError) {
      return {
        valid: false,
        invValid: invValid,
        totalInventory: invParsed.val,
        allocSum: allocSum,
        allocExact100: allocExact100,
        errors: errors,
        rows: rows,
      };
    }

    // Exact floating-point summation BEFORE rounding (matches 검수 예시: 27,891만원 / 4,891만원)
    const totalAllocatedInv = rows.reduce(function (s, r) { return s + r.inventory; }, 0);
    const totalCogs = rows.reduce(function (s, r) { return s + r.cogs; }, 0);
    const totalSalesExact = rows.reduce(function (s, r) { return s + r.sales; }, 0);
    const totalProfitExact = rows.reduce(function (s, r) { return s + r.profit; }, 0);

    const totalSalesRounded = Math.round(totalSalesExact);
    const totalProfitRounded = Math.round(totalProfitExact);
    const blendedMargin = totalSalesExact > 0 ? (totalProfitExact / totalSalesExact) * 100 : 0;
    const avgTurnover = totalAllocatedInv > 0 ? totalCogs / totalAllocatedInv : 0;
    const totalGmroi = totalAllocatedInv > 0 ? (totalProfitExact / totalAllocatedInv) * 100 : 0;

    return {
      valid: true,
      invValid: true,
      totalInventory: invParsed.val,
      totalAllocatedInv: totalAllocatedInv,
      allocSum: allocSum,
      allocExact100: allocExact100,
      errors: [],
      rows: rows,
      totalCogs: totalCogs,
      totalSalesExact: totalSalesExact,
      totalProfitExact: totalProfitExact,
      totalSalesRounded: totalSalesRounded,
      totalProfitRounded: totalProfitRounded,
      blendedMargin: blendedMargin,
      avgTurnover: avgTurnover,
      totalGmroi: totalGmroi,
    };
  }

  /* ---------- Theme Management ---------- */
  function getSystemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function updateThemeToggleLabel() {
    const explicit = document.documentElement.getAttribute('data-theme');
    const active = explicit || getSystemTheme();
    els.themeToggleLabel.textContent = active === 'dark' ? '라이트 모드' : '다크 모드';
    els.themeToggleBtn.setAttribute(
      'aria-label',
      active === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'
    );
  }

  function applyTheme(mode) {
    if (mode === 'light' || mode === 'dark') {
      document.documentElement.setAttribute('data-theme', mode);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    updateThemeToggleLabel();
  }

  function initTheme() {
    try {
      const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
      applyTheme(saved === 'light' || saved === 'dark' ? saved : 'auto');
    } catch (_err) {
      applyTheme('auto');
    }
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) {
        mq.addEventListener('change', updateThemeToggleLabel);
      }
    }
  }

  function toggleTheme() {
    const explicit = document.documentElement.getAttribute('data-theme');
    const active = explicit || getSystemTheme();
    const next = active === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch (_err) {
      // ignore
    }
  }

  /* ---------- Storage Helpers ---------- */
  function loadSavedPortfolios() {
    try {
      const raw = window.localStorage.getItem(STORAGE_COMPARE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedPortfolios() {
    try {
      window.localStorage.setItem(
        STORAGE_COMPARE_KEY,
        JSON.stringify(state.savedPortfolios)
      );
    } catch (_err) {
      // ignore
    }
  }

  /* ---------- Initial Category Row DOM Builder (Preserves Input Focus!) ---------- */
  function buildCategoryInputsOnce() {
    els.catRows.innerHTML = CATEGORIES.map(function (c) {
      return (
        '<div class="cat-row" data-cat-row="' + c.key + '">' +
        '<div class="cat-name-cell">' +
        '<span class="cat-swatch" style="background:' + c.colorVar + '"></span>' +
        '<div>' +
        '<span class="cat-title">' + escapeHtml(c.name) + '</span>' +
        '<span id="inv-preview-' + c.key + '" class="cat-inv-preview tabular"></span>' +
        '</div>' +
        '</div>' +
        '<div class="cat-inputs-mobile-grid">' +
        '<div class="cell-field">' +
        '<label for="alloc-' + c.key + '" class="cell-mobile-label">배분율 (%)</label>' +
        '<div id="box-alloc-' + c.key + '" class="compact-input-box">' +
        '<input id="alloc-' + c.key + '" type="number" inputmode="decimal" min="0" max="100" step="5" data-cat="' + c.key + '" data-field="alloc" class="compact-input tabular" aria-label="' + c.name + ' 배분율" />' +
        '<span class="compact-unit">%</span>' +
        '</div>' +
        '</div>' +
        '<div class="cell-field">' +
        '<label for="margin-' + c.key + '" class="cell-mobile-label">이익률 (%)</label>' +
        '<div id="box-margin-' + c.key + '" class="compact-input-box">' +
        '<input id="margin-' + c.key + '" type="number" inputmode="decimal" min="0" max="99.9" step="1" data-cat="' + c.key + '" data-field="margin" class="compact-input tabular" aria-label="' + c.name + ' 매출총이익률" />' +
        '<span class="compact-unit">%</span>' +
        '</div>' +
        '</div>' +
        '<div class="cell-field">' +
        '<label for="turnover-' + c.key + '" class="cell-mobile-label">연 회전율 (회)</label>' +
        '<div id="box-turnover-' + c.key + '" class="compact-input-box">' +
        '<input id="turnover-' + c.key + '" type="number" inputmode="decimal" min="0" step="0.5" data-cat="' + c.key + '" data-field="turnover" class="compact-input tabular" aria-label="' + c.name + ' 연 회전율" />' +
        '<span class="compact-unit">회</span>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '</div>'
      );
    }).join('');
  }

  function syncInputsFromState() {
    els.totalInvInput.value = state.totalInventoryRaw;
    const invNum = Number(state.totalInventoryRaw);
    if (Number.isFinite(invNum)) {
      const clamped = Math.max(
        Number(els.totalInvSlider.min),
        Math.min(Number(els.totalInvSlider.max), invNum)
      );
      els.totalInvSlider.value = String(clamped);
    }

    CATEGORIES.forEach(function (c) {
      document.getElementById('alloc-' + c.key).value = state.items[c.key].alloc;
      document.getElementById('margin-' + c.key).value = state.items[c.key].margin;
      document.getElementById('turnover-' + c.key).value = state.items[c.key].turnover;
    });
  }

  /* ---------- Renderers ---------- */
  function renderPresets() {
    let html = '<span class="preset-bar-label">시나리오 바로 적용:</span>';
    PRESETS.forEach(function (p) {
      const isMatch =
        Number(state.totalInventoryRaw) === p.totalInventory &&
        CATEGORIES.every(function (c) {
          return (
            Number(state.items[c.key].alloc) === p.items[c.key].alloc &&
            Number(state.items[c.key].margin) === p.items[c.key].margin &&
            Number(state.items[c.key].turnover) === p.items[c.key].turnover
          );
        });
      html +=
        '<button type="button" class="preset-btn' +
        (isMatch ? ' is-active' : '') +
        '" data-preset-id="' +
        p.id +
        '">' +
        escapeHtml(p.name) +
        '</button>';
    });
    els.presetBar.innerHTML = html;
  }

  function renderAll() {
    const res = evaluatePortfolio(state.totalInventoryRaw, state.items);

    renderPresets();

    // Sync slider and helper
    if (res.invValid) {
      const clamped = Math.max(
        Number(els.totalInvSlider.min),
        Math.min(Number(els.totalInvSlider.max), res.totalInventory)
      );
      els.totalInvSlider.value = String(clamped);
      els.totalInvHelper.textContent =
        res.totalInventory >= 10000
          ? (res.totalInventory / 10000).toFixed(2).replace(/\.00$/, '') + '억원'
          : formatCleanNum(res.totalInventory) + '만원';
    } else {
      els.totalInvHelper.textContent = '';
    }
    els.totalInvInput.classList.toggle('is-invalid', !res.invValid);

    // Allocation sum bar
    const diff = roundPrecision(res.allocSum - 100, 2);
    if (res.allocExact100) {
      els.allocBar.setAttribute('data-state', 'ok');
      els.allocStatusText.textContent = '배분 합계: 100% (적정)';
      els.normalizeBtn.hidden = true;
    } else {
      els.allocBar.setAttribute('data-state', 'warn');
      const diffMsg =
        diff > 0
          ? formatCleanNum(diff) + '% 초과'
          : formatCleanNum(Math.abs(diff)) + '% 부족';
      els.allocStatusText.textContent =
        '배분 합계: ' + formatCleanNum(res.allocSum) + '% (' + diffMsg + ' · 100% 확인 필요)';
      els.normalizeBtn.hidden = false;
    }

    // Per-row previews & error highlights
    res.rows.forEach(function (r) {
      const k = r.cat.key;
      const previewEl = document.getElementById('inv-preview-' + k);
      previewEl.textContent = Number.isFinite(r.inventory)
        ? '재고 ' + formatCleanNum(r.inventory) + '만원'
        : '재고 -';

      document.getElementById('box-alloc-' + k).classList.toggle('is-invalid', !r.allocOk);
      document.getElementById('box-margin-' + k).classList.toggle('is-invalid', !r.marginOk);
      document.getElementById('box-turnover-' + k).classList.toggle('is-invalid', !r.turnoverOk);
    });

    // Validation alert notice
    if (!res.valid) {
      els.statusNotice.hidden = false;
      els.statusNoticeTitle.textContent = '계산 제한 — 입력값을 확인해 주세요';
      els.statusNoticeBody.textContent = res.errors[0];
    } else {
      els.statusNotice.hidden = true;
    }

    // Top 4 KPI Cards
    if (res.valid) {
      els.kpiSalesVal.textContent = formatInt(res.totalSalesRounded) + '만원';
      els.kpiSalesVal.className = 'kpi-card-val is-accent tabular';
      els.kpiSalesSub.textContent =
        '월 평균 약 ' + formatInt(res.totalSalesExact / 12) + '만원 · 원가 ' + formatInt(res.totalCogs) + '만원';

      els.kpiProfitVal.textContent = formatInt(res.totalProfitRounded) + '만원';
      els.kpiProfitVal.className = 'kpi-card-val is-ok tabular';
      els.kpiProfitSub.textContent =
        '월 평균 약 ' + formatInt(res.totalProfitExact / 12) + '만원 (합산 후 반올림)';

      els.kpiMarginVal.textContent = res.blendedMargin.toFixed(2) + '%';
      els.kpiMarginVal.className = 'kpi-card-val tabular';
      els.kpiMarginSub.textContent = '가중 평균 매출총이익률 (총이익 ÷ 총매출)';

      els.kpiGmroiVal.textContent = res.totalGmroi.toFixed(1) + '%';
      els.kpiGmroiVal.className = 'kpi-card-val tabular';
      els.kpiGmroiSub.textContent =
        '재고 1원당 총이익 · 평균 회전 ' + res.avgTurnover.toFixed(2) + '회';
    } else {
      els.kpiSalesVal.textContent = '산정 불가';
      els.kpiSalesVal.className = 'kpi-card-val is-danger';
      els.kpiSalesSub.textContent = '이익률 100% 미만 및 유효 숫자 필요';

      els.kpiProfitVal.textContent = '산정 불가';
      els.kpiProfitVal.className = 'kpi-card-val is-danger';
      els.kpiProfitSub.textContent = '입력 오류 항목을 수정해 주세요';

      els.kpiMarginVal.textContent = '-';
      els.kpiMarginVal.className = 'kpi-card-val tabular';
      els.kpiMarginSub.textContent = '-';

      els.kpiGmroiVal.textContent = '-';
      els.kpiGmroiVal.className = 'kpi-card-val tabular';
      els.kpiGmroiSub.textContent = '-';
    }

    renderVizPanel(res);
    renderBreakdownTable(res);
    return res;
  }

  function renderStackedMetric(title, totalLabel, rows, getValue, totalVal) {
    const segs = rows
      .map(function (r) {
        const val = getValue(r);
        const pct = totalVal > 0 && Number.isFinite(val) ? (val / totalVal) * 100 : 0;
        return (
          '<div class="stacked-seg" style="width:' +
          pct.toFixed(2) +
          '%;background:' +
          r.cat.colorVar +
          '" title="' +
          escapeHtml(r.cat.name) +
          ': ' +
          pct.toFixed(1) +
          '%"></div>'
        );
      })
      .join('');

    const legend = rows
      .map(function (r) {
        const val = getValue(r);
        const pct = totalVal > 0 && Number.isFinite(val) ? (val / totalVal) * 100 : 0;
        return (
          '<span class="legend-item">' +
          '<span class="legend-swatch" style="background:' +
          r.cat.colorVar +
          '"></span>' +
          '<span>' +
          escapeHtml(r.cat.name) +
          '</span>' +
          '<strong class="tabular">' +
          pct.toFixed(1) +
          '%</strong>' +
          '</span>'
        );
      })
      .join('');

    return (
      '<div class="viz-group">' +
      '<div class="viz-head">' +
      '<span class="viz-label">' +
      title +
      '</span>' +
      '<span class="viz-total tabular">' +
      totalLabel +
      '</span>' +
      '</div>' +
      '<div class="stacked-track">' +
      segs +
      '</div>' +
      '<div class="viz-legend">' +
      legend +
      '</div>' +
      '</div>'
    );
  }

  function renderVizPanel(res) {
    if (!res.valid) {
      els.vizContainer.innerHTML =
        '<div class="empty-compare">유효한 배분율·이익률(100% 미만)·회전율을 입력하면 재고·매출·매출총이익 비중 비교 막대가 표시됩니다.</div>';
      els.insightBox.innerHTML = '';
      return;
    }

    els.vizContainer.innerHTML =
      renderStackedMetric(
        '1. 재고 배분 비중',
        formatCleanNum(res.totalAllocatedInv) + '만원',
        res.rows,
        function (r) { return r.inventory; },
        res.totalAllocatedInv
      ) +
      renderStackedMetric(
        '2. 연 매출 기여 비중',
        formatInt(res.totalSalesRounded) + '만원',
        res.rows,
        function (r) { return r.sales; },
        res.totalSalesExact
      ) +
      renderStackedMetric(
        '3. 연 매출총이익 기여 비중',
        formatInt(res.totalProfitRounded) + '만원',
        res.rows,
        function (r) { return r.profit; },
        res.totalProfitExact
      );

    // Dynamic portfolio insight
    const sortedByProfit = res.rows.slice().sort(function (a, b) {
      return b.profit - a.profit;
    });
    const sortedByGmroi = res.rows
      .filter(function (r) { return r.inventory > 0; })
      .sort(function (a, b) { return b.gmroi - a.gmroi; });

    const topProfit = sortedByProfit[0];
    const topGmroi = sortedByGmroi[0];

    const topProfitShare =
      res.totalProfitExact > 0
        ? ((topProfit.profit / res.totalProfitExact) * 100).toFixed(1)
        : '0.0';
    const topInvShare =
      res.totalAllocatedInv > 0
        ? ((topProfit.inventory / res.totalAllocatedInv) * 100).toFixed(1)
        : '0.0';

    let insightHtml =
      '<p><strong>핵심 이익 기여 품목:</strong> <strong>' +
      escapeHtml(topProfit.cat.name) +
      '</strong>은 재고 비중 <span class="tabular">' +
      topInvShare +
      '%</span>로 전체 매출총이익의 <strong class="tabular">' +
      topProfitShare +
      '% (' +
      formatInt(topProfit.profit) +
      '만원)</strong>을 창출합니다.</p>';

    if (topGmroi) {
      insightHtml +=
        '<p><strong>재고 효율(GMROI) 최고 품목:</strong> <strong>' +
        escapeHtml(topGmroi.cat.name) +
        '</strong>은 투자 재고 대비 연 총이익률 <strong class="tabular">' +
        topGmroi.gmroi.toFixed(1) +
        '%</strong>를 기록합니다.</p>';
    }

    if (!res.allocExact100) {
      insightHtml +=
        '<p class="txt-danger">현재 배분 합계가 ' +
        formatCleanNum(res.allocSum) +
        '%입니다. 정확한 총 재고 배분 비교를 위해 합계를 100%로 맞춰 주세요.</p>';
    }

    els.insightBox.innerHTML = insightHtml;
  }

  function renderBreakdownTable(res) {
    els.breakdownBody.innerHTML = res.rows
      .map(function (r) {
        if (!r.valid) {
          return (
            '<tr>' +
            '<td><span class="cat-swatch" style="display:inline-block;margin-right:7px;background:' +
            r.cat.colorVar +
            '"></span><strong>' +
            escapeHtml(r.cat.name) +
            '</strong></td>' +
            '<td class="text-right tabular">' +
            (r.allocOk ? formatCleanNum(r.alloc) + '%' : '-') +
            '</td>' +
            '<td class="text-right tabular">' +
            (Number.isFinite(r.inventory) ? formatCleanNum(r.inventory) + '만원' : '-') +
            '</td>' +
            '<td class="text-right tabular">' +
            (r.turnoverOk ? formatCleanNum(r.turnover) + '회' : '-') +
            '</td>' +
            '<td class="text-right tabular">-</td>' +
            '<td class="text-right txt-danger">' +
            (!r.marginOk && Number.isFinite(r.margin) && r.margin >= 100
              ? '100% 이상 제한'
              : '입력 확인') +
            '</td>' +
            '<td class="text-right txt-danger">산정 불가</td>' +
            '<td class="text-right txt-danger">산정 불가</td>' +
            '<td class="text-right tabular">-</td>' +
            '</tr>'
          );
        }

        const profitShare =
          res.totalProfitExact > 0
            ? ((r.profit / res.totalProfitExact) * 100).toFixed(1)
            : '0.0';

        return (
          '<tr>' +
          '<td><span class="cat-swatch" style="display:inline-block;margin-right:7px;background:' +
          r.cat.colorVar +
          '"></span><strong>' +
          escapeHtml(r.cat.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(r.alloc) +
          '%</td>' +
          '<td class="text-right tabular">' +
          formatInt(r.inventory) +
          '만원</td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(r.turnover) +
          '회</td>' +
          '<td class="text-right tabular">' +
          formatInt(r.cogs) +
          '만원</td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(r.margin) +
          '%</td>' +
          '<td class="text-right tabular"><strong>' +
          formatInt(r.sales) +
          '만원</strong></td>' +
          '<td class="text-right tabular txt-ok">' +
          formatInt(r.profit) +
          '만원 <span class="sub-inline">(' +
          profitShare +
          '%)</span></td>' +
          '<td class="text-right tabular">' +
          r.gmroi.toFixed(1) +
          '%</td>' +
          '</tr>'
        );
      })
      .join('');

    if (res.valid) {
      els.breakdownFoot.innerHTML =
        '<tr>' +
        '<td>합계</td>' +
        '<td class="text-right tabular">' +
        formatCleanNum(res.allocSum) +
        '%</td>' +
        '<td class="text-right tabular">' +
        formatInt(res.totalAllocatedInv) +
        '만원</td>' +
        '<td class="text-right tabular">평균 ' +
        res.avgTurnover.toFixed(2) +
        '회</td>' +
        '<td class="text-right tabular">' +
        formatInt(res.totalCogs) +
        '만원</td>' +
        '<td class="text-right tabular">' +
        res.blendedMargin.toFixed(2) +
        '%</td>' +
        '<td class="text-right tabular" style="color:var(--accent)">' +
        formatInt(res.totalSalesRounded) +
        '만원</td>' +
        '<td class="text-right tabular txt-ok">' +
        formatInt(res.totalProfitRounded) +
        '만원</td>' +
        '<td class="text-right tabular">' +
        res.totalGmroi.toFixed(1) +
        '%</td>' +
        '</tr>';
    } else {
      els.breakdownFoot.innerHTML =
        '<tr>' +
        '<td>합계</td>' +
        '<td class="text-right tabular">' +
        formatCleanNum(res.allocSum) +
        '%</td>' +
        '<td colspan="7" class="text-right txt-danger">입력 제한 항목을 수정하면 합계가 산출됩니다</td>' +
        '</tr>';
    }
  }

  function renderSavedPortfolios() {
    if (state.savedPortfolios.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 포트폴리오 시나리오가 없습니다. 배분율을 조정한 뒤 상단 입력창에 전략명을 입력해 저장하면 연 매출과 매출총이익 변화를 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rowsHtml = state.savedPortfolios
      .map(function (p) {
        const res = evaluatePortfolio(String(p.totalInventory), p.items);
        const allocStr = CATEGORIES.map(function (c) {
          return formatCleanNum(Number(p.items[c.key].alloc));
        }).join('/');

        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(p.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatInt(p.totalInventory) +
          '만원</td>' +
          '<td class="text-right mono tabular">' +
          allocStr +
          '%</td>' +
          '<td class="text-right tabular"><strong>' +
          (res.valid ? formatInt(res.totalSalesRounded) + '만원' : '산정 불가') +
          '</strong></td>' +
          '<td class="text-right tabular txt-ok">' +
          (res.valid ? formatInt(res.totalProfitRounded) + '만원' : '-') +
          '</td>' +
          '<td class="text-right tabular">' +
          (res.valid ? res.blendedMargin.toFixed(2) + '%' : '-') +
          '</td>' +
          '<td class="text-right tabular">' +
          (res.valid ? res.totalGmroi.toFixed(1) + '%' : '-') +
          '</td>' +
          '<td class="text-right">' +
          '<span class="row-actions">' +
          '<button type="button" class="btn-text-link" data-load-id="' +
          escapeHtml(p.id) +
          '">불러오기</button>' +
          '<button type="button" class="btn-text-delete" data-del-id="' +
          escapeHtml(p.id) +
          '">삭제</button>' +
          '</span>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    els.compareTableWrap.innerHTML =
      '<table class="data-table">' +
      '<thead><tr>' +
      '<th>포트폴리오 전략명</th>' +
      '<th class="text-right">총 재고</th>' +
      '<th class="text-right">배분 (순금/18K/14K/실버)</th>' +
      '<th class="text-right">연 매출</th>' +
      '<th class="text-right">연 매출총이익</th>' +
      '<th class="text-right">평균 이익률</th>' +
      '<th class="text-right">GMROI</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rowsHtml +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function applyPresetData(totalInventory, items) {
    state.totalInventoryRaw = String(totalInventory);
    state.items = cloneItems(items);
    syncInputsFromState();
    renderAll();
  }

  function handleReset() {
    applyPresetData(DEFAULT_STATE.totalInventory, DEFAULT_STATE.items);
  }

  function handleNormalizeAllocations() {
    const vals = CATEGORIES.map(function (c) {
      const n = Number(state.items[c.key].alloc);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    const sum = vals.reduce(function (a, b) { return a + b; }, 0);

    if (sum <= 0) {
      // Equal split 25% each
      CATEGORIES.forEach(function (c) {
        state.items[c.key].alloc = '25';
      });
    } else {
      let running = 0;
      CATEGORIES.forEach(function (c, idx) {
        if (idx === CATEGORIES.length - 1) {
          const rem = Math.max(0, roundPrecision(100 - running, 1));
          state.items[c.key].alloc = String(rem);
        } else {
          const scaled = roundPrecision((vals[idx] / sum) * 100, 1);
          running += scaled;
          state.items[c.key].alloc = String(scaled);
        }
      });
    }

    syncInputsFromState();
    renderAll();
  }

  function buildCopyText() {
    const res = evaluatePortfolio(state.totalInventoryRaw, state.items);
    if (!res.valid) {
      return '상품 포트폴리오 수익성 계산: 유효한 입력값이 필요합니다.';
    }

    const lines = [
      '[상품 포트폴리오 수익성 시뮬레이션]',
      '총 재고: ' + formatInt(res.totalInventory) + '만원 (배분 합계 ' + formatCleanNum(res.allocSum) + '%)',
    ];
    res.rows.forEach(function (r) {
      lines.push(
        '- ' +
          r.cat.name +
          ': 배분 ' +
          formatCleanNum(r.alloc) +
          '%(' +
          formatInt(r.inventory) +
          '만원), 이익률 ' +
          formatCleanNum(r.margin) +
          '%, 회전 ' +
          formatCleanNum(r.turnover) +
          '회 → 연 매출 ' +
          formatInt(r.sales) +
          '만원, 매출총이익 ' +
          formatInt(r.profit) +
          '만원'
      );
    });
    lines.push(
      '합계(반올림): 연 매출 ' +
        formatInt(res.totalSalesRounded) +
        '만원, 연 매출총이익 ' +
        formatInt(res.totalProfitRounded) +
        '만원 (평균 이익률 ' +
        res.blendedMargin.toFixed(2) +
        '%, GMROI ' +
        res.totalGmroi.toFixed(1) +
        '%)'
    );
    return lines.join('\n');
  }

  function showCopiedButtonState() {
    if (state.copyTimer) window.clearTimeout(state.copyTimer);
    els.copyBtn.classList.add('is-copied');
    els.copyBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>' +
      '<span>복사되었습니다</span>';

    state.copyTimer = window.setTimeout(function () {
      els.copyBtn.classList.remove('is-copied');
      els.copyBtn.innerHTML =
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>' +
        '<span>계산결과 복사</span>';
      state.copyTimer = null;
    }, 2000);
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) showCopiedButtonState();
    } catch (_err) {
      // Clipboard unavailable
    }
  }

  function handleCopyResult() {
    const text = buildCopyText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(showCopiedButtonState)
        .catch(function () {
          fallbackCopy(text);
        });
    } else {
      fallbackCopy(text);
    }
  }

  function handleSavePortfolio() {
    const res = evaluatePortfolio(state.totalInventoryRaw, state.items);
    if (!res.valid) return;

    const name =
      els.compareNameInput.value.trim() ||
      '전략 ' + (state.savedPortfolios.length + 1);

    state.savedPortfolios.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      totalInventory: res.totalInventory,
      items: cloneItems(state.items),
    });

    persistSavedPortfolios();
    els.compareNameInput.value = '';
    renderSavedPortfolios();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);

  els.totalInvInput.addEventListener('input', function () {
    state.totalInventoryRaw = els.totalInvInput.value;
    renderAll();
  });

  els.totalInvSlider.addEventListener('input', function () {
    state.totalInventoryRaw = els.totalInvSlider.value;
    els.totalInvInput.value = els.totalInvSlider.value;
    renderAll();
  });

  els.catRows.addEventListener('input', function (e) {
    const input = e.target.closest('input[data-cat]');
    if (!input) return;
    const cat = input.getAttribute('data-cat');
    const field = input.getAttribute('data-field');
    state.items[cat][field] = input.value;
    renderAll();
  });

  els.normalizeBtn.addEventListener('click', handleNormalizeAllocations);
  els.copyBtn.addEventListener('click', handleCopyResult);
  els.resetBtn.addEventListener('click', handleReset);
  els.compareSaveBtn.addEventListener('click', handleSavePortfolio);

  els.compareNameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSavePortfolio();
    }
  });

  els.presetBar.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-preset-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-preset-id');
    const found = PRESETS.find(function (p) { return p.id === id; });
    if (!found) return;
    applyPresetData(found.totalInventory, found.items);
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const found = state.savedPortfolios.find(function (p) { return p.id === id; });
      if (!found) return;
      applyPresetData(found.totalInventory, found.items);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-del-id');
      state.savedPortfolios = state.savedPortfolios.filter(function (p) {
        return p.id !== id;
      });
      persistSavedPortfolios();
      renderSavedPortfolios();
    }
  });

  /* ---------- Initialize ---------- */
  initTheme();
  buildCategoryInputsOnce();
  syncInputsFromState();
  renderAll();
  renderSavedPortfolios();
})();
