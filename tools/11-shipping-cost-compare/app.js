/* ==========================================================================
   P11 개별배송·묶음배송 비용 비교 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 33-5. 물류비 절감 계산기 / 196쪽
   제안 경로: /tools/11-shipping-cost-compare/
   ========================================================================== */

(function () {
  'use strict';

  /** 슬라이더 총판 수 범위 (교재 캡처 기준 1~15곳, 필요 시 여기만 변경) */
  const SLIDER_MIN_VENDORS = 1;
  const SLIDER_MAX_VENDORS = 15;

  const STORAGE_CASES_KEY = 'p11_shipping_compare_cases_v1';
  const STORAGE_THEME_KEY = 'p11_shipping_compare_theme_v1';

  /** 교재 기본값 (검수 예시: 개별 17,500원, 묶음 11,500원, 6,000원 절감) */
  const DEFAULTS = Object.freeze({
    vendorCount: 5,
    unitShipping: 3500,
    collectionFee: 5000,
    inspectionFee: 3000,
    finalShipping: 3500,
    monthlyOrders: 12,
    caseMemo: '',
  });

  const state = {
    vendorCount: String(DEFAULTS.vendorCount),
    unitShipping: String(DEFAULTS.unitShipping),
    collectionFee: String(DEFAULTS.collectionFee),
    inspectionFee: String(DEFAULTS.inspectionFee),
    finalShipping: String(DEFAULTS.finalShipping),
    monthlyOrders: String(DEFAULTS.monthlyOrders),
    caseMemo: DEFAULTS.caseMemo,
    cases: [],
  };

  /** DOM References */
  const els = {
    // Top bar
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    // Error banner
    globalError: document.getElementById('global-error'),

    // Inputs
    sliderVendors: document.getElementById('slider-vendors'),
    inputVendors: document.getElementById('input-vendors'),
    inputUnitShipping: document.getElementById('input-unit-shipping'),
    inputCollectionFee: document.getElementById('input-collection-fee'),
    inputInspectionFee: document.getElementById('input-inspection-fee'),
    inputFinalShipping: document.getElementById('input-final-shipping'),
    inputCaseMemo: document.getElementById('input-case-memo'),
    inputMonthlyOrders: document.getElementById('input-monthly-orders'),

    // Field errors
    errVendors: document.getElementById('err-vendors'),
    errUnitShipping: document.getElementById('err-unit-shipping'),
    errCollectionFee: document.getElementById('err-collection-fee'),
    errInspectionFee: document.getElementById('err-inspection-fee'),
    errFinalShipping: document.getElementById('err-final-shipping'),

    // Presets
    vendorPresets: document.querySelectorAll('[data-vendor-preset]'),

    // Actions
    btnSaveCase: document.getElementById('btn-save-case'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // Verdict banner
    verdictBox: document.getElementById('verdict-box'),
    verdictHeadline: document.getElementById('verdict-headline'),
    verdictSub: document.getElementById('verdict-sub'),
    verdictRateLabel: document.getElementById('verdict-rate-label'),
    verdictRateVal: document.getElementById('verdict-rate-val'),

    // Compare cards
    cardIndividual: document.getElementById('card-individual'),
    cardBundle: document.getElementById('card-bundle'),
    tagIndividual: document.getElementById('tag-individual'),
    tagBundle: document.getElementById('tag-bundle'),
    valIndividual: document.getElementById('val-individual'),
    formulaIndividual: document.getElementById('formula-individual'),
    valBundle: document.getElementById('val-bundle'),
    formulaBundle: document.getElementById('formula-bundle'),

    // Bars
    barIndVal: document.getElementById('bar-ind-val'),
    barIndFill: document.getElementById('bar-ind-fill'),
    barBunVal: document.getElementById('bar-bun-val'),
    barBunCollect: document.getElementById('bar-bun-collect'),
    barBunInspect: document.getElementById('bar-bun-inspect'),
    barBunFinal: document.getElementById('bar-bun-final'),
    barLegend: document.getElementById('bar-legend'),

    // Breakdown rows
    bdInvoices: document.getElementById('bd-invoices'),
    bdPerVendor: document.getElementById('bd-per-vendor'),
    bdBreakeven: document.getElementById('bd-breakeven'),

    // Simulation table (1~15)
    simTableBody: document.getElementById('sim-table-body'),
    simCaption: document.getElementById('sim-caption'),

    // Monthly / Annual frequency reference
    freqList: document.getElementById('freq-list'),

    // Saved cases
    caseCountLabel: document.getElementById('case-count-label'),
    btnCopyCases: document.getElementById('btn-copy-cases'),
    btnClearCases: document.getElementById('btn-clear-cases'),
    caseEmpty: document.getElementById('case-empty'),
    caseTableWrap: document.getElementById('case-table-wrap'),
    caseTableBody: document.getElementById('case-table-body'),
  };

  /* ========================================================================
     Formatting & Helpers
     ======================================================================== */
  function formatKrw(value) {
    if (!Number.isFinite(value)) return '—';
    return Math.round(value).toLocaleString('ko-KR') + '원';
  }

  function formatDiffLabel(diff) {
    const rounded = Math.round(diff);
    if (rounded > 0) return rounded.toLocaleString('ko-KR') + '원 절감';
    if (rounded < 0) return Math.abs(rounded).toLocaleString('ko-KR') + '원 추가 비용';
    return '비용 동일';
  }

  function parseNumeric(str) {
    const cleaned = String(str == null ? '' : str).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     Core Calculation Engine
     ======================================================================== */
  function validateAndCalculate() {
    const errors = {
      vendorCount: '',
      unitShipping: '',
      collectionFee: '',
      inspectionFee: '',
      finalShipping: '',
    };

    const vendorCount = parseNumeric(state.vendorCount);
    const unitShipping = parseNumeric(state.unitShipping);
    const collectionFee = parseNumeric(state.collectionFee);
    const inspectionFee = parseNumeric(state.inspectionFee);
    const finalShipping = parseNumeric(state.finalShipping);

    if (!Number.isFinite(vendorCount) || !Number.isInteger(vendorCount) || vendorCount < 1) {
      errors.vendorCount = '1곳 이상의 정수 총판 수를 입력해 주세요.';
    }
    if (!Number.isFinite(unitShipping) || unitShipping < 0) {
      errors.unitShipping = '0원 이상의 건당 배송비를 입력해 주세요.';
    }
    if (!Number.isFinite(collectionFee) || collectionFee < 0) {
      errors.collectionFee = '0원 이상의 수집·분류비를 입력해 주세요.';
    }
    if (!Number.isFinite(inspectionFee) || inspectionFee < 0) {
      errors.inspectionFee = '0원 이상의 검수·포장비를 입력해 주세요.';
    }
    if (!Number.isFinite(finalShipping) || finalShipping < 0) {
      errors.finalShipping = '0원 이상의 최종 배송비를 입력해 주세요.';
    }

    if (Object.values(errors).some(Boolean)) {
      return { valid: false, errors };
    }

    const individualTotal = vendorCount * unitShipping;
    const bundleTotal = collectionFee + inspectionFee + finalShipping;
    const diff = individualTotal - bundleTotal; // >0 절감, <0 추가 비용, ===0 동일
    const savingRate = individualTotal > 0 ? (diff / individualTotal) * 100 : NaN;

    // 묶음배송이 개별배송보다 저렴해지는 최소 총판 수 (개별 > 묶음)
    let breakevenExact = NaN;
    let minVendorsForSave = null;
    if (unitShipping > 0) {
      breakevenExact = bundleTotal / unitShipping;
      minVendorsForSave = Math.floor(breakevenExact) + 1;
    }

    const bundlePerVendor = bundleTotal / vendorCount;

    return {
      valid: true,
      errors,
      vendorCount,
      unitShipping,
      collectionFee,
      inspectionFee,
      finalShipping,
      individualTotal,
      bundleTotal,
      diff,
      savingRate,
      breakevenExact,
      minVendorsForSave,
      bundlePerVendor,
    };
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function setFieldError(inputEl, errEl, message) {
    if (!inputEl || !errEl) return;
    errEl.textContent = message || '';
    inputEl.classList.toggle('is-invalid', Boolean(message));
  }

  function updateSliderVisual() {
    const val = parseNumeric(state.vendorCount);
    const clamped = Number.isFinite(val)
      ? Math.max(SLIDER_MIN_VENDORS, Math.min(SLIDER_MAX_VENDORS, Math.round(val)))
      : DEFAULTS.vendorCount;
    els.sliderVendors.value = String(clamped);

    const pct = ((clamped - SLIDER_MIN_VENDORS) / (SLIDER_MAX_VENDORS - SLIDER_MIN_VENDORS)) * 100;
    els.sliderVendors.style.background =
      'linear-gradient(to right, var(--accent) 0%, var(--accent) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) 100%)';

    els.vendorPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-vendor-preset'));
      btn.classList.toggle('is-active', Number.isFinite(val) && val === target);
    });
  }

  function renderInvalidState(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.verdictBox.className = 'verdict-box is-same';
    els.verdictHeadline.textContent = '입력값 확인 필요';
    els.verdictSub.textContent = firstErr;
    els.verdictRateLabel.textContent = '절감률';
    els.verdictRateVal.textContent = '—';

    els.valIndividual.textContent = '—';
    els.formulaIndividual.textContent = '유효한 입력값 필요';
    els.valBundle.textContent = '—';
    els.formulaBundle.textContent = '유효한 입력값 필요';
    els.cardIndividual.classList.remove('is-winner');
    els.cardBundle.classList.remove('is-winner');
    els.tagIndividual.textContent = '';
    els.tagBundle.textContent = '';

    els.barIndVal.textContent = '—';
    els.barBunVal.textContent = '—';
    els.barIndFill.style.width = '0%';
    els.barBunCollect.style.width = '0%';
    els.barBunInspect.style.width = '0%';
    els.barBunFinal.style.width = '0%';
    els.barLegend.innerHTML = '';

    els.bdInvoices.textContent = '—';
    els.bdPerVendor.textContent = '—';
    els.bdBreakeven.textContent = '—';

    els.simTableBody.innerHTML =
      '<tr><td colspan="5" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 값을 입력하면 총판 수별 비교표가 표시됩니다.</td></tr>';
    els.freqList.innerHTML = '<div class="empty-box">유효한 값을 입력하면 기간별 참고 환산이 표시됩니다.</div>';

    els.btnSaveCase.disabled = true;
    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValidResults(res) {
    els.globalError.classList.add('is-hidden');
    els.btnSaveCase.disabled = false;
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const roundedDiff = Math.round(res.diff);

    // 1. Verdict Banner (절감: 초록 / 추가 비용: 붉은색 / 비용 동일: 중립)
    els.verdictBox.className = 'verdict-box';
    els.cardIndividual.classList.remove('is-winner');
    els.cardBundle.classList.remove('is-winner');
    els.tagIndividual.textContent = '';
    els.tagBundle.textContent = '';

    if (roundedDiff > 0) {
      els.verdictBox.classList.add('is-save');
      els.verdictHeadline.textContent = formatDiffLabel(res.diff);
      els.verdictSub.textContent =
        '총판 ' + res.vendorCount + '곳 기준 묶음배송이 개별배송보다 유리합니다.';
      els.verdictRateLabel.textContent = '물류비 절감률';
      els.verdictRateVal.textContent = Number.isFinite(res.savingRate)
        ? res.savingRate.toFixed(1) + '%'
        : '—';
      els.cardBundle.classList.add('is-winner');
      els.tagBundle.textContent = '유리';
    } else if (roundedDiff < 0) {
      els.verdictBox.classList.add('is-extra');
      els.verdictHeadline.textContent = formatDiffLabel(res.diff);
      els.verdictSub.textContent =
        '총판 ' +
        res.vendorCount +
        '곳에서는 개별배송이 더 저렴합니다.' +
        (res.minVendorsForSave ? ' (' + res.minVendorsForSave + '곳 이상부터 묶음 유리)' : '');
      els.verdictRateLabel.textContent = '추가 부담률';
      els.verdictRateVal.textContent = Number.isFinite(res.savingRate)
        ? '+' + Math.abs(res.savingRate).toFixed(1) + '%'
        : '—';
      els.cardIndividual.classList.add('is-winner');
      els.tagIndividual.textContent = '유리';
    } else {
      els.verdictBox.classList.add('is-same');
      els.verdictHeadline.textContent = '비용 동일';
      els.verdictSub.textContent =
        '총판 ' + res.vendorCount + '곳 기준 개별배송과 묶음배송 비용이 같습니다.';
      els.verdictRateLabel.textContent = '차이 비율';
      els.verdictRateVal.textContent = '0.0%';
    }

    // 2. Compare Cards
    els.valIndividual.textContent = formatKrw(res.individualTotal);
    els.formulaIndividual.textContent =
      '총판 ' + res.vendorCount + '곳 × ' + formatKrw(res.unitShipping);

    els.valBundle.textContent = formatKrw(res.bundleTotal);
    els.formulaBundle.textContent =
      '수집 ' +
      formatKrw(res.collectionFee) +
      ' + 검수 ' +
      formatKrw(res.inspectionFee) +
      ' + 배송 ' +
      formatKrw(res.finalShipping);

    // 3. Proportional Comparison Bars
    const maxCost = Math.max(res.individualTotal, res.bundleTotal, 1);
    const indPct = (res.individualTotal / maxCost) * 100;
    const colPct = (res.collectionFee / maxCost) * 100;
    const insPct = (res.inspectionFee / maxCost) * 100;
    const finPct = (res.finalShipping / maxCost) * 100;

    els.barIndVal.textContent = formatKrw(res.individualTotal);
    els.barBunVal.textContent = formatKrw(res.bundleTotal);
    els.barIndFill.style.width = indPct.toFixed(2) + '%';
    els.barBunCollect.style.width = colPct.toFixed(2) + '%';
    els.barBunInspect.style.width = insPct.toFixed(2) + '%';
    els.barBunFinal.style.width = finPct.toFixed(2) + '%';

    els.barLegend.innerHTML =
      '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-collect)"></span>수집·분류 ' +
      formatKrw(res.collectionFee) +
      '</span>' +
      '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-inspect)"></span>검수·포장 ' +
      formatKrw(res.inspectionFee) +
      '</span>' +
      '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-final)"></span>최종 배송 ' +
      formatKrw(res.finalShipping) +
      '</span>';

    // 4. Breakdown Metrics
    els.bdInvoices.textContent = res.vendorCount + '건 → 1건 (' + Math.max(0, res.vendorCount - 1) + '건 축소)';
    els.bdPerVendor.textContent =
      '개별 ' + formatKrw(res.unitShipping) + ' vs 묶음 환산 ' + formatKrw(res.bundlePerVendor);
    if (res.minVendorsForSave !== null) {
      els.bdBreakeven.textContent =
        res.minVendorsForSave +
        '곳 이상부터 묶음배송 유리 (손익분기 ' +
        res.breakevenExact.toFixed(2) +
        '곳)';
    } else {
      els.bdBreakeven.textContent = '건당 배송비 0원 (개별배송 유리)';
    }

    // 5. Lower Analytics: 1~15 Vendor Breakeven Table
    renderVendorTable(res);

    // 6. Lower Analytics: Monthly & Annual Frequency Reference
    renderFrequencyProjection(res);
  }

  function renderVendorTable(res) {
    let html = '';
    for (let v = SLIDER_MIN_VENDORS; v <= SLIDER_MAX_VENDORS; v += 1) {
      const ind = v * res.unitShipping;
      const bun = res.bundleTotal;
      const diff = ind - bun;
      const rDiff = Math.round(diff);

      const isCurrent = v === res.vendorCount;
      const isTurnPoint = res.minVendorsForSave !== null && v === res.minVendorsForSave;

      let diffClass = 'text-same';
      let winnerText = '동일';
      if (rDiff > 0) {
        diffClass = 'text-save';
        winnerText = '묶음 유리';
      } else if (rDiff < 0) {
        diffClass = 'text-extra';
        winnerText = '개별 유리';
      }

      html +=
        '<tr data-sim-vendor="' +
        v +
        '" class="' +
        (isCurrent ? 'is-current' : '') +
        '">' +
        '<td>' +
        v +
        '곳' +
        (isCurrent ? ' (현재)' : '') +
        (isTurnPoint ? '<span class="be-tag">절감 시작</span>' : '') +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(ind) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(bun) +
        '</td>' +
        '<td class="tabular ' +
        diffClass +
        '">' +
        formatDiffLabel(diff) +
        '</td>' +
        '<td class="' +
        diffClass +
        '">' +
        winnerText +
        '</td>' +
        '</tr>';
    }
    els.simTableBody.innerHTML = html;

    if (res.minVendorsForSave !== null) {
      els.simCaption.textContent =
        '행을 클릭하면 해당 총판 수로 즉시 시뮬레이션됩니다. 현재 비용 조건에서는 총판 ' +
        res.minVendorsForSave +
        '곳부터 묶음배송이 유리합니다.';
    } else {
      els.simCaption.textContent = '행을 클릭하면 해당 총판 수로 즉시 시뮬레이션됩니다.';
    }
  }

  function renderFrequencyProjection(res) {
    const customFreq = parseNumeric(state.monthlyOrders);
    const validCustom = Number.isFinite(customFreq) && customFreq >= 1 ? Math.round(customFreq) : 12;

    const presets = [
      { title: '주 1회 발주 (월 4회)', desc: '소규모 정기 사입 기준', freq: 4, isCustom: false },
      { title: '주 3회 발주 (월 12회)', desc: '중간 빈도 거래처 주문', freq: 12, isCustom: false },
      { title: '영업일 발주 (월 20회)', desc: '다빈도 상시 발주 기준', freq: 20, isCustom: false },
    ];

    const hasSameAsPreset = presets.some(function (p) {
      return p.freq === validCustom;
    });

    const rows = hasSameAsPreset
      ? presets.map(function (p) {
          return {
            title: p.title,
            desc: p.desc,
            freq: p.freq,
            isCustom: p.freq === validCustom,
          };
        })
      : [
          {
            title: '직접 설정 (월 ' + validCustom + '회)',
            desc: '입력한 월간 발주 횟수 기준',
            freq: validCustom,
            isCustom: true,
          },
        ].concat(presets);

    const rDiff = Math.round(res.diff);
    const toneClass = rDiff > 0 ? 'text-save' : rDiff < 0 ? 'text-extra' : 'text-same';

    let html = '';
    rows.forEach(function (item) {
      const monthlyDiff = res.diff * item.freq;
      const annualDiff = monthlyDiff * 12;

      html +=
        '<div class="freq-item' +
        (item.isCustom ? ' is-custom' : '') +
        '">' +
        '<div class="freq-left">' +
        '<span class="freq-title">' +
        item.title +
        '</span>' +
        '<span class="freq-desc">' +
        item.desc +
        '</span>' +
        '</div>' +
        '<div class="freq-right tabular">' +
        '<span class="freq-month ' +
        toneClass +
        '">월 ' +
        formatDiffLabel(monthlyDiff) +
        '</span>' +
        '<span class="freq-year">연 ' +
        formatDiffLabel(annualDiff) +
        '</span>' +
        '</div>' +
        '</div>';
    });

    els.freqList.innerHTML = html;
  }

  /* ========================================================================
     Saved Comparison Cases (localStorage)
     ======================================================================== */
  function loadCases() {
    try {
      const raw = localStorage.getItem(STORAGE_CASES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) state.cases = parsed;
    } catch (_) {
      state.cases = [];
    }
  }

  function persistCases() {
    try {
      localStorage.setItem(STORAGE_CASES_KEY, JSON.stringify(state.cases));
    } catch (_) {
      // ignore
    }
  }

  function renderCases() {
    const count = state.cases.length;
    els.caseCountLabel.textContent = count > 0 ? '저장된 조건 ' + count + '건' : '저장된 조건 없음';
    els.btnCopyCases.disabled = count === 0;
    els.btnClearCases.disabled = count === 0;

    if (count === 0) {
      els.caseEmpty.classList.remove('is-hidden');
      els.caseTableWrap.classList.add('is-hidden');
      els.caseTableBody.innerHTML = '';
      return;
    }

    els.caseEmpty.classList.add('is-hidden');
    els.caseTableWrap.classList.remove('is-hidden');

    let html = '';
    state.cases.forEach(function (item) {
      const rDiff = Math.round(item.diff);
      const cls = rDiff > 0 ? 'text-save' : rDiff < 0 ? 'text-extra' : 'text-same';
      html +=
        '<tr>' +
        '<td>' +
        escapeHtml(item.memo) +
        '</td>' +
        '<td class="tabular">' +
        item.vendorCount +
        '곳</td>' +
        '<td class="tabular">' +
        formatKrw(item.individualTotal) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(item.bundleTotal) +
        '</td>' +
        '<td class="tabular ' +
        cls +
        '">' +
        formatDiffLabel(item.diff) +
        '</td>' +
        '<td>' +
        '<div class="row-actions">' +
        '<button type="button" class="btn-table-action" data-case-load="' +
        item.id +
        '">불러오기</button>' +
        '<button type="button" class="btn-table-action is-del" data-case-del="' +
        item.id +
        '">삭제</button>' +
        '</div>' +
        '</td>' +
        '</tr>';
    });
    els.caseTableBody.innerHTML = html;
  }

  function saveCurrentCase() {
    const res = validateAndCalculate();
    if (!res.valid) return;

    const memo =
      state.caseMemo.trim() ||
      '총판 ' + res.vendorCount + '곳 · 건당 ' + res.unitShipping.toLocaleString('ko-KR') + '원';

    state.cases.unshift({
      id: 'case_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: memo,
      vendorCount: res.vendorCount,
      unitShipping: res.unitShipping,
      collectionFee: res.collectionFee,
      inspectionFee: res.inspectionFee,
      finalShipping: res.finalShipping,
      individualTotal: res.individualTotal,
      bundleTotal: res.bundleTotal,
      diff: res.diff,
    });

    if (state.cases.length > 20) state.cases.pop();
    persistCases();
    renderCases();

    state.caseMemo = '';
    els.inputCaseMemo.value = '';
    flashButtonLabel(els.btnSaveCase, '비교함에 저장됨');
  }

  function loadCase(id) {
    const found = state.cases.find(function (c) {
      return c.id === id;
    });
    if (!found) return;

    state.vendorCount = String(found.vendorCount);
    state.unitShipping = String(found.unitShipping);
    state.collectionFee = String(found.collectionFee);
    state.inspectionFee = String(found.inspectionFee);
    state.finalShipping = String(found.finalShipping);
    state.caseMemo = found.memo;

    syncInputsFromState();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteCase(id) {
    state.cases = state.cases.filter(function (c) {
      return c.id !== id;
    });
    persistCases();
    renderCases();
  }

  /* ========================================================================
     Clipboard Copy (with Safe Fallback)
     ======================================================================== */
  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (_) {
      // ignore
    }
    document.body.removeChild(ta);
  }

  function flashButtonLabel(btn, tempText) {
    if (!btn) return;
    if (!btn.dataset.originalHtml) {
      btn.dataset.originalHtml = btn.innerHTML;
    }
    clearTimeout(btn._flashTimer);
    btn.classList.add('is-copied');
    btn.textContent = tempText;
    btn._flashTimer = setTimeout(function () {
      btn.classList.remove('is-copied');
      btn.innerHTML = btn.dataset.originalHtml;
    }, 1800);
  }

  function buildSingleSummary(res) {
    const lines = [
      '[개별배송·묶음배송 비용 비교 (주문 1회 기준)]',
      '입력 조건: 총판 ' +
        res.vendorCount +
        '곳 / 개별 건당 ' +
        formatKrw(res.unitShipping) +
        ' / 수집·분류 ' +
        formatKrw(res.collectionFee) +
        ' / 검수·포장 ' +
        formatKrw(res.inspectionFee) +
        ' / 최종 배송 ' +
        formatKrw(res.finalShipping),
      '비교 결과: 개별 ' +
        formatKrw(res.individualTotal) +
        ' vs 묶음 ' +
        formatKrw(res.bundleTotal) +
        ' → ' +
        formatDiffLabel(res.diff) +
        (Number.isFinite(res.savingRate) && Math.round(res.diff) !== 0
          ? ' (' + Math.abs(res.savingRate).toFixed(1) + '%)'
          : ''),
    ];
    if (res.minVendorsForSave !== null) {
      lines.push('손익분기: 총판 ' + res.minVendorsForSave + '곳 이상부터 묶음배송 유리');
    }
    lines.push('※ 주문 1회 비교이며 보험료·고정비 등은 별도입니다.');
    return lines.join('\n');
  }

  function buildCasesSummary() {
    const lines = ['[개별배송·묶음배송 조건별 비교함 (' + state.cases.length + '건)]'];
    state.cases.forEach(function (c, i) {
      lines.push(
        i +
          1 +
          '. ' +
          c.memo +
          ' | 총판 ' +
          c.vendorCount +
          '곳 | 개별 ' +
          formatKrw(c.individualTotal) +
          ' | 묶음 ' +
          formatKrw(c.bundleTotal) +
          ' | ' +
          formatDiffLabel(c.diff)
      );
    });
    return lines.join('\n');
  }

  /* ========================================================================
     Theme (Auto OS + Manual Toggle)
     ======================================================================== */
  function getEffectiveTheme() {
    const explicit = document.documentElement.getAttribute('data-theme');
    if (explicit === 'dark' || explicit === 'light') return explicit;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function updateThemeButton() {
    const isDark = getEffectiveTheme() === 'dark';
    els.btnTheme.setAttribute('aria-label', isDark ? '라이트 모드로 전환' : '다크 모드로 전환');
    els.btnTheme.setAttribute('title', isDark ? '라이트 모드로 전환' : '다크 모드로 전환');
    els.btnTheme.innerHTML = isDark
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';
  }

  function initTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark' || saved === 'light') {
        document.documentElement.setAttribute('data-theme', saved);
      }
    } catch (_) {
      // ignore
    }
    updateThemeButton();
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', updateThemeButton);
      }
    }
  }

  function toggleTheme() {
    const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch (_) {
      // ignore
    }
    updateThemeButton();
  }

  /* ========================================================================
     Sync & Event Binding
     ======================================================================== */
  function syncInputsFromState() {
    els.inputVendors.value = state.vendorCount;
    els.inputUnitShipping.value = state.unitShipping;
    els.inputCollectionFee.value = state.collectionFee;
    els.inputInspectionFee.value = state.inspectionFee;
    els.inputFinalShipping.value = state.finalShipping;
    els.inputCaseMemo.value = state.caseMemo;
    els.inputMonthlyOrders.value = state.monthlyOrders;
  }

  function renderAll() {
    updateSliderVisual();
    const res = validateAndCalculate();

    setFieldError(els.inputVendors, els.errVendors, res.errors.vendorCount);
    setFieldError(els.inputUnitShipping, els.errUnitShipping, res.errors.unitShipping);
    setFieldError(els.inputCollectionFee, els.errCollectionFee, res.errors.collectionFee);
    setFieldError(els.inputInspectionFee, els.errInspectionFee, res.errors.inspectionFee);
    setFieldError(els.inputFinalShipping, els.errFinalShipping, res.errors.finalShipping);

    if (res.valid) {
      renderValidResults(res);
    } else {
      renderInvalidState(res.errors);
    }
  }

  function resetToDefaults() {
    state.vendorCount = String(DEFAULTS.vendorCount);
    state.unitShipping = String(DEFAULTS.unitShipping);
    state.collectionFee = String(DEFAULTS.collectionFee);
    state.inspectionFee = String(DEFAULTS.inspectionFee);
    state.finalShipping = String(DEFAULTS.finalShipping);
    state.monthlyOrders = String(DEFAULTS.monthlyOrders);
    state.caseMemo = DEFAULTS.caseMemo;
    syncInputsFromState();
    renderAll();
  }

  function bindEvents() {
    els.sliderVendors.min = String(SLIDER_MIN_VENDORS);
    els.sliderVendors.max = String(SLIDER_MAX_VENDORS);

    els.sliderVendors.addEventListener('input', function () {
      state.vendorCount = els.sliderVendors.value;
      els.inputVendors.value = state.vendorCount;
      renderAll();
    });

    const bindInput = function (el, key) {
      el.addEventListener('input', function () {
        state[key] = el.value;
        renderAll();
      });
    };

    bindInput(els.inputVendors, 'vendorCount');
    bindInput(els.inputUnitShipping, 'unitShipping');
    bindInput(els.inputCollectionFee, 'collectionFee');
    bindInput(els.inputInspectionFee, 'inspectionFee');
    bindInput(els.inputFinalShipping, 'finalShipping');
    bindInput(els.inputCaseMemo, 'caseMemo');
    bindInput(els.inputMonthlyOrders, 'monthlyOrders');

    els.vendorPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.vendorCount = btn.getAttribute('data-vendor-preset');
        els.inputVendors.value = state.vendorCount;
        renderAll();
      });
    });

    // Click row in 1~15 vendor table to apply vendor count
    els.simTableBody.addEventListener('click', function (e) {
      const row = e.target.closest('[data-sim-vendor]');
      if (!row) return;
      state.vendorCount = row.getAttribute('data-sim-vendor');
      els.inputVendors.value = state.vendorCount;
      renderAll();
    });

    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnReset.addEventListener('click', resetToDefaults);
    els.btnResetTop.addEventListener('click', resetToDefaults);
    els.btnSaveCase.addEventListener('click', saveCurrentCase);

    const handleCopy = function (btn) {
      const res = validateAndCalculate();
      if (!res.valid) return;
      copyText(buildSingleSummary(res)).then(function () {
        flashButtonLabel(btn, '복사되었습니다');
      });
    };

    els.btnCopy.addEventListener('click', function () {
      handleCopy(els.btnCopy);
    });
    els.btnCopyTop.addEventListener('click', function () {
      handleCopy(els.btnCopyTop);
    });

    els.caseTableBody.addEventListener('click', function (e) {
      const loadBtn = e.target.closest('[data-case-load]');
      if (loadBtn) {
        loadCase(loadBtn.getAttribute('data-case-load'));
        return;
      }
      const delBtn = e.target.closest('[data-case-del]');
      if (delBtn) {
        deleteCase(delBtn.getAttribute('data-case-del'));
      }
    });

    els.btnCopyCases.addEventListener('click', function () {
      if (state.cases.length === 0) return;
      copyText(buildCasesSummary()).then(function () {
        flashButtonLabel(els.btnCopyCases, '복사되었습니다');
      });
    });

    els.btnClearCases.addEventListener('click', function () {
      if (state.cases.length === 0) return;
      state.cases = [];
      persistCases();
      renderCases();
    });
  }

  // Bootstrap
  initTheme();
  loadCases();
  syncInputsFromState();
  bindEvents();
  renderAll();
  renderCases();
})();
