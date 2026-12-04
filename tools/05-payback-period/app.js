/**
 * P05 단순 투자금 회수기간 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 20-4. 투자금 회수기간 분석 · 4. 투자금 회수기간 시뮬레이션 / 119쪽
 * 제안 경로: /tools/05-payback-period/
 */
(function () {
  'use strict';

  const DEFAULTS = {
    investment: 10000,   // 회수대상 투자금 (만원)
    monthlyInflow: 250,  // 월 순현금유입 (만원)
  };

  const STORAGE_COMPARE_KEY = 'p05_payback_period_compare_v1';
  const STORAGE_THEME_KEY = 'p05_payback_period_theme_v1';

  const PRESETS = [
    {
      id: 'default',
      name: '교재 기본 실습',
      detail: '투자금 10,000만원 · 월 순현금유입 250만원',
      investment: 10000,
      monthlyInflow: 250,
    },
    {
      id: 'fast',
      name: '소자본 빠른 회수형',
      detail: '투자금 5,000만원 · 월 순현금유입 250만원',
      investment: 5000,
      monthlyInflow: 250,
    },
    {
      id: 'large',
      name: '대형 매장 장기 회수형',
      detail: '투자금 20,000만원 · 월 순현금유입 350만원',
      investment: 20000,
      monthlyInflow: 350,
    },
    {
      id: 'impossible',
      name: '산정 불가 예시 (순현금유입 0 이하)',
      detail: '투자금 10,000만원 · 월 순현금유입 0만원',
      investment: 10000,
      monthlyInflow: 0,
    },
  ];

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),

    investmentInput: document.getElementById('investment-input'),
    investmentSlider: document.getElementById('investment-slider'),
    investmentHelper: document.getElementById('investment-helper'),

    inflowInput: document.getElementById('inflow-input'),
    inflowSlider: document.getElementById('inflow-slider'),
    inflowHelper: document.getElementById('inflow-helper'),

    monthsValue: document.getElementById('months-value'),
    monthsSub: document.getElementById('months-sub'),
    yearsValue: document.getElementById('years-value'),
    yearsSub: document.getElementById('years-sub'),

    statusNotice: document.getElementById('status-notice'),
    statusNoticeTitle: document.getElementById('status-notice-title'),
    statusNoticeBody: document.getElementById('status-notice-body'),

    timelineCaption: document.getElementById('timeline-caption'),
    timelineFill: document.getElementById('timeline-fill'),
    milestoneStrip: document.getElementById('milestone-strip'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    stepMonthsVal: document.getElementById('step-months-val'),
    stepMonthsFormula: document.getElementById('step-months-formula'),
    stepYearsVal: document.getElementById('step-years-val'),
    stepYearsFormula: document.getElementById('step-years-formula'),
    stepRoiVal: document.getElementById('step-roi-val'),
    stepRoiFormula: document.getElementById('step-roi-formula'),

    presetList: document.getElementById('preset-list'),
    simulationBody: document.getElementById('simulation-body'),
    compareNameInput: document.getElementById('compare-name-input'),
    compareSaveBtn: document.getElementById('compare-save-btn'),
    compareTableWrap: document.getElementById('compare-table-wrap'),
  };

  /* ---------- State ---------- */
  const state = {
    savedItems: loadSavedItems(),
    copyTimer: null,
  };

  /* ---------- Formatting & Calculation Helpers ---------- */
  function roundPrecision(num, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((num + Number.EPSILON) * factor) / factor;
  }

  function formatCleanNum(num) {
    const rounded = roundPrecision(num, 2);
    return Number.isInteger(rounded)
      ? rounded.toLocaleString('ko-KR')
      : rounded.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  function formatEokMan(manwon) {
    if (!Number.isFinite(manwon) || manwon < 0) return '';
    if (manwon >= 10000) {
      const eok = Math.floor(manwon / 10000);
      const rem = roundPrecision(manwon % 10000, 1);
      return rem > 0 ? eok + '억 ' + formatCleanNum(rem) + '만원' : eok + '억원';
    }
    return formatCleanNum(manwon) + '만원';
  }

  function formatYearMonthBreakdown(totalMonths) {
    const roundedMonths = Math.round(totalMonths);
    const y = Math.floor(roundedMonths / 12);
    const m = roundedMonths % 12;
    if (y === 0) return m + '개월';
    if (m === 0) return y + '년';
    return y + '년 ' + m + '개월';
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

  function evaluatePayback(rawInvestment, rawInflow) {
    const inv = parseField(rawInvestment);
    const inf = parseField(rawInflow);

    if (inv.empty || inf.empty) {
      return {
        status: 'empty',
        investment: inv.value,
        monthlyInflow: inf.value,
        title: '입력값을 확인해 주세요',
        message: '회수대상 투자금과 월 순현금유입을 모두 숫자로 입력해야 계산할 수 있습니다.',
      };
    }

    if (inv.value < 0) {
      return {
        status: 'negative-investment',
        investment: inv.value,
        monthlyInflow: inf.value,
        title: '투자금은 0 이상이어야 합니다',
        message: '회수대상 투자금에 음수가 입력되었습니다. 0 이상의 금액(만원)을 입력해 주세요.',
      };
    }

    if (inf.value <= 0) {
      return {
        status: 'impossible',
        investment: inv.value,
        monthlyInflow: inf.value,
        title: '회수기간 산정 불가',
        message:
          '월 순현금유입이 ' +
          formatCleanNum(inf.value) +
          '만원으로 0 이하입니다. 매월 현금이 유입되지 않거나 적자가 지속되면 투자금을 회수할 수 없습니다.',
      };
    }

    const months = inv.value / inf.value;
    const years = months / 12;
    const annualInflow = inf.value * 12;
    const simpleRoi = inv.value > 0 ? (annualInflow / inv.value) * 100 : null;

    return {
      status: 'ok',
      investment: inv.value,
      monthlyInflow: inf.value,
      months: months,
      years: years,
      annualInflow: annualInflow,
      simpleRoi: simpleRoi,
    };
  }

  /* ---------- Theme Management (Auto OS + Manual Toggle) ---------- */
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
  function loadSavedItems() {
    try {
      const raw = window.localStorage.getItem(STORAGE_COMPARE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedItems() {
    try {
      window.localStorage.setItem(STORAGE_COMPARE_KEY, JSON.stringify(state.savedItems));
    } catch (_err) {
      // ignore
    }
  }

  function syncSlider(slider, val) {
    if (!Number.isFinite(val)) return;
    const min = Number(slider.min);
    const max = Number(slider.max);
    slider.value = String(Math.max(min, Math.min(max, val)));
  }

  /* ---------- UI Renderers ---------- */
  function renderCalculation() {
    const rawInv = els.investmentInput.value;
    const rawInf = els.inflowInput.value;
    const res = evaluatePayback(rawInv, rawInf);

    syncSlider(els.investmentSlider, res.investment);
    syncSlider(els.inflowSlider, res.monthlyInflow);

    els.investmentHelper.textContent =
      Number.isFinite(res.investment) && res.investment >= 0
        ? formatEokMan(res.investment)
        : '';
    els.inflowHelper.textContent =
      Number.isFinite(res.monthlyInflow)
        ? '연 환산 ' + formatEokMan(Math.max(0, res.monthlyInflow * 12))
        : '';

    els.investmentInput.classList.toggle(
      'is-invalid',
      res.status === 'negative-investment' || (res.status === 'empty' && rawInv.trim() === '')
    );
    els.inflowInput.classList.toggle(
      'is-invalid',
      res.status === 'impossible' || (res.status === 'empty' && rawInf.trim() === '')
    );

    if (res.status === 'ok') {
      const monthsStr = res.months.toFixed(1) + '개월';
      const yearsStr = '약 ' + res.years.toFixed(2) + '년';

      els.monthsValue.textContent = monthsStr;
      els.monthsValue.classList.remove('is-danger');
      els.monthsSub.textContent =
        '약 ' +
        formatYearMonthBreakdown(res.months) +
        ' · ' +
        formatCleanNum(res.investment) +
        ' ÷ ' +
        formatCleanNum(res.monthlyInflow);

      els.yearsValue.textContent = yearsStr;
      els.yearsValue.classList.add('is-accent');
      els.yearsValue.classList.remove('is-danger');
      els.yearsSub.textContent =
        monthsStr + ' ÷ 12 · 연 순유입 ' + formatEokMan(res.annualInflow);

      els.statusNotice.hidden = true;

      // 5-Year (60 months) Timeline Fill & Year Milestones
      const fillPct = Math.min(100, roundPrecision((res.months / 60) * 100, 1));
      els.timelineFill.style.width = fillPct + '%';
      els.timelineCaption.textContent =
        res.months <= 60
          ? '5년(60개월) 기준 ' + monthsStr + ' 시점에 전액 회수'
          : '5년(60개월)을 초과하여 ' + monthsStr + ' (' + yearsStr + ') 소요';

      els.milestoneStrip.innerHTML = [1, 2, 3, 4, 5]
        .map(function (yr) {
          const cumInflow = res.monthlyInflow * 12 * yr;
          const pct =
            res.investment > 0
              ? Math.round((cumInflow / res.investment) * 100)
              : 100;
          const recovered = pct >= 100;
          return (
            '<div class="milestone-cell' +
            (recovered ? ' is-recovered' : '') +
            '">' +
            '<span class="milestone-year">' +
            yr +
            '년차</span>' +
            '<span class="milestone-pct tabular">' +
            pct +
            '%</span>' +
            '</div>'
          );
        })
        .join('');

      // Step-by-Step Breakdown
      els.stepMonthsVal.textContent = monthsStr;
      els.stepMonthsFormula.textContent =
        '투자금(' +
        formatCleanNum(res.investment) +
        '만원) ÷ 월 순현금유입(' +
        formatCleanNum(res.monthlyInflow) +
        '만원) = ' +
        monthsStr;

      els.stepYearsVal.textContent = yearsStr;
      els.stepYearsFormula.textContent =
        '회수 개월(' + monthsStr + ') ÷ 12개월 = ' + res.years.toFixed(2) + '년';

      els.stepRoiVal.textContent =
        res.simpleRoi !== null ? '연 ' + res.simpleRoi.toFixed(1) + '%' : '-';
      els.stepRoiFormula.textContent =
        res.simpleRoi !== null
          ? '연 순현금유입(' +
            formatCleanNum(res.annualInflow) +
            '만원) ÷ 투자금(' +
            formatCleanNum(res.investment) +
            '만원)'
          : '투자금이 0원이므로 회수기간은 0개월입니다.';

      renderSimulationTable(res);
    } else {
      const isImpossible = res.status === 'impossible';

      els.monthsValue.textContent = isImpossible ? '회수기간 산정 불가' : '입력값 확인 필요';
      els.monthsValue.classList.add('is-danger');
      els.monthsSub.textContent = isImpossible
        ? '월 순현금유입이 0 이하입니다'
        : '올바른 숫자를 입력해 주세요';

      els.yearsValue.textContent = '-';
      els.yearsValue.classList.remove('is-accent');
      els.yearsValue.classList.remove('is-danger');
      els.yearsSub.textContent = isImpossible
        ? '순현금유입이 양수일 때만 산정 가능'
        : '입력값을 완성하면 자동 계산됩니다';

      els.statusNotice.hidden = false;
      els.statusNotice.setAttribute('data-kind', isImpossible ? 'danger' : 'warn');
      els.statusNoticeTitle.textContent = res.title;
      els.statusNoticeBody.textContent = res.message;

      els.timelineFill.style.width = '0%';
      els.timelineCaption.textContent = isImpossible
        ? '월 순현금유입이 0 이하이므로 회수 시점을 산정할 수 없습니다'
        : '유효한 값을 입력하면 연차별 누적 회수율이 표시됩니다';
      els.milestoneStrip.innerHTML = [1, 2, 3, 4, 5]
        .map(function (yr) {
          return (
            '<div class="milestone-cell">' +
            '<span class="milestone-year">' +
            yr +
            '년차</span>' +
            '<span class="milestone-pct tabular">-</span>' +
            '</div>'
          );
        })
        .join('');

      els.stepMonthsVal.textContent = isImpossible ? '산정 불가' : '-';
      els.stepMonthsFormula.textContent = '개월 = 회수대상 투자금 ÷ 월 순현금유입';
      els.stepYearsVal.textContent = '-';
      els.stepYearsFormula.textContent = '연수 = 회수 개월 수 ÷ 12';
      els.stepRoiVal.textContent = '-';
      els.stepRoiFormula.textContent = '월 순현금유입이 0을 초과해야 회수기간을 계산할 수 있습니다.';

      renderSimulationTable(null);
    }

    return res;
  }

  function renderPresets() {
    els.presetList.innerHTML = PRESETS.map(function (p) {
      const calc = evaluatePayback(p.investment, p.monthlyInflow);
      const badge =
        calc.status === 'ok'
          ? calc.months.toFixed(1) + '개월'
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
        (calc.status !== 'ok' ? ' is-danger' : '') +
        '">' +
        badge +
        '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderSimulationTable(currentRes) {
    if (!currentRes || currentRes.status !== 'ok') {
      els.simulationBody.innerHTML =
        '<tr><td colspan="5" class="empty-compare">월 순현금유입이 0을 초과하는 유효한 조건을 입력하면 현금유입 변화 시뮬레이션 표가 표시됩니다.</td></tr>';
      return;
    }

    const offsets = [-100, -50, 0, 50, 100, 150];
    const rows = offsets.map(function (delta) {
      const testInflow = roundPrecision(currentRes.monthlyInflow + delta, 2);
      const isCurrent = delta === 0;
      const label = isCurrent
        ? '현재 조건'
        : delta > 0
        ? '월 유입 +' + delta + '만원'
        : '월 유입 ' + delta + '만원';

      if (testInflow <= 0) {
        return (
          '<tr>' +
          '<td><strong>' +
          label +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(testInflow) +
          '만원</td>' +
          '<td class="text-right" style="color:var(--status-danger)">산정 불가</td>' +
          '<td class="text-right tabular">-</td>' +
          '<td class="text-right tabular">-</td>' +
          '</tr>'
        );
      }

      const m = currentRes.investment / testInflow;
      const y = m / 12;
      const diffM = roundPrecision(m - currentRes.months, 1);
      const diffLabel = isCurrent
        ? '기준'
        : diffM > 0
        ? '+' + diffM.toFixed(1) + '개월 지연'
        : Math.abs(diffM).toFixed(1) + '개월 단축';

      return (
        '<tr class="' +
        (isCurrent ? 'is-current-row' : '') +
        '">' +
        '<td><strong>' +
        label +
        '</strong></td>' +
        '<td class="text-right tabular">' +
        formatCleanNum(testInflow) +
        '만원</td>' +
        '<td class="text-right tabular"><strong>' +
        m.toFixed(1) +
        '개월</strong></td>' +
        '<td class="text-right tabular">약 ' +
        y.toFixed(2) +
        '년</td>' +
        '<td class="text-right tabular" style="color:var(--ink-muted)">' +
        diffLabel +
        '</td>' +
        '</tr>'
      );
    });

    els.simulationBody.innerHTML = rows.join('');
  }

  function renderSavedItems() {
    if (state.savedItems.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 투자 시나리오가 없습니다. 상단 입력창에 조건명(예: 보수적 시나리오, 목표 시나리오)을 입력하고 저장하면 회수기간을 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rows = state.savedItems
      .map(function (item) {
        const calc = evaluatePayback(item.investment, item.monthlyInflow);
        const mText =
          calc.status === 'ok' ? calc.months.toFixed(1) + '개월' : '산정 불가';
        const yText =
          calc.status === 'ok' ? '약 ' + calc.years.toFixed(2) + '년' : '-';
        const roiText =
          calc.status === 'ok' && calc.simpleRoi !== null
            ? '연 ' + calc.simpleRoi.toFixed(1) + '%'
            : '-';

        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(item.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(item.investment) +
          '만원</td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(item.monthlyInflow) +
          '만원</td>' +
          '<td class="text-right tabular"><strong>' +
          mText +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          yText +
          '</td>' +
          '<td class="text-right tabular">' +
          roiText +
          '</td>' +
          '<td class="text-right">' +
          '<span class="row-actions">' +
          '<button type="button" class="btn-text-link" data-load-id="' +
          escapeHtml(item.id) +
          '">불러오기</button>' +
          '<button type="button" class="btn-text-delete" data-del-id="' +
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
      '<th>시나리오명</th>' +
      '<th class="text-right">회수대상 투자금</th>' +
      '<th class="text-right">월 순현금유입</th>' +
      '<th class="text-right">회수 개월</th>' +
      '<th class="text-right">회수 연수</th>' +
      '<th class="text-right">단순 연 ROI</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function setValues(investment, monthlyInflow) {
    els.investmentInput.value = String(investment);
    els.inflowInput.value = String(monthlyInflow);
    renderCalculation();
  }

  function handleReset() {
    setValues(DEFAULTS.investment, DEFAULTS.monthlyInflow);
  }

  function buildCopySentence() {
    const res = evaluatePayback(els.investmentInput.value, els.inflowInput.value);
    if (res.status === 'ok') {
      return (
        '회수대상 투자금 ' +
        formatCleanNum(res.investment) +
        '만원, 월 순현금유입 ' +
        formatCleanNum(res.monthlyInflow) +
        '만원 → 단순 회수기간 ' +
        res.months.toFixed(1) +
        '개월 (약 ' +
        res.years.toFixed(2) +
        '년)'
      );
    }
    if (res.status === 'impossible') {
      return (
        '회수대상 투자금 ' +
        formatCleanNum(res.investment) +
        '만원, 월 순현금유입 ' +
        formatCleanNum(res.monthlyInflow) +
        '만원 → 회수기간 산정 불가'
      );
    }
    return '단순 투자금 회수기간 계산: 유효한 입력값이 필요합니다.';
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

  function handleSaveScenario() {
    const res = evaluatePayback(els.investmentInput.value, els.inflowInput.value);
    if (res.status === 'empty' || res.status === 'negative-investment') return;

    const name =
      els.compareNameInput.value.trim() ||
      '시나리오 ' + (state.savedItems.length + 1);

    state.savedItems.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      investment: res.investment,
      monthlyInflow: res.monthlyInflow,
    });

    persistSavedItems();
    els.compareNameInput.value = '';
    renderSavedItems();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);
  els.investmentInput.addEventListener('input', renderCalculation);
  els.inflowInput.addEventListener('input', renderCalculation);

  els.investmentSlider.addEventListener('input', function () {
    els.investmentInput.value = els.investmentSlider.value;
    renderCalculation();
  });

  els.inflowSlider.addEventListener('input', function () {
    els.inflowInput.value = els.inflowSlider.value;
    renderCalculation();
  });

  els.copyBtn.addEventListener('click', handleCopyResult);
  els.resetBtn.addEventListener('click', handleReset);
  els.compareSaveBtn.addEventListener('click', handleSaveScenario);

  els.compareNameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveScenario();
    }
  });

  els.presetList.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-preset-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-preset-id');
    const found = PRESETS.find(function (p) {
      return p.id === id;
    });
    if (!found) return;
    setValues(found.investment, found.monthlyInflow);
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const item = state.savedItems.find(function (s) {
        return s.id === id;
      });
      if (!item) return;
      setValues(item.investment, item.monthlyInflow);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-del-id');
      state.savedItems = state.savedItems.filter(function (s) {
        return s.id !== id;
      });
      persistSavedItems();
      renderSavedItems();
    }
  });

  /* ---------- Initialize ---------- */
  initTheme();
  renderPresets();
  renderCalculation();
  renderSavedItems();
})();
