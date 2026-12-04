/* ==========================================================================
   P17 복합매장 전환 손익·매입자금 계산기 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 47-5. 금거래소 전환 수익성 계산기 / 274쪽
   제안 경로: /tools/17-store-conversion/
   ========================================================================== */

(function () {
  'use strict';

  const MINUS_SIGN = '\u2212';
  const STORAGE_CASES_KEY = 'p17_store_conversion_cases_v1';
  const STORAGE_THEME_KEY = 'p17_store_conversion_theme_v1';

  /**
   * 교재 기본값 (검수 예시: 거래 375,000,000원, 금 이익 11,250,000원,
   * 월 영업이익 10,250,000원, 매입 운전자금 54,000,000원)
   */
  const DEFAULTS = Object.freeze({
    dailyPurchase: 15000000,
    operatingDays: 25,
    existingGrossProfit: 9000000,
    monthlyOpex: 10000000,
    goldMarginRate: 3,
    recoveryDays: 3,
    reserveRate: 20,
    caseMemo: '',
  });

  const state = {
    dailyPurchase: String(DEFAULTS.dailyPurchase),
    operatingDays: String(DEFAULTS.operatingDays),
    existingGrossProfit: String(DEFAULTS.existingGrossProfit),
    monthlyOpex: String(DEFAULTS.monthlyOpex),
    goldMarginRate: String(DEFAULTS.goldMarginRate),
    recoveryDays: String(DEFAULTS.recoveryDays),
    reserveRate: String(DEFAULTS.reserveRate),
    caseMemo: DEFAULTS.caseMemo,
    cases: [],
  };

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    globalError: document.getElementById('global-error'),

    // Inputs
    inputDaily: document.getElementById('input-daily'),
    inputDays: document.getElementById('input-days'),
    sliderDays: document.getElementById('slider-days'),
    inputMargin: document.getElementById('input-margin'),
    sliderMargin: document.getElementById('slider-margin'),
    inputExisting: document.getElementById('input-existing'),
    inputOpex: document.getElementById('input-opex'),
    inputRecovery: document.getElementById('input-recovery'),
    sliderRecovery: document.getElementById('slider-recovery'),
    inputReserve: document.getElementById('input-reserve'),
    sliderReserve: document.getElementById('slider-reserve'),
    inputCaseMemo: document.getElementById('input-case-memo'),

    // Hints & Errors
    hintDailyMan: document.getElementById('hint-daily-man'),
    hintExistingMan: document.getElementById('hint-existing-man'),
    hintOpexMan: document.getElementById('hint-opex-man'),
    errDaily: document.getElementById('err-daily'),
    errDays: document.getElementById('err-days'),
    errMargin: document.getElementById('err-margin'),
    errExisting: document.getElementById('err-existing'),
    errOpex: document.getElementById('err-opex'),
    errRecovery: document.getElementById('err-recovery'),
    errReserve: document.getElementById('err-reserve'),

    dailyPresets: document.querySelectorAll('[data-daily-preset]'),

    btnSaveCase: document.getElementById('btn-save-case'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // 4 Core KPI Tiles
    kpiVolume: document.getElementById('kpi-volume'),
    kpiVolumeSub: document.getElementById('kpi-volume-sub'),
    kpiGoldProfit: document.getElementById('kpi-gold-profit'),
    kpiGoldProfitSub: document.getElementById('kpi-gold-profit-sub'),
    kpiOpProfitTile: document.getElementById('kpi-op-profit-tile'),
    kpiOpProfit: document.getElementById('kpi-op-profit'),
    kpiOpProfitSub: document.getElementById('kpi-op-profit-sub'),
    kpiWorkingCap: document.getElementById('kpi-working-cap'),
    kpiWorkingCapSub: document.getElementById('kpi-working-cap-sub'),

    // Before vs After
    baBeforeVal: document.getElementById('ba-before-val'),
    baBeforeSub: document.getElementById('ba-before-sub'),
    baAfterVal: document.getElementById('ba-after-val'),
    baAfterSub: document.getElementById('ba-after-sub'),

    // Working Capital Bar
    capSummary: document.getElementById('cap-summary'),
    capSegBase: document.getElementById('cap-seg-base'),
    capSegReserve: document.getElementById('cap-seg-reserve'),
    capLegend: document.getElementById('cap-legend'),

    // Breakdown list
    calcVolumeVal: document.getElementById('calc-volume-val'),
    calcVolumeFormula: document.getElementById('calc-volume-formula'),
    calcGoldProfitVal: document.getElementById('calc-gold-profit-val'),
    calcGoldProfitFormula: document.getElementById('calc-gold-profit-formula'),
    calcExistingVal: document.getElementById('calc-existing-val'),
    calcOpexVal: document.getElementById('calc-opex-val'),
    calcOpProfitVal: document.getElementById('calc-op-profit-val'),
    calcOpProfitFormula: document.getElementById('calc-op-profit-formula'),
    calcWorkingCapVal: document.getElementById('calc-working-cap-val'),
    calcWorkingCapFormula: document.getElementById('calc-working-cap-formula'),

    // 4 Mini Metrics
    metricAnnualProfit: document.getElementById('metric-annual-profit'),
    metricAnnualProfitSub: document.getElementById('metric-annual-profit-sub'),
    metricBeDaily: document.getElementById('metric-be-daily'),
    metricBeDailySub: document.getElementById('metric-be-daily-sub'),
    metricCapReturn: document.getElementById('metric-cap-return'),
    metricCapReturnSub: document.getElementById('metric-cap-return-sub'),
    metricCapPayback: document.getElementById('metric-cap-payback'),
    metricCapPaybackSub: document.getElementById('metric-cap-payback-sub'),

    // Tables
    matrixHead: document.getElementById('matrix-head'),
    matrixBody: document.getElementById('matrix-body'),
    matrixCaption: document.getElementById('matrix-caption'),
    daysTableBody: document.getElementById('days-table-body'),

    // Saved Cases
    caseCountLabel: document.getElementById('case-count-label'),
    btnCopyCases: document.getElementById('btn-copy-cases'),
    btnClearCases: document.getElementById('btn-clear-cases'),
    caseEmpty: document.getElementById('case-empty'),
    caseTableWrap: document.getElementById('case-table-wrap'),
    caseTableBody: document.getElementById('case-table-body'),
  };

  /* ========================================================================
     Formatting Helpers
     ======================================================================== */
  function formatKrw(value) {
    if (!Number.isFinite(value)) return '—';
    const rounded = Math.round(value);
    if (rounded < 0) {
      return MINUS_SIGN + Math.abs(rounded).toLocaleString('ko-KR') + '원';
    }
    return rounded.toLocaleString('ko-KR') + '원';
  }

  function formatKoreanUnit(value) {
    if (!Number.isFinite(value)) return '';
    if (Math.round(value) === 0) return '0원';
    const isNeg = value < 0;
    const absVal = Math.abs(value);
    const eok = Math.floor(absVal / 100000000);
    const remMan = (absVal % 100000000) / 10000;

    let text = '';
    if (eok > 0) {
      text += eok.toLocaleString('ko-KR') + '억';
      if (remMan >= 1) {
        const manStr = Number.isInteger(remMan) ? remMan.toLocaleString('ko-KR') : remMan.toFixed(0);
        text += ' ' + manStr + '만원';
      } else {
        text += '원';
      }
    } else {
      const man = absVal / 10000;
      text +=
        man.toLocaleString('ko-KR', {
          minimumFractionDigits: Number.isInteger(man) ? 0 : 1,
          maximumFractionDigits: 1,
        }) + '만원';
    }
    return (isNeg ? MINUS_SIGN : '') + text;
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
      dailyPurchase: '',
      operatingDays: '',
      existingGrossProfit: '',
      monthlyOpex: '',
      goldMarginRate: '',
      recoveryDays: '',
      reserveRate: '',
    };

    const dailyPurchase = parseNumeric(state.dailyPurchase);
    const operatingDays = parseNumeric(state.operatingDays);
    const existingGrossProfit = parseNumeric(state.existingGrossProfit);
    const monthlyOpex = parseNumeric(state.monthlyOpex);
    const goldMarginRate = parseNumeric(state.goldMarginRate);
    const recoveryDays = parseNumeric(state.recoveryDays);
    const reserveRate = parseNumeric(state.reserveRate);

    if (!Number.isFinite(dailyPurchase) || dailyPurchase < 0) {
      errors.dailyPurchase = '0원 이상의 일 매입액을 입력해 주세요.';
    }
    if (!Number.isFinite(operatingDays) || operatingDays < 0 || operatingDays > 31) {
      errors.operatingDays = '월 영업일수는 0~31일 범위로 입력해 주세요.';
    }
    if (!Number.isFinite(existingGrossProfit) || existingGrossProfit < 0) {
      errors.existingGrossProfit = '0원 이상의 기존 상품 매출총이익을 입력해 주세요.';
    }
    if (!Number.isFinite(monthlyOpex) || monthlyOpex < 0) {
      errors.monthlyOpex = '0원 이상의 월 운영비를 입력해 주세요.';
    }
    if (!Number.isFinite(goldMarginRate) || goldMarginRate < 0 || goldMarginRate > 100) {
      errors.goldMarginRate = '금 거래 이익률은 0~100% 범위로 입력해 주세요.';
    }
    if (!Number.isFinite(recoveryDays) || recoveryDays < 0) {
      errors.recoveryDays = '0일 이상의 회수기간을 입력해 주세요.';
    }
    if (!Number.isFinite(reserveRate) || reserveRate < 0) {
      errors.reserveRate = '0% 이상의 예비자금 가산율을 입력해 주세요.';
    }

    if (Object.values(errors).some(Boolean)) {
      return { valid: false, errors };
    }

    // 1. 월 금 거래규모 = 일 매입액 × 영업일
    const monthlyGoldVolume = dailyPurchase * operatingDays;
    // 2. 월 금 거래 이익 = 거래규모 × 이익률
    const monthlyGoldProfit = monthlyGoldVolume * (goldMarginRate / 100);
    // 3. 전환 후 월 영업이익 = 기존 이익 + 금 이익 − 운영비
    const beforeOpProfit = existingGrossProfit - monthlyOpex;
    const afterOpProfit = existingGrossProfit + monthlyGoldProfit - monthlyOpex;
    // 4. 매입 운전자금 = 일 매입액 × 회수기간 × (1 + 예비율)
    const baseWorkingCap = dailyPurchase * recoveryDays;
    const workingCapital = baseWorkingCap * (1 + reserveRate / 100);
    const reserveCapital = workingCapital - baseWorkingCap;

    // 추가 지표
    const annualOpProfit = afterOpProfit * 12;
    const deficitBefore = Math.max(monthlyOpex - existingGrossProfit, 0);
    const breakevenDaily =
      operatingDays > 0 && goldMarginRate > 0
        ? deficitBefore / (operatingDays * (goldMarginRate / 100))
        : NaN;
    const monthlyCapReturn = workingCapital > 0 ? (monthlyGoldProfit / workingCapital) * 100 : NaN;
    const capPaybackMonths = monthlyGoldProfit > 0 ? workingCapital / monthlyGoldProfit : NaN;

    return {
      valid: true,
      errors,
      dailyPurchase,
      operatingDays,
      existingGrossProfit,
      monthlyOpex,
      goldMarginRate,
      recoveryDays,
      reserveRate,
      monthlyGoldVolume,
      monthlyGoldProfit,
      beforeOpProfit,
      afterOpProfit,
      baseWorkingCap,
      reserveCapital,
      workingCapital,
      annualOpProfit,
      breakevenDaily,
      monthlyCapReturn,
      capPaybackMonths,
    };
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function setFieldError(inputEl, errEl, msg) {
    if (!inputEl || !errEl) return;
    errEl.textContent = msg || '';
    inputEl.classList.toggle('is-invalid', Boolean(msg));
  }

  function updateSliderStyle(sliderEl, val, min, max) {
    const clamped = Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : min;
    sliderEl.value = String(clamped);
    const pct = ((clamped - min) / (max - min)) * 100;
    sliderEl.style.background =
      'linear-gradient(to right, var(--accent) 0%, var(--accent) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) 100%)';
  }

  function updateHintsAndSliders() {
    const daily = parseNumeric(state.dailyPurchase);
    const existing = parseNumeric(state.existingGrossProfit);
    const opex = parseNumeric(state.monthlyOpex);

    els.hintDailyMan.textContent = Number.isFinite(daily) && daily >= 0 ? formatKoreanUnit(daily) : '';
    els.hintExistingMan.textContent = Number.isFinite(existing) && existing >= 0 ? formatKoreanUnit(existing) : '';
    els.hintOpexMan.textContent = Number.isFinite(opex) && opex >= 0 ? formatKoreanUnit(opex) : '';

    els.dailyPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-daily-preset'));
      btn.classList.toggle('is-active', Number.isFinite(daily) && daily === target);
    });

    updateSliderStyle(els.sliderDays, parseNumeric(state.operatingDays), 1, 31);
    updateSliderStyle(els.sliderMargin, parseNumeric(state.goldMarginRate), 0, 15);
    updateSliderStyle(els.sliderRecovery, parseNumeric(state.recoveryDays), 1, 14);
    updateSliderStyle(els.sliderReserve, parseNumeric(state.reserveRate), 0, 100);
  }

  function renderInvalid(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.kpiVolume.textContent = '—';
    els.kpiGoldProfit.textContent = '—';
    els.kpiOpProfit.textContent = '—';
    els.kpiWorkingCap.textContent = '—';
    els.kpiOpProfitTile.classList.remove('is-pos', 'is-neg');

    els.baBeforeVal.textContent = '—';
    els.baAfterVal.textContent = '—';
    els.capSegBase.style.width = '0%';
    els.capSegReserve.style.width = '0%';
    els.capLegend.innerHTML = '';

    els.calcVolumeVal.textContent = '—';
    els.calcGoldProfitVal.textContent = '—';
    els.calcExistingVal.textContent = '—';
    els.calcOpexVal.textContent = '—';
    els.calcOpProfitVal.textContent = '—';
    els.calcWorkingCapVal.textContent = '—';

    els.metricAnnualProfit.textContent = '—';
    els.metricBeDaily.textContent = '—';
    els.metricCapReturn.textContent = '—';
    els.metricCapPayback.textContent = '—';

    els.matrixHead.innerHTML = '';
    els.matrixBody.innerHTML =
      '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 값을 입력하면 민감도 분석표가 표시됩니다.</td></tr>';
    els.daysTableBody.innerHTML =
      '<tr><td colspan="4" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 값을 입력하면 회수기간별 자금표가 표시됩니다.</td></tr>';

    els.btnSaveCase.disabled = true;
    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValid(res) {
    els.globalError.classList.add('is-hidden');
    els.btnSaveCase.disabled = false;
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const rOp = Math.round(res.afterOpProfit);
    const rBefore = Math.round(res.beforeOpProfit);

    // 1. 4 Primary KPI Tiles
    els.kpiVolume.textContent = formatKrw(res.monthlyGoldVolume);
    els.kpiVolumeSub.textContent =
      formatKoreanUnit(res.monthlyGoldVolume) + ' (' + res.operatingDays + '일 영업)';

    els.kpiGoldProfit.textContent = formatKrw(res.monthlyGoldProfit);
    els.kpiGoldProfitSub.textContent =
      formatKoreanUnit(res.monthlyGoldProfit) + ' · 이익률 ' + res.goldMarginRate + '%';

    els.kpiOpProfit.textContent = formatKrw(res.afterOpProfit);
    els.kpiOpProfitTile.classList.remove('is-pos', 'is-neg');
    if (rOp > 0) {
      els.kpiOpProfitTile.classList.add('is-pos');
      els.kpiOpProfitSub.textContent = formatKoreanUnit(res.afterOpProfit) + ' · 월 영업흑자';
    } else if (rOp < 0) {
      els.kpiOpProfitTile.classList.add('is-neg');
      els.kpiOpProfitSub.textContent = formatKoreanUnit(res.afterOpProfit) + ' · 월 영업적자';
    } else {
      els.kpiOpProfitSub.textContent = '손익분기점 일치 (0원)';
    }

    els.kpiWorkingCap.textContent = formatKrw(res.workingCapital);
    els.kpiWorkingCapSub.textContent =
      '기본 ' + formatKoreanUnit(res.baseWorkingCap) + ' + 예비 ' + formatKoreanUnit(res.reserveCapital);

    // 2. Before vs After Comparison
    els.baBeforeVal.textContent = formatKrw(res.beforeOpProfit);
    els.baBeforeVal.classList.remove('is-pos', 'is-neg');
    if (rBefore > 0) els.baBeforeVal.classList.add('is-pos');
    if (rBefore < 0) els.baBeforeVal.classList.add('is-neg');
    els.baBeforeSub.textContent =
      '기존 이익 ' + formatKoreanUnit(res.existingGrossProfit) + ' − 운영비 ' + formatKoreanUnit(res.monthlyOpex);

    els.baAfterVal.textContent = formatKrw(res.afterOpProfit);
    els.baAfterVal.classList.remove('is-pos', 'is-neg');
    if (rOp > 0) els.baAfterVal.classList.add('is-pos');
    if (rOp < 0) els.baAfterVal.classList.add('is-neg');
    els.baAfterSub.textContent = '전환 효과 +' + formatKrw(res.monthlyGoldProfit) + ' / 월';

    // 3. Working Capital Bar
    if (res.workingCapital <= 0) {
      els.capSummary.textContent = '필요 운전자금 0원';
      els.capSegBase.style.width = '0%';
      els.capSegReserve.style.width = '0%';
      els.capLegend.innerHTML = '';
    } else {
      const basePct = (res.baseWorkingCap / res.workingCapital) * 100;
      const resPct = Math.max(0, 100 - basePct);
      els.capSummary.textContent = '총 ' + formatKrw(res.workingCapital) + ' (' + formatKoreanUnit(res.workingCapital) + ')';
      els.capSegBase.style.width = basePct.toFixed(2) + '%';
      els.capSegReserve.style.width = resPct.toFixed(2) + '%';
      els.capLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-base-cap)"></span>기본 매입자금 ' +
        formatKrw(res.baseWorkingCap) +
        ' (' +
        basePct.toFixed(1) +
        '%)</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-reserve-cap)"></span>예비자금 +' +
        res.reserveRate +
        '% (' +
        formatKrw(res.reserveCapital) +
        ')</span>';
    }

    // 4. Breakdown List
    els.calcVolumeVal.textContent = formatKrw(res.monthlyGoldVolume);
    els.calcVolumeFormula.textContent =
      '일 매입액 ' + formatKrw(res.dailyPurchase) + ' × ' + res.operatingDays + '일';

    els.calcGoldProfitVal.textContent = '+' + formatKrw(res.monthlyGoldProfit);
    els.calcGoldProfitFormula.textContent =
      '월 금 거래규모 × 이익률 ' + res.goldMarginRate + '%';

    els.calcExistingVal.textContent = '+' + formatKrw(res.existingGrossProfit);
    els.calcOpexVal.textContent = res.monthlyOpex > 0 ? MINUS_SIGN + formatKrw(res.monthlyOpex) : '0원';

    els.calcOpProfitVal.textContent = formatKrw(res.afterOpProfit);
    els.calcOpProfitVal.classList.remove('is-pos', 'is-neg');
    if (rOp > 0) els.calcOpProfitVal.classList.add('is-pos');
    if (rOp < 0) els.calcOpProfitVal.classList.add('is-neg');
    els.calcOpProfitFormula.textContent = '기존 상품 이익 + 금 거래 이익 − 월 운영비';

    els.calcWorkingCapVal.textContent = formatKrw(res.workingCapital);
    els.calcWorkingCapFormula.textContent =
      formatKrw(res.dailyPurchase) + ' × ' + res.recoveryDays + '일 × (1 + ' + res.reserveRate + '%)';

    // 5. 4 Mini Efficiency Metrics
    els.metricAnnualProfit.textContent = formatKrw(res.annualOpProfit);
    els.metricAnnualProfit.classList.remove('is-pos', 'is-neg');
    if (rOp > 0) els.metricAnnualProfit.classList.add('is-pos');
    if (rOp < 0) els.metricAnnualProfit.classList.add('is-neg');
    els.metricAnnualProfitSub.textContent = formatKoreanUnit(res.annualOpProfit) + ' / 연';

    if (res.beforeOpProfit >= 0) {
      els.metricBeDaily.textContent = '이미 흑자';
      els.metricBeDailySub.textContent = '기존 이익만으로 월 운영비 충당';
    } else if (Number.isFinite(res.breakevenDaily)) {
      els.metricBeDaily.textContent = formatKrw(res.breakevenDaily) + '/일';
      els.metricBeDailySub.textContent = '영업이익 0원 달성에 필요한 일 매입액';
    } else {
      els.metricBeDaily.textContent = '산정 불가';
      els.metricBeDailySub.textContent = '영업일수·이익률 0 초과 필요';
    }

    els.metricCapReturn.textContent = Number.isFinite(res.monthlyCapReturn)
      ? res.monthlyCapReturn.toFixed(1) + '% / 월'
      : '—';
    els.metricCapReturnSub.textContent = '월 금 거래 이익 ÷ 매입 운전자금';

    els.metricCapPayback.textContent = Number.isFinite(res.capPaybackMonths)
      ? res.capPaybackMonths.toFixed(1) + '개월'
      : '—';
    els.metricCapPaybackSub.textContent = '월 금 거래 이익 기준 단순 회수기간';

    // 6. Tables
    renderSensitivityMatrix(res);
    renderRecoveryDaysTable(res);
  }

  function renderSensitivityMatrix(res) {
    const dailySteps = [5000000, 10000000, 15000000, 20000000, 30000000];
    if (!dailySteps.includes(Math.round(res.dailyPurchase)) && res.dailyPurchase > 0) {
      dailySteps[2] = Math.round(res.dailyPurchase);
      dailySteps.sort(function (a, b) {
        return a - b;
      });
    }

    const baseM = res.goldMarginRate;
    const marginSteps = Array.from(
      new Set([
        Math.max(0.5, Number((baseM - 1.5).toFixed(1))),
        Math.max(0.5, Number((baseM - 0.5).toFixed(1))),
        Number(baseM.toFixed(1)),
        Number((baseM + 0.5).toFixed(1)),
        Number((baseM + 1.5).toFixed(1)),
      ])
    ).sort(function (a, b) {
      return a - b;
    });

    let headHtml = '<tr><th>이익률 \\ 일 매입액</th>';
    dailySteps.forEach(function (d) {
      const isCur = Math.abs(d - res.dailyPurchase) < 1;
      headHtml += '<th>' + formatKoreanUnit(d) + (isCur ? ' (현재)' : '') + '</th>';
    });
    headHtml += '</tr>';
    els.matrixHead.innerHTML = headHtml;

    let bodyHtml = '';
    marginSteps.forEach(function (m) {
      const isCurM = Math.abs(m - res.goldMarginRate) < 0.001;
      bodyHtml += '<tr><td>' + m + '%' + (isCurM ? ' (현재)' : '') + '</td>';
      dailySteps.forEach(function (d) {
        const isCurD = Math.abs(d - res.dailyPurchase) < 1;
        const simGoldProfit = d * res.operatingDays * (m / 100);
        const simOpProfit = res.existingGrossProfit + simGoldProfit - res.monthlyOpex;
        const r = Math.round(simOpProfit);

        const cls = [];
        if (isCurM && isCurD) cls.push('matrix-cell-base');
        if (r < 0) cls.push('matrix-cell-neg');
        else if (r > 0) cls.push('matrix-cell-pos');

        bodyHtml += '<td class="tabular ' + cls.join(' ') + '">' + formatKrw(simOpProfit) + '</td>';
      });
      bodyHtml += '</tr>';
    });
    els.matrixBody.innerHTML = bodyHtml;

    els.matrixCaption.textContent =
      '영업일 ' +
      res.operatingDays +
      '일 · 기존 이익 ' +
      formatKoreanUnit(res.existingGrossProfit) +
      ' · 운영비 ' +
      formatKoreanUnit(res.monthlyOpex) +
      ' 고정 시 일 매입액과 금 거래 이익률 조합별 월 영업이익입니다.';
  }

  function renderRecoveryDaysTable(res) {
    const dayOptions = [1, 2, 3, 4, 5, 7, 10];
    let html = '';
    dayOptions.forEach(function (day) {
      const base = res.dailyPurchase * day;
      const total = base * (1 + res.reserveRate / 100);
      const isCur = Math.abs(res.recoveryDays - day) < 0.001;
      html +=
        '<tr data-sim-days="' +
        day +
        '" class="' +
        (isCur ? 'is-current' : '') +
        '">' +
        '<td>' +
        day +
        '일' +
        (isCur ? ' (현재)' : '') +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(base) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(total - base) +
        '</td>' +
        '<td class="tabular" style="font-weight:700">' +
        formatKrw(total) +
        '</td>' +
        '</tr>';
    });
    els.daysTableBody.innerHTML = html;
  }

  /* ========================================================================
     Saved Cases (localStorage)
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
    els.caseCountLabel.textContent = count > 0 ? '저장된 전환안 ' + count + '건' : '저장된 전환안 없음';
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
    state.cases.forEach(function (c) {
      const opClass = Math.round(c.afterOpProfit) < 0 ? 'text-neg' : 'text-pos';
      html +=
        '<tr>' +
        '<td>' +
        escapeHtml(c.memo) +
        '</td>' +
        '<td class="tabular">' +
        formatKoreanUnit(c.dailyPurchase) +
        ' · ' +
        c.goldMarginRate +
        '%</td>' +
        '<td class="tabular">' +
        formatKrw(c.monthlyGoldProfit) +
        '</td>' +
        '<td class="tabular ' +
        opClass +
        '">' +
        formatKrw(c.afterOpProfit) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(c.workingCapital) +
        '</td>' +
        '<td>' +
        '<div class="row-actions">' +
        '<button type="button" class="btn-table-action" data-case-load="' +
        c.id +
        '">불러오기</button>' +
        '<button type="button" class="btn-table-action is-del" data-case-del="' +
        c.id +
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
      '일 ' + formatKoreanUnit(res.dailyPurchase) + ' · 이익률 ' + res.goldMarginRate + '% · 회수 ' + res.recoveryDays + '일';

    state.cases.unshift({
      id: 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: memo,
      dailyPurchase: res.dailyPurchase,
      operatingDays: res.operatingDays,
      existingGrossProfit: res.existingGrossProfit,
      monthlyOpex: res.monthlyOpex,
      goldMarginRate: res.goldMarginRate,
      recoveryDays: res.recoveryDays,
      reserveRate: res.reserveRate,
      monthlyGoldProfit: res.monthlyGoldProfit,
      afterOpProfit: res.afterOpProfit,
      workingCapital: res.workingCapital,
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
    state.dailyPurchase = String(found.dailyPurchase);
    state.operatingDays = String(found.operatingDays);
    state.existingGrossProfit = String(found.existingGrossProfit);
    state.monthlyOpex = String(found.monthlyOpex);
    state.goldMarginRate = String(found.goldMarginRate);
    state.recoveryDays = String(found.recoveryDays);
    state.reserveRate = String(found.reserveRate);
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
     Clipboard Copy & Theme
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
    return [
      '[복합매장 전환 손익·매입자금 계산 결과]',
      '입력 조건: 일 매입액 ' +
        formatKrw(res.dailyPurchase) +
        ' / 영업일 ' +
        res.operatingDays +
        '일 / 기존 상품 매출총이익 ' +
        formatKrw(res.existingGrossProfit) +
        ' / 월 운영비 ' +
        formatKrw(res.monthlyOpex) +
        ' / 금 거래 이익률 ' +
        res.goldMarginRate +
        '% / 회수기간 ' +
        res.recoveryDays +
        '일 / 예비율 ' +
        res.reserveRate +
        '%',
      '계산 결과: 월 금 거래규모 ' +
        formatKrw(res.monthlyGoldVolume) +
        ' / 월 금 거래 이익 ' +
        formatKrw(res.monthlyGoldProfit) +
        ' / 전환 후 월 영업이익 ' +
        formatKrw(res.afterOpProfit) +
        ' / 필요 매입 운전자금 ' +
        formatKrw(res.workingCapital),
      '※ 매입액과 매각액이 유사하다는 교재 가정을 기준으로 산출했습니다.',
    ].join('\n');
  }

  function buildCasesSummary() {
    const lines = ['[복합매장 전환 시나리오 비교함 (' + state.cases.length + '건)]'];
    state.cases.forEach(function (c, i) {
      lines.push(
        i +
          1 +
          '. ' +
          c.memo +
          ' | 금 이익 ' +
          formatKrw(c.monthlyGoldProfit) +
          ' | 월 영업이익 ' +
          formatKrw(c.afterOpProfit) +
          ' | 운전자금 ' +
          formatKrw(c.workingCapital)
      );
    });
    return lines.join('\n');
  }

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
     Sync & Events
     ======================================================================== */
  function syncInputsFromState() {
    els.inputDaily.value = state.dailyPurchase;
    els.inputDays.value = state.operatingDays;
    els.inputMargin.value = state.goldMarginRate;
    els.inputExisting.value = state.existingGrossProfit;
    els.inputOpex.value = state.monthlyOpex;
    els.inputRecovery.value = state.recoveryDays;
    els.inputReserve.value = state.reserveRate;
    els.inputCaseMemo.value = state.caseMemo;
  }

  function renderAll() {
    updateHintsAndSliders();
    const res = validateAndCalculate();

    setFieldError(els.inputDaily, els.errDaily, res.errors.dailyPurchase);
    setFieldError(els.inputDays, els.errDays, res.errors.operatingDays);
    setFieldError(els.inputMargin, els.errMargin, res.errors.goldMarginRate);
    setFieldError(els.inputExisting, els.errExisting, res.errors.existingGrossProfit);
    setFieldError(els.inputOpex, els.errOpex, res.errors.monthlyOpex);
    setFieldError(els.inputRecovery, els.errRecovery, res.errors.recoveryDays);
    setFieldError(els.inputReserve, els.errReserve, res.errors.reserveRate);

    if (res.valid) {
      renderValid(res);
    } else {
      renderInvalid(res.errors);
    }
  }

  function resetToDefaults() {
    state.dailyPurchase = String(DEFAULTS.dailyPurchase);
    state.operatingDays = String(DEFAULTS.operatingDays);
    state.existingGrossProfit = String(DEFAULTS.existingGrossProfit);
    state.monthlyOpex = String(DEFAULTS.monthlyOpex);
    state.goldMarginRate = String(DEFAULTS.goldMarginRate);
    state.recoveryDays = String(DEFAULTS.recoveryDays);
    state.reserveRate = String(DEFAULTS.reserveRate);
    state.caseMemo = DEFAULTS.caseMemo;
    syncInputsFromState();
    renderAll();
  }

  function bindEvents() {
    const bindInput = function (el, key) {
      el.addEventListener('input', function () {
        state[key] = el.value;
        renderAll();
      });
    };

    const bindSlider = function (sliderEl, inputEl, key) {
      sliderEl.addEventListener('input', function () {
        state[key] = sliderEl.value;
        inputEl.value = sliderEl.value;
        renderAll();
      });
    };

    bindInput(els.inputDaily, 'dailyPurchase');
    bindInput(els.inputDays, 'operatingDays');
    bindSlider(els.sliderDays, els.inputDays, 'operatingDays');
    bindInput(els.inputMargin, 'goldMarginRate');
    bindSlider(els.sliderMargin, els.inputMargin, 'goldMarginRate');
    bindInput(els.inputExisting, 'existingGrossProfit');
    bindInput(els.inputOpex, 'monthlyOpex');
    bindInput(els.inputRecovery, 'recoveryDays');
    bindSlider(els.sliderRecovery, els.inputRecovery, 'recoveryDays');
    bindInput(els.inputReserve, 'reserveRate');
    bindSlider(els.sliderReserve, els.inputReserve, 'reserveRate');
    bindInput(els.inputCaseMemo, 'caseMemo');

    els.dailyPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.dailyPurchase = btn.getAttribute('data-daily-preset');
        els.inputDaily.value = state.dailyPurchase;
        renderAll();
      });
    });

    els.daysTableBody.addEventListener('click', function (e) {
      const row = e.target.closest('[data-sim-days]');
      if (!row) return;
      state.recoveryDays = row.getAttribute('data-sim-days');
      els.inputRecovery.value = state.recoveryDays;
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
