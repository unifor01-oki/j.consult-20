/* ==========================================================================
   P18 경영개선 손익분기점 계산기 — Pure Vanilla JavaScript
   교재 위치: 49-4. 손익분기점 개선 계산기 / 281쪽
   제안 경로: /tools/18-break-even-improvement/
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY_THEME = "p18_bep_improvement_theme_v1";
  const STORAGE_KEY_SCENARIOS = "p18_bep_improvement_scenarios_v1";
  const MINUS = "\u2212"; // Unicode minus sign (−)

  // 교재 기본값 (49-4 / 281쪽)
  const DEFAULTS = Object.freeze({
    sales: 30000000,    // 공통 월매출 3,000만원
    curMargin: 25,      // 현재 공헌이익률 25%
    curFixed: 9000000,  // 현재 월 고정비 900만원
    impMargin: 28,      // 개선 후 공헌이익률 28%
    impFixed: 8000000   // 개선 후 월 고정비 800만원
  });

  // 비교 프리셋
  const PRESETS = Object.freeze({
    textbook: {
      label: "교재 기본값",
      sales: 30000000,
      curMargin: 25,
      curFixed: 9000000,
      impMargin: 28,
      impFixed: 8000000
    },
    marginOnly: {
      label: "이익률만 +3%p",
      sales: 30000000,
      curMargin: 25,
      curFixed: 9000000,
      impMargin: 28,
      impFixed: 9000000
    },
    fixedOnly: {
      label: "고정비만 −100만",
      sales: 30000000,
      curMargin: 25,
      curFixed: 9000000,
      impMargin: 25,
      impFixed: 8000000
    },
    aggressive: {
      label: "공격적 개선",
      sales: 30000000,
      curMargin: 25,
      curFixed: 9000000,
      impMargin: 30,
      impFixed: 7500000
    }
  });

  // Application State
  const state = {
    sales: DEFAULTS.sales,
    curMargin: DEFAULTS.curMargin,
    curFixed: DEFAULTS.curFixed,
    impMargin: DEFAULTS.impMargin,
    impFixed: DEFAULTS.impFixed,
    theme: "auto",
    scenarios: []
  };

  let feedbackTimer = null;

  // DOM References
  const el = {
    themeToggle: document.getElementById("themeToggle"),
    presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
    stepBtns: Array.from(document.querySelectorAll(".step-btn")),

    salesInput: document.getElementById("salesInput"),
    salesRange: document.getElementById("salesRange"),
    salesReadout: document.getElementById("salesReadout"),

    curMarginInput: document.getElementById("curMarginInput"),
    curMarginRange: document.getElementById("curMarginRange"),
    curMarginReadout: document.getElementById("curMarginReadout"),
    curMarginWarn: document.getElementById("curMarginWarn"),

    curFixedInput: document.getElementById("curFixedInput"),
    curFixedRange: document.getElementById("curFixedRange"),
    curFixedReadout: document.getElementById("curFixedReadout"),

    impMarginInput: document.getElementById("impMarginInput"),
    impMarginRange: document.getElementById("impMarginRange"),
    impMarginReadout: document.getElementById("impMarginReadout"),
    impMarginDelta: document.getElementById("impMarginDelta"),
    impMarginWarn: document.getElementById("impMarginWarn"),

    impFixedInput: document.getElementById("impFixedInput"),
    impFixedRange: document.getElementById("impFixedRange"),
    impFixedReadout: document.getElementById("impFixedReadout"),
    impFixedDelta: document.getElementById("impFixedDelta"),

    copyBtn: document.getElementById("copyBtn"),
    saveScenarioBtn: document.getElementById("saveScenarioBtn"),
    resetBtn: document.getElementById("resetBtn"),
    actionFeedback: document.getElementById("actionFeedback"),

    statusSummaryText: document.getElementById("statusSummaryText"),
    assumptionText: document.getElementById("assumptionText"),

    curParamSummary: document.getElementById("curParamSummary"),
    curProfitBadge: document.getElementById("curProfitBadge"),
    curProfitVal: document.getElementById("curProfitVal"),
    curProfitAlt: document.getElementById("curProfitAlt"),
    curBepGapBadge: document.getElementById("curBepGapBadge"),
    curBepVal: document.getElementById("curBepVal"),
    curBepAlt: document.getElementById("curBepAlt"),
    curContribVal: document.getElementById("curContribVal"),
    curGapVal: document.getElementById("curGapVal"),
    curSafetyVal: document.getElementById("curSafetyVal"),

    impParamSummary: document.getElementById("impParamSummary"),
    impProfitBadge: document.getElementById("impProfitBadge"),
    impProfitVal: document.getElementById("impProfitVal"),
    impProfitAlt: document.getElementById("impProfitAlt"),
    impBepGapBadge: document.getElementById("impBepGapBadge"),
    impBepVal: document.getElementById("impBepVal"),
    impBepAlt: document.getElementById("impBepAlt"),
    impContribVal: document.getElementById("impContribVal"),
    impGapVal: document.getElementById("impGapVal"),
    impSafetyVal: document.getElementById("impSafetyVal"),

    deltaProfitVal: document.getElementById("deltaProfitVal"),
    deltaProfitSub: document.getElementById("deltaProfitSub"),
    deltaAnnualVal: document.getElementById("deltaAnnualVal"),
    deltaBepVal: document.getElementById("deltaBepVal"),
    deltaBepSub: document.getElementById("deltaBepSub"),
    deltaSafetyVal: document.getElementById("deltaSafetyVal"),
    deltaSafetySub: document.getElementById("deltaSafetySub"),

    decomposeSummary: document.getElementById("decomposeSummary"),
    decomposeBar: document.getElementById("decomposeBar"),
    barMarginSeg: document.getElementById("barMarginSeg"),
    barFixedSeg: document.getElementById("barFixedSeg"),
    marginEffectVal: document.getElementById("marginEffectVal"),
    marginEffectFormula: document.getElementById("marginEffectFormula"),
    fixedEffectVal: document.getElementById("fixedEffectVal"),
    fixedEffectFormula: document.getElementById("fixedEffectFormula"),

    cvpChart: document.getElementById("cvpChart"),
    chartCaption: document.getElementById("chartCaption"),
    revenueTableBody: document.getElementById("revenueTableBody"),

    saveScenarioTopBtn: document.getElementById("saveScenarioTopBtn"),
    saveFirstScenarioBtn: document.getElementById("saveFirstScenarioBtn"),
    clearScenariosBtn: document.getElementById("clearScenariosBtn"),
    scenariosEmpty: document.getElementById("scenariosEmpty"),
    scenariosTableWrap: document.getElementById("scenariosTableWrap"),
    scenariosTableBody: document.getElementById("scenariosTableBody")
  };

  /* ========================================================================
     Formatting & Parsing Helpers
     ======================================================================== */
  function clamp(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
  }

  function parseMoney(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
    const cleaned = String(raw || "").replace(/[^0-9]/g, "");
    if (!cleaned) return 0;
    const num = Number(cleaned);
    return Number.isFinite(num) ? Math.min(num, 100000000000) : 0;
  }

  function parsePercent(raw) {
    const cleaned = String(raw == null ? "" : raw).replace(/[^0-9.]/g, "");
    if (!cleaned) return 0;
    const num = parseFloat(cleaned);
    if (!Number.isFinite(num)) return 0;
    return clamp(Math.round(num * 100) / 100, 0, 100);
  }

  function formatComma(num) {
    const rounded = Math.round(num);
    const absText = Math.abs(rounded).toLocaleString("ko-KR");
    return rounded < 0 ? MINUS + absText : absText;
  }

  function formatWon(num, showPlus) {
    const rounded = Math.round(num);
    const absText = Math.abs(rounded).toLocaleString("ko-KR") + "원";
    if (rounded < 0) return MINUS + absText;
    if (rounded > 0 && showPlus) return "+" + absText;
    return absText;
  }

  function formatMan(num, showPlus, approxIfFractional) {
    const man = num / 10000;
    const roundedMan = Math.round(man);
    const isExactMan = Math.abs(man - roundedMan) < 0.005;
    const absText = Math.abs(roundedMan).toLocaleString("ko-KR") + "만원";
    const prefix = approxIfFractional && !isExactMan ? "약 " : "";

    if (roundedMan < 0) return prefix + MINUS + absText;
    if (roundedMan > 0 && showPlus) return prefix + "+" + absText;
    if (roundedMan === 0 && Math.abs(num) >= 1) {
      return (num < 0 ? MINUS : showPlus ? "+" : "") + Math.abs(Math.round(num)).toLocaleString("ko-KR") + "원";
    }
    return prefix + absText;
  }

  function formatPct(num, digits, showPlus) {
    const fixed = Math.abs(num).toFixed(digits == null ? 1 : digits);
    const rounded = Number(num.toFixed(digits == null ? 1 : digits));
    if (rounded < 0) return MINUS + fixed + "%";
    if (rounded > 0 && showPlus) return "+" + fixed + "%";
    return fixed + "%";
  }

  function formatPctPoint(num) {
    const rounded = Number(num.toFixed(1));
    const fixed = Math.abs(rounded).toFixed(1);
    if (rounded < 0) return MINUS + fixed + "%p";
    if (rounded > 0) return "+" + fixed + "%p";
    return "0.0%p";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ========================================================================
     Core Calculation Engine (Zero Intermediate Rounding)
     ======================================================================== */
  function calculateMetrics(params) {
    const sales = Math.max(0, params.sales);
    const curRate = clamp(params.curMargin, 0, 100) / 100;
    const curFixed = Math.max(0, params.curFixed);
    const impRate = clamp(params.impMargin, 0, 100) / 100;
    const impFixed = Math.max(0, params.impFixed);

    const curContrib = sales * curRate;
    const curProfit = curContrib - curFixed;
    const curBep = curRate > 0 ? curFixed / curRate : null;
    const curGap = curBep !== null ? sales - curBep : null;
    const curSafetyPct = curBep !== null && sales > 0 ? ((sales - curBep) / sales) * 100 : null;

    const impContrib = sales * impRate;
    const impProfit = impContrib - impFixed;
    const impBep = impRate > 0 ? impFixed / impRate : null;
    const impGap = impBep !== null ? sales - impBep : null;
    const impSafetyPct = impBep !== null && sales > 0 ? ((sales - impBep) / sales) * 100 : null;

    const profitDiff = impProfit - curProfit;
    const annualProfitDiff = profitDiff * 12;
    const marginEffect = sales * (impRate - curRate);
    const fixedEffect = curFixed - impFixed;

    const bepDiff = curBep !== null && impBep !== null ? impBep - curBep : null;
    const bepDiffPct = curBep !== null && curBep > 0 && bepDiff !== null ? (bepDiff / curBep) * 100 : null;
    const safetyDiffPt = curSafetyPct !== null && impSafetyPct !== null ? impSafetyPct - curSafetyPct : null;

    return {
      sales,
      curMargin: params.curMargin,
      curFixed,
      impMargin: params.impMargin,
      impFixed,
      curContrib,
      curProfit,
      curBep,
      curGap,
      curSafetyPct,
      impContrib,
      impProfit,
      impBep,
      impGap,
      impSafetyPct,
      profitDiff,
      annualProfitDiff,
      marginEffect,
      fixedEffect,
      bepDiff,
      bepDiffPct,
      safetyDiffPt
    };
  }

  function getProfitStatus(profit) {
    const r = Math.round(profit);
    if (r > 0) return { label: "흑자", cls: "is-ok" };
    if (r < 0) return { label: "적자", cls: "is-danger" };
    return { label: "손익분기", cls: "is-neutral" };
  }

  function getTransitionSummary(curProfit, impProfit) {
    const c = Math.round(curProfit);
    const i = Math.round(impProfit);
    if (c < 0 && i > 0) return "적자 → 흑자 전환";
    if (c < 0 && i === 0) return "적자 → 손익분기 도달";
    if (c < 0 && i < 0) return i > c ? "적자 폭 축소" : i < c ? "적자 폭 확대" : "적자 유지";
    if (c > 0 && i > c) return "흑자 폭 확대";
    if (c > 0 && i < 0) return "흑자 → 적자 전환";
    if (c > 0 && i < c) return "흑자 폭 축소";
    if (c === 0 && i > 0) return "손익분기 → 흑자 전환";
    if (c === 0 && i < 0) return "손익분기 → 적자 전환";
    return "손익 변화 없음";
  }

  /* ========================================================================
     Theme Handling (Auto OS + Manual Light/Dark)
     ======================================================================== */
  function loadTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === "light" || saved === "dark" || saved === "auto") {
        state.theme = saved;
      }
    } catch (_err) {
      state.theme = "auto";
    }
    applyTheme();
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.theme === "light" || state.theme === "dark") {
      root.setAttribute("data-theme", state.theme);
    } else {
      root.removeAttribute("data-theme");
    }

    const labels = {
      auto: "화면: 자동",
      light: "화면: 라이트",
      dark: "화면: 다크"
    };
    el.themeToggle.textContent = labels[state.theme];
  }

  function cycleTheme() {
    const order = ["auto", "light", "dark"];
    const nextIdx = (order.indexOf(state.theme) + 1) % order.length;
    state.theme = order[nextIdx];
    try {
      localStorage.setItem(STORAGE_KEY_THEME, state.theme);
    } catch (_err) {
      // Ignore storage quota errors
    }
    applyTheme();
  }

  /* ========================================================================
     UI Synchronization & Rendering
     ======================================================================== */
  function syncInputControls(skipFocusedId) {
    if (skipFocusedId !== "salesInput") {
      el.salesInput.value = formatComma(state.sales);
    }
    el.salesRange.value = String(clamp(state.sales, 5000000, 100000000));
    el.salesReadout.textContent = formatMan(state.sales, false, true);

    if (skipFocusedId !== "curMarginInput") {
      el.curMarginInput.value = String(state.curMargin);
    }
    el.curMarginRange.value = String(clamp(state.curMargin, 5, 60));
    el.curMarginReadout.textContent = formatPct(state.curMargin, 1, false);
    el.curMarginWarn.hidden = state.curMargin > 0;
    el.curMarginInput.classList.toggle("is-invalid", state.curMargin <= 0);

    if (skipFocusedId !== "curFixedInput") {
      el.curFixedInput.value = formatComma(state.curFixed);
    }
    el.curFixedRange.value = String(clamp(state.curFixed, 1000000, 30000000));
    el.curFixedReadout.textContent = formatMan(state.curFixed, false, true);

    if (skipFocusedId !== "impMarginInput") {
      el.impMarginInput.value = String(state.impMargin);
    }
    el.impMarginRange.value = String(clamp(state.impMargin, 5, 60));
    el.impMarginReadout.textContent = formatPct(state.impMargin, 1, false);
    el.impMarginWarn.hidden = state.impMargin > 0;
    el.impMarginInput.classList.toggle("is-invalid", state.impMargin <= 0);

    const mDiff = state.impMargin - state.curMargin;
    el.impMarginDelta.textContent = "(" + formatPctPoint(mDiff) + ")";
    el.impMarginDelta.className = "field-delta " + (mDiff > 0 ? "is-good" : mDiff < 0 ? "is-bad" : "is-flat");

    if (skipFocusedId !== "impFixedInput") {
      el.impFixedInput.value = formatComma(state.impFixed);
    }
    el.impFixedRange.value = String(clamp(state.impFixed, 1000000, 30000000));
    el.impFixedReadout.textContent = formatMan(state.impFixed, false, true);

    const fDiff = state.impFixed - state.curFixed;
    el.impFixedDelta.textContent = "(" + (fDiff === 0 ? "변동 없음" : formatMan(fDiff, true, true)) + ")";
    el.impFixedDelta.className = "field-delta " + (fDiff < 0 ? "is-good" : fDiff > 0 ? "is-bad" : "is-flat");

    updateActivePreset();
  }

  function updateActivePreset() {
    el.presetBtns.forEach(function (btn) {
      const p = PRESETS[btn.dataset.preset];
      const matches =
        p &&
        p.sales === state.sales &&
        p.curMargin === state.curMargin &&
        p.curFixed === state.curFixed &&
        p.impMargin === state.impMargin &&
        p.impFixed === state.impFixed;
      btn.classList.toggle("is-active", Boolean(matches));
      btn.setAttribute("aria-pressed", matches ? "true" : "false");
    });
  }

  function renderComparison(m) {
    const transitionText = getTransitionSummary(m.curProfit, m.impProfit);
    el.statusSummaryText.textContent = transitionText;

    el.assumptionText.textContent =
      "현재와 개선 후 모두 공통 월매출 " +
      formatWon(m.sales, false) +
      "(" +
      formatMan(m.sales, false, true) +
      ") 기준으로 비교합니다.";

    // Current Column
    el.curParamSummary.textContent =
      formatPct(m.curMargin, 1, false) + " · " + formatMan(m.curFixed, false, true);

    const curStatus = getProfitStatus(m.curProfit);
    el.curProfitBadge.textContent = curStatus.label;
    el.curProfitBadge.className = "kpi-state-text " + curStatus.cls;
    el.curProfitVal.textContent = formatWon(m.curProfit, true);
    el.curProfitVal.className = "kpi-value num " + curStatus.cls;
    el.curProfitAlt.textContent = formatMan(m.curProfit, true, true);

    if (m.curBep === null) {
      el.curBepGapBadge.textContent = "이익률 0%";
      el.curBepGapBadge.className = "kpi-state-text is-warn";
      el.curBepVal.textContent = "계산 불가";
      el.curBepVal.className = "kpi-value kpi-value--sub is-warn num";
      el.curBepAlt.textContent = "공헌이익률 0% 초과 필요";
      el.curGapVal.textContent = "—";
      el.curGapVal.className = "substat-val num";
      el.curSafetyVal.textContent = "—";
      el.curSafetyVal.className = "substat-val num";
    } else {
      const curGapStatus = m.curGap > 0.5 ? { label: "손익분기 초과", cls: "is-ok" } : m.curGap < -0.5 ? { label: "매출 부족", cls: "is-danger" } : { label: "손익분기 일치", cls: "is-neutral" };
      el.curBepGapBadge.textContent = curGapStatus.label;
      el.curBepGapBadge.className = "kpi-state-text " + curGapStatus.cls;
      el.curBepVal.textContent = formatWon(m.curBep, false);
      el.curBepVal.className = "kpi-value kpi-value--sub num";
      el.curBepAlt.textContent = formatMan(m.curBep, false, true);
      el.curGapVal.textContent = formatWon(m.curGap, true);
      el.curGapVal.className = "substat-val num " + curGapStatus.cls;
      el.curSafetyVal.textContent = m.curSafetyPct === null ? "—" : formatPct(m.curSafetyPct, 1, true);
      el.curSafetyVal.className = "substat-val num " + curGapStatus.cls;
    }
    el.curContribVal.textContent = formatWon(m.curContrib, false);

    // Improved Column
    el.impParamSummary.textContent =
      formatPct(m.impMargin, 1, false) + " · " + formatMan(m.impFixed, false, true);

    const impStatus = getProfitStatus(m.impProfit);
    el.impProfitBadge.textContent = impStatus.label;
    el.impProfitBadge.className = "kpi-state-text " + impStatus.cls;
    el.impProfitVal.textContent = formatWon(m.impProfit, true);
    el.impProfitVal.className = "kpi-value num " + impStatus.cls;
    el.impProfitAlt.textContent = formatMan(m.impProfit, true, true);

    if (m.impBep === null) {
      el.impBepGapBadge.textContent = "이익률 0%";
      el.impBepGapBadge.className = "kpi-state-text is-warn";
      el.impBepVal.textContent = "계산 불가";
      el.impBepVal.className = "kpi-value kpi-value--sub is-warn num";
      el.impBepAlt.textContent = "공헌이익률 0% 초과 필요";
      el.impGapVal.textContent = "—";
      el.impGapVal.className = "substat-val num";
      el.impSafetyVal.textContent = "—";
      el.impSafetyVal.className = "substat-val num";
    } else {
      const impGapStatus = m.impGap > 0.5 ? { label: "손익분기 초과", cls: "is-ok" } : m.impGap < -0.5 ? { label: "매출 부족", cls: "is-danger" } : { label: "손익분기 일치", cls: "is-neutral" };
      el.impBepGapBadge.textContent = impGapStatus.label;
      el.impBepGapBadge.className = "kpi-state-text " + impGapStatus.cls;
      el.impBepVal.textContent = formatWon(m.impBep, false);
      el.impBepVal.className = "kpi-value kpi-value--sub num";
      el.impBepAlt.textContent = formatMan(m.impBep, false, true);
      el.impGapVal.textContent = formatWon(m.impGap, true);
      el.impGapVal.className = "substat-val num " + impGapStatus.cls;
      el.impSafetyVal.textContent = m.impSafetyPct === null ? "—" : formatPct(m.impSafetyPct, 1, true);
      el.impSafetyVal.className = "substat-val num " + impGapStatus.cls;
    }
    el.impContribVal.textContent = formatWon(m.impContrib, false);

    // 4-Metric Delta Strip
    const pdRounded = Math.round(m.profitDiff);
    const pdCls = pdRounded > 0 ? "is-ok" : pdRounded < 0 ? "is-danger" : "";
    el.deltaProfitVal.textContent = formatWon(m.profitDiff, true);
    el.deltaProfitVal.className = "delta-value num " + pdCls;
    el.deltaProfitSub.textContent = formatMan(m.profitDiff, true, true) + " · " + transitionText;

    el.deltaAnnualVal.textContent = formatWon(m.annualProfitDiff, true);
    el.deltaAnnualVal.className = "delta-value num " + pdCls;

    if (m.bepDiff === null) {
      el.deltaBepVal.textContent = "계산 불가";
      el.deltaBepVal.className = "delta-value num";
      el.deltaBepSub.textContent = "공헌이익률 확인 필요";
    } else {
      const bdRounded = Math.round(m.bepDiff);
      // BEP reduction (negative diff) is good
      const bdCls = bdRounded < 0 ? "is-ok" : bdRounded > 0 ? "is-danger" : "";
      el.deltaBepVal.textContent = formatWon(m.bepDiff, true);
      el.deltaBepVal.className = "delta-value num " + bdCls;
      if (m.bepDiffPct !== null) {
        const dirWord = bdRounded < 0 ? " 하향" : bdRounded > 0 ? " 상향" : " 변동 없음";
        el.deltaBepSub.textContent = formatPct(m.bepDiffPct, 1, true) + dirWord;
      } else {
        el.deltaBepSub.textContent = bdRounded < 0 ? "손익분기 하향" : bdRounded > 0 ? "손익분기 상향" : "변동 없음";
      }
    }

    if (m.safetyDiffPt === null) {
      el.deltaSafetyVal.textContent = "—";
      el.deltaSafetyVal.className = "delta-value num";
      el.deltaSafetySub.textContent = "월매출·이익률 확인 필요";
    } else {
      const sdCls = m.safetyDiffPt > 0.05 ? "is-ok" : m.safetyDiffPt < -0.05 ? "is-danger" : "";
      el.deltaSafetyVal.textContent = formatPctPoint(m.safetyDiffPt);
      el.deltaSafetyVal.className = "delta-value num " + sdCls;
      el.deltaSafetySub.textContent =
        formatPct(m.curSafetyPct, 1, true) + " → " + formatPct(m.impSafetyPct, 1, true);
    }

    // Factor Decomposition
    renderDecomposition(m);
  }

  function renderDecomposition(m) {
    const marginEff = m.marginEffect;
    const fixedEff = m.fixedEffect;
    const totalDiff = m.profitDiff;
    const absSum = Math.abs(marginEff) + Math.abs(fixedEff);

    el.decomposeSummary.textContent =
      "총 변화 " +
      formatWon(totalDiff, true) +
      " = 이익률 " +
      formatWon(marginEff, true) +
      " + 고정비 " +
      formatWon(fixedEff, true);

    // Stacked bar proportions (using absolute magnitude share, coloring negative factors red)
    let marginShare = 50;
    let fixedShare = 50;
    if (absSum > 0) {
      marginShare = (Math.abs(marginEff) / absSum) * 100;
      fixedShare = 100 - marginShare;
    } else {
      marginShare = 0;
      fixedShare = 0;
    }

    el.barMarginSeg.style.flexBasis = marginShare.toFixed(1) + "%";
    el.barFixedSeg.style.flexBasis = fixedShare.toFixed(1) + "%";
    el.barMarginSeg.className =
      "stack-seg " + (marginEff < 0 ? "stack-seg--negative" : "stack-seg--margin");
    el.barFixedSeg.className =
      "stack-seg " + (fixedEff < 0 ? "stack-seg--negative" : "stack-seg--fixed");

    const mCls = Math.round(marginEff) > 0 ? "is-ok" : Math.round(marginEff) < 0 ? "is-danger" : "";
    const fCls = Math.round(fixedEff) > 0 ? "is-ok" : Math.round(fixedEff) < 0 ? "is-danger" : "";

    el.marginEffectVal.textContent = formatWon(marginEff, true);
    el.marginEffectVal.className = "decompose-val num " + mCls;

    el.fixedEffectVal.textContent = formatWon(fixedEff, true);
    el.fixedEffectVal.className = "decompose-val num " + fCls;

    const marginDeltaPt = m.impMargin - m.curMargin;
    const shareLabelM = absSum > 0 ? " · 변화 비중 " + marginShare.toFixed(1) + "%" : " · 변동 없음";
    const shareLabelF = absSum > 0 ? " · 변화 비중 " + fixedShare.toFixed(1) + "%" : " · 변동 없음";

    el.marginEffectFormula.textContent =
      formatMan(m.sales, false, true) +
      " × (" +
      formatPctPoint(marginDeltaPt) +
      ")" +
      shareLabelM;

    el.fixedEffectFormula.textContent =
      formatMan(m.curFixed, false, true) +
      " − " +
      formatMan(m.impFixed, false, true) +
      shareLabelF;
  }

  /* ========================================================================
     Inline SVG CVP Chart (Before vs After Operating Profit Lines)
     ======================================================================== */
  function renderCvpChart(m) {
    const svg = el.cvpChart;
    const W = 640;
    const H = 310;
    const pad = { top: 26, right: 26, bottom: 44, left: 72 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    // Determine sensible X-axis max (sales)
    const candidates = [m.sales * 1.45, 50000000];
    if (m.curBep !== null && m.curBep < 200000000) candidates.push(m.curBep * 1.25);
    if (m.impBep !== null && m.impBep < 200000000) candidates.push(m.impBep * 1.25);
    const rawMaxX = Math.max.apply(null, candidates);
    const stepX = rawMaxX <= 60000000 ? 10000000 : rawMaxX <= 150000000 ? 20000000 : 50000000;
    const maxX = Math.max(stepX * 2, Math.ceil(rawMaxX / stepX) * stepX);

    const curRate = m.curMargin / 100;
    const impRate = m.impMargin / 100;

    const yValues = [
      -m.curFixed,
      -m.impFixed,
      maxX * curRate - m.curFixed,
      maxX * impRate - m.impFixed,
      m.curProfit,
      m.impProfit,
      0
    ];
    let minY = Math.min.apply(null, yValues);
    let maxY = Math.max.apply(null, yValues);
    const spanY = Math.max(2000000, maxY - minY);
    minY = minY - spanY * 0.14;
    maxY = maxY + spanY * 0.16;

    function xPos(salesVal) {
      return pad.left + (clamp(salesVal, 0, maxX) / maxX) * plotW;
    }

    function yPos(profitVal) {
      return pad.top + ((maxY - profitVal) / (maxY - minY)) * plotH;
    }

    const parts = [];

    // Horizontal grid lines (4 ticks + zero line)
    const yTickCount = 4;
    for (let i = 0; i <= yTickCount; i++) {
      const val = minY + ((maxY - minY) / yTickCount) * i;
      const y = yPos(val);
      parts.push(
        '<line x1="' + pad.left + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1" />'
      );
      parts.push(
        '<text x="' + (pad.left - 10) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--ink-muted)" style="font-variant-numeric:tabular-nums;">' +
          escapeHtml(formatMan(val, false, false)) +
        "</text>"
      );
    }

    // Vertical X ticks
    const xTicks = 5;
    for (let i = 0; i <= xTicks; i++) {
      const val = (maxX / xTicks) * i;
      const x = xPos(val);
      parts.push(
        '<line x1="' + x.toFixed(1) + '" y1="' + pad.top + '" x2="' + x.toFixed(1) + '" y2="' + (H - pad.bottom) + '" stroke="var(--chart-grid)" stroke-width="1" stroke-opacity="0.55" />'
      );
      parts.push(
        '<text x="' + x.toFixed(1) + '" y="' + (H - pad.bottom + 18) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)" style="font-variant-numeric:tabular-nums;">' +
          escapeHtml(i === 0 ? "0" : formatMan(val, false, false)) +
        "</text>"
      );
    }

    // Zero profit axis line (Break-Even Horizontal Line)
    const zeroY = yPos(0);
    parts.push(
      '<line x1="' + pad.left + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + zeroY.toFixed(1) + '" stroke="var(--chart-zero)" stroke-width="1.5" />'
    );
    parts.push(
      '<text x="' + (W - pad.right) + '" y="' + (zeroY - 6).toFixed(1) + '" text-anchor="end" font-size="10.5" font-weight="600" fill="var(--ink-muted)">손익분기선 (0원)</text>'
    );

    // Common monthly sales vertical guide line
    const salesX = xPos(m.sales);
    parts.push(
      '<line x1="' + salesX.toFixed(1) + '" y1="' + pad.top + '" x2="' + salesX.toFixed(1) + '" y2="' + (H - pad.bottom) + '" stroke="var(--status-warn)" stroke-width="1.5" stroke-dasharray="4 4" />'
    );
    parts.push(
      '<text x="' + Math.min(W - pad.right - 4, Math.max(pad.left + 44, salesX)).toFixed(1) + '" y="' + (pad.top - 8) + '" text-anchor="middle" font-size="11" font-weight="700" fill="var(--status-warn)">공통 매출 ' + escapeHtml(formatMan(m.sales, false, true)) + "</text>"
    );

    // Profit lines: Before (dashed) and After (solid)
    const curY0 = yPos(-m.curFixed);
    const curY1 = yPos(maxX * curRate - m.curFixed);
    const impY0 = yPos(-m.impFixed);
    const impY1 = yPos(maxX * impRate - m.impFixed);

    parts.push(
      '<line x1="' + pad.left + '" y1="' + curY0.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + curY1.toFixed(1) + '" stroke="var(--series-before)" stroke-width="2.2" stroke-dasharray="6 4" />'
    );
    parts.push(
      '<line x1="' + pad.left + '" y1="' + impY0.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + impY1.toFixed(1) + '" stroke="var(--series-after)" stroke-width="2.8" />'
    );

    // BEP Intercept Markers on Zero Line
    if (m.curBep !== null && m.curBep <= maxX) {
      const bx = xPos(m.curBep);
      parts.push(
        '<circle cx="' + bx.toFixed(1) + '" cy="' + zeroY.toFixed(1) + '" r="4.5" fill="var(--bg-card)" stroke="var(--series-before)" stroke-width="2.2" />'
      );
      parts.push(
        '<text x="' + bx.toFixed(1) + '" y="' + (zeroY + 18).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--ink-muted)">현재 BEP ' + escapeHtml(formatMan(m.curBep, false, true)) + "</text>"
      );
    }

    if (m.impBep !== null && m.impBep <= maxX) {
      const ix = xPos(m.impBep);
      const offsetY =
        m.curBep !== null && Math.abs(xPos(m.curBep) - ix) < 92 ? -10 : 18;
      parts.push(
        '<circle cx="' + ix.toFixed(1) + '" cy="' + zeroY.toFixed(1) + '" r="5" fill="var(--bg-card)" stroke="var(--series-after)" stroke-width="2.5" />'
      );
      parts.push(
        '<text x="' + ix.toFixed(1) + '" y="' + (zeroY + offsetY).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--series-after)">개선 BEP ' + escapeHtml(formatMan(m.impBep, false, true)) + "</text>"
      );
    }

    // Points at Common Monthly Sales
    const curSalesY = yPos(m.curProfit);
    const impSalesY = yPos(m.impProfit);

    parts.push(
      '<circle cx="' + salesX.toFixed(1) + '" cy="' + curSalesY.toFixed(1) + '" r="5" fill="var(--series-before)" stroke="var(--bg-card)" stroke-width="2" />'
    );
    parts.push(
      '<circle cx="' + salesX.toFixed(1) + '" cy="' + impSalesY.toFixed(1) + '" r="5.5" fill="var(--series-after)" stroke="var(--bg-card)" stroke-width="2" />'
    );

    // Axis title
    parts.push(
      '<text x="' + (pad.left + plotW / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink-muted)">공통 월매출</text>'
    );

    svg.innerHTML = parts.join("");

    // Accessible Caption
    if (m.curBep !== null && m.impBep !== null) {
      const bepDir =
        Math.round(m.impBep) < Math.round(m.curBep)
          ? "낮아집니다"
          : Math.round(m.impBep) > Math.round(m.curBep)
          ? "높아집니다"
          : "동일합니다";
      el.chartCaption.textContent =
        "공통 월매출 " +
        formatMan(m.sales, false, true) +
        " 기준 월 영업손익이 " +
        formatMan(m.curProfit, true, true) +
        "에서 " +
        formatMan(m.impProfit, true, true) +
        "로 변하며, 손익분기점 매출은 " +
        formatMan(m.curBep, false, true) +
        "에서 " +
        formatMan(m.impBep, false, true) +
        "로 " +
        bepDir +
        ".";
    } else {
      el.chartCaption.textContent =
        "공통 월매출 " +
        formatMan(m.sales, false, true) +
        " 기준 월 영업손익은 현재 " +
        formatMan(m.curProfit, true, true) +
        ", 개선 후 " +
        formatMan(m.impProfit, true, true) +
        "입니다.";
    }
  }

  /* ========================================================================
     Revenue Ladder Table (Click row to apply common monthly sales)
     ======================================================================== */
  function buildRevenueLadder(m) {
    const base = m.sales;
    const step = base >= 50000000 ? 10000000 : 5000000;
    const rawLevels = [
      Math.max(5000000, base - step * 2),
      Math.max(5000000, base - step),
      base,
      base + step,
      base + step * 2
    ];

    if (m.curBep !== null && m.curBep > 0 && m.curBep <= 200000000) {
      rawLevels.push(Math.round(m.curBep));
    }
    if (m.impBep !== null && m.impBep > 0 && m.impBep <= 200000000) {
      rawLevels.push(Math.round(m.impBep));
    }

    // Deduplicate levels within 100 won
    const unique = [];
    rawLevels
      .filter(function (v) {
        return Number.isFinite(v) && v >= 0;
      })
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (v) {
        if (!unique.some(function (u) { return Math.abs(u - v) < 100; })) {
          unique.push(v);
        }
      });

    return unique.slice(0, 7);
  }

  function renderRevenueTable(m) {
    const levels = buildRevenueLadder(m);
    const curRate = m.curMargin / 100;
    const impRate = m.impMargin / 100;

    const rowsHtml = levels.map(function (rev) {
      const curP = rev * curRate - m.curFixed;
      const impP = rev * impRate - m.impFixed;
      const diff = impP - curP;

      const isCurrent = Math.abs(rev - m.sales) < 100;
      const isCurBep = m.curBep !== null && Math.abs(rev - m.curBep) < 100;
      const isImpBep = m.impBep !== null && Math.abs(rev - m.impBep) < 100;

      const tags = [];
      if (isCurrent) tags.push("현재 기준");
      if (isImpBep) tags.push("개선 손익분기");
      if (isCurBep) tags.push("현재 손익분기");

      const curCls = Math.round(curP) > 0 ? "val-ok" : Math.round(curP) < 0 ? "val-danger" : "val-muted";
      const impCls = Math.round(impP) > 0 ? "val-ok" : Math.round(impP) < 0 ? "val-danger" : "val-muted";
      const diffCls = Math.round(diff) > 0 ? "val-ok" : Math.round(diff) < 0 ? "val-danger" : "val-muted";

      return (
        '<tr class="' + (isCurrent ? "is-current-row" : "") + '" data-sales="' + Math.round(rev) + '" tabindex="0">' +
          '<td class="num">' +
            escapeHtml(formatWon(rev, false)) +
            (tags.length ? '<span class="row-note">' + escapeHtml(tags.join(" · ")) + "</span>" : "") +
          "</td>" +
          '<td class="num ' + curCls + '">' + escapeHtml(formatWon(curP, true)) + "</td>" +
          '<td class="num ' + impCls + '">' + escapeHtml(formatWon(impP, true)) + "</td>" +
          '<td class="num ' + diffCls + '">' + escapeHtml(formatWon(diff, true)) + "</td>" +
        "</tr>"
      );
    });

    el.revenueTableBody.innerHTML = rowsHtml.join("");
  }

  /* ========================================================================
     Saved Scenarios Comparison Ledger (localStorage)
     ======================================================================== */
  function loadScenarios() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SCENARIOS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.scenarios = parsed.slice(0, 12);
        }
      }
    } catch (_err) {
      state.scenarios = [];
    }
  }

  function persistScenarios() {
    try {
      localStorage.setItem(STORAGE_KEY_SCENARIOS, JSON.stringify(state.scenarios));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function saveCurrentScenario() {
    const m = calculateMetrics(state);
    const id = String(Date.now()) + "_" + Math.floor(Math.random() * 1000);
    const name = "안 " + (state.scenarios.length + 1);
    const entry = {
      id: id,
      name: name,
      sales: m.sales,
      curMargin: m.curMargin,
      curFixed: m.curFixed,
      impMargin: m.impMargin,
      impFixed: m.impFixed,
      impProfit: Math.round(m.impProfit),
      impBep: m.impBep === null ? null : Math.round(m.impBep),
      profitDiff: Math.round(m.profitDiff)
    };
    state.scenarios.unshift(entry);
    if (state.scenarios.length > 12) {
      state.scenarios = state.scenarios.slice(0, 12);
    }
    persistScenarios();
    renderScenarios();
    showFeedback("비교함에 현재 조건을 저장했습니다.");
  }

  function renderScenarios() {
    const list = state.scenarios;
    const hasItems = list.length > 0;
    el.scenariosEmpty.hidden = hasItems;
    el.scenariosTableWrap.hidden = !hasItems;
    el.clearScenariosBtn.hidden = !hasItems;

    if (!hasItems) {
      el.scenariosTableBody.innerHTML = "";
      return;
    }

    el.scenariosTableBody.innerHTML = list
      .map(function (item) {
        const profitCls = item.impProfit > 0 ? "val-ok" : item.impProfit < 0 ? "val-danger" : "val-muted";
        const diffCls = item.profitDiff > 0 ? "val-ok" : item.profitDiff < 0 ? "val-danger" : "val-muted";
        const bepText = item.impBep === null ? "계산 불가" : formatWon(item.impBep, false);

        return (
          "<tr>" +
            "<td>" + escapeHtml(item.name) + "</td>" +
            '<td class="num">' + escapeHtml(formatMan(item.sales, false, true)) + "</td>" +
            '<td class="num">' + escapeHtml(formatPct(item.curMargin, 1, false) + " → " + formatPct(item.impMargin, 1, false)) + "</td>" +
            '<td class="num">' + escapeHtml(formatMan(item.curFixed, false, true) + " → " + formatMan(item.impFixed, false, true)) + "</td>" +
            '<td class="num ' + profitCls + '">' + escapeHtml(formatWon(item.impProfit, true)) + "</td>" +
            '<td class="num">' + escapeHtml(bepText) + "</td>" +
            '<td class="num ' + diffCls + '">' + escapeHtml(formatWon(item.profitDiff, true)) + "</td>" +
            "<td>" +
              '<button type="button" class="row-action-btn" data-action="load" data-id="' + escapeHtml(item.id) + '">불러오기</button>' +
              '<button type="button" class="row-action-btn row-action-btn--delete" data-action="delete" data-id="' + escapeHtml(item.id) + '">삭제</button>' +
            "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  /* ========================================================================
     Copy & Feedback
     ======================================================================== */
  function showFeedback(message) {
    el.actionFeedback.textContent = message;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () {
      el.actionFeedback.textContent = "";
    }, 2600);
  }

  function buildCopyText(m) {
    const curBepText = m.curBep === null ? "계산 불가" : formatWon(m.curBep, false);
    const impBepText = m.impBep === null ? "계산 불가" : formatWon(m.impBep, false);
    const bepDiffText = m.bepDiff === null ? "계산 불가" : formatWon(m.bepDiff, true);

    return [
      "[경영개선 손익분기점 계산기 (49-4 / 281쪽)]",
      "공통 월매출(전후 동일): " + formatWon(m.sales, false) + " (" + formatMan(m.sales, false, true) + ")",
      "",
      "1. 현재 구조",
      "- 공헌이익률: " + formatPct(m.curMargin, 1, false) + " / 월 고정비: " + formatWon(m.curFixed, false),
      "- 월 영업손익: " + formatWon(m.curProfit, true) + " (" + formatMan(m.curProfit, true, true) + ")",
      "- 손익분기점 매출: " + curBepText,
      "",
      "2. 개선 후 구조",
      "- 공헌이익률: " + formatPct(m.impMargin, 1, false) + " / 월 고정비: " + formatWon(m.impFixed, false),
      "- 월 영업손익: " + formatWon(m.impProfit, true) + " (" + formatMan(m.impProfit, true, true) + ")",
      "- 손익분기점 매출: " + impBepText,
      "",
      "3. 개선 효과",
      "- 월 영업손익 개선: " + formatWon(m.profitDiff, true) + " (연간 " + formatWon(m.annualProfitDiff, true) + ")",
      "  · 이익률 개선 효과: " + formatWon(m.marginEffect, true),
      "  · 고정비 절감 효과: " + formatWon(m.fixedEffect, true),
      "- 손익분기점 매출 변동: " + bepDiffText
    ].join("\n");
  }

  function copyResults() {
    const m = calculateMetrics(state);
    const text = buildCopyText(m);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showFeedback("복사되었습니다");
        })
        .catch(function () {
          fallbackCopy(text);
        });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showFeedback("복사되었습니다");
    } catch (_err) {
      showFeedback("복사에 실패했습니다. 직접 선택해 복사해 주세요.");
    }
    document.body.removeChild(ta);
  }

  /* ========================================================================
     Master Render & Event Wiring
     ======================================================================== */
  function renderAll(skipFocusedId) {
    syncInputControls(skipFocusedId);
    const metrics = calculateMetrics(state);
    renderComparison(metrics);
    renderCvpChart(metrics);
    renderRevenueTable(metrics);
  }

  function applyValues(values) {
    state.sales = parseMoney(values.sales);
    state.curMargin = parsePercent(values.curMargin);
    state.curFixed = parseMoney(values.curFixed);
    state.impMargin = parsePercent(values.impMargin);
    state.impFixed = parseMoney(values.impFixed);
    renderAll();
  }

  function bindMoneyField(inputEl, rangeEl, stateKey) {
    inputEl.addEventListener("input", function () {
      state[stateKey] = parseMoney(inputEl.value);
      renderAll(inputEl.id);
    });

    inputEl.addEventListener("blur", function () {
      state[stateKey] = parseMoney(inputEl.value);
      renderAll();
    });

    rangeEl.addEventListener("input", function () {
      state[stateKey] = Number(rangeEl.value);
      renderAll();
    });
  }

  function bindPercentField(inputEl, rangeEl, stateKey) {
    inputEl.addEventListener("input", function () {
      state[stateKey] = parsePercent(inputEl.value);
      renderAll(inputEl.id);
    });

    inputEl.addEventListener("blur", function () {
      state[stateKey] = parsePercent(inputEl.value);
      renderAll();
    });

    rangeEl.addEventListener("input", function () {
      state[stateKey] = Number(rangeEl.value);
      renderAll();
    });
  }

  function bindEvents() {
    el.themeToggle.addEventListener("click", cycleTheme);

    bindMoneyField(el.salesInput, el.salesRange, "sales");
    bindPercentField(el.curMarginInput, el.curMarginRange, "curMargin");
    bindMoneyField(el.curFixedInput, el.curFixedRange, "curFixed");
    bindPercentField(el.impMarginInput, el.impMarginRange, "impMargin");
    bindMoneyField(el.impFixedInput, el.impFixedRange, "impFixed");

    // Step buttons (+/-)
    el.stepBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.dataset.target;
        const step = Number(btn.dataset.step);
        if (!target || !Number.isFinite(step)) return;

        if (target === "curMargin" || target === "impMargin") {
          state[target] = clamp(Math.round((state[target] + step) * 10) / 10, 0, 100);
        } else {
          state[target] = Math.max(0, state[target] + step);
        }
        renderAll();
      });
    });

    // Preset buttons
    el.presetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const preset = PRESETS[btn.dataset.preset];
        if (!preset) return;
        applyValues(preset);
        showFeedback("'" + preset.label + "' 조건을 불러왔습니다.");
      });
    });

    // Primary actions
    el.copyBtn.addEventListener("click", copyResults);
    el.saveScenarioBtn.addEventListener("click", saveCurrentScenario);
    el.saveScenarioTopBtn.addEventListener("click", saveCurrentScenario);
    el.saveFirstScenarioBtn.addEventListener("click", saveCurrentScenario);

    el.resetBtn.addEventListener("click", function () {
      applyValues(DEFAULTS);
      showFeedback("교재 기본값으로 초기화했습니다.");
    });

    // Revenue ladder row click / Enter key
    el.revenueTableBody.addEventListener("click", function (evt) {
      const row = evt.target.closest("tr[data-sales]");
      if (!row) return;
      const nextSales = Number(row.dataset.sales);
      if (!Number.isFinite(nextSales)) return;
      state.sales = nextSales;
      renderAll();
      showFeedback("공통 월매출을 " + formatWon(nextSales, false) + "으로 적용했습니다.");
    });

    el.revenueTableBody.addEventListener("keydown", function (evt) {
      if (evt.key !== "Enter" && evt.key !== " ") return;
      const row = evt.target.closest("tr[data-sales]");
      if (!row) return;
      evt.preventDefault();
      const nextSales = Number(row.dataset.sales);
      if (!Number.isFinite(nextSales)) return;
      state.sales = nextSales;
      renderAll();
      showFeedback("공통 월매출을 " + formatWon(nextSales, false) + "으로 적용했습니다.");
    });

    // Scenarios table actions (load / delete)
    el.scenariosTableBody.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === "load") {
        const found = state.scenarios.find(function (s) {
          return s.id === id;
        });
        if (found) {
          applyValues(found);
          showFeedback("저장된 '" + found.name + "' 조건을 불러왔습니다.");
        }
      } else if (action === "delete") {
        state.scenarios = state.scenarios.filter(function (s) {
          return s.id !== id;
        });
        persistScenarios();
        renderScenarios();
      }
    });

    el.clearScenariosBtn.addEventListener("click", function () {
      state.scenarios = [];
      persistScenarios();
      renderScenarios();
      showFeedback("저장된 시나리오를 모두 비웠습니다.");
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */
  function init() {
    loadTheme();
    loadScenarios();
    bindEvents();
    renderAll();
    renderScenarios();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
