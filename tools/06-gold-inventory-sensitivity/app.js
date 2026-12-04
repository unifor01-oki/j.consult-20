/**
 * P06 순금 재고 시세변동 계산기 — Pure Vanilla JS (Zero External Dependencies)
 * 교재 위치: 21-5. 순금 재고와 시세위험 관리 · 4. 순금 재고관리 시뮬레이션 / 129쪽
 * 제안 경로: /tools/06-gold-inventory-sensitivity/
 */
(function () {
  'use strict';

  const DEFAULTS = {
    goldDon: 50,       // 보유 순금 (돈)
    unitCost: 90,      // 돈당 금속원가 (만원)
    priceDelta: 5,     // 돈당 시세변동 (만원, 음수 허용)
  };

  const GRAMS_PER_DON = 3.75;
  const QUICK_DELTAS = [-10, -5, 0, 5, 10];
  const STORAGE_COMPARE_KEY = 'p06_gold_inventory_compare_v1';
  const STORAGE_THEME_KEY = 'p06_gold_inventory_theme_v1';

  const PRESETS = [
    {
      id: 'default',
      name: '교재 기본 실습 (상승 +5만원)',
      detail: '보유 50돈 · 원가 90만원 · 변동 +5만원',
      goldDon: 50,
      unitCost: 90,
      priceDelta: 5,
    },
    {
      id: 'drop5',
      name: '시세 하락 스트레스 (-5만원)',
      detail: '보유 50돈 · 원가 90만원 · 변동 -5만원',
      goldDon: 50,
      unitCost: 90,
      priceDelta: -5,
    },
    {
      id: 'drop10-large',
      name: '대량 재고 급락 위험 (100돈 · -10만원)',
      detail: '보유 100돈 · 원가 90만원 · 변동 -10만원',
      goldDon: 100,
      unitCost: 90,
      priceDelta: -10,
    },
    {
      id: 'lean',
      name: '슬림 재고 관리 (20돈 · -5만원)',
      detail: '보유 20돈 · 원가 90만원 · 변동 -5만원',
      goldDon: 20,
      unitCost: 90,
      priceDelta: -5,
    },
  ];

  /* ---------- DOM References ---------- */
  const els = {
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),

    donInput: document.getElementById('gold-don-input'),
    donSlider: document.getElementById('gold-don-slider'),
    donHelper: document.getElementById('gold-don-helper'),

    costInput: document.getElementById('unit-cost-input'),
    costSlider: document.getElementById('unit-cost-slider'),

    deltaInput: document.getElementById('price-delta-input'),
    deltaBox: document.getElementById('price-delta-box'),
    deltaSlider: document.getElementById('price-delta-slider'),
    deltaQuickRow: document.getElementById('delta-quick-row'),

    baseCostVal: document.getElementById('base-cost-value'),
    baseCostSub: document.getElementById('base-cost-sub'),
    deltaTotalVal: document.getElementById('delta-total-value'),
    deltaTotalSub: document.getElementById('delta-total-sub'),

    statusNotice: document.getElementById('status-notice'),
    statusNoticeText: document.getElementById('status-notice-text'),

    meterCaption: document.getElementById('meter-caption'),
    meterFill: document.getElementById('meter-fill'),

    copyBtn: document.getElementById('copy-result-btn'),
    resetBtn: document.getElementById('reset-btn'),

    stepBaseVal: document.getElementById('step-base-val'),
    stepBaseFormula: document.getElementById('step-base-formula'),
    stepDeltaVal: document.getElementById('step-delta-val'),
    stepDeltaFormula: document.getElementById('step-delta-formula'),
    stepAfterVal: document.getElementById('step-after-val'),
    stepAfterFormula: document.getElementById('step-after-formula'),

    presetList: document.getElementById('preset-list'),
    sensitivityBody: document.getElementById('sensitivity-body'),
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

  function formatManwon(num) {
    return formatCleanNum(num) + '만원';
  }

  function formatSignedManwon(num) {
    const rounded = roundPrecision(num, 2);
    if (rounded > 0) return '+' + formatCleanNum(rounded) + '만원';
    if (rounded < 0) return '-' + formatCleanNum(Math.abs(rounded)) + '만원';
    return '0만원';
  }

  function formatSignedPct(pct) {
    const rounded = roundPrecision(pct, 2);
    if (rounded > 0) return '+' + rounded.toFixed(2) + '%';
    if (rounded < 0) return '-' + Math.abs(rounded).toFixed(2) + '%';
    return '0.00%';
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
    if (trimmed === '' || trimmed === '-' || trimmed === '+') {
      return { empty: true, value: NaN };
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return { empty: true, value: NaN };
    return { empty: false, value: n };
  }

  function evaluateGold(rawDon, rawCost, rawDelta) {
    const d = parseField(rawDon);
    const c = parseField(rawCost);
    const v = parseField(rawDelta);

    if (d.empty || c.empty || v.empty) {
      return {
        valid: false,
        reason: 'empty',
        message: '보유 순금, 돈당 금속원가, 돈당 시세변동 값을 모두 입력해 주세요.',
        goldDon: d.value,
        unitCost: c.value,
        priceDelta: v.value,
      };
    }

    if (d.value < 0 || c.value < 0) {
      return {
        valid: false,
        reason: 'negative-base',
        message: '보유 순금(돈)과 돈당 금속원가는 0 이상의 숫자로 입력해 주세요. (시세변동은 음수 입력 가능)',
        goldDon: d.value,
        unitCost: c.value,
        priceDelta: v.value,
      };
    }

    const baseCost = roundPrecision(d.value * c.value, 4);
    const deltaTotal = roundPrecision(d.value * v.value, 4);
    const afterValue = roundPrecision(baseCost + deltaTotal, 4);
    const deltaPct = baseCost > 0 ? (deltaTotal / baseCost) * 100 : 0;
    const afterUnitPrice = roundPrecision(c.value + v.value, 4);

    return {
      valid: true,
      goldDon: d.value,
      unitCost: c.value,
      priceDelta: v.value,
      baseCost: baseCost,
      deltaTotal: deltaTotal,
      afterValue: afterValue,
      deltaPct: deltaPct,
      afterUnitPrice: afterUnitPrice,
    };
  }

  function getTrendIconSvg(value) {
    if (value > 0) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg>';
    }
    if (value < 0) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>';
    }
    return '';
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
  function renderQuickDeltaButtons(currentDelta) {
    els.deltaQuickRow.innerHTML = QUICK_DELTAS.map(function (d) {
      const active = Number.isFinite(currentDelta) && currentDelta === d;
      const label = d > 0 ? '+' + d + '만원' : d < 0 ? d + '만원' : '0원 (변동없음)';
      return (
        '<button type="button" class="quick-step-btn tabular' +
        (active ? ' is-active' : '') +
        '" data-quick-delta="' +
        d +
        '">' +
        label +
        '</button>'
      );
    }).join('');
  }

  function renderCalculation() {
    const rawDon = els.donInput.value;
    const rawCost = els.costInput.value;
    const rawDelta = els.deltaInput.value;

    const res = evaluateGold(rawDon, rawCost, rawDelta);

    syncSlider(els.donSlider, res.goldDon);
    syncSlider(els.costSlider, res.unitCost);
    syncSlider(els.deltaSlider, res.priceDelta);
    renderQuickDeltaButtons(res.priceDelta);

    els.donHelper.textContent =
      Number.isFinite(res.goldDon) && res.goldDon >= 0
        ? '약 ' + formatCleanNum(res.goldDon * GRAMS_PER_DON) + 'g (1돈 = 3.75g)'
        : '';

    els.donInput.classList.toggle(
      'is-invalid',
      (res.reason === 'negative-base' && res.goldDon < 0) ||
        (res.reason === 'empty' && rawDon.trim() === '')
    );
    els.costInput.classList.toggle(
      'is-invalid',
      (res.reason === 'negative-base' && res.unitCost < 0) ||
        (res.reason === 'empty' && rawCost.trim() === '')
    );
    els.deltaBox.classList.toggle(
      'is-invalid',
      res.reason === 'empty' && !Number.isFinite(res.priceDelta)
    );

    if (res.valid) {
      const baseText = formatManwon(res.baseCost);
      const deltaText = formatSignedManwon(res.deltaTotal);
      const afterText = formatManwon(res.afterValue);
      const pctText = formatSignedPct(res.deltaPct);

      els.baseCostVal.textContent = baseText;
      els.baseCostSub.textContent =
        formatCleanNum(res.goldDon) + '돈 × ' + formatCleanNum(res.unitCost) + '만원';

      els.deltaTotalVal.innerHTML = getTrendIconSvg(res.deltaTotal) + '<span>' + deltaText + '</span>';
      els.deltaTotalVal.classList.toggle('is-gain', res.deltaTotal > 0);
      els.deltaTotalVal.classList.toggle('is-loss', res.deltaTotal < 0);

      els.deltaTotalSub.textContent =
        '변동 후 평가액 ' + afterText + ' (' + pctText + ')';

      // Notice if drop exceeds base unit cost
      if (res.afterUnitPrice < 0) {
        els.statusNotice.hidden = false;
        els.statusNoticeText.textContent =
          '돈당 시세 하락폭이 기준 금속원가(' +
          formatCleanNum(res.unitCost) +
          '만원)를 초과하여 변동 후 단가가 음수입니다.';
      } else {
        els.statusNotice.hidden = true;
      }

      // Center-Zero Meter (scale: ±30% max visual swing)
      const clampedPct = Math.max(-30, Math.min(30, res.deltaPct));
      const halfWidthPct = (Math.abs(clampedPct) / 30) * 50;

      els.meterFill.classList.toggle('is-gain', res.deltaTotal > 0);
      els.meterFill.classList.toggle('is-loss', res.deltaTotal < 0);

      if (res.deltaTotal > 0) {
        els.meterFill.style.left = '50%';
        els.meterFill.style.width = halfWidthPct.toFixed(1) + '%';
        els.meterCaption.textContent = '기준 원가 대비 ' + pctText + ' 상승 (' + deltaText + ')';
      } else if (res.deltaTotal < 0) {
        els.meterFill.style.left = (50 - halfWidthPct).toFixed(1) + '%';
        els.meterFill.style.width = halfWidthPct.toFixed(1) + '%';
        els.meterCaption.textContent = '기준 원가 대비 ' + pctText + ' 하락 (' + deltaText + ')';
      } else {
        els.meterFill.style.left = '50%';
        els.meterFill.style.width = '0%';
        els.meterCaption.textContent = '시세 변동 없음 (0.00%)';
      }

      // Step-by-Step Breakdown
      els.stepBaseVal.textContent = baseText;
      els.stepBaseFormula.textContent =
        '보유량(' +
        formatCleanNum(res.goldDon) +
        '돈) × 돈당 원가(' +
        formatCleanNum(res.unitCost) +
        '만원) = ' +
        baseText;

      els.stepDeltaVal.textContent = deltaText;
      els.stepDeltaVal.classList.toggle('is-gain', res.deltaTotal > 0);
      els.stepDeltaVal.classList.toggle('is-loss', res.deltaTotal < 0);
      els.stepDeltaFormula.textContent =
        '보유량(' +
        formatCleanNum(res.goldDon) +
        '돈) × 돈당 변동(' +
        formatSignedManwon(res.priceDelta) +
        ') = ' +
        deltaText;

      els.stepAfterVal.textContent = afterText;
      els.stepAfterFormula.textContent =
        '기준 원가(' +
        baseText +
        ') ' +
        (res.deltaTotal >= 0 ? '+ ' : '− ') +
        formatManwon(Math.abs(res.deltaTotal)) +
        ' = ' +
        afterText +
        ' (돈당 ' +
        formatManwon(res.afterUnitPrice) +
        ')';

      renderSensitivityTable(res);
    } else {
      els.baseCostVal.textContent = '-';
      els.baseCostSub.textContent = '유효한 보유량과 원가 입력 필요';

      els.deltaTotalVal.textContent = '-';
      els.deltaTotalVal.classList.remove('is-gain', 'is-loss');
      els.deltaTotalSub.textContent = '음수 시세변동도 입력 가능합니다';

      els.statusNotice.hidden = false;
      els.statusNoticeText.textContent = res.message;

      els.meterFill.style.left = '50%';
      els.meterFill.style.width = '0%';
      els.meterCaption.textContent = '입력값을 완성하면 시세 변동 민감도가 표시됩니다';

      els.stepBaseVal.textContent = '-';
      els.stepBaseFormula.textContent = '기준 금속원가 = 보유량 × 돈당 금속원가';
      els.stepDeltaVal.textContent = '-';
      els.stepDeltaVal.classList.remove('is-gain', 'is-loss');
      els.stepDeltaFormula.textContent = '시세변동액 = 보유량 × 돈당 시세변동';
      els.stepAfterVal.textContent = '-';
      els.stepAfterFormula.textContent = '변동 후 평가액 = 기준 금속원가 + 시세변동액';

      renderSensitivityTable(null);
    }

    return res;
  }

  function renderPresets() {
    els.presetList.innerHTML = PRESETS.map(function (p) {
      const calc = evaluateGold(p.goldDon, p.unitCost, p.priceDelta);
      const cls =
        calc.deltaTotal > 0 ? ' is-gain' : calc.deltaTotal < 0 ? ' is-loss' : '';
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
        cls +
        '">' +
        formatSignedManwon(calc.deltaTotal) +
        '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderSensitivityTable(currentRes) {
    if (!currentRes || !currentRes.valid) {
      els.sensitivityBody.innerHTML =
        '<tr><td colspan="5" class="empty-compare">유효한 보유 순금과 돈당 금속원가를 입력하면 시세변동 구간별 평가표가 표시됩니다.</td></tr>';
      return;
    }

    const deltas = [-15, -10, -5, 0, 5, 10, 15];
    if (deltas.indexOf(currentRes.priceDelta) === -1) {
      deltas.push(currentRes.priceDelta);
      deltas.sort(function (a, b) { return a - b; });
    }

    els.sensitivityBody.innerHTML = deltas
      .map(function (d) {
        const calc = evaluateGold(currentRes.goldDon, currentRes.unitCost, d);
        const isCurrent = d === currentRes.priceDelta;
        const deltaClass =
          calc.deltaTotal > 0 ? 'txt-gain' : calc.deltaTotal < 0 ? 'txt-loss' : '';

        return (
          '<tr class="' +
          (isCurrent ? 'is-current-row' : '') +
          '">' +
          '<td class="tabular"><strong>' +
          formatSignedManwon(d) +
          ' / 돈</strong>' +
          (isCurrent ? ' (현재)' : '') +
          '</td>' +
          '<td class="text-right tabular">' +
          formatManwon(calc.afterUnitPrice) +
          '</td>' +
          '<td class="text-right tabular ' +
          deltaClass +
          '">' +
          formatSignedManwon(calc.deltaTotal) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatManwon(calc.afterValue) +
          '</strong></td>' +
          '<td class="text-right tabular ' +
          deltaClass +
          '">' +
          formatSignedPct(calc.deltaPct) +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function renderSavedItems() {
    if (state.savedItems.length === 0) {
      els.compareTableWrap.innerHTML =
        '<div class="empty-compare">저장된 재고 시나리오가 없습니다. 상단 입력창에 조건명(예: 보유 50돈, 재고 축소 30돈)을 입력하고 저장하면 시세위험 노출액을 나란히 비교할 수 있습니다.</div>';
      return;
    }

    const rows = state.savedItems
      .map(function (item) {
        const calc = evaluateGold(item.goldDon, item.unitCost, item.priceDelta);
        const cls =
          calc.deltaTotal > 0 ? 'txt-gain' : calc.deltaTotal < 0 ? 'txt-loss' : '';
        return (
          '<tr>' +
          '<td><strong>' +
          escapeHtml(item.name) +
          '</strong></td>' +
          '<td class="text-right tabular">' +
          formatCleanNum(item.goldDon) +
          '돈</td>' +
          '<td class="text-right tabular">' +
          formatManwon(item.unitCost) +
          '</td>' +
          '<td class="text-right tabular">' +
          formatSignedManwon(item.priceDelta) +
          '</td>' +
          '<td class="text-right tabular">' +
          formatManwon(calc.baseCost) +
          '</td>' +
          '<td class="text-right tabular ' +
          cls +
          '">' +
          formatSignedManwon(calc.deltaTotal) +
          '</td>' +
          '<td class="text-right tabular"><strong>' +
          formatManwon(calc.afterValue) +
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
      '<th class="text-right">보유량</th>' +
      '<th class="text-right">돈당 원가</th>' +
      '<th class="text-right">돈당 변동</th>' +
      '<th class="text-right">기준 금속원가</th>' +
      '<th class="text-right">시세변동액</th>' +
      '<th class="text-right">변동 후 평가액</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody>' +
      '</table>';
  }

  /* ---------- Actions ---------- */
  function setValues(goldDon, unitCost, priceDelta) {
    els.donInput.value = String(goldDon);
    els.costInput.value = String(unitCost);
    els.deltaInput.value = String(priceDelta);
    renderCalculation();
  }

  function handleReset() {
    setValues(DEFAULTS.goldDon, DEFAULTS.unitCost, DEFAULTS.priceDelta);
  }

  function buildCopySentence() {
    const res = evaluateGold(els.donInput.value, els.costInput.value, els.deltaInput.value);
    if (!res.valid) {
      return '순금 재고 시세변동 계산: 유효한 보유량·원가·변동액을 입력해 주세요.';
    }
    return (
      '보유 순금 ' +
      formatCleanNum(res.goldDon) +
      '돈, 돈당 금속원가 ' +
      formatManwon(res.unitCost) +
      ', 돈당 시세변동 ' +
      formatSignedManwon(res.priceDelta) +
      ' → 기준 금속원가 ' +
      formatManwon(res.baseCost) +
      ', 시세변동액 ' +
      formatSignedManwon(res.deltaTotal) +
      ' (변동 후 ' +
      formatManwon(res.afterValue) +
      ', 공임·세금·가격차 별도)'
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
    const res = evaluateGold(els.donInput.value, els.costInput.value, els.deltaInput.value);
    if (!res.valid) return;

    const name =
      els.compareNameInput.value.trim() ||
      '재고 조건 ' + (state.savedItems.length + 1);

    state.savedItems.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      goldDon: res.goldDon,
      unitCost: res.unitCost,
      priceDelta: res.priceDelta,
    });

    persistSavedItems();
    els.compareNameInput.value = '';
    renderSavedItems();
  }

  /* ---------- Event Listeners ---------- */
  els.themeToggleBtn.addEventListener('click', toggleTheme);
  els.donInput.addEventListener('input', renderCalculation);
  els.costInput.addEventListener('input', renderCalculation);
  els.deltaInput.addEventListener('input', renderCalculation);

  els.donSlider.addEventListener('input', function () {
    els.donInput.value = els.donSlider.value;
    renderCalculation();
  });

  els.costSlider.addEventListener('input', function () {
    els.costInput.value = els.costSlider.value;
    renderCalculation();
  });

  els.deltaSlider.addEventListener('input', function () {
    els.deltaInput.value = els.deltaSlider.value;
    renderCalculation();
  });

  els.deltaQuickRow.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-quick-delta]');
    if (!btn) return;
    els.deltaInput.value = btn.getAttribute('data-quick-delta');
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
    setValues(found.goldDon, found.unitCost, found.priceDelta);
  });

  els.compareTableWrap.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const item = state.savedItems.find(function (s) {
        return s.id === id;
      });
      if (!item) return;
      setValues(item.goldDon, item.unitCost, item.priceDelta);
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
