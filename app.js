/* ==========================================================================
   P20 창업 손익 시뮬레이션 — Pure Vanilla JavaScript
   교재 위치: 53-5. 창업 수익성 계산기 / 302쪽
   제안 경로: /tools/20-startup-profit-scenarios/
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY_THEME = "p20_startup_profit_theme_v1";
  const STORAGE_KEY_PLANS = "p20_startup_profit_plans_v1";
  const MINUS = "\u2212"; // Unicode minus sign (−)

  // 교재 기본값 (53-5 / 302쪽)
  const DEFAULTS = Object.freeze({
    baseSales: 250000000,  // 기준 월매출 250,000,000원
    fixedCost: 7000000,    // 월 고정비 7,000,000원
    investment: 200000000, // 총 투입자금 200,000,000원
    margin: 3,             // 공헌이익률 3%
    spread: 40             // 보수 −40% (×0.6) / 낙관 +40% (×1.4)
  });

  // 실무 비교 프리셋
  const PRESETS = Object.freeze({
    textbook: {
      label: "교재 기본값 (2.5억·3%)",
      baseSales: 250000000,
      fixedCost: 7000000,
      investment: 200000000,
      margin: 3,
      spread: 40
    },
    compactGold: {
      label: "소형 금거래소 (1.5억·3.5%)",
      baseSales: 150000000,
      fixedCost: 4500000,
      investment: 100000000,
      margin: 3.5,
      spread: 40
    },
    hybridStore: {
      label: "복합매장형 (1억·12%)",
      baseSales: 100000000,
      fixedCost: 8000000,
      investment: 150000000,
      margin: 12,
      spread: 40
    },
    improved: {
      label: "개선안 (3억·3.5%)",
      baseSales: 300000000,
      fixedCost: 6500000,
      investment: 200000000,
      margin: 3.5,
      spread: 40
    }
  });

  // State
  const state = {
    baseSales: DEFAULTS.baseSales,
    fixedCost: DEFAULTS.fixedCost,
    investment: DEFAULTS.investment,
    margin: DEFAULTS.margin,
    spread: DEFAULTS.spread,
    theme: "auto",
    plans: []
  };

  let feedbackTimer = null;

  // DOM References
  const el = {
    themeToggle: document.getElementById("themeToggle"),
    presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
    stepBtns: Array.from(document.querySelectorAll(".step-btn")),

    baseSalesInput: document.getElementById("baseSalesInput"),
    baseSalesRange: document.getElementById("baseSalesRange"),
    baseSalesReadout: document.getElementById("baseSalesReadout"),

    fixedCostInput: document.getElementById("fixedCostInput"),
    fixedCostRange: document.getElementById("fixedCostRange"),
    fixedCostReadout: document.getElementById("fixedCostReadout"),

    investmentInput: document.getElementById("investmentInput"),
    investmentRange: document.getElementById("investmentRange"),
    investmentReadout: document.getElementById("investmentReadout"),

    marginInput: document.getElementById("marginInput"),
    marginRange: document.getElementById("marginRange"),
    marginReadout: document.getElementById("marginReadout"),
    marginWarn: document.getElementById("marginWarn"),

    spreadRange: document.getElementById("spreadRange"),
    spreadReadout: document.getElementById("spreadReadout"),

    copyBtn: document.getElementById("copyBtn"),
    savePlanBtn: document.getElementById("savePlanBtn"),
    resetBtn: document.getElementById("resetBtn"),
    actionFeedback: document.getElementById("actionFeedback"),

    bepHeaderNote: document.getElementById("bepHeaderNote"),
    kpiBepVal: document.getElementById("kpiBepVal"),
    kpiBepSub: document.getElementById("kpiBepSub"),
    kpiBaseProfitVal: document.getElementById("kpiBaseProfitVal"),
    kpiBaseProfitSub: document.getElementById("kpiBaseProfitSub"),
    kpiBasePaybackVal: document.getElementById("kpiBasePaybackVal"),
    kpiBasePaybackSub: document.getElementById("kpiBasePaybackSub"),
    kpiTarget36Val: document.getElementById("kpiTarget36Val"),
    kpiTarget36Sub: document.getElementById("kpiTarget36Sub"),

    scenarioGrid: document.getElementById("scenarioGrid"),
    insightBox: document.getElementById("insightBox"),

    legendConsLabel: document.getElementById("legendConsLabel"),
    legendOptLabel: document.getElementById("legendOptLabel"),
    paybackChart: document.getElementById("paybackChart"),
    chartCaption: document.getElementById("chartCaption"),

    reverseTableBody: document.getElementById("reverseTableBody"),
    sensitivityMatrix: document.getElementById("sensitivityMatrix"),

    savePlanTopBtn: document.getElementById("savePlanTopBtn"),
    saveFirstPlanBtn: document.getElementById("saveFirstPlanBtn"),
    clearPlansBtn: document.getElementById("clearPlansBtn"),
    savedEmpty: document.getElementById("savedEmpty"),
    savedTableWrap: document.getElementById("savedTableWrap"),
    savedTableBody: document.getElementById("savedTableBody")
  };

  /* ========================================================================
     Parsing & Formatting Helpers
     ======================================================================== */
  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    return Math.min(max, Math.max(min, val));
  }

  function parseMoney(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
    const cleaned = String(raw || "").replace(/[^0-9]/g, "");
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.min(n, 1000000000000) : 0;
  }

  function parsePercent(raw) {
    const cleaned = String(raw == null ? "" : raw).replace(/[^0-9.]/g, "");
    if (!cleaned) return 0;
    const n = parseFloat(cleaned);
    if (!Number.isFinite(n)) return 0;
    return clamp(Math.round(n * 100) / 100, 0, 100);
  }

  function formatComma(num) {
    const r = Math.round(num);
    const abs = Math.abs(r).toLocaleString("ko-KR");
    return r < 0 ? MINUS + abs : abs;
  }

  function formatWon(num, showPlus) {
    const r = Math.round(num);
    const abs = Math.abs(r).toLocaleString("ko-KR") + "원";
    if (r < 0) return MINUS + abs;
    if (r > 0 && showPlus) return "+" + abs;
    return abs;
  }

  // Concise Korean Eok/Man formatter: 250,000,000 -> "2억 5,000만원", 233,333,333 -> "약 2억 3,333만원"
  function formatEokMan(num, showPlus, approxIfFractional) {
    const sign = num < -0.5 ? MINUS : num > 0.5 && showPlus ? "+" : "";
    const abs = Math.abs(num);
    if (abs < 10000) {
      return sign + Math.round(abs).toLocaleString("ko-KR") + "원";
    }
    const manFloat = abs / 10000;
    const manRounded = Math.round(manFloat);
    const isExactMan = Math.abs(manFloat - manRounded) < 0.005;
    const prefix = approxIfFractional && !isExactMan ? "약 " : "";

    const eok = Math.floor(manRounded / 10000);
    const remMan = manRounded % 10000;

    if (eok > 0 && remMan > 0) {
      return prefix + sign + eok.toLocaleString("ko-KR") + "억 " + remMan.toLocaleString("ko-KR") + "만원";
    }
    if (eok > 0) {
      return prefix + sign + eok.toLocaleString("ko-KR") + "억원";
    }
    return prefix + sign + manRounded.toLocaleString("ko-KR") + "만원";
  }

  function formatShortAxis(num) {
    const sign = num < -0.5 ? MINUS : "";
    const abs = Math.abs(num);
    if (abs === 0) return "0";
    if (abs >= 100000000) {
      const eok = abs / 100000000;
      return sign + (Number.isInteger(eok) ? eok.toFixed(0) : eok.toFixed(1)) + "억";
    }
    return sign + Math.round(abs / 10000).toLocaleString("ko-KR") + "만";
  }

  function formatPct(num, digits, showPlus) {
    const d = digits == null ? 1 : digits;
    const rounded = Number(num.toFixed(d));
    const absText = Math.abs(rounded).toFixed(d) + "%";
    if (rounded < 0) return MINUS + absText;
    if (rounded > 0 && showPlus) return "+" + absText;
    return absText;
  }

  function formatPaybackMonths(months) {
    if (months === null) return "산정 불가";
    if (months === 0) return "0개월";
    if (months > 9999) return "9,999개월+";
    const rounded = Math.round(months);
    if (Math.abs(months - rounded) < 0.05) {
      return rounded.toLocaleString("ko-KR") + "개월";
    }
    return months.toFixed(1) + "개월";
  }

  function formatPaybackYears(months) {
    if (months === null) return "영업손익 0원 이하";
    if (months === 0) return "즉시 회수";
    if (months > 9999) return "사실상 회수 곤란";
    const totalRounded = Math.round(months);
    const years = Math.floor(totalRounded / 12);
    const rem = totalRounded % 12;
    const isApprox = Math.abs(months - totalRounded) >= 0.05;
    const prefix = isApprox ? "약 " : "";
    if (years === 0) return prefix + totalRounded + "개월";
    if (rem === 0) return prefix + years + "년";
    return prefix + years + "년 " + rem + "개월";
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
  function calcScenario(key, name, multiplier, params, bepSales) {
    const sales = params.baseSales * multiplier;
    const rate = clamp(params.margin, 0, 100) / 100;
    const contrib = sales * rate;
    const monthlyProfit = contrib - params.fixedCost;
    const annualProfit = monthlyProfit * 12;

    // 손익이 0 이하이면 회수기간 산정 불가
    let paybackMonths = null;
    if (monthlyProfit > 0) {
      paybackMonths = params.investment > 0 ? params.investment / monthlyProfit : 0;
    }

    const annualRoiPct = params.investment > 0 ? (annualProfit / params.investment) * 100 : null;
    const gapToBep = bepSales !== null ? sales - bepSales : null;
    const safetyPct = bepSales !== null && sales > 0 ? ((sales - bepSales) / sales) * 100 : null;

    return {
      key: key,
      name: name,
      multiplier: multiplier,
      sales: sales,
      contrib: contrib,
      fixedCost: params.fixedCost,
      monthlyProfit: monthlyProfit,
      annualProfit: annualProfit,
      paybackMonths: paybackMonths,
      annualRoiPct: annualRoiPct,
      gapToBep: gapToBep,
      safetyPct: safetyPct
    };
  }

  function calculateAll(params) {
    const rate = clamp(params.margin, 0, 100) / 100;
    const bepSales = rate > 0 ? params.fixedCost / rate : null;
    const spreadRatio = clamp(params.spread, 5, 80) / 100;

    const conservative = calcScenario(
      "conservative",
      "보수 시나리오",
      1 - spreadRatio,
      params,
      bepSales
    );
    const base = calcScenario("base", "기준 시나리오", 1, params, bepSales);
    const optimistic = calcScenario(
      "optimistic",
      "낙관 시나리오",
      1 + spreadRatio,
      params,
      bepSales
    );

    // 36개월(3년) 회수 목표 필요 월매출
    const target36MonthlyProfit = params.investment / 36;
    const target36Sales = rate > 0 ? (params.fixedCost + target36MonthlyProfit) / rate : null;

    return {
      params: params,
      rate: rate,
      bepSales: bepSales,
      target36Sales: target36Sales,
      scenarios: [conservative, base, optimistic],
      conservative: conservative,
      base: base,
      optimistic: optimistic
    };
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
    state.theme = order[(order.indexOf(state.theme) + 1) % order.length];
    try {
      localStorage.setItem(STORAGE_KEY_THEME, state.theme);
    } catch (_err) {
      // Ignore storage errors
    }
    applyTheme();
  }

  /* ========================================================================
     Input Sync
     ======================================================================== */
  function syncInputs(skipId) {
    if (skipId !== "baseSalesInput") {
      el.baseSalesInput.value = formatComma(state.baseSales);
    }
    el.baseSalesRange.value = String(clamp(state.baseSales, 30000000, 600000000));
    el.baseSalesReadout.textContent = formatEokMan(state.baseSales, false, true);

    if (skipId !== "fixedCostInput") {
      el.fixedCostInput.value = formatComma(state.fixedCost);
    }
    el.fixedCostRange.value = String(clamp(state.fixedCost, 1000000, 25000000));
    el.fixedCostReadout.textContent = formatEokMan(state.fixedCost, false, true);

    if (skipId !== "investmentInput") {
      el.investmentInput.value = formatComma(state.investment);
    }
    el.investmentRange.value = String(clamp(state.investment, 20000000, 500000000));
    el.investmentReadout.textContent = formatEokMan(state.investment, false, true);

    if (skipId !== "marginInput") {
      el.marginInput.value = String(state.margin);
    }
    el.marginRange.value = String(clamp(state.margin, 0.5, 30));
    el.marginReadout.textContent = formatPct(state.margin, 1, false);
    el.marginWarn.hidden = state.margin > 0;
    el.marginInput.classList.toggle("is-invalid", state.margin <= 0);

    el.spreadRange.value = String(state.spread);
    el.spreadReadout.textContent =
      "보수 " + MINUS + state.spread + "% / 낙관 +" + state.spread + "%";

    el.presetBtns.forEach(function (btn) {
      const p = PRESETS[btn.dataset.preset];
      const matches =
        p &&
        p.baseSales === state.baseSales &&
        p.fixedCost === state.fixedCost &&
        p.investment === state.investment &&
        p.margin === state.margin &&
        p.spread === state.spread;
      btn.classList.toggle("is-active", Boolean(matches));
      btn.setAttribute("aria-pressed", matches ? "true" : "false");
    });
  }

  /* ========================================================================
     Render KPI Strip, 3 Scenario Columns & Insight
     ======================================================================== */
  function getPaybackTone(months) {
    if (months === null) return "is-danger";
    if (months <= 36) return "is-ok";
    if (months <= 60) return "";
    return "is-warn";
  }

  function renderResults(res) {
    const base = res.base;
    const cons = res.conservative;
    const opt = res.optimistic;

    // Header BEP note & KPI 1
    if (res.bepSales === null) {
      el.bepHeaderNote.textContent = "손익분기점 매출: 계산 불가 (공헌율 0%)";
      el.kpiBepVal.textContent = "계산 불가";
      el.kpiBepVal.className = "kpi-value is-danger num";
      el.kpiBepSub.textContent = "공헌이익률 0% 초과 필요";
    } else {
      el.bepHeaderNote.textContent = "공통 손익분기점 매출: " + formatWon(res.bepSales, false);
      el.kpiBepVal.textContent = formatWon(res.bepSales, false);
      el.kpiBepVal.className = "kpi-value num";
      const ratioText =
        state.baseSales > 0
          ? " · 기준의 " + ((res.bepSales / state.baseSales) * 100).toFixed(1) + "%"
          : "";
      el.kpiBepSub.textContent = formatEokMan(res.bepSales, false, true) + ratioText;
    }

    // KPI 2: Base Monthly Profit
    const baseRounded = Math.round(base.monthlyProfit);
    const baseProfitCls = baseRounded > 0 ? "is-ok" : baseRounded < 0 ? "is-danger" : "";
    const baseStatusWord = baseRounded > 0 ? "흑자" : baseRounded < 0 ? "적자" : "손익분기";
    el.kpiBaseProfitVal.textContent = formatWon(base.monthlyProfit, true);
    el.kpiBaseProfitVal.className = "kpi-value num " + baseProfitCls;
    el.kpiBaseProfitSub.textContent = "연 " + formatWon(base.annualProfit, true) + " · " + baseStatusWord;

    // KPI 3: Base Payback
    const pbTone = getPaybackTone(base.paybackMonths);
    el.kpiBasePaybackVal.textContent = formatPaybackMonths(base.paybackMonths);
    el.kpiBasePaybackVal.className = "kpi-value num " + pbTone;
    if (base.paybackMonths === null) {
      el.kpiBasePaybackSub.textContent =
        baseRounded < 0 ? "월 영업적자로 회수 불가" : "영업이익 0원 · 회수 불가";
    } else {
      const roiPart = base.annualRoiPct !== null ? " · 연 ROI " + formatPct(base.annualRoiPct, 1, false) : "";
      el.kpiBasePaybackSub.textContent = formatPaybackYears(base.paybackMonths) + roiPart;
    }

    // KPI 4: 36-Month Target Required Sales
    if (res.target36Sales === null) {
      el.kpiTarget36Val.textContent = "계산 불가";
      el.kpiTarget36Sub.textContent = "공헌이익률 0% 초과 필요";
    } else {
      el.kpiTarget36Val.textContent = formatWon(res.target36Sales, false);
      if (state.baseSales > 0) {
        const pctDiff = ((res.target36Sales - state.baseSales) / state.baseSales) * 100;
        el.kpiTarget36Sub.textContent =
          formatEokMan(res.target36Sales, false, true) + " (기준 대비 " + formatPct(pctDiff, 1, true) + ")";
      } else {
        el.kpiTarget36Sub.textContent = formatEokMan(res.target36Sales, false, true);
      }
    }

    // 3 Scenario Cards
    el.scenarioGrid.innerHTML = res.scenarios
      .map(function (sc) {
        const pRound = Math.round(sc.monthlyProfit);
        const profitCls = pRound > 0 ? "is-ok" : pRound < 0 ? "is-danger" : "is-neutral";
        const stateText = pRound > 0 ? "흑자" : pRound < 0 ? "적자" : "손익분기";
        const multLabel =
          sc.key === "base"
            ? "기준 (×1.0)"
            : sc.key === "conservative"
            ? MINUS + state.spread + "% (×" + sc.multiplier.toFixed(2).replace(/0$/, "") + ")"
            : "+" + state.spread + "% (×" + sc.multiplier.toFixed(2).replace(/0$/, "") + ")";

        const paybackCls = getPaybackTone(sc.paybackMonths);
        const paybackMain = formatPaybackMonths(sc.paybackMonths);
        const paybackSub =
          sc.paybackMonths === null
            ? pRound < 0
              ? "적자 · 연 " + formatEokMan(sc.annualProfit, true, true) + " 유출"
              : "영업손익 0원 · 회수 불가"
            : formatPaybackYears(sc.paybackMonths) +
              (sc.annualRoiPct !== null ? " · 연 ROI " + formatPct(sc.annualRoiPct, 1, false) : "");

        const gapText =
          sc.gapToBep === null
            ? "—"
            : formatWon(sc.gapToBep, true) +
              (sc.safetyPct !== null ? " (" + formatPct(sc.safetyPct, 1, true) + ")" : "");
        const gapCls =
          sc.gapToBep === null
            ? ""
            : sc.gapToBep > 0.5
            ? "is-ok"
            : sc.gapToBep < -0.5
            ? "is-danger"
            : "";

        return (
          '<article class="scenario-col ' + (sc.key === "base" ? "scenario-col--base" : "") + '">' +
            '<div class="scenario-col-head">' +
              '<h3 class="scenario-name">' + escapeHtml(sc.name) + "</h3>" +
              '<span class="scenario-mult num">' + escapeHtml(multLabel) + "</span>" +
            "</div>" +
            '<div class="scenario-main-block">' +
              '<div class="scenario-field-label">' +
                "<span>월 영업손익</span>" +
                '<span class="state-tag ' + profitCls + '">' + stateText + "</span>" +
              "</div>" +
              '<div class="scenario-profit-val num ' + profitCls + '">' + escapeHtml(formatWon(sc.monthlyProfit, true)) + "</div>" +
              '<div class="scenario-sub-alt num">연간 ' + escapeHtml(formatWon(sc.annualProfit, true)) + "</div>" +
            "</div>" +
            '<div class="scenario-payback-box">' +
              '<div class="scenario-field-label">' +
                "<span>단순 투자금 회수기간</span>" +
                '<span class="num">' + escapeHtml(formatEokMan(state.investment, false, true)) + " 기준</span>" +
              "</div>" +
              '<div class="scenario-payback-val num ' + paybackCls + '">' + escapeHtml(paybackMain) + "</div>" +
              '<div class="scenario-sub-alt num">' + escapeHtml(paybackSub) + "</div>" +
            "</div>" +
            '<div class="scenario-rows">' +
              '<div class="sc-row">' +
                '<span class="sc-key">시나리오 월매출</span>' +
                '<span class="sc-val num">' + escapeHtml(formatWon(sc.sales, false)) + "</span>" +
              "</div>" +
              '<div class="sc-row">' +
                '<span class="sc-key">월 공헌이익 (' + escapeHtml(formatPct(state.margin, 1, false)) + ")</span>" +
                '<span class="sc-val num">' + escapeHtml(formatWon(sc.contrib, false)) + "</span>" +
              "</div>" +
              '<div class="sc-row">' +
                '<span class="sc-key">월 고정비</span>' +
                '<span class="sc-val num">' + escapeHtml(formatWon(sc.fixedCost, false)) + "</span>" +
              "</div>" +
              '<div class="sc-row">' +
                '<span class="sc-key">손익분기 대비</span>' +
                '<span class="sc-val num ' + gapCls + '">' + escapeHtml(gapText) + "</span>" +
              "</div>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");

    // Structural Diagnostic Insight
    let insightTone = "is-ok";
    let insightHtml = "";
    if (base.monthlyProfit <= 0) {
      insightTone = "is-danger";
      insightHtml =
        "<strong>수익 구조 재검토 필요:</strong> 기준 시나리오에서도 월 영업손익이 " +
        escapeHtml(formatWon(base.monthlyProfit, true)) +
        "으로 투자금 회수가 불가능합니다. 손익분기점 매출(" +
        escapeHtml(res.bepSales === null ? "계산 불가" : formatWon(res.bepSales, false)) +
        ")을 낮추기 위해 고정비 절감 또는 공헌이익률 상향이 우선되어야 합니다.";
    } else if (base.paybackMonths !== null && base.paybackMonths > 60) {
      insightTone = "is-warn";
      insightHtml =
        "<strong>저마진·장기 회수 경고:</strong> 기준 시나리오에서 월 " +
        escapeHtml(formatWon(base.monthlyProfit, true)) +
        " 흑자이나, 총 투입자금 회수에 <strong>" +
        escapeHtml(formatPaybackMonths(base.paybackMonths)) +
        " (" +
        escapeHtml(formatPaybackYears(base.paybackMonths)) +
        ")</strong>이 소요됩니다. 보수 시나리오에서는 매월 " +
        escapeHtml(formatWon(Math.abs(Math.min(0, cons.monthlyProfit)), false)) +
        " 손실이 발생하므로, 공헌이익률을 0.5~1.0%p 높이거나 고정비·초기 투입금을 축소하는 개선안을 반드시 비교해 보세요.";
    } else if (cons.monthlyProfit < 0) {
      insightTone = "is-warn";
      insightHtml =
        "<strong>하방 리스크 점검:</strong> 기준 시나리오 회수기간은 " +
        escapeHtml(formatPaybackMonths(base.paybackMonths)) +
        ", 낙관 시나리오는 " +
        escapeHtml(formatPaybackMonths(opt.paybackMonths)) +
        "으로 양호하나, 매출이 " +
        state.spread +
        "% 감소하는 보수 시나리오에서는 월 " +
        escapeHtml(formatWon(cons.monthlyProfit, true)) +
        " 적자가 발생합니다. 초기 6~12개월 운전자금 버퍼를 별도 확보하세요.";
    } else {
      insightTone = "is-ok";
      insightHtml =
        "<strong>안정적 수익 구조:</strong> 보수·기준·낙관 전 시나리오에서 영업흑자를 유지하며, 기준 시나리오 기준 " +
        escapeHtml(formatPaybackMonths(base.paybackMonths)) +
        " (" +
        escapeHtml(formatPaybackYears(base.paybackMonths)) +
        ") 내 단순 원금 회수가 예상됩니다. 실제 실행 전 세금·이자·재고 변동만 추가 반영하세요.";
    }

    el.insightBox.className = "insight-box " + insightTone;
    el.insightBox.innerHTML = insightHtml;
  }

  /* ========================================================================
     60-Month Cumulative Cashflow & Payback Curve (Pure Inline SVG)
     ======================================================================== */
  function renderPaybackChart(res) {
    el.legendConsLabel.textContent = "보수 (" + MINUS + state.spread + "%)";
    el.legendOptLabel.textContent = "낙관 (+" + state.spread + "%)";

    const svg = el.paybackChart;
    const W = 640;
    const H = 315;
    const pad = { top: 24, right: 86, bottom: 44, left: 68 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;
    const horizon = 60; // 60 months (5 years)

    const startVal = -state.investment;
    const consEnd = startVal + res.conservative.monthlyProfit * horizon;
    const baseEnd = startVal + res.base.monthlyProfit * horizon;
    const optEnd = startVal + res.optimistic.monthlyProfit * horizon;

    let minY = Math.min(startVal, consEnd, baseEnd, optEnd, -10000000);
    let maxY = Math.max(0, startVal, consEnd, baseEnd, optEnd, 20000000);
    const span = Math.max(20000000, maxY - minY);
    minY -= span * 0.1;
    maxY += span * 0.12;

    function xPos(month) {
      return pad.left + (month / horizon) * plotW;
    }

    function yPos(val) {
      return pad.top + ((maxY - val) / (maxY - minY)) * plotH;
    }

    const parts = [];

    // Horizontal Gridlines
    const yTicks = 4;
    for (let i = 0; i <= yTicks; i++) {
      const v = minY + ((maxY - minY) / yTicks) * i;
      const y = yPos(v);
      parts.push(
        '<line x1="' + pad.left + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1" />'
      );
      parts.push(
        '<text x="' + (pad.left - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--ink-muted)" style="font-variant-numeric:tabular-nums;">' +
          escapeHtml(formatShortAxis(v)) +
        "</text>"
      );
    }

    // Vertical Month Gridlines (0, 12, 24, 36, 48, 60)
    [0, 12, 24, 36, 48, 60].forEach(function (m) {
      const x = xPos(m);
      parts.push(
        '<line x1="' + x.toFixed(1) + '" y1="' + pad.top + '" x2="' + x.toFixed(1) + '" y2="' + (H - pad.bottom) + '" stroke="var(--chart-grid)" stroke-width="1" stroke-opacity="0.6" />'
      );
      parts.push(
        '<text x="' + x.toFixed(1) + '" y="' + (H - pad.bottom + 18) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)" style="font-variant-numeric:tabular-nums;">' +
          (m === 0 ? "개업" : m + "개월") +
        "</text>"
      );
    });

    // Zero Line (Investment Break-Even / Payback Complete Line)
    const zeroY = yPos(0);
    parts.push(
      '<line x1="' + pad.left + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + zeroY.toFixed(1) + '" stroke="var(--chart-zero)" stroke-width="1.6" />'
    );
    parts.push(
      '<text x="' + (pad.left + 6) + '" y="' + (zeroY - 6).toFixed(1) + '" text-anchor="start" font-size="10.5" font-weight="700" fill="var(--ink-muted)">원금 회수선 (0원)</text>'
    );

    const seriesList = [
      {
        sc: res.conservative,
        endVal: consEnd,
        stroke: "var(--series-cons)",
        dash: "6 4",
        label: "보수"
      },
      {
        sc: res.base,
        endVal: baseEnd,
        stroke: "var(--series-base)",
        dash: "",
        label: "기준"
      },
      {
        sc: res.optimistic,
        endVal: optEnd,
        stroke: "var(--series-opt)",
        dash: "",
        label: "낙관"
      }
    ];

    const x0 = xPos(0);
    const y0 = yPos(startVal);
    const xEnd = xPos(horizon);

    // Draw lines
    seriesList.forEach(function (s) {
      const yEnd = yPos(s.endVal);
      parts.push(
        '<line x1="' + x0.toFixed(1) + '" y1="' + y0.toFixed(1) + '" x2="' + xEnd.toFixed(1) + '" y2="' + yEnd.toFixed(1) + '" stroke="' + s.stroke + '" stroke-width="2.5"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : "") + " />"
      );
      parts.push(
        '<circle cx="' + xEnd.toFixed(1) + '" cy="' + yEnd.toFixed(1) + '" r="4" fill="' + s.stroke + '" />'
      );

      // Payback crossing marker if within 60 months
      const pb = s.sc.paybackMonths;
      if (pb !== null && pb > 0 && pb <= horizon) {
        const px = xPos(pb);
        parts.push(
          '<circle cx="' + px.toFixed(1) + '" cy="' + zeroY.toFixed(1) + '" r="5" fill="var(--bg-card)" stroke="' + s.stroke + '" stroke-width="2.4" />'
        );
        parts.push(
          '<text x="' + px.toFixed(1) + '" y="' + (zeroY - 10).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + s.stroke + '" style="font-variant-numeric:tabular-nums;">' +
            escapeHtml(s.label + " " + formatPaybackMonths(pb)) +
          "</text>"
        );
      }
    });

    // End-of-line labels with simple vertical collision separation
    const endLabels = seriesList
      .map(function (s) {
        return {
          y: yPos(s.endVal),
          stroke: s.stroke,
          text: s.label + " " + formatShortAxis(s.endVal)
        };
      })
      .sort(function (a, b) {
        return a.y - b.y;
      });

    for (let i = 1; i < endLabels.length; i++) {
      if (endLabels[i].y - endLabels[i - 1].y < 15) {
        endLabels[i].y = endLabels[i - 1].y + 15;
      }
    }

    endLabels.forEach(function (lbl) {
      parts.push(
        '<text x="' + (xEnd + 8).toFixed(1) + '" y="' + (lbl.y + 4).toFixed(1) + '" text-anchor="start" font-size="11" font-weight="700" fill="' + lbl.stroke + '" style="font-variant-numeric:tabular-nums;">' +
          escapeHtml(lbl.text) +
        "</text>"
      );
    });

    // Starting dot
    parts.push(
      '<circle cx="' + x0.toFixed(1) + '" cy="' + y0.toFixed(1) + '" r="4.5" fill="var(--ink-primary)" stroke="var(--bg-card)" stroke-width="2" />'
    );

    // Axis title
    parts.push(
      '<text x="' + (pad.left + plotW / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink-muted)">영업 경과 개월 (초기 투입자금 ' + escapeHtml(formatEokMan(state.investment, false, true)) + "에서 출발)</text>"
    );

    svg.innerHTML = parts.join("");

    // Accessible Caption
    el.chartCaption.textContent =
      "60개월(5년) 경과 시점 누적 순현금(−투입금 + 60개월 누적 영업손익)은 보수 " +
      formatEokMan(consEnd, true, true) +
      ", 기준 " +
      formatEokMan(baseEnd, true, true) +
      ", 낙관 " +
      formatEokMan(optEnd, true, true) +
      "입니다.";
  }

  /* ========================================================================
     Reverse Payback Table (Click row to apply required monthly sales)
     ======================================================================== */
  function renderReverseTable(res) {
    const targets = [
      { months: 12, label: "12개월 (1년)" },
      { months: 24, label: "24개월 (2년)" },
      { months: 36, label: "36개월 (3년)" },
      { months: 48, label: "48개월 (4년)" },
      { months: 60, label: "60개월 (5년)" },
      { months: null, label: "손익분기 (영업손익 0원)" }
    ];

    if (res.rate <= 0) {
      el.reverseTableBody.innerHTML =
        '<tr><td colspan="4" class="val-muted" style="text-align:center;">공헌이익률이 0% 이하이면 목표 매출을 역산할 수 없습니다.</td></tr>';
      return;
    }

    el.reverseTableBody.innerHTML = targets
      .map(function (t) {
        const reqProfit = t.months ? state.investment / t.months : 0;
        const reqSales = (state.fixedCost + reqProfit) / res.rate;
        const isClose = Math.abs(reqSales - state.baseSales) / Math.max(1, reqSales) < 0.015;

        let diffText = "—";
        let diffCls = "val-muted";
        if (state.baseSales > 0) {
          const pct = ((reqSales - state.baseSales) / state.baseSales) * 100;
          diffText = formatPct(pct, 1, true);
          diffCls = pct <= 0 ? "val-ok" : pct <= 40 ? "val-warn" : "val-danger";
        }

        return (
          '<tr class="' + (isClose ? "is-highlight-row" : "") + '" data-sales="' + Math.round(reqSales) + '" tabindex="0">' +
            "<td>" + escapeHtml(t.label) + "</td>" +
            '<td class="num">' + escapeHtml(formatWon(reqProfit, false)) + "</td>" +
            '<td class="num">' + escapeHtml(formatWon(reqSales, false)) + "</td>" +
            '<td class="num ' + diffCls + '">' + escapeHtml(diffText) + "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  /* ========================================================================
     5x5 Sensitivity Matrix (Sales x Contribution Margin)
     ======================================================================== */
  function buildMarginColumns(currentMargin) {
    const step = currentMargin <= 5 ? 0.5 : currentMargin <= 15 ? 1 : 2;
    let start = currentMargin - step * 2;
    if (start < 0.5) start = 0.5;
    const cols = [];
    for (let i = 0; i < 5; i++) {
      cols.push(Math.round((start + step * i) * 10) / 10);
    }
    // Ensure currentMargin is represented if positive
    if (currentMargin >= 0.5 && !cols.some(function (c) { return Math.abs(c - currentMargin) < 0.01; })) {
      cols[2] = currentMargin;
      cols.sort(function (a, b) { return a - b; });
    }
    return cols;
  }

  function renderSensitivityMatrix() {
    const salesMults = [
      { mult: 0.6, tag: MINUS + "40%" },
      { mult: 0.8, tag: MINUS + "20%" },
      { mult: 1.0, tag: "기준" },
      { mult: 1.2, tag: "+20%" },
      { mult: 1.4, tag: "+40%" }
    ];
    const marginCols = buildMarginColumns(state.margin);

    const headCells = marginCols
      .map(function (m) {
        const isCur = Math.abs(m - state.margin) < 0.01;
        return (
          '<th scope="col" class="num">' +
            escapeHtml(formatPct(m, 1, false)) +
            (isCur ? " (현재)" : "") +
          "</th>"
        );
      })
      .join("");

    const bodyRows = salesMults
      .map(function (row) {
        const rev = Math.round(state.baseSales * row.mult);
        const cells = marginCols
          .map(function (m) {
            const profit = rev * (m / 100) - state.fixedCost;
            const pb = profit > 0 ? (state.investment > 0 ? state.investment / profit : 0) : null;

            let tone = "cell-danger";
            if (pb !== null) {
              if (pb <= 36) tone = "cell-ok";
              else if (pb <= 60) tone = "cell-accent";
              else tone = "cell-warn";
            }

            const isCurrent = row.mult === 1.0 && Math.abs(m - state.margin) < 0.01;
            const pbLabel = pb === null ? "회수 불가" : "회수 " + formatPaybackMonths(pb);

            return (
              "<td>" +
                '<button type="button" class="matrix-cell-btn ' + tone + (isCurrent ? " is-current-cell" : "") + '" data-sales="' + rev + '" data-margin="' + m + '" aria-label="월매출 ' + escapeHtml(formatEokMan(rev, false, true)) + ", 공헌이익률 " + m + '퍼센트 적용">' +
                  '<span class="matrix-cell-profit num">' + escapeHtml(formatEokMan(profit, true, true)) + "</span>" +
                  '<span class="matrix-cell-payback num">' + escapeHtml(pbLabel) + "</span>" +
                "</button>" +
              "</td>"
            );
          })
          .join("");

        return (
          "<tr>" +
            '<th scope="row" class="matrix-row-head num">' +
              escapeHtml(formatEokMan(rev, false, true)) +
              " (" + escapeHtml(row.tag) + ")" +
            "</th>" +
            cells +
          "</tr>"
        );
      })
      .join("");

    el.sensitivityMatrix.innerHTML =
      "<thead><tr>" +
        '<th scope="col" class="matrix-row-head">월매출 ＼ 공헌율</th>' +
        headCells +
      "</tr></thead><tbody>" +
        bodyRows +
      "</tbody>";
  }

  /* ========================================================================
     Saved Startup Plans Ledger (localStorage)
     ======================================================================== */
  function loadPlans() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PLANS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.plans = parsed.slice(0, 12);
        }
      }
    } catch (_err) {
      state.plans = [];
    }
  }

  function persistPlans() {
    try {
      localStorage.setItem(STORAGE_KEY_PLANS, JSON.stringify(state.plans));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function saveCurrentPlan() {
    const res = calculateAll(state);
    const entry = {
      id: String(Date.now()) + "_" + Math.floor(Math.random() * 1000),
      name: "계획 " + (state.plans.length + 1),
      baseSales: state.baseSales,
      fixedCost: state.fixedCost,
      investment: state.investment,
      margin: state.margin,
      spread: state.spread,
      bepSales: res.bepSales === null ? null : Math.round(res.bepSales),
      baseProfit: Math.round(res.base.monthlyProfit),
      basePayback: res.base.paybackMonths,
      optPayback: res.optimistic.paybackMonths
    };
    state.plans.unshift(entry);
    if (state.plans.length > 12) {
      state.plans = state.plans.slice(0, 12);
    }
    persistPlans();
    renderSavedPlans();
    showFeedback("현재 창업 계획을 비교함에 저장했습니다.");
  }

  function renderSavedPlans() {
    const list = state.plans;
    const hasItems = list.length > 0;
    el.savedEmpty.hidden = hasItems;
    el.savedTableWrap.hidden = !hasItems;
    el.clearPlansBtn.hidden = !hasItems;

    if (!hasItems) {
      el.savedTableBody.innerHTML = "";
      return;
    }

    el.savedTableBody.innerHTML = list
      .map(function (p) {
        const profitCls = p.baseProfit > 0 ? "val-ok" : p.baseProfit < 0 ? "val-danger" : "val-muted";
        const basePbCls = p.basePayback === null ? "val-danger" : p.basePayback <= 36 ? "val-ok" : p.basePayback > 60 ? "val-warn" : "";
        const optPbCls = p.optPayback === null ? "val-danger" : p.optPayback <= 36 ? "val-ok" : p.optPayback > 60 ? "val-warn" : "";

        return (
          "<tr>" +
            "<td>" + escapeHtml(p.name) + "</td>" +
            '<td class="num">' + escapeHtml(formatEokMan(p.baseSales, false, true)) + "</td>" +
            '<td class="num">' + escapeHtml(formatEokMan(p.fixedCost, false, true) + " / " + formatEokMan(p.investment, false, true)) + "</td>" +
            '<td class="num">' + escapeHtml(formatPct(p.margin, 1, false)) + "</td>" +
            '<td class="num">' + escapeHtml(p.bepSales === null ? "계산 불가" : formatEokMan(p.bepSales, false, true)) + "</td>" +
            '<td class="num ' + profitCls + '">' + escapeHtml(formatWon(p.baseProfit, true)) + "</td>" +
            '<td class="num ' + basePbCls + '">' + escapeHtml(formatPaybackMonths(p.basePayback)) + "</td>" +
            '<td class="num ' + optPbCls + '">' + escapeHtml(formatPaybackMonths(p.optPayback)) + "</td>" +
            "<td>" +
              '<button type="button" class="row-action-btn" data-action="load" data-id="' + escapeHtml(p.id) + '">불러오기</button>' +
              '<button type="button" class="row-action-btn row-action-btn--delete" data-action="delete" data-id="' + escapeHtml(p.id) + '">삭제</button>' +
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

  function buildCopyText(res) {
    const bepText = res.bepSales === null ? "계산 불가" : formatWon(res.bepSales, false);
    const lines = [
      "[창업 손익 시뮬레이션 (53-5 / 302쪽)]",
      "기준 월매출: " + formatWon(state.baseSales, false) + " (" + formatEokMan(state.baseSales, false, true) + ")",
      "월 고정비: " + formatWon(state.fixedCost, false) + " / 총 투입자금: " + formatWon(state.investment, false),
      "공헌이익률: " + formatPct(state.margin, 1, false) + " / 공통 손익분기점: " + bepText,
      ""
    ];

    res.scenarios.forEach(function (sc) {
      const pbText =
        sc.paybackMonths === null
          ? "산정 불가 (영업손익 0원 이하)"
          : formatPaybackMonths(sc.paybackMonths) + " (" + formatPaybackYears(sc.paybackMonths) + ")";
      lines.push(
        "• " + sc.name + " (월매출 " + formatWon(sc.sales, false) + ")",
        "  - 월 공헌이익: " + formatWon(sc.contrib, false) + " / 월 영업손익: " + formatWon(sc.monthlyProfit, true),
        "  - 연간 영업손익: " + formatWon(sc.annualProfit, true) + " / 단순 회수기간: " + pbText
      );
    });

    lines.push("", "※ 월 영업이익을 현금흐름으로 단순 가정하며, 손익 0원 이하 시 회수기간 산정 불가.");
    return lines.join("\n");
  }

  function copyResults() {
    const res = calculateAll(state);
    const text = buildCopyText(res);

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
  function renderAll(skipId) {
    syncInputs(skipId);
    const res = calculateAll(state);
    renderResults(res);
    renderPaybackChart(res);
    renderReverseTable(res);
    renderSensitivityMatrix();
  }

  function applyValues(values) {
    state.baseSales = parseMoney(values.baseSales);
    state.fixedCost = parseMoney(values.fixedCost);
    state.investment = parseMoney(values.investment);
    state.margin = parsePercent(values.margin);
    state.spread = clamp(Number(values.spread || 40), 10, 60);
    renderAll();
  }

  function bindMoneyField(inputEl, rangeEl, key) {
    inputEl.addEventListener("input", function () {
      state[key] = parseMoney(inputEl.value);
      renderAll(inputEl.id);
    });
    inputEl.addEventListener("blur", function () {
      state[key] = parseMoney(inputEl.value);
      renderAll();
    });
    rangeEl.addEventListener("input", function () {
      state[key] = Number(rangeEl.value);
      renderAll();
    });
  }

  function bindEvents() {
    el.themeToggle.addEventListener("click", cycleTheme);

    bindMoneyField(el.baseSalesInput, el.baseSalesRange, "baseSales");
    bindMoneyField(el.fixedCostInput, el.fixedCostRange, "fixedCost");
    bindMoneyField(el.investmentInput, el.investmentRange, "investment");

    el.marginInput.addEventListener("input", function () {
      state.margin = parsePercent(el.marginInput.value);
      renderAll(el.marginInput.id);
    });
    el.marginInput.addEventListener("blur", function () {
      state.margin = parsePercent(el.marginInput.value);
      renderAll();
    });
    el.marginRange.addEventListener("input", function () {
      state.margin = Number(el.marginRange.value);
      renderAll();
    });

    el.spreadRange.addEventListener("input", function () {
      state.spread = Number(el.spreadRange.value);
      renderAll();
    });

    // Step buttons
    el.stepBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.dataset.target;
        const step = Number(btn.dataset.step);
        if (!target || !Number.isFinite(step)) return;
        if (target === "margin") {
          state.margin = clamp(Math.round((state.margin + step) * 10) / 10, 0, 100);
        } else {
          state[target] = Math.max(0, state[target] + step);
        }
        renderAll();
      });
    });

    // Presets
    el.presetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const preset = PRESETS[btn.dataset.preset];
        if (!preset) return;
        applyValues(preset);
        showFeedback("'" + preset.label + "' 조건을 불러왔습니다.");
      });
    });

    // Primary Actions
    el.copyBtn.addEventListener("click", copyResults);
    el.savePlanBtn.addEventListener("click", saveCurrentPlan);
    el.savePlanTopBtn.addEventListener("click", saveCurrentPlan);
    el.saveFirstPlanBtn.addEventListener("click", saveCurrentPlan);

    el.resetBtn.addEventListener("click", function () {
      applyValues(DEFAULTS);
      showFeedback("교재 기본값으로 초기화했습니다.");
    });

    // Reverse Table Row Click
    el.reverseTableBody.addEventListener("click", function (evt) {
      const row = evt.target.closest("tr[data-sales]");
      if (!row) return;
      const nextSales = Number(row.dataset.sales);
      if (!Number.isFinite(nextSales)) return;
      state.baseSales = nextSales;
      renderAll();
      showFeedback("기준 월매출을 " + formatWon(nextSales, false) + "으로 적용했습니다.");
    });

    el.reverseTableBody.addEventListener("keydown", function (evt) {
      if (evt.key !== "Enter" && evt.key !== " ") return;
      const row = evt.target.closest("tr[data-sales]");
      if (!row) return;
      evt.preventDefault();
      const nextSales = Number(row.dataset.sales);
      if (!Number.isFinite(nextSales)) return;
      state.baseSales = nextSales;
      renderAll();
      showFeedback("기준 월매출을 " + formatWon(nextSales, false) + "으로 적용했습니다.");
    });

    // Sensitivity Matrix Cell Click
    el.sensitivityMatrix.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button.matrix-cell-btn");
      if (!btn) return;
      const nextSales = Number(btn.dataset.sales);
      const nextMargin = Number(btn.dataset.margin);
      if (!Number.isFinite(nextSales) || !Number.isFinite(nextMargin)) return;
      state.baseSales = nextSales;
      state.margin = nextMargin;
      renderAll();
      showFeedback(
        "기준 월매출 " + formatEokMan(nextSales, false, true) + ", 공헌이익률 " + formatPct(nextMargin, 1, false) + "를 적용했습니다."
      );
    });

    // Saved Plans Table Actions
    el.savedTableBody.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === "load") {
        const found = state.plans.find(function (p) { return p.id === id; });
        if (found) {
          applyValues(found);
          showFeedback("저장된 '" + found.name + "' 조건을 불러왔습니다.");
        }
      } else if (action === "delete") {
        state.plans = state.plans.filter(function (p) { return p.id !== id; });
        persistPlans();
        renderSavedPlans();
      }
    });

    el.clearPlansBtn.addEventListener("click", function () {
      state.plans = [];
      persistPlans();
      renderSavedPlans();
      showFeedback("저장된 창업 계획을 모두 삭제했습니다.");
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */
  function init() {
    loadTheme();
    loadPlans();
    bindEvents();
    renderAll();
    renderSavedPlans();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
