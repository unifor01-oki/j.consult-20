/**
 * P08 국제 금·은 시세 환산 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 26-3. 금·은 시세 환산 실무 · 1. 금·은 시세 환산 계산기 / 158쪽
 * 제안 경로: /tools/08-metal-price-converter/
 *
 * 계산 원칙:
 * - 1 트로이온스 = 31.1034768g, 1돈 = 3.75g, 1kg = 1,000g
 * - 환산 중간값은 반올림하지 않고 최종 표시 시점에만 원 단위로 반올림
 * - 수동 입력형(가정값 입력 기준), 금·은 탭별 입력값 독립 보관
 */
(function () {
  'use strict';

  const GRAMS_PER_TROY_OZ = 31.1034768;
  const GRAMS_PER_DON = 3.75;
  const GRAMS_PER_KG = 1000;

  const METAL_CONFIG = {
    gold: {
      id: 'gold',
      name: '금',
      symbol: 'Au',
      defaults: { spotUsd: 4000, fxRate: 1400, premiumPct: 0 },
      spotRange: { min: 1500, max: 6000, step: 50, ticks: ['1,500 USD', '3,750 USD', '6,000 USD'] },
      weights: [
        { label: '0.5돈', sub: '1.875g', grams: 1.875 },
        { label: '1돈', sub: '3.75g', grams: 3.75 },
        { label: '3돈', sub: '11.25g', grams: 11.25 },
        { label: '5돈', sub: '18.75g', grams: 18.75 },
        { label: '10돈', sub: '37.5g', grams: 37.5 },
        { label: '100g', sub: '약 26.67돈', grams: 100 },
        { label: '18K (75%) 1돈', sub: '함량 기준', grams: 3.75 * 0.75 },
        { label: '14K (58.5%) 1돈', sub: '함량 기준', grams: 3.75 * 0.585 },
      ],
    },
    silver: {
      id: 'silver',
      name: '은',
      symbol: 'Ag',
      defaults: { spotUsd: 50, fxRate: 1400, premiumPct: 0 },
      spotRange: { min: 15, max: 150, step: 1, ticks: ['15 USD', '80 USD', '150 USD'] },
      weights: [
        { label: '1돈', sub: '3.75g', grams: 3.75 },
        { label: '10돈', sub: '37.5g', grams: 37.5 },
        { label: '100g', sub: '약 26.67돈', grams: 100 },
        { label: '500g', sub: '실버바', grams: 500 },
        { label: '1kg', sub: '1,000g', grams: 1000 },
        { label: '100oz', sub: '3,110.35g', grams: GRAMS_PER_TROY_OZ * 100 },
        { label: '925 실버 1g', sub: '함량 92.5%', grams: 0.925 },
      ],
    },
  };

  const STORAGE_COMPARE_KEY = 'p08_metal_converter_compare_v1';
  const STORAGE_THEME_KEY = 'p08_metal_converter_theme_v1';

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),

    metalTabs: document.getElementById('metal-tabs'),
    spotLabel: document.getElementById('spot-label'),
    spotHelper: document.getElementById('spot-helper'),
    spotInput: document.getElementById('spot-input'),
    spotSlider: document.getElementById('spot-slider'),
    spotScale: document.getElementById('spot-scale'),

    fxInput: document.getElementById('fx-input'),
    fxSlider: document.getElementById('fx-slider'),

    premiumInput: document.getElementById('premium-input'),
    premiumBox: document.getElementById('premium-box'),
    premiumSlider: document.getElementById('premium-slider'),

    resOz: document.getElementById('res-oz'),
    resGram: document.getElementById('res-gram'),
    resDon: document.getElementById('res-don'),
    resKg: document.getElementById('res-kg'),
    resOzSub: document.getElementById('res-oz-sub'),

    statusNotice: document.getElementById('status-notice'),
    statusNoticeText: document.getElementById('status-notice-text'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    stepOzVal: document.getElementById('step-oz-val'),
    stepOzFormula: document.getElementById('step-oz-formula'),
    stepGramVal: document.getElementById('step-gram-val'),
    stepGramFormula: document.getElementById('step-gram-formula'),
    stepDonVal: document.getElementById('step-don-val'),
    stepDonFormula: document.getElementById('step-don-formula'),
    stepKgVal: document.getElementById('step-kg-val'),
    stepKgFormula: document.getElementById('step-kg-formula'),

    weightRefTitle: document.getElementById('weight-ref-title'),
    weightRefList: document.getElementById('weight-ref-list'),

    premiumTableBody: document.getElementById('premium-table-body'),
    compareNameInput: document.getElementById('compare-name-input'),
    compareSaveBtn: document.getElementById('compare-save-btn'),
    compareTableWrap: document.getElementById('compare-table-wrap'),
  };

  /* ---------- App State (Separate Inputs per Metal) ---------- */
  const state = {
    activeMetal: 'gold',
    metals: {
      gold: {
        spotUsd: String(METAL_CONFIG.gold.defaults.spotUsd),
        fxRate: String(METAL_CONFIG.gold.defaults.fxRate),
        premiumPct: String(METAL_CONFIG.gold.defaults.premiumPct),
      },
      silver: {
        spotUsd: String(METAL_CONFIG.silver.defaults.spotUsd),
        fxRate: String(METAL_CONFIG.silver.defaults.fxRate),
        premiumPct: String(METAL_CONFIG.silver.defaults.premiumPct),
      },
    },
    savedRecords: loadSavedRecords(),
    copyTimer: null,
  };

  /* ---------- Pure Calculation (NO Intermediate Rounding) ---------- */
  function parseNum(raw) {
    const t = String(raw).trim();
    if (t === '' || t === '-' || t === '+') return { empty: true, val: NaN };
    const n = Number(t);
    if (!Number.isFinite(n)) return { empty: true, val: NaN };
    return { empty: false, val: n };
  }

  function convertMetalPrices(rawSpot, rawFx, rawPrem) {
    const s = parseNum(rawSpot);
    const f = parseNum(rawFx);
    const p = parseNum(rawPrem);

    if (s.empty || f.empty || p.empty) {
      return {
        valid: false,
        reason: 'empty',
        message: '국제 시세, 환율, 추가 프리미엄을 모두 숫자로 입력해 주세요.',
        spotUsd: s.val,
        fxRate: f.val,
        premiumPct: p.val,
      };
    }

    if (s.val < 0 || f.val < 0) {
      return {
        valid: false,
        reason: 'negative',
        message: '국제 시세(USD/oz)와 환율(원/USD)은 0 이상의 숫자로 입력해 주세요.',
        spotUsd: s.val,
        fxRate: f.val,
        premiumPct: p.val,
      };
    }

    const multiplier = 1 + p.val / 100;
    if (multiplier < 0) {
      return {
        valid: false,
        reason: 'invalid-premium',
        message: '추가 프리미엄은 -100% 이상으로 입력해 주세요.',
        spotUsd: s.val,
        fxRate: f.val,
        premiumPct: p.val,
      };
    }

    // Keep full floating-point precision through all intermediate calculations
    const krwPerOz = s.val * f.val * multiplier;
    const krwPerGram = krwPerOz / GRAMS_PER_TROY_OZ;
    const krwPerDon = krwPerGram * GRAMS_PER_DON;
    const krwPerKg = krwPerGram * GRAMS_PER_KG;

    return {
      valid: true,
      spotUsd: s.val,
      fxRate: f.val,
      premiumPct: p.val,
      multiplier: multiplier,
      krwPerOz: krwPerOz,
      krwPerGram: krwPerGram,
      krwPerDon: krwPerDon,
      krwPerKg: krwPerKg,
    };
  }

  /* ---------- Formatting Helpers (Round ONLY at Display) ---------- */
  function formatWon(exactNum) {
    return Math.round(exactNum).toLocaleString('ko-KR') + '원';
  }

  function formatCleanNum(num) {
    const rounded = Math.round((num + Number.EPSILON) * 10000) / 10000;
    return Number.isInteger(rounded)
      ? rounded.toLocaleString('ko-KR')
      : rounded.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
  function loadSavedRecords() {
    try {
      const raw = window.localStorage.getItem(STORAGE_COMPARE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedRecords() {
    try {
      window.localStorage.setItem(
        STORAGE_COMPARE_KEY,
        JSON.stringify(state.savedRecords)
      );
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

  /* ---------- Sync Tab UI & Inputs ---------- */
  function syncActiveMetalInputs() {
    const cfg = METAL_CONFIG[state.activeMetal];
    const current = state.metals[state.activeMetal];

    // Update tab active styles
    const tabBtns = els.metalTabs.querySelectorAll('[data-metal]');
    tabBtns.forEach(function (btn) {
      const isSelected = btn.getAttribute('data-metal') === state.activeMetal;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    // Update spot input & slider range for Gold vs Silver
    els.spotLabel.textContent = '국제 ' + cfg.name + ' 시세 (USD / 트로이온스)';
    els.spotHelper.textContent =
      state.activeMetal === 'silver' ? '기본 가정값 50 USD/oz' : '기본 가정값 4,000 USD/oz';
    els.spotSlider.min = String(cfg.spotRange.min);
    els.spotSlider.max = String(cfg.spotRange.max);
    els.spotSlider.step = String(cfg.spotRange.step);
    els.spotScale.innerHTML = cfg.spotRange.ticks
      .map(function (t) { return '<span>' + t + '</span>'; })
      .join('');

    els.spotInput.value = current.spotUsd;
    els.fxInput.value = current.fxRate;
    els.premiumInput.value = current.premiumPct;
  }

  /* ---------- Main Render ---------- */
  function renderCalculation() {
    const cfg = METAL_CONFIG[state.activeMetal];
    const cur = state.metals[state.activeMetal];
    const res = convertMetalPrices(cur.spotUsd, cur.fxRate, cur.premiumPct);

    syncSlider(els.spotSlider, res.spotUsd);
    syncSlider(els.fxSlider, res.fxRate);
    syncSlider(els.premiumSlider, res.premiumPct);

    els.spotInput.classList.toggle(
      'is-invalid',
      (res.reason === 'negative' && res.spotUsd < 0) ||
        (res.reason === 'empty' && cur.spotUsd.trim() === '')
    );
    els.fxInput.classList.toggle(
      'is-invalid',
      (res.reason === 'negative' && res.fxRate < 0) ||
        (res.reason === 'empty' && cur.fxRate.trim() === '')
    );
    els.premiumBox.classList.toggle(
      'is-invalid',
      res.reason === 'invalid-premium' ||
        (res.reason === 'empty' && !Number.isFinite(res.premiumPct))
    );

    els.weightRefTitle.textContent = cfg.name + ' 중량별 환산 참고표';

    if (res.valid) {
      els.resOz.textContent = formatWon(res.krwPerOz);
      els.resOzSub.textContent =
        res.premiumPct !== 0
          ? '프리미엄 ' + (res.premiumPct > 0 ? '+' : '') + formatCleanNum(res.premiumPct) + '% 반영 · 31.1034768g'
          : '31.1034768g 기준 (프리미엄 0%)';
      els.resGram.textContent = formatWon(res.krwPerGram);
      els.resDon.textContent = formatWon(res.krwPerDon);
      els.resKg.textContent = formatWon(res.krwPerKg);

      els.statusNotice.hidden = true;

      // Step-by-step unrounded intermediate display
      els.stepOzVal.textContent = formatWon(res.krwPerOz);
      els.stepOzFormula.textContent =
        formatCleanNum(res.spotUsd) +
        ' × ' +
        formatCleanNum(res.fxRate) +
        ' × ' +
        res.multiplier.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') +
        ' = ' +
        res.krwPerOz.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) +
        '원';

      els.stepGramVal.textContent = formatWon(res.krwPerGram);
      els.stepGramFormula.textContent =
        '온스 원화 ÷ 31.1034768 = ' +
        res.krwPerGram.toLocaleString('ko-KR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        }) +
        '원 (미반올림 유지)';

      els.stepDonVal.textContent = formatWon(res.krwPerDon);
      els.stepDonFormula.textContent =
        'g당 가격(미반올림) × 3.75 = ' +
        res.krwPerDon.toLocaleString('ko-KR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) +
        '원 → ' +
        formatWon(res.krwPerDon);

      els.stepKgVal.textContent = formatWon(res.krwPerKg);
      els.stepKgFormula.textContent =
        'g당 가격(미반올림) × 1,000 = ' +
        res.krwPerKg.toLocaleString('ko-KR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) +
        '원 → ' +
        formatWon(res.krwPerKg);

      // Weight reference list
      els.weightRefList.innerHTML = cfg.weights
        .map(function (w) {
          const price = res.krwPerGram * w.grams;
          return (
            '<li class="mini-list-row">' +
            '<span><span class="mini-label">' +
            escapeHtml(w.label) +
            '</span><span class="mini-sub">' +
            escapeHtml(w.sub) +
            '</span></span>' +
            '<span class="mini-val tabular">' +
            formatWon(price) +
            '</span>' +
            '</li>'
          );
        })
        .join('');

      renderPremiumSensitivityTable(res);
    } else {
      els.resOz.textContent = '-';
      els.resOzSub.textContent = '31.1034768g 기준';
      els.resGram.textContent = '-';
      els.resDon.textContent = '-';
      els.resKg.textContent = '-';

      els.statusNotice.hidden = false;
      els.statusNoticeText.textContent = res.message;

      els.stepOzVal.textContent = '-';
      els.stepOzFormula.textContent = '온스 원화 = 시세 × 환율 × (1 + 프리미엄율)';
      els.stepGramVal.textContent = '-';
      els.stepGramFormula.textContent = 'g당 가격 = 온스 원화 ÷ 31.1034768';
      els.stepDonVal.textContent = '-';
      els.stepDonFormula.textContent = '1돈 가격 = g당 가격 × 3.75';
      els.stepKgVal.textContent = '-';
      els.stepKgFormula.textContent = '1kg 가격 = g당 가격 × 1,000';

      els.weightRefList.innerHTML =
        '<li class="empty-compare">유효한 시세와 환율을 입력하면 중량별 환산표가 표시됩니다.</li>';
      els.premiumTableBody.innerHTML =
        '<tr><td colspan="5" class="empty-compare">유효한 시세와 환율을 입력하면 프리미엄 구간별 환산표가 표시됩니다.</td></tr>';
    }

    return res;
  }

  function renderPremiumSensitivityTable(currentRes) {
    const premList = [0, 1, 2, 3, 5, 10];
    if (premList.indexOf(currentRes.premiumPct) === -1) {
      premList.push(currentRes.premiumPct);
      premList.sort(function (a, b) { return a - b; });
    }

    els.premiumTableBody.innerHTML = premList
      .map(function (p) {
        const calc = convertMetalPrices(currentRes.spotUsd, currentRes.fxRate, p);
        const isCurrent = Math.abs(p - currentRes.premiumPct) < 1e-6;
        const premLabel = (p > 0 ? '+' : '') + formatCleanNum(p) + '%';
        return (
          '<tr class="' +
          (isCurrent ? 'is-current-row' : '') +
          '">' +
          '<td class="tabular"><strong>' +
          premLabel +
          '</strong>' +
          (isCurrent ? ' (현재)' : '') +
          '</td>' +
          '<td class="text-right tabular">' +
          formatWon(calc.krwPerOz) +
          '</td>' +
          '<td class="text-right tabular">' +
          formatWon(calc.krwPerGram) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatWon(calc.krwPerDon) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatWon(calc.krwPerKg) +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function renderSavedRecords() {
    if (state.savedRecords.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 환산 기록이 없습니다. 상단 입력창에 메모(예: 오늘 가정 시세, 환율 1,450원 가정)를 입력하고 저장하면 금·은 환산 결과를 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rows = state.savedRecords
      .map(function (rec) {
        const cfg = METAL_CONFIG[rec.metal] || METAL_CONFIG.gold;
        const calc = convertMetalPrices(rec.spotUsd, rec.fxRate, rec.premiumPct);
        const premStr =
          (rec.premiumPct > 0 ? '+' : '') + formatCleanNum(rec.premiumPct) + '%';

        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(rec.name) +
          '</strong> <span class="mini-sub">(' +
          cfg.name +
          ')</span></td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(rec.spotUsd) +
          ' USD</td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(rec.fxRate) +
          '원 / ' +
          premStr +
          '</td>' +
          '<td class="text-right tabular">' +
          formatWon(calc.krwPerGram) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatWon(calc.krwPerDon) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatWon(calc.krwPerKg) +
          '</td>' +
          '<td class="text-right">' +
          '<span class="row-actions">' +
          '<button type="button" class="btn-text-link" data-load-id="' +
          escapeHtml(rec.id) +
          '">불러오기</button>' +
          '<button type="button" class="btn-text-delete" data-del-id="' +
          escapeHtml(rec.id) +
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
      '<th>기록명</th>' +
      '<th class="text-right">국제 시세</th>' +
      '<th class="text-right">환율 / 프리미엄</th>' +
      '<th class="text-right">1g</th>' +
      '<th class="text-right">1돈 (3.75g)</th>' +
      '<th class="text-right">1kg</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function switchMetal(metalId) {
    if (!METAL_CONFIG[metalId] || state.activeMetal === metalId) return;
    state.activeMetal = metalId;
    syncActiveMetalInputs();
    renderCalculation();
  }

  function handleResetCurrentMetal() {
    const cfg = METAL_CONFIG[state.activeMetal];
    state.metals[state.activeMetal] = {
      spotUsd: String(cfg.defaults.spotUsd),
      fxRate: String(cfg.defaults.fxRate),
      premiumPct: String(cfg.defaults.premiumPct),
    };
    syncActiveMetalInputs();
    renderCalculation();
  }

  function buildCopySentence() {
    const cfg = METAL_CONFIG[state.activeMetal];
    const cur = state.metals[state.activeMetal];
    const res = convertMetalPrices(cur.spotUsd, cur.fxRate, cur.premiumPct);
    if (!res.valid) {
      return '국제 금·은 시세 환산: 유효한 가정값을 입력해 주세요.';
    }
    return (
      '[' +
      cfg.name +
      ' 가정값 환산] 국제 시세 ' +
      formatCleanNum(res.spotUsd) +
      ' USD/oz, 환율 ' +
      formatCleanNum(res.fxRate) +
      '원/USD, 프리미엄 ' +
      formatCleanNum(res.premiumPct) +
      '% → 1oz ' +
      formatWon(res.krwPerOz) +
      ', 1g ' +
      formatWon(res.krwPerGram) +
      ', 1돈 ' +
      formatWon(res.krwPerDon) +
      ', 1kg ' +
      formatWon(res.krwPerKg)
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

  function handleSaveRecord() {
    const cfg = METAL_CONFIG[state.activeMetal];
    const cur = state.metals[state.activeMetal];
    const res = convertMetalPrices(cur.spotUsd, cur.fxRate, cur.premiumPct);
    if (!res.valid) return;

    const name =
      els.compareNameInput.value.trim() ||
      cfg.name + ' 가정값 ' + (state.savedRecords.length + 1);

    state.savedRecords.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      metal: state.activeMetal,
      spotUsd: res.spotUsd,
      fxRate: res.fxRate,
      premiumPct: res.premiumPct,
    });

    persistSavedRecords();
    els.compareNameInput.value = '';
    renderSavedRecords();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);

  els.metalTabs.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-metal]');
    if (!btn) return;
    switchMetal(btn.getAttribute('data-metal'));
  });

  els.spotInput.addEventListener('input', function () {
    state.metals[state.activeMetal].spotUsd = els.spotInput.value;
    renderCalculation();
  });

  els.spotSlider.addEventListener('input', function () {
    state.metals[state.activeMetal].spotUsd = els.spotSlider.value;
    els.spotInput.value = els.spotSlider.value;
    renderCalculation();
  });

  els.fxInput.addEventListener('input', function () {
    state.metals[state.activeMetal].fxRate = els.fxInput.value;
    renderCalculation();
  });

  els.fxSlider.addEventListener('input', function () {
    state.metals[state.activeMetal].fxRate = els.fxSlider.value;
    els.fxInput.value = els.fxSlider.value;
    renderCalculation();
  });

  els.premiumInput.addEventListener('input', function () {
    state.metals[state.activeMetal].premiumPct = els.premiumInput.value;
    renderCalculation();
  });

  els.premiumSlider.addEventListener('input', function () {
    state.metals[state.activeMetal].premiumPct = els.premiumSlider.value;
    els.premiumInput.value = els.premiumSlider.value;
    renderCalculation();
  });

  els.copyBtn.addEventListener('click', handleCopyResult);
  els.resetBtn.addEventListener('click', handleResetCurrentMetal);
  els.compareSaveBtn.addEventListener('click', handleSaveRecord);

  els.compareNameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveRecord();
    }
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const rec = state.savedRecords.find(function (r) { return r.id === id; });
      if (!rec) return;
      state.activeMetal = METAL_CONFIG[rec.metal] ? rec.metal : 'gold';
      state.metals[state.activeMetal] = {
        spotUsd: String(rec.spotUsd),
        fxRate: String(rec.fxRate),
        premiumPct: String(rec.premiumPct),
      };
      syncActiveMetalInputs();
      renderCalculation();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-del-id');
      state.savedRecords = state.savedRecords.filter(function (r) {
        return r.id !== id;
      });
      persistSavedRecords();
      renderSavedRecords();
    }
  });

  /* ---------- Initialize ---------- */
  initTheme();
  syncActiveMetalInputs();
  renderCalculation();
  renderSavedRecords();
})();
