/* ==========================================================================
   P13 고객생애가치(LTV) 계산기 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 40-5. 고객생애가치 계산기 / 231쪽
   제안 경로: /tools/13-customer-lifetime-value/
   ========================================================================== */

(function () {
  'use strict';

  /** 유지기간 슬라이더 범위 (교재 캡처 추정 1~15년, 필요 시 여기만 조정) */
  const SLIDER_MIN_YEARS = 1;
  const SLIDER_MAX_YEARS = 15;

  const MINUS_SIGN = '\u2212'; // 수학적 마이너스 기호 (−)
  const STORAGE_CASES_KEY = 'p13_customer_ltv_cases_v1';
  const STORAGE_THEME_KEY = 'p13_customer_ltv_theme_v1';

  /** 교재 기본값 (검수 예시: 연간 100,000원, 1인 LTV 500,000원, 순기여 460,000원, 전체 46,000,000원) */
  const DEFAULTS = Object.freeze({
    annualPurchases: 2,
    profitPerOrder: 50000,
    cac: 40000,
    customerCount: 100,
    retentionYears: 5,
    caseMemo: '',
  });

  const state = {
    annualPurchases: String(DEFAULTS.annualPurchases),
    profitPerOrder: String(DEFAULTS.profitPerOrder),
    cac: String(DEFAULTS.cac),
    customerCount: String(DEFAULTS.customerCount),
    retentionYears: String(DEFAULTS.retentionYears),
    caseMemo: DEFAULTS.caseMemo,
    cases: [],
  };

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    globalError: document.getElementById('global-error'),

    inputPurchases: document.getElementById('input-purchases'),
    inputProfitPerOrder: document.getElementById('input-profit-per-order'),
    inputCac: document.getElementById('input-cac'),
    inputCustomers: document.getElementById('input-customers'),
    inputYears: document.getElementById('input-years'),
    sliderYears: document.getElementById('slider-years'),
    inputCaseMemo: document.getElementById('input-case-memo'),

    errPurchases: document.getElementById('err-purchases'),
    errProfitPerOrder: document.getElementById('err-profit-per-order'),
    errCac: document.getElementById('err-cac'),
    errCustomers: document.getElementById('err-customers'),
    errYears: document.getElementById('err-years'),

    yearPresets: document.querySelectorAll('[data-year-preset]'),

    btnSaveCase: document.getElementById('btn-save-case'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // 4 Core KPI Tiles
    kpiAnnual: document.getElementById('kpi-annual'),
    kpiAnnualSub: document.getElementById('kpi-annual-sub'),
    kpiLtv: document.getElementById('kpi-ltv'),
    kpiLtvSub: document.getElementById('kpi-ltv-sub'),
    kpiNetTile: document.getElementById('kpi-net-tile'),
    kpiNet: document.getElementById('kpi-net'),
    kpiNetSub: document.getElementById('kpi-net-sub'),
    kpiTotalTile: document.getElementById('kpi-total-tile'),
    kpiTotal: document.getElementById('kpi-total'),
    kpiTotalSub: document.getElementById('kpi-total-sub'),

    // LTV vs CAC Bar
    compSummary: document.getElementById('comp-summary'),
    compSegCac: document.getElementById('comp-seg-cac'),
    compSegNet: document.getElementById('comp-seg-net'),
    compSegLoss: document.getElementById('comp-seg-loss'),
    compLegend: document.getElementById('comp-legend'),

    // Formula Breakdown
    calcAnnualVal: document.getElementById('calc-annual-val'),
    calcAnnualFormula: document.getElementById('calc-annual-formula'),
    calcLtvVal: document.getElementById('calc-ltv-val'),
    calcLtvFormula: document.getElementById('calc-ltv-formula'),
    calcCacVal: document.getElementById('calc-cac-val'),
    calcNetVal: document.getElementById('calc-net-val'),
    calcNetFormula: document.getElementById('calc-net-formula'),
    calcTotalVal: document.getElementById('calc-total-val'),
    calcTotalFormula: document.getElementById('calc-total-formula'),

    // Unit Economics Mini Strip
    metricRatio: document.getElementById('metric-ratio'),
    metricRatioSub: document.getElementById('metric-ratio-sub'),
    metricPayback: document.getElementById('metric-payback'),
    metricPaybackSub: document.getElementById('metric-payback-sub'),
    metricPaybackOrders: document.getElementById('metric-payback-orders'),
    metricPaybackOrdersSub: document.getElementById('metric-payback-orders-sub'),
    metricTotalLtv: document.getElementById('metric-total-ltv'),
    metricTotalLtvSub: document.getElementById('metric-total-ltv-sub'),

    // Tables
    yearTableBody: document.getElementById('year-table-body'),
    matrixHead: document.getElementById('matrix-head'),
    matrixBody: document.getElementById('matrix-body'),
    matrixCaption: document.getElementById('matrix-caption'),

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

  function formatManwon(value) {
    if (!Number.isFinite(value)) return '';
    const man = value / 10000;
    const absMan = Math.abs(man);
    const str = absMan.toLocaleString('ko-KR', {
      minimumFractionDigits: Number.isInteger(absMan) ? 0 : 1,
      maximumFractionDigits: 1,
    });
    return (value < 0 ? MINUS_SIGN : '') + str + '만원';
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
      annualPurchases: '',
      profitPerOrder: '',
      cac: '',
      customerCount: '',
      retentionYears: '',
    };

    const annualPurchases = parseNumeric(state.annualPurchases);
    const profitPerOrder = parseNumeric(state.profitPerOrder);
    const cac = parseNumeric(state.cac);
    const customerCount = parseNumeric(state.customerCount);
    const retentionYears = parseNumeric(state.retentionYears);

    if (!Number.isFinite(annualPurchases) || annualPurchases < 0) {
      errors.annualPurchases = '0회 이상의 연간 구매횟수를 입력해 주세요.';
    }
    if (!Number.isFinite(profitPerOrder) || profitPerOrder < 0) {
      errors.profitPerOrder = '0원 이상의 거래당 공헌이익을 입력해 주세요.';
    }
    if (!Number.isFinite(cac) || cac < 0) {
      errors.cac = '0원 이상의 고객획득비용(CAC)을 입력해 주세요.';
    }
    if (!Number.isFinite(customerCount) || customerCount < 0) {
      errors.customerCount = '0명 이상의 고객 수를 입력해 주세요.';
    }
    if (!Number.isFinite(retentionYears) || retentionYears < 0) {
      errors.retentionYears = '0년 이상의 유지기간을 입력해 주세요.';
    }

    if (Object.values(errors).some(Boolean)) {
      return { valid: false, errors };
    }

    const annualProfit = annualPurchases * profitPerOrder;
    const ltv = annualProfit * retentionYears;
    const netPerCustomer = ltv - cac;
    const totalNet = netPerCustomer * customerCount;

    const totalLtv = ltv * customerCount;
    const totalCac = cac * customerCount;
    const ltvCacRatio = cac > 0 ? ltv / cac : NaN;
    const paybackYears = annualProfit > 0 ? cac / annualProfit : NaN;
    const paybackMonths = Number.isFinite(paybackYears) ? paybackYears * 12 : NaN;
    const paybackOrders = profitPerOrder > 0 ? cac / profitPerOrder : NaN;

    return {
      valid: true,
      errors,
      annualPurchases,
      profitPerOrder,
      cac,
      customerCount,
      retentionYears,
      annualProfit,
      ltv,
      netPerCustomer,
      totalNet,
      totalLtv,
      totalCac,
      ltvCacRatio,
      paybackYears,
      paybackMonths,
      paybackOrders,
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

  function updateSliderVisual() {
    const val = parseNumeric(state.retentionYears);
    const clamped = Number.isFinite(val)
      ? Math.max(SLIDER_MIN_YEARS, Math.min(SLIDER_MAX_YEARS, val))
      : DEFAULTS.retentionYears;
    els.sliderYears.value = String(clamped);

    const pct = ((clamped - SLIDER_MIN_YEARS) / (SLIDER_MAX_YEARS - SLIDER_MIN_YEARS)) * 100;
    els.sliderYears.style.background =
      'linear-gradient(to right, var(--accent) 0%, var(--accent) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) ' +
      pct.toFixed(1) +
      '%, var(--bg-track) 100%)';

    els.yearPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-year-preset'));
      btn.classList.toggle('is-active', Number.isFinite(val) && Math.abs(val - target) < 0.001);
    });
  }

  function renderInvalid(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.kpiAnnual.textContent = '—';
    els.kpiAnnualSub.textContent = '입력값 확인 필요';
    els.kpiLtv.textContent = '—';
    els.kpiLtvSub.textContent = '입력값 확인 필요';
    els.kpiNet.textContent = '—';
    els.kpiNetSub.textContent = '입력값 확인 필요';
    els.kpiTotal.textContent = '—';
    els.kpiTotalSub.textContent = '입력값 확인 필요';
    els.kpiNetTile.classList.remove('is-pos', 'is-neg');
    els.kpiTotalTile.classList.remove('is-pos', 'is-neg');

    els.compSummary.textContent = '입력값 확인 필요';
    els.compSegCac.style.width = '0%';
    els.compSegNet.style.width = '0%';
    els.compSegLoss.style.width = '0%';
    els.compLegend.innerHTML = '';

    els.calcAnnualVal.textContent = '—';
    els.calcLtvVal.textContent = '—';
    els.calcCacVal.textContent = '—';
    els.calcNetVal.textContent = '—';
    els.calcTotalVal.textContent = '—';

    els.metricRatio.textContent = '—';
    els.metricPayback.textContent = '—';
    els.metricPaybackOrders.textContent = '—';
    els.metricTotalLtv.textContent = '—';

    els.yearTableBody.innerHTML =
      '<tr><td colspan="4" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 값을 입력하면 연차별 추이가 표시됩니다.</td></tr>';
    els.matrixHead.innerHTML = '';
    els.matrixBody.innerHTML =
      '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 값을 입력하면 민감도 표가 표시됩니다.</td></tr>';

    els.btnSaveCase.disabled = true;
    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValid(res) {
    els.globalError.classList.add('is-hidden');
    els.btnSaveCase.disabled = false;
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const rNet = Math.round(res.netPerCustomer);
    const rTotal = Math.round(res.totalNet);

    // 1. 4 Core KPI Tiles
    els.kpiAnnual.textContent = formatKrw(res.annualProfit);
    els.kpiAnnualSub.textContent =
      '연 ' + res.annualPurchases + '회 × ' + formatKrw(res.profitPerOrder);

    els.kpiLtv.textContent = formatKrw(res.ltv);
    els.kpiLtvSub.textContent =
      formatKrw(res.annualProfit) + ' × 유지 ' + res.retentionYears + '년';

    els.kpiNet.textContent = formatKrw(res.netPerCustomer);
    els.kpiNetTile.classList.remove('is-pos', 'is-neg');
    if (rNet > 0) {
      els.kpiNetTile.classList.add('is-pos');
      els.kpiNetSub.textContent = 'LTV − 획득비용 ' + formatKrw(res.cac);
    } else if (rNet < 0) {
      els.kpiNetTile.classList.add('is-neg');
      els.kpiNetSub.textContent = '획득비용 미회수 · 적자 상태';
    } else {
      els.kpiNetSub.textContent = 'LTV와 획득비용 동일 (손익분기)';
    }

    els.kpiTotal.textContent = formatKrw(res.totalNet);
    els.kpiTotalTile.classList.remove('is-pos', 'is-neg');
    if (rTotal > 0) {
      els.kpiTotalTile.classList.add('is-pos');
      els.kpiTotalSub.textContent =
        formatManwon(res.totalNet) + ' (' + res.customerCount.toLocaleString('ko-KR') + '명 기준)';
    } else if (rTotal < 0) {
      els.kpiTotalTile.classList.add('is-neg');
      els.kpiTotalSub.textContent =
        formatManwon(res.totalNet) + ' · 전체 획득비용 초과';
    } else {
      els.kpiTotalSub.textContent = res.customerCount.toLocaleString('ko-KR') + '명 기준 0원';
    }

    // 2. LTV vs CAC Composition Bar
    renderCompBar(res);

    // 3. Formula Breakdown
    els.calcAnnualVal.textContent = formatKrw(res.annualProfit);
    els.calcAnnualFormula.textContent =
      '연간 ' + res.annualPurchases + '회 × 거래당 공헌이익 ' + formatKrw(res.profitPerOrder);

    els.calcLtvVal.textContent = formatKrw(res.ltv);
    els.calcLtvFormula.textContent =
      '연 공헌이익 ' + formatKrw(res.annualProfit) + ' × 유지기간 ' + res.retentionYears + '년';

    els.calcCacVal.textContent = res.cac > 0 ? MINUS_SIGN + formatKrw(res.cac) : '0원';

    els.calcNetVal.textContent = formatKrw(res.netPerCustomer);
    els.calcNetVal.classList.remove('is-pos', 'is-neg');
    if (rNet > 0) els.calcNetVal.classList.add('is-pos');
    if (rNet < 0) els.calcNetVal.classList.add('is-neg');
    els.calcNetFormula.textContent = '단순 LTV − 고객획득비용(CAC)';

    els.calcTotalVal.textContent = formatKrw(res.totalNet);
    els.calcTotalVal.classList.remove('is-pos', 'is-neg');
    if (rTotal > 0) els.calcTotalVal.classList.add('is-pos');
    if (rTotal < 0) els.calcTotalVal.classList.add('is-neg');
    els.calcTotalFormula.textContent =
      '1인 순기여액 ' + formatKrw(res.netPerCustomer) + ' × ' + res.customerCount.toLocaleString('ko-KR') + '명';

    // 4. Unit Economics Mini Strip
    els.metricRatio.textContent = Number.isFinite(res.ltvCacRatio)
      ? res.ltvCacRatio.toFixed(2) + '배'
      : res.ltv > 0 && res.cac === 0
      ? '∞ (CAC 0원)'
      : '—';
    els.metricRatio.classList.remove('is-pos', 'is-neg');
    if (Number.isFinite(res.ltvCacRatio)) {
      if (res.ltvCacRatio >= 3) {
        els.metricRatio.classList.add('is-pos');
        els.metricRatioSub.textContent = '일반 건전 기준(3배 이상) 충족';
      } else if (res.ltvCacRatio >= 1) {
        els.metricRatioSub.textContent = '흑자이나 3배 미만 (유지·재구매 강화 필요)';
      } else {
        els.metricRatio.classList.add('is-neg');
        els.metricRatioSub.textContent = '1배 미만 · 획득비용 미회수 적자';
      }
    } else {
      els.metricRatioSub.textContent = '고객획득비용 0원 기준';
    }

    if (Number.isFinite(res.paybackYears)) {
      els.metricPayback.textContent = res.paybackYears.toFixed(2) + '년';
      els.metricPaybackSub.textContent = '약 ' + res.paybackMonths.toFixed(1) + '개월 만에 CAC 회수';
    } else {
      els.metricPayback.textContent = '산정 불가';
      els.metricPaybackSub.textContent = '연간 공헌이익 0원';
    }

    if (Number.isFinite(res.paybackOrders)) {
      els.metricPaybackOrders.textContent = res.paybackOrders.toFixed(2) + '회';
      els.metricPaybackOrdersSub.textContent =
        Math.ceil(res.paybackOrders) + '회차 구매부터 순이익 전환';
    } else {
      els.metricPaybackOrders.textContent = '—';
      els.metricPaybackOrdersSub.textContent = '회당 공헌이익 0원';
    }

    els.metricTotalLtv.textContent = formatKrw(res.totalLtv);
    els.metricTotalLtvSub.textContent = '총 획득비용(CAC) ' + formatKrw(res.totalCac);

    // 5. Tables
    renderYearTable(res);
    renderSensitivityMatrix(res);
  }

  function renderCompBar(res) {
    const rNet = Math.round(res.netPerCustomer);
    if (res.ltv <= 0 && res.cac <= 0) {
      els.compSummary.textContent = '기준 금액 0원';
      els.compSegCac.style.width = '0%';
      els.compSegNet.style.width = '0%';
      els.compSegLoss.style.width = '0%';
      els.compLegend.innerHTML = '';
      return;
    }

    if (rNet >= 0) {
      const denom = Math.max(res.ltv, 1);
      const cacPct = Math.min(100, (res.cac / denom) * 100);
      const netPct = Math.max(0, 100 - cacPct);

      els.compSummary.textContent = '1인 LTV ' + formatKrw(res.ltv) + ' 중 순기여 ' + netPct.toFixed(1) + '%';
      els.compSegCac.style.width = cacPct.toFixed(2) + '%';
      els.compSegNet.style.width = netPct.toFixed(2) + '%';
      els.compSegLoss.style.width = '0%';

      els.compLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-cac)"></span>획득비용(CAC) ' +
        cacPct.toFixed(1) +
        '% (' +
        formatKrw(res.cac) +
        ')</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-net)"></span>1인 순기여액 ' +
        netPct.toFixed(1) +
        '% (' +
        formatKrw(res.netPerCustomer) +
        ')</span>';
    } else {
      const denom = Math.max(res.cac, 1);
      const coveredPct = Math.min(100, (res.ltv / denom) * 100);
      const lossPct = Math.max(4, 100 - coveredPct);

      els.compSummary.textContent = '획득비용 미회수 적자 ' + formatKrw(res.netPerCustomer);
      els.compSegCac.style.width = coveredPct.toFixed(2) + '%';
      els.compSegNet.style.width = '0%';
      els.compSegLoss.style.width = lossPct.toFixed(2) + '%';

      els.compLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-cac)"></span>LTV 회수분 ' +
        formatKrw(res.ltv) +
        '</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-loss)"></span>미회수 적자 ' +
        formatKrw(res.netPerCustomer) +
        '</span>';
    }
  }

  function renderYearTable(res) {
    let html = '';
    for (let y = SLIDER_MIN_YEARS; y <= SLIDER_MAX_YEARS; y += 1) {
      const simLtv = res.annualProfit * y;
      const simNet = simLtv - res.cac;
      const simTotal = simNet * res.customerCount;
      const isCurrent = Math.abs(res.retentionYears - y) < 0.001;
      const rNet = Math.round(simNet);
      const cls = rNet < 0 ? 'text-neg' : rNet > 0 ? 'text-pos' : '';

      html +=
        '<tr data-sim-year="' +
        y +
        '" class="' +
        (isCurrent ? 'is-current' : '') +
        '">' +
        '<td>' +
        y +
        '년' +
        (isCurrent ? ' (현재)' : '') +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(simLtv) +
        '</td>' +
        '<td class="tabular ' +
        cls +
        '">' +
        formatKrw(simNet) +
        '</td>' +
        '<td class="tabular ' +
        cls +
        '">' +
        formatKrw(simTotal) +
        '</td>' +
        '</tr>';
    }
    els.yearTableBody.innerHTML = html;
  }

  function renderSensitivityMatrix(res) {
    const yearCols = [1, 3, 5, 8, 10];
    if (!yearCols.includes(Math.round(res.retentionYears)) && res.retentionYears >= 1) {
      yearCols[2] = Math.round(res.retentionYears);
      yearCols.sort(function (a, b) {
        return a - b;
      });
    }

    const baseFreq = Math.max(0.5, res.annualPurchases);
    const freqSteps = [
      Math.max(0.5, Number((baseFreq * 0.5).toFixed(1))),
      Math.max(0.5, Number((baseFreq * 0.75).toFixed(1))),
      Number(baseFreq.toFixed(1)),
      Number((baseFreq * 1.5).toFixed(1)),
      Number((baseFreq * 2).toFixed(1)),
    ];
    // 중복 제거 보장
    const uniqueFreqs = Array.from(new Set(freqSteps)).sort(function (a, b) {
      return a - b;
    });

    let headHtml = '<tr><th>연 구매 \\ 유지기간</th>';
    yearCols.forEach(function (y) {
      const isCurY = Math.abs(y - res.retentionYears) < 0.001;
      headHtml += '<th>' + y + '년' + (isCurY ? ' (현재)' : '') + '</th>';
    });
    headHtml += '</tr>';
    els.matrixHead.innerHTML = headHtml;

    let bodyHtml = '';
    uniqueFreqs.forEach(function (f) {
      const isCurF = Math.abs(f - res.annualPurchases) < 0.001;
      bodyHtml += '<tr><td>연 ' + f + '회' + (isCurF ? ' (현재)' : '') + '</td>';
      yearCols.forEach(function (y) {
        const isCurY = Math.abs(y - res.retentionYears) < 0.001;
        const simNet = f * res.profitPerOrder * y - res.cac;
        const rNet = Math.round(simNet);

        const cls = [];
        if (isCurF && isCurY) cls.push('matrix-cell-base');
        if (rNet < 0) cls.push('matrix-cell-neg');
        else if (rNet > 0) cls.push('matrix-cell-pos');

        bodyHtml += '<td class="tabular ' + cls.join(' ') + '">' + formatKrw(simNet) + '</td>';
      });
      bodyHtml += '</tr>';
    });
    els.matrixBody.innerHTML = bodyHtml;

    els.matrixCaption.textContent =
      '거래당 공헌이익 ' +
      formatKrw(res.profitPerOrder) +
      ' · CAC ' +
      formatKrw(res.cac) +
      ' 고정 시 연간 구매횟수와 유지기간 조합별 1인 순기여액입니다.';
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
    els.caseCountLabel.textContent = count > 0 ? '저장된 고객군 ' + count + '건' : '저장된 고객군 없음';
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
      const cls = Math.round(c.netPerCustomer) < 0 ? 'text-neg' : 'text-pos';
      html +=
        '<tr>' +
        '<td>' +
        escapeHtml(c.memo) +
        '</td>' +
        '<td class="tabular">연 ' +
        c.annualPurchases +
        '회 · ' +
        c.retentionYears +
        '년</td>' +
        '<td class="tabular">' +
        formatKrw(c.ltv) +
        '</td>' +
        '<td class="tabular ' +
        cls +
        '">' +
        formatKrw(c.netPerCustomer) +
        '</td>' +
        '<td class="tabular ' +
        cls +
        '">' +
        formatKrw(c.totalNet) +
        ' (' +
        c.customerCount.toLocaleString('ko-KR') +
        '명)</td>' +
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
      '연 ' + res.annualPurchases + '회 · 유지 ' + res.retentionYears + '년 · ' + res.customerCount + '명';

    state.cases.unshift({
      id: 'ltv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: memo,
      annualPurchases: res.annualPurchases,
      profitPerOrder: res.profitPerOrder,
      cac: res.cac,
      customerCount: res.customerCount,
      retentionYears: res.retentionYears,
      ltv: res.ltv,
      netPerCustomer: res.netPerCustomer,
      totalNet: res.totalNet,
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
    state.annualPurchases = String(found.annualPurchases);
    state.profitPerOrder = String(found.profitPerOrder);
    state.cac = String(found.cac);
    state.customerCount = String(found.customerCount);
    state.retentionYears = String(found.retentionYears);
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
      '[고객생애가치(LTV) 계산 결과]',
      '입력 조건: 연간 구매 ' +
        res.annualPurchases +
        '회 / 거래당 공헌이익 ' +
        formatKrw(res.profitPerOrder) +
        ' / 획득비용(CAC) ' +
        formatKrw(res.cac) +
        ' / 고객 수 ' +
        res.customerCount.toLocaleString('ko-KR') +
        '명 / 유지기간 ' +
        res.retentionYears +
        '년',
      '계산 결과: 연간 공헌이익 ' +
        formatKrw(res.annualProfit) +
        ' / 1인 LTV ' +
        formatKrw(res.ltv) +
        ' / 1인 순기여 ' +
        formatKrw(res.netPerCustomer) +
        ' / 전체 순기여 ' +
        formatKrw(res.totalNet),
      '※ 단순 LTV 기준이며 이탈률, 할인율, 고객관리 추가비용은 별도입니다.',
    ].join('\n');
  }

  function buildCasesSummary() {
    const lines = ['[고객군별 LTV 비교함 (' + state.cases.length + '건)]'];
    state.cases.forEach(function (c, i) {
      lines.push(
        i +
          1 +
          '. ' +
          c.memo +
          ' | 1인 LTV ' +
          formatKrw(c.ltv) +
          ' | 1인 순기여 ' +
          formatKrw(c.netPerCustomer) +
          ' | 전체(' +
          c.customerCount +
          '명) ' +
          formatKrw(c.totalNet)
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
    els.inputPurchases.value = state.annualPurchases;
    els.inputProfitPerOrder.value = state.profitPerOrder;
    els.inputCac.value = state.cac;
    els.inputCustomers.value = state.customerCount;
    els.inputYears.value = state.retentionYears;
    els.inputCaseMemo.value = state.caseMemo;
  }

  function renderAll() {
    updateSliderVisual();
    const res = validateAndCalculate();

    setFieldError(els.inputPurchases, els.errPurchases, res.errors.annualPurchases);
    setFieldError(els.inputProfitPerOrder, els.errProfitPerOrder, res.errors.profitPerOrder);
    setFieldError(els.inputCac, els.errCac, res.errors.cac);
    setFieldError(els.inputCustomers, els.errCustomers, res.errors.customerCount);
    setFieldError(els.inputYears, els.errYears, res.errors.retentionYears);

    if (res.valid) {
      renderValid(res);
    } else {
      renderInvalid(res.errors);
    }
  }

  function resetToDefaults() {
    state.annualPurchases = String(DEFAULTS.annualPurchases);
    state.profitPerOrder = String(DEFAULTS.profitPerOrder);
    state.cac = String(DEFAULTS.cac);
    state.customerCount = String(DEFAULTS.customerCount);
    state.retentionYears = String(DEFAULTS.retentionYears);
    state.caseMemo = DEFAULTS.caseMemo;
    syncInputsFromState();
    renderAll();
  }

  function bindEvents() {
    els.sliderYears.min = String(SLIDER_MIN_YEARS);
    els.sliderYears.max = String(SLIDER_MAX_YEARS);

    els.sliderYears.addEventListener('input', function () {
      state.retentionYears = els.sliderYears.value;
      els.inputYears.value = state.retentionYears;
      renderAll();
    });

    const bindInput = function (el, key) {
      el.addEventListener('input', function () {
        state[key] = el.value;
        renderAll();
      });
    };

    bindInput(els.inputPurchases, 'annualPurchases');
    bindInput(els.inputProfitPerOrder, 'profitPerOrder');
    bindInput(els.inputCac, 'cac');
    bindInput(els.inputCustomers, 'customerCount');
    bindInput(els.inputYears, 'retentionYears');
    bindInput(els.inputCaseMemo, 'caseMemo');

    els.yearPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.retentionYears = btn.getAttribute('data-year-preset');
        els.inputYears.value = state.retentionYears;
        renderAll();
      });
    });

    els.yearTableBody.addEventListener('click', function (e) {
      const row = e.target.closest('[data-sim-year]');
      if (!row) return;
      state.retentionYears = row.getAttribute('data-sim-year');
      els.inputYears.value = state.retentionYears;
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
