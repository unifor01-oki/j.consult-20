/* ==========================================================================
   P15 운송·보관 손실과 보상한도 계산기 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 44-4. 귀금속 보관·운송 위험 시뮬레이션 / 255쪽
   제안 경로: /tools/15-transport-loss-coverage/
   ==========================================================================

   [교육용 제안식 및 약관 대조 주의사항]
   - 본 계산기는 교재 교육용 제안식을 기본으로 적용한다:
       예상 보상액   = min(보상한도, max(사고 손해액 - 자기부담금, 0))
       미보상 손해액 = 사고 손해액 - 예상 보상액
   - 주의: 교재 원본 화면에서는 자기부담금이 0원인 경우만 확인된다.
     실제 보험·운송 약관에 따라 '공제 후 한도 적용' 방식(제안식)과
     '한도 적용 후 자기부담금 공제' 방식[max(min(손해액, 한도) - 자기부담금, 0)]이
     서로 다를 수 있으므로, 실무 적용 전 반드시 해당 보험·운송 약관과 대조해야 한다.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_CASES_KEY = 'p15_transport_loss_cases_v1';
  const STORAGE_THEME_KEY = 'p15_transport_loss_theme_v1';

  /** 교재 기본값 (검수 예시: 보상 5,000,000원, 미보상 25,000,000원) */
  const DEFAULTS = Object.freeze({
    lossAmount: 30000000,
    coverageLimit: 5000000,
    deductible: 0,
    caseMemo: '',
  });

  const LIMIT_BENCHMARKS = [
    { label: '일반 택배 기본', amount: 500000 },
    { label: '안심·고액 택배', amount: 3000000 },
    { label: '교재 기본 한도', amount: 5000000 },
    { label: '특송·확장 한도', amount: 10000000 },
    { label: '보안 운송 A', amount: 30000000 },
    { label: '보안 운송 B', amount: 50000000 },
  ];

  const state = {
    lossAmount: String(DEFAULTS.lossAmount),
    coverageLimit: String(DEFAULTS.coverageLimit),
    deductible: String(DEFAULTS.deductible),
    caseMemo: DEFAULTS.caseMemo,
    cases: [],
  };

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    globalError: document.getElementById('global-error'),

    inputLoss: document.getElementById('input-loss'),
    inputLimit: document.getElementById('input-limit'),
    inputDeductible: document.getElementById('input-deductible'),
    inputCaseMemo: document.getElementById('input-case-memo'),

    hintLossMan: document.getElementById('hint-loss-man'),
    hintLimitMan: document.getElementById('hint-limit-man'),
    hintDeductibleMan: document.getElementById('hint-deductible-man'),

    errLoss: document.getElementById('err-loss'),
    errLimit: document.getElementById('err-limit'),
    errDeductible: document.getElementById('err-deductible'),

    lossPresets: document.querySelectorAll('[data-loss-preset]'),
    limitPresets: document.querySelectorAll('[data-limit-preset]'),
    deductiblePresets: document.querySelectorAll('[data-deductible-preset]'),

    btnSaveCase: document.getElementById('btn-save-case'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // Hero results
    heroCovered: document.getElementById('hero-covered'),
    heroCoveredSub: document.getElementById('hero-covered-sub'),
    heroUncoveredTile: document.getElementById('hero-uncovered-tile'),
    heroUncovered: document.getElementById('hero-uncovered'),
    heroUncoveredSub: document.getElementById('hero-uncovered-sub'),

    // Proportion bar
    compSummary: document.getElementById('comp-summary'),
    compSegCovered: document.getElementById('comp-seg-covered'),
    compSegDeductible: document.getElementById('comp-seg-deductible'),
    compSegUncovered: document.getElementById('comp-seg-uncovered'),
    compLegend: document.getElementById('comp-legend'),

    // Breakdown rows
    calcLossVal: document.getElementById('calc-loss-val'),
    calcAfterDedVal: document.getElementById('calc-after-ded-val'),
    calcAfterDedFormula: document.getElementById('calc-after-ded-formula'),
    calcCoveredVal: document.getElementById('calc-covered-val'),
    calcCoveredFormula: document.getElementById('calc-covered-formula'),
    calcUncoveredVal: document.getElementById('calc-uncovered-val'),
    calcUncoveredFormula: document.getElementById('calc-uncovered-formula'),

    // Policy order comparison notice
    policyBox: document.getElementById('policy-box'),

    // Tables
    limitTableBody: document.getElementById('limit-table-body'),
    splitTableBody: document.getElementById('split-table-body'),
    splitCaption: document.getElementById('split-caption'),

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

  function formatManwon(value) {
    if (!Number.isFinite(value)) return '';
    if (value === 0) return '0원';
    const man = value / 10000;
    return (
      man.toLocaleString('ko-KR', {
        minimumFractionDigits: Number.isInteger(man) ? 0 : 1,
        maximumFractionDigits: 1,
      }) + '만원'
    );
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
     Core Calculation Engine (Educational Proposed Formula)
     ======================================================================== */
  function computeCoverage(lossAmount, coverageLimit, deductible) {
    // [교육용 제안식] 공제(자기부담금)를 먼저 뺀 뒤 보상한도를 적용
    // 보상액 = min(한도, max(손해액 - 자기부담금, 0))
    // 미보상 = 손해액 - 보상액
    const afterDeductible = Math.max(lossAmount - deductible, 0);
    const coveredAmount = Math.min(coverageLimit, afterDeductible);
    const uncoveredAmount = lossAmount - coveredAmount;

    // 미보상 손해액의 세부 구성
    const deductibleBurden = Math.min(lossAmount, deductible);
    const excessOverLimit = Math.max(afterDeductible - coverageLimit, 0);

    // 대조용 대안 약관식: 한도를 먼저 적용한 뒤 자기부담금을 공제하는 약관
    // max(min(손해액, 한도) - 자기부담금, 0)
    const altCovered = Math.max(Math.min(lossAmount, coverageLimit) - deductible, 0);
    const altUncovered = lossAmount - altCovered;

    const coverageRate = lossAmount > 0 ? (coveredAmount / lossAmount) * 100 : 100;
    const uncoveredRate = lossAmount > 0 ? (uncoveredAmount / lossAmount) * 100 : 0;

    return {
      lossAmount,
      coverageLimit,
      deductible,
      afterDeductible,
      coveredAmount,
      uncoveredAmount,
      deductibleBurden,
      excessOverLimit,
      altCovered,
      altUncovered,
      coverageRate,
      uncoveredRate,
    };
  }

  function validateAndCalculate() {
    const errors = {
      lossAmount: '',
      coverageLimit: '',
      deductible: '',
    };

    const lossAmount = parseNumeric(state.lossAmount);
    const coverageLimit = parseNumeric(state.coverageLimit);
    const deductible = parseNumeric(state.deductible);

    if (!Number.isFinite(lossAmount) || lossAmount < 0) {
      errors.lossAmount = '0원 이상의 사고 손해액을 입력해 주세요.';
    }
    if (!Number.isFinite(coverageLimit) || coverageLimit < 0) {
      errors.coverageLimit = '0원 이상의 보상한도를 입력해 주세요.';
    }
    if (!Number.isFinite(deductible) || deductible < 0) {
      errors.deductible = '0원 이상의 자기부담금을 입력해 주세요.';
    }

    if (Object.values(errors).some(Boolean)) {
      return { valid: false, errors };
    }

    return Object.assign({ valid: true, errors }, computeCoverage(lossAmount, coverageLimit, deductible));
  }

  /* ========================================================================
     Rendering
     ======================================================================== */
  function setFieldError(inputEl, errEl, msg) {
    if (!inputEl || !errEl) return;
    errEl.textContent = msg || '';
    inputEl.classList.toggle('is-invalid', Boolean(msg));
  }

  function updateHintsAndPresets() {
    const loss = parseNumeric(state.lossAmount);
    const limit = parseNumeric(state.coverageLimit);
    const ded = parseNumeric(state.deductible);

    els.hintLossMan.textContent = Number.isFinite(loss) && loss >= 0 ? formatManwon(loss) : '';
    els.hintLimitMan.textContent = Number.isFinite(limit) && limit >= 0 ? formatManwon(limit) : '';
    els.hintDeductibleMan.textContent = Number.isFinite(ded) && ded >= 0 ? formatManwon(ded) : '';

    els.lossPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-loss-preset'));
      btn.classList.toggle('is-active', Number.isFinite(loss) && loss === target);
    });
    els.limitPresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-limit-preset'));
      btn.classList.toggle('is-active', Number.isFinite(limit) && limit === target);
    });
    els.deductiblePresets.forEach(function (btn) {
      const target = Number(btn.getAttribute('data-deductible-preset'));
      btn.classList.toggle('is-active', Number.isFinite(ded) && ded === target);
    });
  }

  function renderInvalid(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.heroCovered.textContent = '—';
    els.heroCoveredSub.textContent = '입력값 확인 필요';
    els.heroUncovered.textContent = '—';
    els.heroUncoveredSub.textContent = firstErr;
    els.heroUncoveredTile.classList.remove('is-safe', 'is-risk');

    els.compSummary.textContent = '입력값 확인 필요';
    els.compSegCovered.style.width = '0%';
    els.compSegDeductible.style.width = '0%';
    els.compSegUncovered.style.width = '0%';
    els.compLegend.innerHTML = '';

    els.calcLossVal.textContent = '—';
    els.calcAfterDedVal.textContent = '—';
    els.calcCoveredVal.textContent = '—';
    els.calcUncoveredVal.textContent = '—';

    els.limitTableBody.innerHTML =
      '<tr><td colspan="4" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 금액을 입력하면 보상한도별 비교표가 표시됩니다.</td></tr>';
    els.splitTableBody.innerHTML =
      '<tr><td colspan="4" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 금액을 입력하면 분할 운송 시뮬레이션이 표시됩니다.</td></tr>';

    els.btnSaveCase.disabled = true;
    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValid(res) {
    els.globalError.classList.add('is-hidden');
    els.btnSaveCase.disabled = false;
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const hasUncovered = Math.round(res.uncoveredAmount) > 0;

    // 1. Primary 2 KPI Tiles
    els.heroCovered.textContent = formatKrw(res.coveredAmount);
    els.heroCoveredSub.textContent =
      formatManwon(res.coveredAmount) + ' · 손해액의 ' + res.coverageRate.toFixed(1) + '% 보상';

    els.heroUncovered.textContent = formatKrw(res.uncoveredAmount);
    els.heroUncoveredTile.classList.remove('is-safe', 'is-risk');
    if (hasUncovered) {
      els.heroUncoveredTile.classList.add('is-risk');
      els.heroUncoveredSub.textContent =
        formatManwon(res.uncoveredAmount) + ' · 직접 부담 손실 (' + res.uncoveredRate.toFixed(1) + '%)';
    } else {
      els.heroUncoveredTile.classList.add('is-safe');
      els.heroUncoveredSub.textContent =
        res.lossAmount === 0 ? '사고 손해액 0원' : '미보상 손실 없음 (전액 보상 범위 내)';
    }

    // 2. Proportion Bar
    if (res.lossAmount <= 0) {
      els.compSummary.textContent = '사고 손해액 0원';
      els.compSegCovered.style.width = '0%';
      els.compSegDeductible.style.width = '0%';
      els.compSegUncovered.style.width = '0%';
      els.compLegend.innerHTML = '';
    } else {
      const covPct = (res.coveredAmount / res.lossAmount) * 100;
      const dedPct = (res.deductibleBurden / res.lossAmount) * 100;
      const excPct = Math.max(0, 100 - covPct - dedPct);

      els.compSummary.textContent =
        '보상 ' + covPct.toFixed(1) + '% · 미보상 ' + (100 - covPct).toFixed(1) + '%';
      els.compSegCovered.style.width = covPct.toFixed(2) + '%';
      els.compSegDeductible.style.width = dedPct.toFixed(2) + '%';
      els.compSegUncovered.style.width = excPct.toFixed(2) + '%';

      els.compLegend.innerHTML =
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-covered)"></span>예상 보상액 ' +
        formatKrw(res.coveredAmount) +
        '</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-deductible)"></span>자기부담금 ' +
        formatKrw(res.deductibleBurden) +
        '</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:var(--bar-uncovered)"></span>한도 초과 미보상 ' +
        formatKrw(res.excessOverLimit) +
        '</span>';
    }

    // 3. Step-by-Step Breakdown
    els.calcLossVal.textContent = formatKrw(res.lossAmount);

    els.calcAfterDedVal.textContent = formatKrw(res.afterDeductible);
    els.calcAfterDedFormula.textContent =
      'max(' + formatKrw(res.lossAmount) + ' − ' + formatKrw(res.deductible) + ', 0)';

    els.calcCoveredVal.textContent = formatKrw(res.coveredAmount);
    els.calcCoveredFormula.textContent =
      'min(보상한도 ' + formatKrw(res.coverageLimit) + ', 공제 후 손해액 ' + formatKrw(res.afterDeductible) + ')';

    els.calcUncoveredVal.textContent = formatKrw(res.uncoveredAmount);
    els.calcUncoveredVal.classList.remove('is-safe', 'is-risk');
    els.calcUncoveredVal.classList.add(hasUncovered ? 'is-risk' : 'is-safe');
    els.calcUncoveredFormula.textContent =
      '자기부담금 ' + formatKrw(res.deductibleBurden) + ' + 한도 초과 ' + formatKrw(res.excessOverLimit);

    // 4. Policy Order Comparison Note
    if (res.deductible > 0 && Math.round(res.coveredAmount) !== Math.round(res.altCovered)) {
      els.policyBox.innerHTML =
        '<strong>약관 적용 순서 주의:</strong> 현재 적용된 교육용 제안식(공제 후 한도 적용)은 보상 <strong>' +
        formatKrw(res.coveredAmount) +
        '</strong> · 미보상 <strong>' +
        formatKrw(res.uncoveredAmount) +
        '</strong>입니다. 만약 실제 약관이 “한도 적용 후 자기부담금 차감” 방식이라면 보상 <strong>' +
        formatKrw(res.altCovered) +
        '</strong> · 미보상 <strong>' +
        formatKrw(res.altUncovered) +
        '</strong>으로 달라지므로 반드시 가입 약관을 대조하세요.';
    } else {
      els.policyBox.innerHTML =
        '<strong>교육용 제안식 적용 중:</strong> 보상액 = min(한도, max(손해액 − 자기부담금, 0)), 미보상 = 손해액 − 보상액. 자기부담금이 있는 경우 공제와 한도 적용 순서는 실제 보험·운송 약관과 대조해야 합니다.';
    }

    // 5. Tables
    renderLimitComparisonTable(res);
    renderSplitShipmentTable(res);
  }

  function renderLimitComparisonTable(res) {
    let html = '';
    LIMIT_BENCHMARKS.forEach(function (item) {
      const sim = computeCoverage(res.lossAmount, item.amount, res.deductible);
      const isCur = Math.abs(res.coverageLimit - item.amount) < 1;
      const uncClass = Math.round(sim.uncoveredAmount) > 0 ? 'text-risk' : 'text-safe';

      html +=
        '<tr data-sim-limit="' +
        item.amount +
        '" class="' +
        (isCur ? 'is-current' : '') +
        '">' +
        '<td>' +
        item.label +
        (isCur ? ' (현재)' : '') +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(item.amount) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(sim.coveredAmount) +
        '</td>' +
        '<td class="tabular ' +
        uncClass +
        '">' +
        formatKrw(sim.uncoveredAmount) +
        '</td>' +
        '</tr>';
    });
    els.limitTableBody.innerHTML = html;
  }

  function renderSplitShipmentTable(res) {
    const splitCounts = [1, 2, 3, 4, 6, 10];
    let html = '';

    splitCounts.forEach(function (n) {
      const perShipmentLoss = res.lossAmount / n;
      const sim = computeCoverage(perShipmentLoss, res.coverageLimit, res.deductible);
      const uncClass = Math.round(sim.uncoveredAmount) > 0 ? 'text-risk' : 'text-safe';

      html +=
        '<tr>' +
        '<td>' +
        (n === 1 ? '1회 일괄 운송' : n + '회 분할 운송') +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(perShipmentLoss) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(sim.coveredAmount) +
        '</td>' +
        '<td class="tabular ' +
        uncClass +
        '">' +
        formatKrw(sim.uncoveredAmount) +
        '</td>' +
        '</tr>';
    });
    els.splitTableBody.innerHTML = html;

    if (res.coverageLimit > 0 && res.lossAmount > res.coverageLimit) {
      const recommendedSplits = Math.ceil(res.lossAmount / res.coverageLimit);
      els.splitCaption.textContent =
        '현재 보상한도(' +
        formatManwon(res.coverageLimit) +
        ') 기준으로 회당 물품가액을 한도 이하로 낮추려면 최소 ' +
        recommendedSplits +
        '회 이상 분할 운송하거나 보상한도를 상향해야 합니다. (1건 사고 가정, 배송비 증가 별도)';
    } else {
      els.splitCaption.textContent =
        '현재 1회 물품가액이 보상한도 범위 내에 있습니다. 자기부담금이 있으면 사고 시 자기부담금만큼 직접 부담이 발생합니다.';
    }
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
    state.cases.forEach(function (c) {
      const uncClass = Math.round(c.uncoveredAmount) > 0 ? 'text-risk' : 'text-safe';
      html +=
        '<tr>' +
        '<td>' +
        escapeHtml(c.memo) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(c.lossAmount) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(c.coverageLimit) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(c.deductible) +
        '</td>' +
        '<td class="tabular">' +
        formatKrw(c.coveredAmount) +
        '</td>' +
        '<td class="tabular ' +
        uncClass +
        '">' +
        formatKrw(c.uncoveredAmount) +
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
      '손해 ' + formatManwon(res.lossAmount) + ' · 한도 ' + formatManwon(res.coverageLimit);

    state.cases.unshift({
      id: 'cov_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: memo,
      lossAmount: res.lossAmount,
      coverageLimit: res.coverageLimit,
      deductible: res.deductible,
      coveredAmount: res.coveredAmount,
      uncoveredAmount: res.uncoveredAmount,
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
    state.lossAmount = String(found.lossAmount);
    state.coverageLimit = String(found.coverageLimit);
    state.deductible = String(found.deductible);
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
      '[운송·보관 손실과 보상한도 계산 결과]',
      '입력 조건: 사고 손해액 ' +
        formatKrw(res.lossAmount) +
        ' / 보상한도 ' +
        formatKrw(res.coverageLimit) +
        ' / 자기부담금 ' +
        formatKrw(res.deductible),
      '계산 결과: 예상 보상액 ' +
        formatKrw(res.coveredAmount) +
        ' (' +
        res.coverageRate.toFixed(1) +
        '%) / 미보상 손해액 ' +
        formatKrw(res.uncoveredAmount) +
        ' (' +
        res.uncoveredRate.toFixed(1) +
        '%)',
      '※ 교육용 제안식[min(한도, max(손해액 − 자기부담금, 0))] 기준이며, 실제 공제·한도 적용 순서는 가입 약관과 대조해야 합니다.',
    ].join('\n');
  }

  function buildCasesSummary() {
    const lines = ['[운송·보관 보상한도 비교함 (' + state.cases.length + '건)]'];
    state.cases.forEach(function (c, i) {
      lines.push(
        i +
          1 +
          '. ' +
          c.memo +
          ' | 손해 ' +
          formatKrw(c.lossAmount) +
          ' | 한도 ' +
          formatKrw(c.coverageLimit) +
          ' | 보상 ' +
          formatKrw(c.coveredAmount) +
          ' | 미보상 ' +
          formatKrw(c.uncoveredAmount)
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
     Sync & Event Binding
     ======================================================================== */
  function syncInputsFromState() {
    els.inputLoss.value = state.lossAmount;
    els.inputLimit.value = state.coverageLimit;
    els.inputDeductible.value = state.deductible;
    els.inputCaseMemo.value = state.caseMemo;
  }

  function renderAll() {
    updateHintsAndPresets();
    const res = validateAndCalculate();

    setFieldError(els.inputLoss, els.errLoss, res.errors.lossAmount);
    setFieldError(els.inputLimit, els.errLimit, res.errors.coverageLimit);
    setFieldError(els.inputDeductible, els.errDeductible, res.errors.deductible);

    if (res.valid) {
      renderValid(res);
    } else {
      renderInvalid(res.errors);
    }
  }

  function resetToDefaults() {
    state.lossAmount = String(DEFAULTS.lossAmount);
    state.coverageLimit = String(DEFAULTS.coverageLimit);
    state.deductible = String(DEFAULTS.deductible);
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

    bindInput(els.inputLoss, 'lossAmount');
    bindInput(els.inputLimit, 'coverageLimit');
    bindInput(els.inputDeductible, 'deductible');
    bindInput(els.inputCaseMemo, 'caseMemo');

    els.lossPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lossAmount = btn.getAttribute('data-loss-preset');
        els.inputLoss.value = state.lossAmount;
        renderAll();
      });
    });

    els.limitPresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.coverageLimit = btn.getAttribute('data-limit-preset');
        els.inputLimit.value = state.coverageLimit;
        renderAll();
      });
    });

    els.deductiblePresets.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.deductible = btn.getAttribute('data-deductible-preset');
        els.inputDeductible.value = state.deductible;
        renderAll();
      });
    });

    // Click row in limit benchmark table to apply limit
    els.limitTableBody.addEventListener('click', function (e) {
      const row = e.target.closest('[data-sim-limit]');
      if (!row) return;
      state.coverageLimit = row.getAttribute('data-sim-limit');
      els.inputLimit.value = state.coverageLimit;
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
