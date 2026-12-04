/**
 * P03 월 손익분기점 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 15-4. 입지별 손익분기점 분석 · 5. 손익분기점 계산 실습 / 93쪽
 * 제안 경로: /tools/03-monthly-break-even/
 */
(function () {
  'use strict';

  const DEFAULTS = {
    fixedCost: 500,     // 월 고정비 (만원)
    grossMargin: 20,    // 매출총이익률 (%)
    variableRate: 2,    // 매출연동 변동비율 (%)
  };

  const STORAGE_COMPARE_KEY = 'p03_monthly_bep_compare_v1';
  const STORAGE_THEME_KEY = 'p03_monthly_bep_theme_v1';

  const PRESETS = [
    {
      id: 'default',
      name: '교재 기본 실습',
      detail: '고정비 500만원 · 총이익률 20% · 변동비율 2%',
      fixedCost: 500,
      grossMargin: 20,
      variableRate: 2,
    },
    {
      id: 'station',
      name: '역세권 고임대료 입지',
      detail: '고정비 900만원 · 총이익률 28% · 변동비율 4%',
      fixedCost: 900,
      grossMargin: 28,
      variableRate: 4,
    },
    {
      id: 'delivery',
      name: '배달 비중 높은 소형 매장',
      detail: '고정비 350만원 · 총이익률 35% · 변동비율 15%',
      fixedCost: 350,
      grossMargin: 35,
      variableRate: 15,
    },
    {
      id: 'impossible',
      name: '산정 불가 예시 (공헌이익률 0% 이하)',
      detail: '고정비 500만원 · 총이익률 10% · 변동비율 12%',
      fixedCost: 500,
      grossMargin: 10,
      variableRate: 12,
    },
  ];

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),
    fixedCostInput: document.getElementById('fixed-cost-input'),
    fixedCostSlider: document.getElementById('fixed-cost-slider'),
    grossMarginInput: document.getElementById('gross-margin-input'),
    grossMarginSlider: document.getElementById('gross-margin-slider'),
    grossMarginBox: document.getElementById('gross-margin-box'),
    variableRateInput: document.getElementById('variable-rate-input'),
    variableRateSlider: document.getElementById('variable-rate-slider'),
    variableRateBox: document.getElementById('variable-rate-box'),

    cmValue: document.getElementById('cm-value'),
    cmSub: document.getElementById('cm-sub'),
    bepValue: document.getElementById('bep-value'),
    bepSub: document.getElementById('bep-sub'),
    statusNotice: document.getElementById('status-notice'),
    statusNoticeTitle: document.getElementById('status-notice-title'),
    statusNoticeBody: document.getElementById('status-notice-body'),

    structureCaption: document.getElementById('structure-caption'),
    barCogs: document.getElementById('bar-cogs'),
    barVar: document.getElementById('bar-var'),
    barCm: document.getElementById('bar-cm'),
    structureLegend: document.getElementById('structure-legend'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    stepCmVal: document.getElementById('step-cm-val'),
    stepCmFormula: document.getElementById('step-cm-formula'),
    stepBepVal: document.getElementById('step-bep-val'),
    stepBepFormula: document.getElementById('step-bep-formula'),
    stepDailyVal: document.getElementById('step-daily-val'),
    stepDailyFormula: document.getElementById('step-daily-formula'),

    presetList: document.getElementById('preset-list'),
    sensitivityBody: document.getElementById('sensitivity-body'),
    compareNameInput: document.getElementById('compare-name-input'),
    compareSaveBtn: document.getElementById('compare-save-btn'),
    compareTableWrap: document.getElementById('compare-table-wrap'),
  };

  /* ---------- State ---------- */
  const state = {
    savedSites: loadSavedSites(),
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

  function formatDecimal(num, digits) {
    return Number(num).toLocaleString('ko-KR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  function formatCleanNumber(num) {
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

  function parseField(raw) {
    const trimmed = String(raw).trim();
    if (trimmed === '') return { empty: true, value: NaN };
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return { empty: true, value: NaN };
    return { empty: false, value: n };
  }

  function evaluateBreakEven(rawFixed, rawGross, rawVar) {
    const f = parseField(rawFixed);
    const g = parseField(rawGross);
    const v = parseField(rawVar);

    if (f.empty || g.empty || v.empty) {
      return {
        status: 'empty',
        fixedCost: f.value,
        grossMargin: g.value,
        variableRate: v.value,
        contributionMargin: NaN,
        requiredSales: NaN,
        title: '입력값을 확인해 주세요',
        message: '월 고정비, 매출총이익률, 매출연동 변동비율에 모두 숫자를 입력해야 계산할 수 있습니다.',
      };
    }

    if (f.value < 0) {
      return {
        status: 'negative-fixed',
        fixedCost: f.value,
        grossMargin: g.value,
        variableRate: v.value,
        contributionMargin: roundPrecision(g.value - v.value, 6),
        requiredSales: NaN,
        title: '월 고정비는 0 이상이어야 합니다',
        message: '월 고정비에 음수가 입력되었습니다. 0 이상의 금액(만원)을 입력해 주세요.',
      };
    }

    if (g.value < 0 || g.value > 100 || v.value < 0 || v.value > 100) {
      return {
        status: 'invalid-rate',
        fixedCost: f.value,
        grossMargin: g.value,
        variableRate: v.value,
        contributionMargin: roundPrecision(g.value - v.value, 6),
        requiredSales: NaN,
        title: '비율은 0% ~ 100% 범위로 입력해 주세요',
        message: '매출총이익률과 매출연동 변동비율은 0% 이상 100% 이하의 값으로 입력해야 합니다.',
      };
    }

    const cm = roundPrecision(g.value - v.value, 6);

    if (cm <= 0) {
      return {
        status: 'impossible',
        fixedCost: f.value,
        grossMargin: g.value,
        variableRate: v.value,
        contributionMargin: cm,
        requiredSales: NaN,
        title: '손익분기점 산정 불가',
        message:
          '공헌이익률(' +
          cm.toFixed(2) +
          '%)이 0% 이하입니다. 매출이 발생해도 변동비가 매출총이익을 상쇄하거나 초과하므로 고정비를 회수할 수 없습니다. 매출총이익률을 높이거나 변동비율을 낮춰 보세요.',
      };
    }

    const exactSales = f.value / (cm / 100);
    return {
      status: 'ok',
      fixedCost: f.value,
      grossMargin: g.value,
      variableRate: v.value,
      contributionMargin: cm,
      requiredSales: exactSales,
      roundedSales: Math.round(exactSales),
      dailySales: exactSales / 30,
    };
  }

  /* ---------- Theme Management (Auto OS + Optional Toggle) ---------- */
  function getPreferredSystemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function applyTheme(mode) {
    const root = document.documentElement;
    if (mode === 'light' || mode === 'dark') {
      root.setAttribute('data-theme', mode);
    } else {
      root.removeAttribute('data-theme');
    }
    updateThemeToggleLabel();
  }

  function updateThemeToggleLabel() {
    const explicit = document.documentElement.getAttribute('data-theme');
    const effective = explicit || getPreferredSystemTheme();
    els.themeToggleLabel.textContent = effective === 'dark' ? '라이트 모드' : '다크 모드';
    els.themeToggleBtn.setAttribute(
      'aria-label',
      effective === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'
    );
  }

  function initTheme() {
    try {
      const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light' || saved === 'dark') {
        applyTheme(saved);
      } else {
        applyTheme('auto');
      }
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
    const current = explicit || getPreferredSystemTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch (_err) {
      // ignore
    }
  }

  /* ---------- Storage Helpers ---------- */
  function loadSavedSites() {
    try {
      const raw = window.localStorage.getItem(STORAGE_COMPARE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedSites() {
    try {
      window.localStorage.setItem(STORAGE_COMPARE_KEY, JSON.stringify(state.savedSites));
    } catch (_err) {
      // ignore
    }
  }

  /* ---------- Slider Fill Helper ---------- */
  function syncSliderVisual(slider, value) {
    const min = Number(slider.min);
    const max = Number(slider.max);
    const clamped = Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
    slider.value = String(clamped);
  }

  /* ---------- UI Renderers ---------- */
  function renderCalculation() {
    const rawFixed = els.fixedCostInput.value;
    const rawGross = els.grossMarginInput.value;
    const rawVar = els.variableRateInput.value;

    const res = evaluateBreakEven(rawFixed, rawGross, rawVar);

    // Sync sliders gently without overwriting user typing
    if (Number.isFinite(res.fixedCost)) syncSliderVisual(els.fixedCostSlider, res.fixedCost);
    if (Number.isFinite(res.grossMargin)) syncSliderVisual(els.grossMarginSlider, res.grossMargin);
    if (Number.isFinite(res.variableRate)) syncSliderVisual(els.variableRateSlider, res.variableRate);

    // Validation outlines
    els.fixedCostInput.classList.toggle(
      'is-invalid',
      res.status === 'negative-fixed' || (res.status === 'empty' && rawFixed.trim() === '')
    );
    els.grossMarginBox.classList.toggle(
      'is-invalid',
      (res.status === 'empty' && rawGross.trim() === '') ||
        (Number.isFinite(res.grossMargin) && (res.grossMargin < 0 || res.grossMargin > 100))
    );
    els.variableRateBox.classList.toggle(
      'is-invalid',
      (res.status === 'empty' && rawVar.trim() === '') ||
        (Number.isFinite(res.variableRate) && (res.variableRate < 0 || res.variableRate > 100))
    );

    if (res.status === 'ok') {
      const cmText = res.contributionMargin.toFixed(2) + '%';
      const salesText = formatInt(res.roundedSales) + '만원';
      const exactText = formatDecimal(res.requiredSales, 2) + '만원';
      const dailyText = formatInt(res.dailySales) + '만원';

      els.cmValue.textContent = cmText;
      els.cmValue.classList.remove('is-danger');
      els.cmSub.textContent =
        formatCleanNumber(res.grossMargin) +
        '% − ' +
        formatCleanNumber(res.variableRate) +
        '%';

      els.bepValue.textContent = salesText;
      els.bepValue.classList.add('is-accent');
      els.bepValue.classList.remove('is-danger');
      els.bepSub.textContent =
        '정확히 ' + exactText + ' · 일 평균 약 ' + dailyText + ' (30일 기준)';

      els.statusNotice.hidden = true;

      // Revenue Structure Bar
      const cogsPct = Math.max(0, roundPrecision(100 - res.grossMargin, 2));
      const varPct = Math.max(0, roundPrecision(res.variableRate, 2));
      const cmPct = Math.max(0, roundPrecision(res.contributionMargin, 2));

      els.barCogs.style.width = cogsPct + '%';
      els.barVar.style.width = varPct + '%';
      els.barCm.style.width = cmPct + '%';
      els.structureCaption.textContent = '매출 100% 중 고정비 회수 기여분 ' + cmText;
      els.structureLegend.innerHTML =
        '<span class="legend-chip"><span class="legend-dot" style="background:var(--bar-cogs)"></span>매출원가 <strong class="tabular">' +
        formatCleanNumber(cogsPct) +
        '%</strong></span>' +
        '<span class="legend-chip"><span class="legend-dot" style="background:var(--bar-var)"></span>변동비 <strong class="tabular">' +
        formatCleanNumber(varPct) +
        '%</strong></span>' +
        '<span class="legend-chip"><span class="legend-dot" style="background:var(--bar-cm)"></span>공헌이익률 <strong class="tabular">' +
        cmText +
        '</strong></span>';

      // Step-by-step Breakdown Card
      els.stepCmVal.textContent = cmText;
      els.stepCmFormula.textContent =
        '매출총이익률(' +
        formatCleanNumber(res.grossMargin) +
        '%) − 변동비율(' +
        formatCleanNumber(res.variableRate) +
        '%) = ' +
        cmText;

      els.stepBepVal.textContent = '약 ' + salesText;
      els.stepBepFormula.textContent =
        '월 고정비(' +
        formatCleanNumber(res.fixedCost) +
        '만원) ÷ ' +
        (res.contributionMargin / 100).toFixed(4) +
        ' = ' +
        exactText;

      els.stepDailyVal.textContent = '약 ' + dailyText + '/일';
      els.stepDailyFormula.textContent =
        '월 필요매출(' + salesText + ') ÷ 30일 기준 일평균 목표 매출';

      renderSensitivityTable(res);
    } else {
      // Incalculable or Input Error State
      const hasCm = Number.isFinite(res.contributionMargin);
      els.cmValue.textContent = hasCm ? res.contributionMargin.toFixed(2) + '%' : '—';
      els.cmValue.classList.toggle('is-danger', res.status === 'impossible');
      els.cmSub.textContent = hasCm
        ? formatCleanNumber(res.grossMargin) + '% − ' + formatCleanNumber(res.variableRate) + '%'
        : '유효한 비율을 입력해 주세요';

      if (res.status === 'impossible') {
        els.bepValue.textContent = '손익분기점 산정 불가';
        els.bepSub.textContent = '공헌이익률이 0% 이하입니다';
      } else {
        els.bepValue.textContent = '입력값 확인 필요';
        els.bepSub.textContent = '올바른 숫자를 입력하면 자동 계산됩니다';
      }
      els.bepValue.classList.remove('is-accent');
      els.bepValue.classList.add('is-danger');

      els.statusNotice.hidden = false;
      els.statusNotice.setAttribute(
        'data-kind',
        res.status === 'impossible' ? 'danger' : 'warn'
      );
      els.statusNoticeTitle.textContent = res.title;
      els.statusNoticeBody.textContent = res.message;

      // Reset bar gracefully
      els.barCogs.style.width = '0%';
      els.barVar.style.width = '0%';
      els.barCm.style.width = '0%';
      els.structureCaption.textContent =
        res.status === 'impossible'
          ? '변동비율이 매출총이익률 이상이어서 공헌이익이 발생하지 않습니다'
          : '입력값을 완성하면 매출 구성 비율이 표시됩니다';
      els.structureLegend.innerHTML = '';

      els.stepCmVal.textContent = hasCm ? res.contributionMargin.toFixed(2) + '%' : '—';
      els.stepCmFormula.textContent = '공헌이익률 = 매출총이익률 − 매출연동 변동비율';
      els.stepBepVal.textContent = res.status === 'impossible' ? '산정 불가' : '—';
      els.stepBepFormula.textContent = '공헌이익률이 0%를 초과해야 필요 월매출을 계산할 수 있습니다.';
      els.stepDailyVal.textContent = '—';
      els.stepDailyFormula.textContent = '—';

      renderSensitivityTable(null);
    }

    return res;
  }

  function renderPresets() {
    els.presetList.innerHTML = PRESETS.map(function (p) {
      const evalRes = evaluateBreakEven(p.fixedCost, p.grossMargin, p.variableRate);
      const badge =
        evalRes.status === 'ok'
          ? formatInt(evalRes.roundedSales) + '만원'
          : '산정 불가';
      return (
        '<button type="button" class="preset-row-btn" data-preset-id="' +
        p.id +
        '">' +
        '<span><span class="preset-name">' +
        escapeHtml(p.name) +
        '</span><span class="preset-detail">' +
        escapeHtml(p.detail) +
        '</span></span>' +
        '<span class="preset-result tabular' +
        (evalRes.status !== 'ok' ? ' is-danger' : '') +
        '">' +
        badge +
        '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderSensitivityTable(currentRes) {
    if (!currentRes || currentRes.status !== 'ok') {
      els.sensitivityBody.innerHTML =
        '<tr><td colspan="5" class="empty-compare">공헌이익률이 0%를 초과하는 유효한 조건을 입력하면 고정비 변화 시뮬레이션 표가 표시됩니다.</td></tr>';
      return;
    }

    const baseFixed = currentRes.fixedCost;
    const cm = currentRes.contributionMargin;
    const offsets = [-200, -100, 0, 100, 200];

    const rows = offsets
      .map(function (delta) {
        const testFixed = roundPrecision(baseFixed + delta, 2);
        if (testFixed < 0) return null;
        const req = testFixed / (cm / 100);
        const daily = req / 30;
        const label =
          delta === 0
            ? '현재 조건'
            : delta > 0
            ? '고정비 +' + delta + '만원'
            : '고정비 ' + delta + '만원';
        return (
          '<tr class="' +
          (delta === 0 ? 'is-current-row' : '') +
          '">' +
          '<td><strong>' +
          label +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNumber(testFixed) +
          '만원</td>' +
          '<td class="text-right tabular">' +
          cm.toFixed(2) +
          '%</td>' +
          '<td class="text-right tabular"><strong>' +
          formatInt(Math.round(req)) +
          '만원</strong></td>' +
          '<td class="text-right tabular">약 ' +
          formatInt(daily) +
          '만원/일</td>' +
          '</tr>'
        );
      })
      .filter(Boolean);

    els.sensitivityBody.innerHTML = rows.join('');
  }

  function renderSavedSites() {
    if (state.savedSites.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 입지 비교 항목이 없습니다. 상단 입력창에 입지명(예: A상권 1층, B골목 2층)을 적고 저장하면 여러 후보지의 손익분기점을 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rows = state.savedSites
      .map(function (item) {
        const evalRes = evaluateBreakEven(
          item.fixedCost,
          item.grossMargin,
          item.variableRate
        );
        const cmStr = Number.isFinite(evalRes.contributionMargin)
          ? evalRes.contributionMargin.toFixed(2) + '%'
          : '—';
        const bepStr =
          evalRes.status === 'ok'
            ? formatInt(evalRes.roundedSales) + '만원'
            : '산정 불가';
        const dailyStr =
          evalRes.status === 'ok' ? '약 ' + formatInt(evalRes.dailySales) + '만원' : '—';

        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(item.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNumber(item.fixedCost) +
          '만원</td>' +
          '<td class="text-right tabular">' +
          formatCleanNumber(item.grossMargin) +
          '% / ' +
          formatCleanNumber(item.variableRate) +
          '%</td>' +
          '<td class="text-right tabular">' +
          cmStr +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          bepStr +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          dailyStr +
          '</td>' +
          '<td class="text-right">' +
          '<span class="row-actions">' +
          '<button type="button" class="btn-text-link" data-load-site="' +
          escapeHtml(item.id) +
          '">불러오기</button>' +
          '<button type="button" class="btn-text-delete" data-del-site="' +
          escapeHtml(item.id) +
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
      '<th>입지 후보명</th>' +
      '<th class="text-right">월 고정비</th>' +
      '<th class="text-right">총이익률 / 변동비율</th>' +
      '<th class="text-right">공헌이익률</th>' +
      '<th class="text-right">필요 월매출</th>' +
      '<th class="text-right">일 평균 매출</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function setValues(fixedCost, grossMargin, variableRate) {
    els.fixedCostInput.value = String(fixedCost);
    els.grossMarginInput.value = String(grossMargin);
    els.variableRateInput.value = String(variableRate);
    renderCalculation();
  }

  function handleReset() {
    setValues(DEFAULTS.fixedCost, DEFAULTS.grossMargin, DEFAULTS.variableRate);
  }

  function buildCopySentence() {
    const res = evaluateBreakEven(
      els.fixedCostInput.value,
      els.grossMarginInput.value,
      els.variableRateInput.value
    );

    if (res.status === 'ok') {
      return (
        '월 고정비 ' +
        formatCleanNumber(res.fixedCost) +
        '만원, 매출총이익률 ' +
        formatCleanNumber(res.grossMargin) +
        '%, 매출연동 변동비율 ' +
        formatCleanNumber(res.variableRate) +
        '% → 공헌이익률 ' +
        res.contributionMargin.toFixed(2) +
        '%, 필요 월매출 약 ' +
        formatInt(res.roundedSales) +
        '만원'
      );
    }

    if (res.status === 'impossible') {
      return (
        '월 고정비 ' +
        formatCleanNumber(res.fixedCost) +
        '만원, 매출총이익률 ' +
        formatCleanNumber(res.grossMargin) +
        '%, 매출연동 변동비율 ' +
        formatCleanNumber(res.variableRate) +
        '% → 공헌이익률 ' +
        res.contributionMargin.toFixed(2) +
        '%, 손익분기점 산정 불가'
      );
    }

    return '월 손익분기점 계산: 유효한 입력값이 필요합니다.';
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
      // Clipboard completely unavailable
    }
  }

  function handleCopyResult() {
    const sentence = buildCopySentence();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(sentence)
        .then(showCopiedButtonState)
        .catch(function () {
          fallbackCopy(sentence);
        });
    } else {
      fallbackCopy(sentence);
    }
  }

  function handleSaveCompareSite() {
    const res = evaluateBreakEven(
      els.fixedCostInput.value,
      els.grossMarginInput.value,
      els.variableRateInput.value
    );
    if (res.status === 'empty' || res.status === 'negative-fixed' || res.status === 'invalid-rate') {
      return;
    }

    const name =
      els.compareNameInput.value.trim() ||
      '후보 입지 ' + (state.savedSites.length + 1);

    state.savedSites.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      fixedCost: res.fixedCost,
      grossMargin: res.grossMargin,
      variableRate: res.variableRate,
    });

    persistSavedSites();
    els.compareNameInput.value = '';
    renderSavedSites();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);

  els.fixedCostInput.addEventListener('input', renderCalculation);
  els.grossMarginInput.addEventListener('input', renderCalculation);
  els.variableRateInput.addEventListener('input', renderCalculation);

  els.fixedCostSlider.addEventListener('input', function () {
    els.fixedCostInput.value = els.fixedCostSlider.value;
    renderCalculation();
  });

  els.grossMarginSlider.addEventListener('input', function () {
    els.grossMarginInput.value = els.grossMarginSlider.value;
    renderCalculation();
  });

  els.variableRateSlider.addEventListener('input', function () {
    els.variableRateInput.value = els.variableRateSlider.value;
    renderCalculation();
  });

  els.copyBtn.addEventListener('click', handleCopyResult);
  els.resetBtn.addEventListener('click', handleReset);
  els.compareSaveBtn.addEventListener('click', handleSaveCompareSite);

  els.compareNameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveCompareSite();
    }
  });

  els.presetList.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-preset-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-preset-id');
    const preset = PRESETS.find(function (p) {
      return p.id === id;
    });
    if (!preset) return;
    setValues(preset.fixedCost, preset.grossMargin, preset.variableRate);
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-site]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-site');
      const found = state.savedSites.find(function (s) {
        return s.id === id;
      });
      if (!found) return;
      setValues(found.fixedCost, found.grossMargin, found.variableRate);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const delBtn = e.target.closest('[data-del-site]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-del-site');
      state.savedSites = state.savedSites.filter(function (s) {
        return s.id !== id;
      });
      persistSavedSites();
      renderSavedSites();
    }
  });

  /* ---------- Initialize ---------- */
  initTheme();
  renderPresets();
  renderCalculation();
  renderSavedSites();
})();
