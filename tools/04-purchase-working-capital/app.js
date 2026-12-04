/**
 * P04 금거래소 매입 운전자금 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 19-2. 중고금 매입자금 계산 · 3. 매입자금 시뮬레이션 / 114쪽
 * 제안 경로: /tools/04-purchase-working-capital/
 */
(function () {
  'use strict';

  const DEFAULTS = {
    dailyPurchase: 2000, // 일평균 귀금속 매입금액 (만원)
    recoveryDays: 3,     // 정산대금 회수기간 (일, 1~14)
    reserveRate: 30,     // 예비자금 가산율 (%, 0~100, step 5)
  };

  const STORAGE_COMPARE_KEY = 'p04_working_capital_compare_v1';
  const STORAGE_THEME_KEY = 'p04_working_capital_theme_v1';

  const PRESETS = [
    {
      id: 'default',
      name: '교재 기본 실습',
      detail: '일평균 2,000만원 · 회수 3일 · 가산율 30%',
      dailyPurchase: 2000,
      recoveryDays: 3,
      reserveRate: 30,
    },
    {
      id: 'starter',
      name: '소규모 창업 초기',
      detail: '일평균 800만원 · 회수 2일 · 가산율 25%',
      dailyPurchase: 800,
      recoveryDays: 2,
      reserveRate: 25,
    },
    {
      id: 'holiday',
      name: '연휴·공휴일 정산 지연 대비',
      detail: '일평균 2,000만원 · 회수 5일 · 가산율 40%',
      dailyPurchase: 2000,
      recoveryDays: 5,
      reserveRate: 40,
    },
    {
      id: 'peak',
      name: '시세 급등·거래 집중기',
      detail: '일평균 3,500만원 · 회수 4일 · 가산율 50%',
      dailyPurchase: 3500,
      recoveryDays: 4,
      reserveRate: 50,
    },
  ];

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),

    dailyInput: document.getElementById('daily-purchase-input'),
    daysSlider: document.getElementById('recovery-days-slider'),
    daysDisplay: document.getElementById('recovery-days-display'),
    reserveSlider: document.getElementById('reserve-rate-slider'),
    reserveDisplay: document.getElementById('reserve-rate-display'),

    baseCapitalVal: document.getElementById('base-capital-value'),
    baseCapitalSub: document.getElementById('base-capital-sub'),
    totalCapitalVal: document.getElementById('total-capital-value'),
    totalCapitalSub: document.getElementById('total-capital-sub'),
    statusNotice: document.getElementById('status-notice'),
    statusNoticeText: document.getElementById('status-notice-text'),

    structureCaption: document.getElementById('structure-caption'),
    barBase: document.getElementById('bar-base'),
    barReserve: document.getElementById('bar-reserve'),
    structureLegend: document.getElementById('structure-legend'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    stepBaseVal: document.getElementById('step-base-val'),
    stepBaseFormula: document.getElementById('step-base-formula'),
    stepBufferVal: document.getElementById('step-buffer-val'),
    stepBufferFormula: document.getElementById('step-buffer-formula'),
    stepTotalVal: document.getElementById('step-total-val'),
    stepTotalFormula: document.getElementById('step-total-formula'),

    presetList: document.getElementById('preset-list'),
    simulationBody: document.getElementById('simulation-body'),
    compareNameInput: document.getElementById('compare-name-input'),
    compareSaveBtn: document.getElementById('compare-save-btn'),
    compareTableWrap: document.getElementById('compare-table-wrap'),
  };

  /* ---------- State ---------- */
  const state = {
    savedScenarios: loadSavedScenarios(),
    copyTimer: null,
  };

  /* ---------- Formatting & Calculation Helpers ---------- */
  function roundPrecision(num, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((num + Number.EPSILON) * factor) / factor;
  }

  function formatManwon(num) {
    const rounded = roundPrecision(num, 1);
    return (
      (Number.isInteger(rounded)
        ? rounded.toLocaleString('ko-KR')
        : rounded.toLocaleString('ko-KR', { maximumFractionDigits: 1 })) + '만원'
    );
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

  function evaluateCapital(rawDaily, days, rate) {
    const trimmed = String(rawDaily).trim();
    if (trimmed === '') {
      return {
        valid: false,
        reason: 'empty',
        message: '일평균 귀금속 매입금액을 입력하면 기본 매입자금과 예비자금 포함 금액이 즉시 계산됩니다.',
        days: days,
        rate: rate,
      };
    }

    const daily = Number(trimmed);
    if (!Number.isFinite(daily) || daily < 0) {
      return {
        valid: false,
        reason: 'negative',
        message: '일평균 귀금속 매입금액은 0 이상의 숫자로 입력해 주세요.',
        days: days,
        rate: rate,
      };
    }

    const baseCapital = roundPrecision(daily * days, 4);
    const reserveAmount = roundPrecision(baseCapital * (rate / 100), 4);
    const totalCapital = roundPrecision(baseCapital * (1 + rate / 100), 4);

    return {
      valid: true,
      daily: daily,
      days: days,
      rate: rate,
      baseCapital: baseCapital,
      reserveAmount: reserveAmount,
      totalCapital: totalCapital,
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
  function loadSavedScenarios() {
    try {
      const raw = window.localStorage.getItem(STORAGE_COMPARE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedScenarios() {
    try {
      window.localStorage.setItem(
        STORAGE_COMPARE_KEY,
        JSON.stringify(state.savedScenarios)
      );
    } catch (_err) {
      // ignore
    }
  }

  /* ---------- UI Renderers ---------- */
  function renderCalculation() {
    const rawDaily = els.dailyInput.value;
    const days = Number(els.daysSlider.value);
    const rate = Number(els.reserveSlider.value);

    els.daysDisplay.textContent = days + '일';
    els.reserveDisplay.textContent = rate + '%';

    const res = evaluateCapital(rawDaily, days, rate);
    els.dailyInput.classList.toggle('is-invalid', !res.valid && res.reason === 'negative');

    if (res.valid) {
      const baseText = formatManwon(res.baseCapital);
      const reserveText = formatManwon(res.reserveAmount);
      const totalText = formatManwon(res.totalCapital);

      els.baseCapitalVal.textContent = baseText;
      els.baseCapitalSub.textContent =
        formatCleanNum(res.daily) + '만원 × ' + res.days + '일';

      els.totalCapitalVal.textContent = totalText;
      els.totalCapitalVal.classList.add('is-accent');
      els.totalCapitalSub.textContent =
        '기본 ' + baseText + ' + 예비 ' + reserveText + ' (+' + res.rate + '%)';

      els.statusNotice.hidden = true;

      // Capital composition bar
      const basePct = res.totalCapital > 0
        ? roundPrecision((res.baseCapital / res.totalCapital) * 100, 1)
        : 100;
      const reservePct = res.totalCapital > 0
        ? roundPrecision(100 - basePct, 1)
        : 0;

      els.barBase.style.width = basePct + '%';
      els.barReserve.style.width = reservePct + '%';
      els.structureCaption.textContent = '총 운전자금 ' + totalText + ' 구성';
      els.structureLegend.innerHTML =
        '<span class="legend-chip"><span class="legend-dot" style="background:var(--bar-base)"></span>기본 매입자금 <strong class="tabular">' +
        baseText +
        ' (' +
        basePct +
        '%)</strong></span>' +
        '<span class="legend-chip"><span class="legend-dot" style="background:var(--bar-reserve)"></span>예비자금 버퍼 <strong class="tabular">' +
        reserveText +
        ' (' +
        reservePct +
        '%)</strong></span>';

      // Step-by-step formulas
      els.stepBaseVal.textContent = baseText;
      els.stepBaseFormula.textContent =
        '일평균 매입액(' +
        formatCleanNum(res.daily) +
        '만원) × 회수기간(' +
        res.days +
        '일) = ' +
        baseText;

      els.stepBufferVal.textContent = '+' + reserveText;
      els.stepBufferFormula.textContent =
        '기본 매입자금(' +
        baseText +
        ') × 가산율(' +
        res.rate +
        '%) = ' +
        reserveText;

      els.stepTotalVal.textContent = totalText;
      els.stepTotalFormula.textContent =
        baseText +
        ' × (1 + ' +
        (res.rate / 100).toFixed(2) +
        ') = ' +
        totalText;

      renderSimulationTable(res);
    } else {
      // Prompt requirement: display "-" in result fields when empty or negative
      els.baseCapitalVal.textContent = '-';
      els.baseCapitalSub.textContent = '유효한 매입금액 입력 필요';

      els.totalCapitalVal.textContent = '-';
      els.totalCapitalVal.classList.remove('is-accent');
      els.totalCapitalSub.textContent = '유효한 매입금액 입력 필요';

      els.statusNotice.hidden = false;
      els.statusNoticeText.textContent = res.message;

      els.barBase.style.width = '0%';
      els.barReserve.style.width = '0%';
      els.structureCaption.textContent = '매입금액을 입력하면 운전자금 구성이 표시됩니다';
      els.structureLegend.innerHTML = '';

      els.stepBaseVal.textContent = '-';
      els.stepBaseFormula.textContent = '기본 매입자금 = 일평균 매입액 × 회수일수';
      els.stepBufferVal.textContent = '-';
      els.stepBufferFormula.textContent = '예비자금 가산액 = 기본 매입자금 × 가산율';
      els.stepTotalVal.textContent = '-';
      els.stepTotalFormula.textContent = '예비 포함 자금 = 기본 매입자금 × (1 + 가산율)';

      renderSimulationTable(null);
    }

    return res;
  }

  function renderPresets() {
    els.presetList.innerHTML = PRESETS.map(function (p) {
      const calc = evaluateCapital(p.dailyPurchase, p.recoveryDays, p.reserveRate);
      return (
        '<button type="button" class="preset-row-btn" data-preset-id="' +
        p.id +
        '">' +
        '<span><span class="preset-name">' +
        escapeHtml(p.name) +
        '</span><span class="preset-detail">' +
        escapeHtml(p.detail) +
        '</span></span>' +
        '<span class="preset-result tabular">' +
        formatManwon(calc.totalCapital) +
        '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderSimulationTable(currentRes) {
    if (!currentRes || !currentRes.valid) {
      els.simulationBody.innerHTML =
        '<tr><td colspan="5" class="empty-compare">유효한 일평균 매입금액을 입력하면 회수기간별 운전자금 시뮬레이션 표가 표시됩니다.</td></tr>';
      return;
    }

    const baseDays = [1, 2, 3, 5, 7, 10, 14];
    if (baseDays.indexOf(currentRes.days) === -1) {
      baseDays.push(currentRes.days);
      baseDays.sort(function (a, b) { return a - b; });
    }

    els.simulationBody.innerHTML = baseDays
      .map(function (d) {
        const calc = evaluateCapital(currentRes.daily, d, currentRes.rate);
        const isCurrent = d === currentRes.days;
        const diff = roundPrecision(calc.totalCapital - currentRes.totalCapital, 1);
        const diffLabel = isCurrent
          ? '현재 설정'
          : diff > 0
          ? '+' + formatManwon(diff)
          : '-' + formatManwon(Math.abs(diff));

        return (
          '<tr class="' +
          (isCurrent ? 'is-current-row' : '') +
          '">' +
          '<td class="tabular"><strong>' +
          d +
          '일</strong>' +
          (isCurrent ? ' (현재)' : '') +
          '</td>' +
          '<td class="text-right tabular">' +
          formatManwon(calc.baseCapital) +
          '</td>' +
          '<td class="text-right tabular">+' +
          formatManwon(calc.reserveAmount) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatManwon(calc.totalCapital) +
          '</strong></td>' +
          '<td class="text-right tabular" style="color:var(--ink-muted)">' +
          diffLabel +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function renderSavedScenarios() {
    if (state.savedScenarios.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 시뮬레이션 항목이 없습니다. 상단 입력창에 조건명(예: 평상시 운영, 명절 연휴 대비)을 입력하고 저장하면 여러 조건을 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rows = state.savedScenarios
      .map(function (item) {
        const calc = evaluateCapital(item.daily, item.days, item.rate);
        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(item.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatManwon(item.daily) +
          '</td>' +
          '<td class="text-right tabular">' +
          item.days +
          '일</td>' +
          '<td class="text-right tabular">' +
          item.rate +
          '%</td>' +
          '<td class="text-right tabular">' +
          formatManwon(calc.baseCapital) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatManwon(calc.totalCapital) +
          '</strong></td>' +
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
      '<th class="text-right">일평균 매입액</th>' +
      '<th class="text-right">회수기간</th>' +
      '<th class="text-right">가산율</th>' +
      '<th class="text-right">기본 매입자금</th>' +
      '<th class="text-right">예비자금 포함</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function setValues(daily, days, rate) {
    els.dailyInput.value = String(daily);
    els.daysSlider.value = String(days);
    els.reserveSlider.value = String(rate);
    renderCalculation();
  }

  function handleReset() {
    setValues(DEFAULTS.dailyPurchase, DEFAULTS.recoveryDays, DEFAULTS.reserveRate);
  }

  function buildCopySentence() {
    const res = evaluateCapital(
      els.dailyInput.value,
      Number(els.daysSlider.value),
      Number(els.reserveSlider.value)
    );
    if (!res.valid) {
      return '금거래소 매입 운전자금 계산: 유효한 일평균 매입금액을 입력해 주세요.';
    }
    return (
      '일평균 귀금속 매입금액 ' +
      formatManwon(res.daily) +
      ', 정산대금 회수기간 ' +
      res.days +
      '일, 예비자금 가산율 ' +
      res.rate +
      '% → 기본 매입자금 ' +
      formatManwon(res.baseCapital) +
      ', 예비자금 포함 ' +
      formatManwon(res.totalCapital)
    );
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
    const text = buildCopySentence();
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

  function handleSaveScenario() {
    const res = evaluateCapital(
      els.dailyInput.value,
      Number(els.daysSlider.value),
      Number(els.reserveSlider.value)
    );
    if (!res.valid) return;

    const name =
      els.compareNameInput.value.trim() ||
      '시나리오 ' + (state.savedScenarios.length + 1);

    state.savedScenarios.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      daily: res.daily,
      days: res.days,
      rate: res.rate,
    });

    persistSavedScenarios();
    els.compareNameInput.value = '';
    renderSavedScenarios();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);
  els.dailyInput.addEventListener('input', renderCalculation);
  els.daysSlider.addEventListener('input', renderCalculation);
  els.reserveSlider.addEventListener('input', renderCalculation);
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
    setValues(found.dailyPurchase, found.recoveryDays, found.reserveRate);
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const item = state.savedScenarios.find(function (s) {
        return s.id === id;
      });
      if (!item) return;
      setValues(item.daily, item.days, item.rate);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-del-id');
      state.savedScenarios = state.savedScenarios.filter(function (s) {
        return s.id !== id;
      });
      persistSavedScenarios();
      renderSavedScenarios();
    }
  });

  /* ---------- Initialize ---------- */
  initTheme();
  renderPresets();
  renderCalculation();
  renderSavedScenarios();
})();
