/* ==========================================================================
   P10 정련·환금 정산 계산기 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 29-3. 정련 정산금액 계산 · 4. 정련 정산 계산기 / 173쪽
   제안 경로: /tools/10-refining-settlement/
   ==========================================================================

   [중복 공제 방지 규칙 (Double-Deduction Prevention Rule)]
   1. 'raw' 모드(원물 중량 기준):
      - 입력받은 원물(합금) 중량에 분석 순도(%)를 1회 적용해 이론 순금량을 구하고,
      - 이론 순금량에 정련 회수율(%)을 1회만 적용해 회수 순금량을 산출한다.
      - 공식: 이론 순금량 = 중량 × (순도 / 100)
              회수 순금량 = 이론 순금량 × (회수율 / 100)
   2. 'confirmed' 모드(확정 순금량 기준 — 이미 회수 공제가 완료된 중량 입력):
      - 정련소 정산서 등에서 순도·회수 공제를 이미 마친 확정 순금량(g)을 입력받는 경우,
        순도와 회수율을 절대 다시 곱하지 않는다.
      - 공식: 회수 순금량 = 입력받은 확정 순금량 (추가 공제 0%)
   ========================================================================== */

(function () {
  'use strict';

  const GRAMS_PER_DON = 3.75;
  const MINUS_SIGN = '\u2212'; // 수학적 마이너스 기호 (−)
  const STORAGE_LOTS_KEY = 'p10_refining_settlement_lots_v1';
  const STORAGE_THEME_KEY = 'p10_refining_settlement_theme_v1';

  /** 교재 기본값 (검수 예시: 75.0000g → 74.2500g, 정산 13,265,000원, 차익 465,000원) */
  const DEFAULTS = Object.freeze({
    mode: 'raw', // 'raw' | 'confirmed'
    lotMemo: '',
    rawWeight: 100,
    purity: 75,
    recovery: 99,
    confirmedPureWeight: 74.25,
    unitPrice: 180000,
    refiningFee: 100000,
    purchaseCost: 12800000,
  });

  const state = {
    mode: DEFAULTS.mode,
    lotMemo: DEFAULTS.lotMemo,
    rawWeight: String(DEFAULTS.rawWeight),
    purity: String(DEFAULTS.purity),
    recovery: String(DEFAULTS.recovery),
    confirmedPureWeight: String(DEFAULTS.confirmedPureWeight),
    unitPrice: String(DEFAULTS.unitPrice),
    refiningFee: String(DEFAULTS.refiningFee),
    purchaseCost: String(DEFAULTS.purchaseCost),
    lots: [],
  };

  /** DOM References */
  const els = {
    // Top bar
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    // Mode switcher
    tabRaw: document.getElementById('tab-mode-raw'),
    tabConfirmed: document.getElementById('tab-mode-confirmed'),
    modeNotice: document.getElementById('mode-notice'),

    // Validation banner
    globalError: document.getElementById('global-error'),

    // Input groups
    groupRawFields: document.getElementById('group-raw-fields'),
    groupConfirmedFields: document.getElementById('group-confirmed-fields'),

    // Inputs
    inputRawWeight: document.getElementById('input-raw-weight'),
    inputPurity: document.getElementById('input-purity'),
    inputRecovery: document.getElementById('input-recovery'),
    inputConfirmedWeight: document.getElementById('input-confirmed-weight'),
    inputUnitPrice: document.getElementById('input-unit-price'),
    inputRefiningFee: document.getElementById('input-refining-fee'),
    inputPurchaseCost: document.getElementById('input-purchase-cost'),
    inputLotMemo: document.getElementById('input-lot-memo'),

    // Field hints & errors
    errRawWeight: document.getElementById('err-raw-weight'),
    errPurity: document.getElementById('err-purity'),
    errRecovery: document.getElementById('err-recovery'),
    errConfirmedWeight: document.getElementById('err-confirmed-weight'),
    errUnitPrice: document.getElementById('err-unit-price'),
    errRefiningFee: document.getElementById('err-refining-fee'),
    errPurchaseCost: document.getElementById('err-purchase-cost'),
    hintUnitPriceDon: document.getElementById('hint-unit-price-don'),
    hintRawDon: document.getElementById('hint-raw-don'),
    hintConfirmedDon: document.getElementById('hint-confirmed-don'),

    // Presets
    purityPresets: document.querySelectorAll('[data-purity-preset]'),
    recoveryPresets: document.querySelectorAll('[data-recovery-preset]'),

    // Form actions
    btnSaveLot: document.getElementById('btn-save-lot'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // KPI tiles
    kpiTheoretical: document.getElementById('kpi-theoretical'),
    kpiTheoreticalSub: document.getElementById('kpi-theoretical-sub'),
    kpiRecovered: document.getElementById('kpi-recovered'),
    kpiRecoveredSub: document.getElementById('kpi-recovered-sub'),
    kpiSettlement: document.getElementById('kpi-settlement'),
    kpiSettlementSub: document.getElementById('kpi-settlement-sub'),
    kpiProfitTile: document.getElementById('kpi-profit-tile'),
    kpiProfit: document.getElementById('kpi-profit'),
    kpiProfitSub: document.getElementById('kpi-profit-sub'),

    // Mass pipeline
    pipeRawNode: document.getElementById('pipe-raw-node'),
    pipeRawVal: document.getElementById('pipe-raw-val'),
    pipeRawMeta: document.getElementById('pipe-raw-meta'),
    pipePurityArrow: document.getElementById('pipe-purity-arrow'),
    pipeTheoNode: document.getElementById('pipe-theo-node'),
    pipeTheoVal: document.getElementById('pipe-theo-val'),
    pipeTheoMeta: document.getElementById('pipe-theo-meta'),
    pipeRecoveryArrow: document.getElementById('pipe-recovery-arrow'),
    pipeRecVal: document.getElementById('pipe-rec-val'),
    pipeRecMeta: document.getElementById('pipe-rec-meta'),

    // Waterfall breakdown
    wfTheoreticalVal: document.getElementById('wf-theoretical-val'),
    wfTheoreticalFormula: document.getElementById('wf-theoretical-formula'),
    wfLossRow: document.getElementById('wf-loss-row'),
    wfLossVal: document.getElementById('wf-loss-val'),
    wfLossFormula: document.getElementById('wf-loss-formula'),
    wfGrossVal: document.getElementById('wf-gross-val'),
    wfGrossFormula: document.getElementById('wf-gross-formula'),
    wfFeeVal: document.getElementById('wf-fee-val'),
    wfFeeFormula: document.getElementById('wf-fee-formula'),
    wfSettlementVal: document.getElementById('wf-settlement-val'),
    wfPurchaseVal: document.getElementById('wf-purchase-val'),
    wfPurchaseFormula: document.getElementById('wf-purchase-formula'),
    wfProfitVal: document.getElementById('wf-profit-val'),
    wfProfitFormula: document.getElementById('wf-profit-formula'),

    // Composition bar
    compBarSummary: document.getElementById('comp-bar-summary'),
    compSegPurchase: document.getElementById('comp-seg-purchase'),
    compSegCost: document.getElementById('comp-seg-cost'),
    compSegProfit: document.getElementById('comp-seg-profit'),
    compSegLoss: document.getElementById('comp-seg-loss'),
    compLegend: document.getElementById('comp-legend'),

    // Breakeven strip
    metricBePrice: document.getElementById('metric-be-price'),
    metricBePriceSub: document.getElementById('metric-be-price-sub'),
    metricMarginRate: document.getElementById('metric-margin-rate'),
    metricMarginRateSub: document.getElementById('metric-margin-rate-sub'),
    metricEffectivePerG: document.getElementById('metric-effective-per-g'),
    metricEffectivePerGSub: document.getElementById('metric-effective-per-g-sub'),
    metricTotalDeduction: document.getElementById('metric-total-deduction'),
    metricTotalDeductionSub: document.getElementById('metric-total-deduction-sub'),

    // Sensitivity matrix & Purchase guide
    matrixTitle: document.getElementById('matrix-title'),
    matrixSubtitle: document.getElementById('matrix-subtitle'),
    matrixHead: document.getElementById('matrix-head'),
    matrixBody: document.getElementById('matrix-body'),
    matrixCaption: document.getElementById('matrix-caption'),
    purchaseGuideList: document.getElementById('purchase-guide-list'),

    // Saved lots ledger
    lotCountLabel: document.getElementById('lot-count-label'),
    btnCopyLots: document.getElementById('btn-copy-lots'),
    btnClearLots: document.getElementById('btn-clear-lots'),
    lotEmpty: document.getElementById('lot-empty'),
    lotTableWrap: document.getElementById('lot-table-wrap'),
    lotTableBody: document.getElementById('lot-table-body'),
    lotTableFoot: document.getElementById('lot-table-foot'),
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

  function formatSignedKrw(value, showPlus) {
    if (!Number.isFinite(value)) return '—';
    const rounded = Math.round(value);
    if (rounded < 0) {
      return MINUS_SIGN + Math.abs(rounded).toLocaleString('ko-KR') + '원';
    }
    if (rounded > 0 && showPlus) {
      return '+' + rounded.toLocaleString('ko-KR') + '원';
    }
    return rounded.toLocaleString('ko-KR') + '원';
  }

  function formatGrams(value, digits) {
    if (!Number.isFinite(value)) return '—';
    const d = typeof digits === 'number' ? digits : 4;
    return value.toLocaleString('ko-KR', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }) + 'g';
  }

  function formatDon(grams) {
    if (!Number.isFinite(grams)) return '—';
    const don = grams / GRAMS_PER_DON;
    return don.toLocaleString('ko-KR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + '돈';
  }

  function formatPercent(value, digits) {
    if (!Number.isFinite(value)) return '—';
    const d = typeof digits === 'number' ? digits : 2;
    const fixed = Number(value.toFixed(d));
    if (fixed < 0) {
      return MINUS_SIGN + Math.abs(fixed).toFixed(d) + '%';
    }
    return fixed.toFixed(d) + '%';
  }

  function parseNumeric(str) {
    const cleaned = String(str == null ? '' : str).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  /* ========================================================================
     Core Calculation Engine (Strictly Prevents Double Deduction)
     ======================================================================== */
  function validateAndCalculate() {
    const errors = {
      rawWeight: '',
      purity: '',
      recovery: '',
      confirmedWeight: '',
      unitPrice: '',
      refiningFee: '',
      purchaseCost: '',
    };

    const unitPrice = parseNumeric(state.unitPrice);
    const refiningFee = parseNumeric(state.refiningFee);
    const purchaseCost = parseNumeric(state.purchaseCost);

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      errors.unitPrice = '0원 이상의 정산단가를 입력해 주세요.';
    }
    if (!Number.isFinite(refiningFee) || refiningFee < 0) {
      errors.refiningFee = '0원 이상의 정련·검사비를 입력해 주세요.';
    }
    if (!Number.isFinite(purchaseCost) || purchaseCost < 0) {
      errors.purchaseCost = '0원 이상의 매입대금을 입력해 주세요.';
    }

    let rawWeight = NaN;
    let purity = NaN;
    let recovery = NaN;
    let theoreticalGold = NaN;
    let recoveredGold = NaN;
    let refiningLossGold = 0;

    if (state.mode === 'raw') {
      rawWeight = parseNumeric(state.rawWeight);
      purity = parseNumeric(state.purity);
      recovery = parseNumeric(state.recovery);

      if (!Number.isFinite(rawWeight) || rawWeight < 0) {
        errors.rawWeight = '0g 이상의 중량을 입력해 주세요.';
      }
      if (!Number.isFinite(purity) || purity < 0 || purity > 100) {
        errors.purity = '분석 순도는 0~100% 범위만 입력할 수 있습니다.';
      }
      if (!Number.isFinite(recovery) || recovery < 0 || recovery > 100) {
        errors.recovery = '정련 회수율은 0~100% 범위만 입력할 수 있습니다.';
      }

      if (!errors.rawWeight && !errors.purity && !errors.recovery) {
        // [중복 공제 방지] 원물 중량에 순도 1회, 회수율 1회만 적용
        theoreticalGold = rawWeight * (purity / 100);
        recoveredGold = theoreticalGold * (recovery / 100);
        refiningLossGold = theoreticalGold - recoveredGold;
      }
    } else {
      const confirmedWeight = parseNumeric(state.confirmedPureWeight);
      if (!Number.isFinite(confirmedWeight) || confirmedWeight < 0) {
        errors.confirmedWeight = '0g 이상의 확정 순금량을 입력해 주세요.';
      } else {
        // [중복 공제 방지] 이미 회수 공제가 끝난 확정 순금량에는 순도·회수율을 재적용하지 않음
        theoreticalGold = confirmedWeight;
        recoveredGold = confirmedWeight;
        refiningLossGold = 0;
      }
    }

    const hasError = Object.values(errors).some(Boolean);
    if (hasError) {
      return { valid: false, errors };
    }

    const theoreticalValue = theoreticalGold * unitPrice;
    const refiningLossValue = refiningLossGold * unitPrice;
    const grossValue = recoveredGold * unitPrice;
    const settlementAmount = grossValue - refiningFee;
    const profit = settlementAmount - purchaseCost;

    const marginOnSettlement = settlementAmount > 0 ? (profit / settlementAmount) * 100 : NaN;
    const roiOnPurchase = purchaseCost > 0 ? (profit / purchaseCost) * 100 : NaN;
    const breakevenPrice = recoveredGold > 0 ? (purchaseCost + refiningFee) / recoveredGold : NaN;
    const priceBuffer = Number.isFinite(breakevenPrice) ? unitPrice - breakevenPrice : NaN;

    const baseWeightForUnit = state.mode === 'raw' ? rawWeight : recoveredGold;
    const effectivePurchasePerG = baseWeightForUnit > 0 ? purchaseCost / baseWeightForUnit : NaN;
    const effectiveSettlementPerG = baseWeightForUnit > 0 ? settlementAmount / baseWeightForUnit : NaN;
    const totalDeductionValue = refiningLossValue + refiningFee;

    return {
      valid: true,
      errors,
      mode: state.mode,
      rawWeight,
      purity,
      recovery,
      theoreticalGold,
      recoveredGold,
      refiningLossGold,
      unitPrice,
      refiningFee,
      purchaseCost,
      theoreticalValue,
      refiningLossValue,
      grossValue,
      settlementAmount,
      profit,
      marginOnSettlement,
      roiOnPurchase,
      breakevenPrice,
      priceBuffer,
      effectivePurchasePerG,
      effectiveSettlementPerG,
      totalDeductionValue,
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

  function updatePresetHighlights() {
    const pVal = parseNumeric(state.purity);
    els.purityPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-purity-preset'));
      btn.classList.toggle('is-active', Number.isFinite(pVal) && Math.abs(pVal - target) < 0.001);
    });

    const rVal = parseNumeric(state.recovery);
    els.recoveryPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-recovery-preset'));
      btn.classList.toggle('is-active', Number.isFinite(rVal) && Math.abs(rVal - target) < 0.001);
    });
  }

  function updateUnitHints() {
    const unitPrice = parseNumeric(state.unitPrice);
    if (Number.isFinite(unitPrice) && unitPrice >= 0) {
      const perDon = unitPrice * GRAMS_PER_DON;
      els.hintUnitPriceDon.textContent = '1돈(3.75g) 환산 ' + formatKrw(perDon);
    } else {
      els.hintUnitPriceDon.textContent = '';
    }

    const rawW = parseNumeric(state.rawWeight);
    els.hintRawDon.textContent =
      Number.isFinite(rawW) && rawW >= 0 ? '약 ' + formatDon(rawW) : '';

    const confW = parseNumeric(state.confirmedPureWeight);
    els.hintConfirmedDon.textContent =
      Number.isFinite(confW) && confW >= 0 ? '약 ' + formatDon(confW) : '';
  }

  function renderModeUI() {
    const isRaw = state.mode === 'raw';
    els.tabRaw.setAttribute('aria-selected', String(isRaw));
    els.tabConfirmed.setAttribute('aria-selected', String(!isRaw));
    els.groupRawFields.classList.toggle('is-hidden', !isRaw);
    els.groupConfirmedFields.classList.toggle('is-hidden', isRaw);

    if (isRaw) {
      els.modeNotice.innerHTML =
        '<span><strong>원물 기준 계산:</strong> 원물 중량에 분석 순도와 정련 회수율을 각각 1회씩만 적용합니다. 정련소에서 이미 공제를 끝낸 순금량이라면 오른쪽 <strong>확정 순금량 기준</strong> 탭을 사용하세요.</span>';
    } else {
      els.modeNotice.innerHTML =
        '<span><strong>중복 공제 차단 중:</strong> 정련소 통보 확정 순금량에는 순도·회수율을 다시 곱하지 않고 정산단가와 정련·검사비만 반영합니다.</span>';
    }
  }

  function renderInvalidState(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.kpiTheoretical.textContent = '—';
    els.kpiTheoreticalSub.textContent = '유효한 입력값 필요';
    els.kpiRecovered.textContent = '—';
    els.kpiRecoveredSub.textContent = '유효한 입력값 필요';
    els.kpiSettlement.textContent = '—';
    els.kpiSettlementSub.textContent = '계산 대기 중';
    els.kpiProfit.textContent = '—';
    els.kpiProfitSub.textContent = '계산 대기 중';
    els.kpiProfitTile.classList.remove('kpi-profit-positive', 'kpi-profit-negative');

    els.pipeRawVal.textContent = '—';
    els.pipeRawMeta.textContent = '—';
    els.pipeTheoVal.textContent = '—';
    els.pipeTheoMeta.textContent = '—';
    els.pipeRecVal.textContent = '—';
    els.pipeRecMeta.textContent = '—';

    els.wfTheoreticalVal.textContent = '—';
    els.wfLossVal.textContent = '—';
    els.wfGrossVal.textContent = '—';
    els.wfFeeVal.textContent = '—';
    els.wfSettlementVal.textContent = '—';
    els.wfPurchaseVal.textContent = '—';
    els.wfProfitVal.textContent = '—';
    els.wfProfitVal.classList.remove('is-positive', 'is-negative');

    els.metricBePrice.textContent = '—';
    els.metricBePriceSub.textContent = '—';
    els.metricMarginRate.textContent = '—';
    els.metricMarginRateSub.textContent = '—';
    els.metricEffectivePerG.textContent = '—';
    els.metricEffectivePerGSub.textContent = '—';
    els.metricTotalDeduction.textContent = '—';
    els.metricTotalDeductionSub.textContent = '—';

    els.compBarSummary.textContent = '입력값 확인 필요';
    els.compSegPurchase.style.width = '0%';
    els.compSegCost.style.width = '0%';
    els.compSegProfit.style.width = '0%';
    els.compSegLoss.style.width = '0%';
    els.compLegend.innerHTML = '';

    els.matrixHead.innerHTML = '';
    els.matrixBody.innerHTML =
      '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:18px;">유효한 값을 입력하면 민감도 분석표가 표시됩니다.</td></tr>';
    els.purchaseGuideList.innerHTML =
      '<div class="lot-empty">유효한 값을 입력하면 적정 매입 상한 가이드가 계산됩니다.</div>';

    els.btnSaveLot.disabled = true;
    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValidResults(res) {
    els.globalError.classList.add('is-hidden');
    els.btnSaveLot.disabled = false;
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const isRaw = res.mode === 'raw';
    const roundedProfit = Math.round(res.profit);

    // 1. Primary 4 KPIs
    if (isRaw) {
      els.kpiTheoretical.textContent = formatGrams(res.theoreticalGold, 4);
      els.kpiTheoreticalSub.textContent =
        formatGrams(res.rawWeight, 2) + ' × 순도 ' + res.purity + '% (' + formatDon(res.theoreticalGold) + ')';
      els.kpiRecovered.textContent = formatGrams(res.recoveredGold, 4);
      els.kpiRecoveredSub.textContent =
        '감모 ' + MINUS_SIGN + formatGrams(res.refiningLossGold, 4) + ' (' + formatDon(res.recoveredGold) + ')';
    } else {
      els.kpiTheoretical.textContent = formatGrams(res.theoreticalGold, 4);
      els.kpiTheoreticalSub.textContent = '확정 순금량 직접 입력 (추가 공제 없음)';
      els.kpiRecovered.textContent = formatGrams(res.recoveredGold, 4);
      els.kpiRecoveredSub.textContent = '회수 공제 완료 기준 · ' + formatDon(res.recoveredGold);
    }

    els.kpiSettlement.textContent = formatKrw(res.settlementAmount);
    els.kpiSettlementSub.textContent =
      '총 평가액 ' + formatKrw(res.grossValue) + ' − 정련비 ' + formatKrw(res.refiningFee);

    els.kpiProfit.textContent = formatKrw(res.profit);
    els.kpiProfitTile.classList.remove('kpi-profit-positive', 'kpi-profit-negative');
    if (roundedProfit < 0) {
      els.kpiProfitTile.classList.add('kpi-profit-negative');
      els.kpiProfitSub.textContent =
        '적자 거래 · 매입대금 대비 ' + formatPercent(res.roiOnPurchase, 2);
    } else if (roundedProfit > 0) {
      els.kpiProfitTile.classList.add('kpi-profit-positive');
      els.kpiProfitSub.textContent =
        '흑자 거래 · 정산액 대비 마진 ' + formatPercent(res.marginOnSettlement, 2);
    } else {
      els.kpiProfitSub.textContent = '손익분기점 일치 (차익 0원)';
    }

    // 2. Mass Flow Pipeline
    if (isRaw) {
      els.pipeRawNode.classList.remove('is-muted');
      els.pipeTheoNode.classList.remove('is-muted');
      els.pipeRawVal.textContent = formatGrams(res.rawWeight, 2);
      els.pipeRawMeta.textContent = formatDon(res.rawWeight);
      els.pipePurityArrow.textContent = '× ' + res.purity + '%';
      els.pipeTheoVal.textContent = formatGrams(res.theoreticalGold, 4);
      els.pipeTheoMeta.textContent = '이론 순금';
      els.pipeRecoveryArrow.textContent = '× ' + res.recovery + '%';
      els.pipeRecVal.textContent = formatGrams(res.recoveredGold, 4);
      els.pipeRecMeta.textContent = formatDon(res.recoveredGold);
    } else {
      els.pipeRawNode.classList.add('is-muted');
      els.pipeTheoNode.classList.add('is-muted');
      els.pipeRawVal.textContent = '생략';
      els.pipeRawMeta.textContent = '공제 완료';
      els.pipePurityArrow.textContent = '미적용';
      els.pipeTheoVal.textContent = '생략';
      els.pipeTheoMeta.textContent = '중복 방지';
      els.pipeRecoveryArrow.textContent = '미적용';
      els.pipeRecVal.textContent = formatGrams(res.recoveredGold, 4);
      els.pipeRecMeta.textContent = '확정 · ' + formatDon(res.recoveredGold);
    }

    // 3. Cash Waterfall Breakdown
    els.wfTheoreticalVal.textContent = formatKrw(res.theoreticalValue);
    els.wfTheoreticalFormula.textContent =
      formatGrams(res.theoreticalGold, 4) + ' × ' + formatKrw(res.unitPrice) + '/g';

    els.wfLossRow.classList.toggle('is-hidden', !isRaw);
    if (isRaw) {
      els.wfLossVal.textContent =
        res.refiningLossValue > 0 ? MINUS_SIGN + formatKrw(res.refiningLossValue) : '0원';
      els.wfLossFormula.textContent =
        '감모 ' + formatGrams(res.refiningLossGold, 4) + ' × ' + formatKrw(res.unitPrice) + '/g';
    }

    els.wfGrossVal.textContent = formatKrw(res.grossValue);
    els.wfGrossFormula.textContent =
      formatGrams(res.recoveredGold, 4) + ' × ' + formatKrw(res.unitPrice) + '/g';

    els.wfFeeVal.textContent =
      res.refiningFee > 0 ? MINUS_SIGN + formatKrw(res.refiningFee) : '0원';
    els.wfFeeFormula.textContent = '정련·분석·검사 수수료 차감';

    els.wfSettlementVal.textContent = formatKrw(res.settlementAmount);

    els.wfPurchaseVal.textContent =
      res.purchaseCost > 0 ? MINUS_SIGN + formatKrw(res.purchaseCost) : '0원';
    els.wfPurchaseFormula.textContent = '고객 지급 매입대금 원가';

    els.wfProfitVal.textContent = formatKrw(res.profit);
    els.wfProfitVal.classList.remove('is-positive', 'is-negative');
    if (roundedProfit > 0) {
      els.wfProfitVal.classList.add('is-positive');
      els.wfProfitFormula.textContent =
        '정산액 마진 ' + formatPercent(res.marginOnSettlement, 2) + ' · 매입 ROI ' + formatPercent(res.roiOnPurchase, 2);
    } else if (roundedProfit < 0) {
      els.wfProfitVal.classList.add('is-negative');
      els.wfProfitFormula.textContent =
        '적자 발생 · 매입대금이 정산금액을 ' + formatKrw(Math.abs(res.profit)) + ' 초과';
    } else {
      els.wfProfitFormula.textContent = '정산금액과 고객 매입대금이 동일';
    }

    // 4. Composition Proportion Bar
    renderCompositionBar(res);

    // 5. Breakeven & Efficiency Metrics Strip
    els.metricBePrice.textContent = Number.isFinite(res.breakevenPrice)
      ? formatKrw(res.breakevenPrice) + '/g'
      : '—';
    if (Number.isFinite(res.priceBuffer)) {
      const bufSign = res.priceBuffer >= 0 ? '+' : '';
      els.metricBePriceSub.textContent =
        '현재 단가 대비 여유 ' +
        (res.priceBuffer < 0 ? MINUS_SIGN + formatKrw(Math.abs(res.priceBuffer)) : bufSign + formatKrw(res.priceBuffer)) +
        '/g';
    } else {
      els.metricBePriceSub.textContent = '회수 순금량 0g';
    }

    els.metricMarginRate.textContent = Number.isFinite(res.marginOnSettlement)
      ? formatPercent(res.marginOnSettlement, 2)
      : '—';
    els.metricMarginRate.classList.remove('is-positive', 'is-negative');
    if (roundedProfit > 0) els.metricMarginRate.classList.add('is-positive');
    if (roundedProfit < 0) els.metricMarginRate.classList.add('is-negative');
    els.metricMarginRateSub.textContent = Number.isFinite(res.roiOnPurchase)
      ? '매입대금 대비 ROI ' + formatPercent(res.roiOnPurchase, 2)
      : '매입대금 0원';

    els.metricEffectivePerG.textContent = Number.isFinite(res.effectiveSettlementPerG)
      ? formatKrw(res.effectiveSettlementPerG) + '/g'
      : '—';
    els.metricEffectivePerGSub.textContent = Number.isFinite(res.effectivePurchasePerG)
      ? (isRaw ? '원물' : '순금') + ' g당 매입 ' + formatKrw(res.effectivePurchasePerG)
      : '중량 0g';

    els.metricTotalDeduction.textContent = formatKrw(res.totalDeductionValue);
    els.metricTotalDeductionSub.textContent = isRaw
      ? '감모 ' + formatKrw(res.refiningLossValue) + ' + 정련비 ' + formatKrw(res.refiningFee)
      : '정련·검사비만 반영 (추가 감모 없음)';

    // 6. Sensitivity Matrix & Purchase Limit Guide
    renderSensitivityMatrix(res);
    renderPurchaseGuide(res);
  }

  function renderCompositionBar(res) {
    const baseTotal = Math.max(res.theoreticalValue, res.purchaseCost + res.totalDeductionValue, 1);
    const roundedProfit = Math.round(res.profit);

    if (res.theoreticalValue <= 0 && res.purchaseCost <= 0) {
      els.compBarSummary.textContent = '금액 기준 0원';
      els.compSegPurchase.style.width = '0%';
      els.compSegCost.style.width = '0%';
      els.compSegProfit.style.width = '0%';
      els.compSegLoss.style.width = '0%';
      els.compLegend.innerHTML = '';
      return;
    }

    if (roundedProfit >= 0) {
      const denom = Math.max(res.theoreticalValue, 1);
      const pPct = Math.min(100, (res.purchaseCost / denom) * 100);
      const cPct = Math.min(100 - pPct, (res.totalDeductionValue / denom) * 100);
      const prPct = Math.max(0, 100 - pPct - cPct);

      els.compBarSummary.textContent =
        '이론 순금가 ' + formatKrw(res.theoreticalValue) + ' 기준 구성';
      els.compSegPurchase.style.width = pPct.toFixed(2) + '%';
      els.compSegCost.style.width = cPct.toFixed(2) + '%';
      els.compSegProfit.style.width = prPct.toFixed(2) + '%';
      els.compSegLoss.style.width = '0%';

      els.compLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-purchase)"></span>매입대금 ' +
        pPct.toFixed(1) +
        '%</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-cost)"></span>정련비·감모 ' +
        cPct.toFixed(1) +
        '%</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-profit)"></span>거래차익 ' +
        prPct.toFixed(1) +
        '%</span>';
    } else {
      const pPct = Math.min(100, (res.settlementAmount > 0 ? (res.settlementAmount / baseTotal) * 100 : 0));
      const cPct = Math.min(100 - pPct, (res.totalDeductionValue / baseTotal) * 100);
      const lPct = Math.max(4, Math.min(100 - pPct - cPct, (Math.abs(res.profit) / baseTotal) * 100));

      els.compBarSummary.textContent =
        '적자 ' + formatKrw(res.profit) + ' 발생 (매입대금 초과)';
      els.compSegPurchase.style.width = pPct.toFixed(2) + '%';
      els.compSegCost.style.width = cPct.toFixed(2) + '%';
      els.compSegProfit.style.width = '0%';
      els.compSegLoss.style.width = lPct.toFixed(2) + '%';

      els.compLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-purchase)"></span>회수 가능 정산액</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-cost)"></span>정련비·감모 ' +
        formatKrw(res.totalDeductionValue) +
        '</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-loss)"></span>적자 손실 ' +
        formatKrw(res.profit) +
        '</span>';
    }
  }

  function renderSensitivityMatrix(res) {
    // 정산단가 변동 폭 (현재 단가 기준 ±2.5%, ±5% 또는 기본 5,000원 단위)
    const stepPrice = res.unitPrice >= 50000 ? 5000 : Math.max(1000, Math.round((res.unitPrice * 0.03) / 500) * 500);
    const priceDeltas = [-2 * stepPrice, -stepPrice, 0, stepPrice, 2 * stepPrice];

    if (res.mode === 'raw') {
      els.matrixTitle.textContent = '시세·순도 변동 거래차익 민감도';
      els.matrixSubtitle.textContent = '정산단가 변동과 분석 순도 오차(±2%p)에 따른 최종 차익 시뮬레이션';
      els.matrixCaption.textContent =
        '파란 테두리가 현재 입력 조건이며, 붉은 배경은 거래차익이 음수(적자)로 전환되는 위험 구간입니다.';

      const purityDeltas = [-2, -1, 0, 1, 2];

      let headHtml = '<tr><th>순도 \\ 정산단가</th>';
      priceDeltas.forEach(function (dp) {
        const p = Math.max(0, res.unitPrice + dp);
        const tag = dp === 0 ? ' (현재)' : '';
        headHtml += '<th>' + p.toLocaleString('ko-KR') + '원' + tag + '</th>';
      });
      headHtml += '</tr>';
      els.matrixHead.innerHTML = headHtml;

      let bodyHtml = '';
      purityDeltas.forEach(function (dPur) {
        const adjPurity = Math.max(0, Math.min(100, res.purity + dPur));
        const label =
          adjPurity.toFixed(1).replace(/\.0$/, '') +
          '%' +
          (dPur === 0 ? ' (현재)' : dPur > 0 ? ' (+' + dPur + '%p)' : ' (' + MINUS_SIGN + Math.abs(dPur) + '%p)');

        bodyHtml += '<tr><td>' + label + '</td>';
        priceDeltas.forEach(function (dp) {
          const adjPrice = Math.max(0, res.unitPrice + dp);
          const simRecovered = res.rawWeight * (adjPurity / 100) * (res.recovery / 100);
          const simSettlement = simRecovered * adjPrice - res.refiningFee;
          const simProfit = simSettlement - res.purchaseCost;
          const rounded = Math.round(simProfit);

          const classes = [];
          if (dPur === 0 && dp === 0) classes.push('matrix-cell-base');
          if (rounded < 0) classes.push('matrix-cell-neg');
          else if (rounded > 0) classes.push('matrix-cell-pos');
          else classes.push('matrix-cell-zero');

          bodyHtml += '<td class="' + classes.join(' ') + '">' + formatSignedKrw(simProfit, false) + '</td>';
        });
        bodyHtml += '</tr>';
      });
      els.matrixBody.innerHTML = bodyHtml;
    } else {
      // 확정 순금량 모드에서는 정산단가 × 정련·검사비 민감도 표 제공
      els.matrixTitle.textContent = '단가·정련비 변동 거래차익 민감도';
      els.matrixSubtitle.textContent = '확정 순금량 기준 정산단가와 정련·검사비 변동에 따른 최종 차익';
      els.matrixCaption.textContent =
        '확정 순금량 모드에서는 순도·회수율 중복 공제를 막기 위해 단가와 정련비 변동만 시뮬레이션합니다.';

      const feeDeltas = [-50000, -25000, 0, 25000, 50000];

      let headHtml = '<tr><th>정련비 \\ 정산단가</th>';
      priceDeltas.forEach(function (dp) {
        const p = Math.max(0, res.unitPrice + dp);
        const tag = dp === 0 ? ' (현재)' : '';
        headHtml += '<th>' + p.toLocaleString('ko-KR') + '원' + tag + '</th>';
      });
      headHtml += '</tr>';
      els.matrixHead.innerHTML = headHtml;

      let bodyHtml = '';
      feeDeltas.forEach(function (dFee) {
        const adjFee = Math.max(0, res.refiningFee + dFee);
        const label = formatKrw(adjFee) + (dFee === 0 ? ' (현재)' : '');
        bodyHtml += '<tr><td>' + label + '</td>';
        priceDeltas.forEach(function (dp) {
          const adjPrice = Math.max(0, res.unitPrice + dp);
          const simSettlement = res.recoveredGold * adjPrice - adjFee;
          const simProfit = simSettlement - res.purchaseCost;
          const rounded = Math.round(simProfit);

          const classes = [];
          if (dFee === 0 && dp === 0) classes.push('matrix-cell-base');
          if (rounded < 0) classes.push('matrix-cell-neg');
          else if (rounded > 0) classes.push('matrix-cell-pos');
          else classes.push('matrix-cell-zero');

          bodyHtml += '<td class="' + classes.join(' ') + '">' + formatSignedKrw(simProfit, false) + '</td>';
        });
        bodyHtml += '</tr>';
      });
      els.matrixBody.innerHTML = bodyHtml;
    }
  }

  function renderPurchaseGuide(res) {
    const baseWeight = res.mode === 'raw' ? res.rawWeight : res.recoveredGold;
    const unitLabel = res.mode === 'raw' ? '원물 g당 ' : '확정 순금 g당 ';

    const targets = [
      {
        title: '손익분기 매입 상한 (마진 0%)',
        desc: '초과 매입 시 정련 후 즉시 적자 발생',
        marginRate: 0,
        isBreakeven: true,
      },
      {
        title: '목표 마진 2% 확보 매입가',
        desc: '박리다매·고중량 매입 기준선',
        marginRate: 0.02,
        isBreakeven: false,
      },
      {
        title: '목표 마진 3.5% 확보 매입가',
        desc: '일반 매장 표준 정련 차익선',
        marginRate: 0.035,
        isBreakeven: false,
      },
      {
        title: '목표 마진 5% 확보 매입가',
        desc: '시세 변동 완충 포함 안전 매입가',
        marginRate: 0.05,
        isBreakeven: false,
      },
    ];

    let html = '';
    targets.forEach(function (t) {
      const maxPurchase = Math.max(0, res.settlementAmount * (1 - t.marginRate));
      const perG = baseWeight > 0 ? maxPurchase / baseWeight : NaN;
      html +=
        '<div class="guide-item' +
        (t.isBreakeven ? ' is-breakeven' : '') +
        '">' +
        '<div class="guide-left">' +
        '<span class="guide-title">' +
        t.title +
        '</span>' +
        '<span class="guide-desc">' +
        t.desc +
        '</span>' +
        '</div>' +
        '<div class="guide-right tabular">' +
        '<span class="guide-amount">' +
        formatKrw(maxPurchase) +
        '</span>' +
        '<span class="guide-per-g">' +
        (Number.isFinite(perG) ? unitLabel + formatKrw(perG) : '중량 0g') +
        '</span>' +
        '</div>' +
        '</div>';
    });

    els.purchaseGuideList.innerHTML = html;
  }

  /* ========================================================================
     Saved Refining Lots (Batch Settlement Ledger)
     ======================================================================== */
  function loadLots() {
    try {
      const raw = localStorage.getItem(STORAGE_LOTS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.lots = parsed;
      }
    } catch (_) {
      state.lots = [];
    }
  }

  function persistLots() {
    try {
      localStorage.setItem(STORAGE_LOTS_KEY, JSON.stringify(state.lots));
    } catch (_) {
      // storage disabled
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderLots() {
    const count = state.lots.length;
    els.lotCountLabel.textContent = count > 0 ? '저장된 로트 ' + count + '건' : '저장된 로트 없음';
    els.btnCopyLots.disabled = count === 0;
    els.btnClearLots.disabled = count === 0;

    if (count === 0) {
      els.lotEmpty.classList.remove('is-hidden');
      els.lotTableWrap.classList.add('is-hidden');
      els.lotTableBody.innerHTML = '';
      els.lotTableFoot.innerHTML = '';
      return;
    }

    els.lotEmpty.classList.add('is-hidden');
    els.lotTableWrap.classList.remove('is-hidden');

    let sumRaw = 0;
    let sumRecovered = 0;
    let sumSettlement = 0;
    let sumPurchase = 0;
    let sumProfit = 0;

    let bodyHtml = '';
    state.lots.forEach(function (lot, idx) {
      sumRaw += lot.mode === 'raw' ? lot.rawWeight : lot.recoveredGold;
      sumRecovered += lot.recoveredGold;
      sumSettlement += lot.settlementAmount;
      sumPurchase += lot.purchaseCost;
      sumProfit += lot.profit;

      const roundedProfit = Math.round(lot.profit);
      const profitClass = roundedProfit < 0 ? 'matrix-cell-neg' : roundedProfit > 0 ? 'matrix-cell-pos' : '';
      const modeTag = lot.mode === 'raw' ? lot.purity + '% · ' + lot.recovery + '%' : '확정 순금';
      const titleText = lot.memo || '정련 로트 #' + (idx + 1);

      bodyHtml +=
        '<tr>' +
        '<td class="cell-memo" title="' +
        escapeHtml(titleText) +
        '">' +
        escapeHtml(titleText) +
        '<span class="lot-mode-tag">(' +
        escapeHtml(modeTag) +
        ')</span></td>' +
        '<td class="tabular">' +
        (lot.mode === 'raw' ? formatGrams(lot.rawWeight, 2) : '—') +
        '</td>' +
        '<td class="tabular">' +
        formatGrams(lot.recoveredGold, 4) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(lot.settlementAmount) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(lot.purchaseCost) +
        '</td>' +
        '<td class="tabular ' +
        profitClass +
        '">' +
        formatKrw(lot.profit) +
        '</td>' +
        '<td>' +
        '<div class="lot-row-actions">' +
        '<button type="button" class="btn-table-action" data-lot-load="' +
        lot.id +
        '">불러오기</button>' +
        '<button type="button" class="btn-table-action is-del" data-lot-del="' +
        lot.id +
        '">삭제</button>' +
        '</div>' +
        '</td>' +
        '</tr>';
    });

    els.lotTableBody.innerHTML = bodyHtml;

    const totalProfitRounded = Math.round(sumProfit);
    const totalProfitClass =
      totalProfitRounded < 0 ? 'matrix-cell-neg' : totalProfitRounded > 0 ? 'matrix-cell-pos' : '';
    const totalMargin = sumSettlement > 0 ? (sumProfit / sumSettlement) * 100 : NaN;

    els.lotTableFoot.innerHTML =
      '<tr>' +
      '<td>합계 (' +
      count +
      '건)</td>' +
      '<td class="tabular">' +
      formatGrams(sumRaw, 2) +
      '</td>' +
      '<td class="tabular">' +
      formatGrams(sumRecovered, 4) +
      '</td>' +
      '<td class="tabular">' +
      formatKrw(sumSettlement) +
      '</td>' +
      '<td class="tabular">' +
      formatKrw(sumPurchase) +
      '</td>' +
      '<td class="tabular ' +
      totalProfitClass +
      '">' +
      formatKrw(sumProfit) +
      (Number.isFinite(totalMargin) ? ' (' + formatPercent(totalMargin, 1) + ')' : '') +
      '</td>' +
      '<td></td>' +
      '</tr>';
  }

  function saveCurrentLot() {
    const res = validateAndCalculate();
    if (!res.valid) return;

    const defaultLabel =
      res.mode === 'raw'
        ? '원물 ' + res.rawWeight + 'g (' + res.purity + '%)'
        : '확정 순금 ' + res.recoveredGold.toFixed(2) + 'g';

    const lot = {
      id: 'lot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: state.lotMemo.trim() || defaultLabel,
      mode: res.mode,
      rawWeight: res.mode === 'raw' ? res.rawWeight : res.recoveredGold,
      purity: res.mode === 'raw' ? res.purity : 100,
      recovery: res.mode === 'raw' ? res.recovery : 100,
      confirmedPureWeight: res.recoveredGold,
      unitPrice: res.unitPrice,
      refiningFee: res.refiningFee,
      purchaseCost: res.purchaseCost,
      theoreticalGold: res.theoreticalGold,
      recoveredGold: res.recoveredGold,
      settlementAmount: res.settlementAmount,
      profit: res.profit,
    };

    state.lots.unshift(lot);
    if (state.lots.length > 30) {
      state.lots.pop();
    }
    persistLots();
    renderLots();

    // Clear memo after saving for quick sequential entry
    state.lotMemo = '';
    els.inputLotMemo.value = '';
    flashButtonLabel(els.btnSaveLot, '로트에 저장됨');
  }

  function loadLotIntoForm(id) {
    const found = state.lots.find(function (item) {
      return item.id === id;
    });
    if (!found) return;

    state.mode = found.mode;
    state.lotMemo = found.memo;
    state.rawWeight = String(found.rawWeight);
    state.purity = String(found.purity);
    state.recovery = String(found.recovery);
    state.confirmedPureWeight = String(found.confirmedPureWeight);
    state.unitPrice = String(found.unitPrice);
    state.refiningFee = String(found.refiningFee);
    state.purchaseCost = String(found.purchaseCost);

    syncInputsFromState();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteLot(id) {
    state.lots = state.lots.filter(function (item) {
      return item.id !== id;
    });
    persistLots();
    renderLots();
  }

  /* ========================================================================
     Clipboard Copy (with Safe Iframe Fallback)
     ======================================================================== */
  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopyText(text);
      });
    }
    return Promise.resolve(fallbackCopyText(text));
  }

  function fallbackCopyText(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (_) {
      // ignore
    }
    document.body.removeChild(textarea);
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

  function buildSingleSummaryText(res) {
    const lines = [];
    lines.push('[정련·환금 정산 결과]');
    if (state.lotMemo.trim()) {
      lines.push('품목/메모: ' + state.lotMemo.trim());
    }
    if (res.mode === 'raw') {
      lines.push(
        '입력 조건: 원물 ' +
          formatGrams(res.rawWeight, 2) +
          ' / 분석 순도 ' +
          res.purity +
          '% / 회수율 ' +
          res.recovery +
          '%'
      );
      lines.push(
        '순금 환산: 이론 ' +
          formatGrams(res.theoreticalGold, 4) +
          ' → 회수 ' +
          formatGrams(res.recoveredGold, 4) +
          ' (감모 ' +
          formatGrams(res.refiningLossGold, 4) +
          ')'
      );
    } else {
      lines.push(
        '입력 조건: 확정 순금량 ' + formatGrams(res.recoveredGold, 4) + ' (회수 공제 완료 기준)'
      );
    }
    lines.push(
      '정산 조건: 단가 ' +
        formatKrw(res.unitPrice) +
        '/g / 정련·검사비 ' +
        formatKrw(res.refiningFee) +
        ' / 매입대금 ' +
        formatKrw(res.purchaseCost)
    );
    lines.push(
      '정산 결과: 정산금액 ' +
        formatKrw(res.settlementAmount) +
        ' / 거래차익 ' +
        formatKrw(res.profit) +
        (Number.isFinite(res.marginOnSettlement)
          ? ' (마진 ' + formatPercent(res.marginOnSettlement, 2) + ')'
          : '')
    );
    if (Number.isFinite(res.breakevenPrice)) {
      lines.push('손익분기 정산단가: ' + formatKrw(res.breakevenPrice) + '/g');
    }
    return lines.join('\n');
  }

  function buildLotsSummaryText() {
    if (state.lots.length === 0) return '';
    let sumRecovered = 0;
    let sumSettlement = 0;
    let sumPurchase = 0;
    let sumProfit = 0;

    const lines = ['[정련·환금 누적 로트 정산표 (' + state.lots.length + '건)]'];
    state.lots.forEach(function (lot, idx) {
      sumRecovered += lot.recoveredGold;
      sumSettlement += lot.settlementAmount;
      sumPurchase += lot.purchaseCost;
      sumProfit += lot.profit;
      lines.push(
        idx +
          1 +
          '. ' +
          lot.memo +
          ' | 회수순금 ' +
          formatGrams(lot.recoveredGold, 4) +
          ' | 정산 ' +
          formatKrw(lot.settlementAmount) +
          ' | 매입 ' +
          formatKrw(lot.purchaseCost) +
          ' | 차익 ' +
          formatKrw(lot.profit)
      );
    });
    lines.push('----------------------------------------');
    lines.push(
      '합계 | 회수순금 ' +
        formatGrams(sumRecovered, 4) +
        ' | 정산 ' +
        formatKrw(sumSettlement) +
        ' | 매입 ' +
        formatKrw(sumPurchase) +
        ' | 총 차익 ' +
        formatKrw(sumProfit)
    );
    return lines.join('\n');
  }

  /* ========================================================================
     Theme Handling (Auto OS Preference + Manual Override)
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
     Sync & Lifecycle
     ======================================================================== */
  function syncInputsFromState() {
    els.inputRawWeight.value = state.rawWeight;
    els.inputPurity.value = state.purity;
    els.inputRecovery.value = state.recovery;
    els.inputConfirmedWeight.value = state.confirmedPureWeight;
    els.inputUnitPrice.value = state.unitPrice;
    els.inputRefiningFee.value = state.refiningFee;
    els.inputPurchaseCost.value = state.purchaseCost;
    els.inputLotMemo.value = state.lotMemo;
  }

  function renderAll() {
    renderModeUI();
    updatePresetHighlights();
    updateUnitHints();

    const res = validateAndCalculate();
    setFieldError(els.inputRawWeight, els.errRawWeight, res.errors.rawWeight);
    setFieldError(els.inputPurity, els.errPurity, res.errors.purity);
    setFieldError(els.inputRecovery, els.errRecovery, res.errors.recovery);
    setFieldError(els.inputConfirmedWeight, els.errConfirmedWeight, res.errors.confirmedWeight);
    setFieldError(els.inputUnitPrice, els.errUnitPrice, res.errors.unitPrice);
    setFieldError(els.inputRefiningFee, els.errRefiningFee, res.errors.refiningFee);
    setFieldError(els.inputPurchaseCost, els.errPurchaseCost, res.errors.purchaseCost);

    if (res.valid) {
      renderValidResults(res);
    } else {
      renderInvalidState(res.errors);
    }
  }

  function resetToDefaults() {
    state.mode = DEFAULTS.mode;
    state.lotMemo = DEFAULTS.lotMemo;
    state.rawWeight = String(DEFAULTS.rawWeight);
    state.purity = String(DEFAULTS.purity);
    state.recovery = String(DEFAULTS.recovery);
    state.confirmedPureWeight = String(DEFAULTS.confirmedPureWeight);
    state.unitPrice = String(DEFAULTS.unitPrice);
    state.refiningFee = String(DEFAULTS.refiningFee);
    state.purchaseCost = String(DEFAULTS.purchaseCost);
    syncInputsFromState();
    renderAll();
  }

  function bindEvents() {
    // Mode tabs
    els.tabRaw.addEventListener('click', function () {
      if (state.mode === 'raw') return;
      state.mode = 'raw';
      renderAll();
    });

    els.tabConfirmed.addEventListener('click', function () {
      if (state.mode === 'confirmed') return;
      // 현재 원물 계산 결과가 유효하면 확정 순금량 필드에 미리 채워 편의성 제공
      const prev = validateAndCalculate();
      if (prev.valid && Number.isFinite(prev.recoveredGold)) {
        state.confirmedPureWeight = String(Number(prev.recoveredGold.toFixed(4)));
        els.inputConfirmedWeight.value = state.confirmedPureWeight;
      }
      state.mode = 'confirmed';
      renderAll();
    });

    // Live inputs
    const bindInput = function (el, key) {
      el.addEventListener('input', function () {
        state[key] = el.value;
        renderAll();
      });
    };

    bindInput(els.inputRawWeight, 'rawWeight');
    bindInput(els.inputPurity, 'purity');
    bindInput(els.inputRecovery, 'recovery');
    bindInput(els.inputConfirmedWeight, 'confirmedPureWeight');
    bindInput(els.inputUnitPrice, 'unitPrice');
    bindInput(els.inputRefiningFee, 'refiningFee');
    bindInput(els.inputPurchaseCost, 'purchaseCost');
    bindInput(els.inputLotMemo, 'lotMemo');

    // Quick presets
    els.purityPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.purity = btn.getAttribute('data-purity-preset');
        els.inputPurity.value = state.purity;
        renderAll();
      });
    });

    els.recoveryPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.recovery = btn.getAttribute('data-recovery-preset');
        els.inputRecovery.value = state.recovery;
        renderAll();
      });
    });

    // Actions
    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnReset.addEventListener('click', resetToDefaults);
    els.btnResetTop.addEventListener('click', resetToDefaults);
    els.btnSaveLot.addEventListener('click', saveCurrentLot);

    const handleCopySingle = function (triggerBtn) {
      const res = validateAndCalculate();
      if (!res.valid) return;
      copyTextToClipboard(buildSingleSummaryText(res)).then(function () {
        flashButtonLabel(triggerBtn, '복사되었습니다');
      });
    };

    els.btnCopy.addEventListener('click', function () {
      handleCopySingle(els.btnCopy);
    });
    els.btnCopyTop.addEventListener('click', function () {
      handleCopySingle(els.btnCopyTop);
    });

    // Saved lots delegation
    els.lotTableBody.addEventListener('click', function (e) {
      const loadBtn = e.target.closest('[data-lot-load]');
      if (loadBtn) {
        loadLotIntoForm(loadBtn.getAttribute('data-lot-load'));
        return;
      }
      const delBtn = e.target.closest('[data-lot-del]');
      if (delBtn) {
        deleteLot(delBtn.getAttribute('data-lot-del'));
      }
    });

    els.btnCopyLots.addEventListener('click', function () {
      if (state.lots.length === 0) return;
      copyTextToClipboard(buildLotsSummaryText()).then(function () {
        flashButtonLabel(els.btnCopyLots, '복사되었습니다');
      });
    });

    els.btnClearLots.addEventListener('click', function () {
      if (state.lots.length === 0) return;
      state.lots = [];
      persistLots();
      renderLots();
    });
  }

  // Bootstrap
  initTheme();
  loadLots();
  syncInputsFromState();
  bindEvents();
  renderAll();
  renderLots();
})();
