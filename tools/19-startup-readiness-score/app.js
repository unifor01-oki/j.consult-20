/* ==========================================================================
   P19 창업자 준비도 간이 진단표 — Pure Vanilla JavaScript
   교재 위치: 51-4. 창업자 적합성 진단 / 295쪽
   제안 경로: /tools/19-startup-readiness-score/
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY_THEME = "p19_startup_readiness_theme_v1";
  const STORAGE_KEY_HISTORY = "p19_startup_readiness_history_v1";

  /* ------------------------------------------------------------------------
     판정 경계 및 우선 보완영역 선정 규칙 (원본 규칙 확정 시 이 상수만 조정)
     ------------------------------------------------------------------------ */
  const IMPROVEMENT_MAX_SCORE = 2; // 2점 이하를 우선 보완영역으로 선정

  const JUDGMENTS = Object.freeze([
    {
      minScore: 80,
      label: "창업 실행 준비 양호",
      tone: "is-ok",
      desc: "전반적인 준비 수준이 안정적입니다. 세부 자금계획·법률 인허가·매입 정산 절차를 최종 점검하며 개업을 추진할 수 있습니다."
    },
    {
      minScore: 65,
      label: "보완 후 창업 추진",
      tone: "is-accent",
      desc: "기본 준비는 갖추었으나 상대적으로 낮은 영역을 보강하면 시행착오를 크게 줄일 수 있습니다. 부족 항목을 보완한 뒤 개업 일정을 확정하세요."
    },
    {
      minScore: 50,
      label: "준비단계 재설계 필요",
      tone: "is-warn",
      desc: "핵심 역량에 공백이 확인됩니다. 개업을 서두르기보다 우선 보완영역을 중심으로 교육·현장 경험·자금 구조를 다시 설계해야 합니다."
    },
    {
      minScore: 0,
      label: "창업 보류 및 기초 역량 구축 필요",
      tone: "is-danger",
      desc: "현재 상태에서의 창업은 운영·자금·감정 리스크가 매우 큽니다. 업종 경험 축적과 기본 교육, 자본 확보를 먼저 진행하는 것이 안전합니다."
    }
  ]);

  // 5개 진단 영역 정의 (교재 기본값: 2 / 3 / 2 / 3 / 3)
  const DOMAINS = Object.freeze([
    {
      key: "experience",
      name: "귀금속업 경험",
      shortName: "업종 경험",
      defaultScore: 2,
      goldCritical: false,
      rubrics: {
        1: "1점 · 귀금속 매장 근무나 유통 실무 경험이 전혀 없음",
        2: "2점 · 간접 조사·단기 참관 수준으로 실무 경험이 부족함",
        3: "3점 · 관련 판매·유통 경험은 있으나 매장 총괄 운영은 미경험",
        4: "4점 · 귀금속 매장 실무 및 거래처 관리 경험이 충분함",
        5: "5점 · 매장 운영·매입·거래처 네트워크까지 직접 총괄한 경력 보유"
      },
      actionGuide:
        "개업 전 현장 참관·도매 거래 구조 파악·매입/판매 상담 프로세스 실습을 통해 실무 공백을 먼저 메워야 합니다."
    },
    {
      key: "capital",
      name: "자기자본 여력",
      shortName: "자기자본",
      defaultScore: 3,
      goldCritical: true,
      rubrics: {
        1: "1점 · 개설비 대부분을 차입에 의존하며 운전자금 여유가 없음",
        2: "2점 · 개설비는 마련했으나 재고·매입 운전자금과 예비자금이 부족함",
        3: "3점 · 소규모 개설과 최소 운영비는 가능하나 매입 자금 여유는 제한적",
        4: "4점 · 개설비·초기 재고·3~6개월 운영비 및 매입 운전자금 확보",
        5: "5점 · 시세 변동과 초기 부진까지 버틸 수 있는 충분한 자기자본·예비자금 보유"
      },
      actionGuide:
        "초기 개설비 외에 최소 3~6개월 고정비와 매입 운전자금(일 매입액 × 회수기간 × 예비율)을 별도 확보하도록 자금 계획을 재구성하세요."
    },
    {
      key: "appraisal",
      name: "감정 및 상품지식",
      shortName: "감정·상품",
      defaultScore: 2,
      goldCritical: true,
      rubrics: {
        1: "1점 · 순도(24K/18K/14K)·중량·각인·보석 감별 기초 지식이 없음",
        2: "2점 · 이론 기초만 알고 있으며 실물 감정·위조 판별에 자신이 없음",
        3: "3점 · 일반 금·은 제품 기본 확인은 가능하나 고가품·특수 합금은 판단 어려움",
        4: "4점 · 시금석·비중·XRF 등 실무 장비 활용과 주요 상품 원가 산정이 가능함",
        5: "5점 · 위조·도금·합금 식별부터 정련 정산·보석 감정까지 독립 판별 가능"
      },
      actionGuide:
        "순도 판별(비중·시금석·비파괴 분석), 위조·도금 사례, 매입가 산정과 정련 회수율 실무 교육을 개업 전 필수 이수하세요."
    },
    {
      key: "location",
      name: "상권 이해도",
      shortName: "상권 이해",
      defaultScore: 3,
      goldCritical: false,
      rubrics: {
        1: "1점 · 후보지 유동인구·경쟁점·임대 조건 조사가 이루어지지 않음",
        2: "2점 · 온라인 정보 위주로 파악했으며 현장 시간대별 답사가 부족함",
        3: "3점 · 주요 경쟁점과 기본 고객층은 파악했으나 임대 대비 매출 검증 미흡",
        4: "4점 · 평일/주말 답사, 경쟁 강도, 주거·상업 배후 수요까지 구체적으로 분석",
        5: "5점 · 타깃 고객 동선·경쟁 차별점·예상 매출 대비 임대료 한도까지 검증 완료"
      },
      actionGuide:
        "후보 상권의 평일·주말 유동 동선, 반경 내 기존 금은방·금거래소 수, 손익분기점 대비 임대료 비중을 현장 조사로 검증하세요."
    },
    {
      key: "operations",
      name: "운영 및 위험관리",
      shortName: "운영·위험",
      defaultScore: 3,
      goldCritical: true,
      rubrics: {
        1: "1점 · 보안·보험·장부·세무·시세변동 대응 체계가 전혀 준비되지 않음",
        2: "2점 · 기본 CCTV·사업자등록만 고려했고 도난·분쟁·시세 위험 대비가 부족함",
        3: "3점 · 기본 보안과 장부 계획은 있으나 매입 신분확인·운송보험·헤지 기준 미흡",
        4: "4점 · 보안·보험 한도, 고금 매입 증빙, 시세 변동 관리 기준을 문서화함",
        5: "5점 · 도난·운송 보상한도, 정산·세무, 고객 분쟁 및 재고 회전 관리 체계 완비"
      },
      actionGuide:
        "금고·보안·운송보험 보상한도, 고금 매입 시 본인확인·증빙 절차, 시세 급변 시 매입·매각 회전 기준을 사전에 규정하세요."
    }
  ]);

  const PRESETS = Object.freeze({
    textbook: {
      label: "교재 기본값 (52점)",
      scores: { experience: 2, capital: 3, appraisal: 2, location: 3, operations: 3 }
    },
    novice: {
      label: "이종업종 입문 (44점)",
      scores: { experience: 1, capital: 3, appraisal: 1, location: 3, operations: 3 }
    },
    balanced: {
      label: "보완 추진형 (72점)",
      scores: { experience: 4, capital: 4, appraisal: 3, location: 3, operations: 4 }
    },
    ready: {
      label: "준비 양호형 (88점)",
      scores: { experience: 5, capital: 4, appraisal: 5, location: 4, operations: 4 }
    }
  });

  // State
  const state = {
    scores: {
      experience: 2,
      capital: 3,
      appraisal: 2,
      location: 3,
      operations: 3
    },
    theme: "auto",
    history: []
  };

  let feedbackTimer = null;

  // DOM References
  const el = {
    themeToggle: document.getElementById("themeToggle"),
    presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
    criteriaList: document.getElementById("criteriaList"),

    copyBtn: document.getElementById("copyBtn"),
    saveHistoryBtn: document.getElementById("saveHistoryBtn"),
    resetBtn: document.getElementById("resetBtn"),
    actionFeedback: document.getElementById("actionFeedback"),

    formulaReadout: document.getElementById("formulaReadout"),
    scoreHero: document.getElementById("scoreHero"),
    totalScoreVal: document.getElementById("totalScoreVal"),
    rawScoreText: document.getElementById("rawScoreText"),
    verdictTitle: document.getElementById("verdictTitle"),
    verdictDesc: document.getElementById("verdictDesc"),
    gaugeFill: document.getElementById("gaugeFill"),

    avgScoreVal: document.getElementById("avgScoreVal"),
    priorityCountVal: document.getElementById("priorityCountVal"),
    priorityNamesSub: document.getElementById("priorityNamesSub"),
    goldGateQuickVal: document.getElementById("goldGateQuickVal"),
    goldGateQuickSub: document.getElementById("goldGateQuickSub"),

    priorityRuleLabel: document.getElementById("priorityRuleLabel"),
    priorityList: document.getElementById("priorityList"),

    radarChart: document.getElementById("radarChart"),
    domainBars: document.getElementById("domainBars"),

    goldGateBanner: document.getElementById("goldGateBanner"),
    goldGateTitle: document.getElementById("goldGateTitle"),
    goldGateDesc: document.getElementById("goldGateDesc"),
    goldCheckList: document.getElementById("goldCheckList"),

    saveHistoryTopBtn: document.getElementById("saveHistoryTopBtn"),
    saveFirstHistoryBtn: document.getElementById("saveFirstHistoryBtn"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    historyEmpty: document.getElementById("historyEmpty"),
    historyTableWrap: document.getElementById("historyTableWrap"),
    historyTableBody: document.getElementById("historyTableBody")
  };

  /* ========================================================================
     Helpers
     ======================================================================== */
  function clampScore(val) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return 3;
    return Math.min(5, Math.max(1, n));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getScoreLabel(score) {
    const map = {
      1: { text: "매우 부족", cls: "is-danger" },
      2: { text: "보완 필요", cls: "is-danger" },
      3: { text: "보통", cls: "is-warn" },
      4: { text: "양호", cls: "is-accent" },
      5: { text: "우수", cls: "is-ok" }
    };
    return map[score] || map[3];
  }

  /* ========================================================================
     Core Evaluation Engine
     ======================================================================== */
  function evaluateReadiness(scores) {
    const totalRaw = DOMAINS.reduce(function (sum, d) {
      return sum + clampScore(scores[d.key]);
    }, 0);

    // 동일 배점 제안식: 점수 합계 ÷ 25 × 100
    const score100 = (totalRaw / 25) * 100;
    const avgScore = totalRaw / DOMAINS.length;

    const judgment =
      JUDGMENTS.find(function (j) {
        return score100 >= j.minScore;
      }) || JUDGMENTS[JUDGMENTS.length - 1];

    const priorityDomains = DOMAINS.filter(function (d) {
      return clampScore(scores[d.key]) <= IMPROVEMENT_MAX_SCORE;
    });

    const secondaryDomains = DOMAINS.filter(function (d) {
      return clampScore(scores[d.key]) === 3;
    });

    // 금거래소 별도 핵심 점검 (총점과 독립 판정)
    const appraisalScore = clampScore(scores.appraisal);
    const capitalScore = clampScore(scores.capital);
    const opsScore = clampScore(scores.operations);

    const goldChecks = [
      {
        key: "appraisal",
        name: "감정 및 상품지식 (핵심 1)",
        score: appraisalScore,
        status:
          appraisalScore <= 2
            ? { label: "별도 보완 필수", cls: "is-danger" }
            : appraisalScore === 3
            ? { label: "최소 기준 · 보강 권장", cls: "is-warn" }
            : { label: "기준 충족", cls: "is-ok" },
        detail:
          appraisalScore <= 2
            ? "순도 오판이나 도금·위조 매입 1건만으로도 월 수익이 크게 훼손됩니다. 총점과 무관하게 실물 감정 훈련과 검증 장비 운용을 먼저 확보해야 합니다."
            : appraisalScore === 3
            ? "기본 금·은 제품 판별은 가능하나 고가·특수 합금 매입 시 이중 검수 기준과 비파괴 장비 보조가 필요합니다."
            : "순도·중량·위조 판별과 정련 정산 역량이 금거래소 실무 기준을 충족합니다."
      },
      {
        key: "capital",
        name: "자기자본 여력·운전자금 (핵심 2)",
        score: capitalScore,
        status:
          capitalScore <= 2
            ? { label: "별도 보완 필수", cls: "is-danger" }
            : capitalScore === 3
            ? { label: "매입 한도 조절 필요", cls: "is-warn" }
            : { label: "기준 충족", cls: "is-ok" },
        detail:
          capitalScore <= 2
            ? "금거래소는 고객 현금 매입 후 정련·환금 회수까지 운전자금이 묶입니다. 자기자본이 부족하면 매입 기회를 놓치거나 차입 부담이 커집니다."
            : capitalScore === 3
            ? "초기 운영은 가능하나 일 매입액 상한을 정해두고 회수기간(정산 주기)을 짧게 유지하는 자금 통제가 필요합니다."
            : "매입 운전자금과 시세 변동 대응 예비자금을 감당할 수 있는 자기자본 여력을 갖추고 있습니다."
      },
      {
        key: "operations",
        name: "운영·보안 및 위험관리 (보조 핵심)",
        score: opsScore,
        status:
          opsScore <= 2
            ? { label: "사전 정비 필요", cls: "is-danger" }
            : opsScore === 3
            ? { label: "체크리스트 보완 권장", cls: "is-warn" }
            : { label: "기준 충족", cls: "is-ok" },
        detail:
          opsScore <= 2
            ? "고액 현금·금괴 보관과 장물·분쟁 리스크에 대비해 보안·보험 한도와 매입 본인확인 절차를 반드시 먼저 정비해야 합니다."
            : opsScore === 3
            ? "기본 운영 체계는 갖추었으나 보관·운송 보상한도와 시세 급변 시 당일 정산 규칙을 문서화해 두는 것이 안전합니다."
            : "보안·보험·증빙·정산 리스크 통제 준비가 안정적입니다."
      }
    ];

    let goldGate;
    if (appraisalScore <= 2 || capitalScore <= 2) {
      const missing = [];
      if (appraisalScore <= 2) missing.push("감정 및 상품지식");
      if (capitalScore <= 2) missing.push("자기자본 여력");
      goldGate = {
        quickLabel: "선행 보완 필요",
        quickCls: "is-danger",
        tone: "is-danger",
        title: "총점과 별도로 금거래소 핵심 요건(" + missing.join("·") + ") 선행 보완 필요",
        desc:
          "총점이 높더라도 감정 역량 또는 매입 운전자금 여력이 2점 이하이면 금거래소 운영 시 즉시 손실·자금 경색 위험이 큽니다. 해당 항목을 최소 3~4점 수준까지 끌어올린 뒤 전환·개업을 검토하세요."
      };
    } else if (appraisalScore === 3 || capitalScore === 3 || opsScore <= 2) {
      goldGate = {
        quickLabel: "제한 진입·보강 권장",
        quickCls: "is-warn",
        tone: "is-warn",
        title: "소규모 매입 한도 내 단계적 진입 검토 (감정·자금·위험관리 보강 권장)",
        desc:
          "감정과 자금의 최소 기준은 넘겼으나 여유가 크지 않습니다. 일 매입 한도와 회수기간을 보수적으로 제한하고, 감정 장비·보안 보험을 보완하며 운영하는 것이 안전합니다."
      };
    } else {
      goldGate = {
        quickLabel: "핵심 요건 충족",
        quickCls: "is-ok",
        tone: "is-ok",
        title: "금거래소 별도 핵심 요건(감정·자금·위험관리) 충족",
        desc:
          "감정 및 상품지식(4점 이상), 자기자본 여력(4점 이상), 운영·위험관리(3점 이상) 기준을 모두 충족합니다. 실제 매입 규모에 맞춘 운전자금·보험 한도만 최종 확인하세요."
      };
    }

    return {
      totalRaw: totalRaw,
      score100: score100,
      avgScore: avgScore,
      judgment: judgment,
      priorityDomains: priorityDomains,
      secondaryDomains: secondaryDomains,
      goldChecks: goldChecks,
      goldGate: goldGate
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
     Render Input Criteria Cards
     ======================================================================== */
  function buildCriteriaDom() {
    el.criteriaList.innerHTML = DOMAINS.map(function (d) {
      const buttons = [1, 2, 3, 4, 5]
        .map(function (n) {
          return (
            '<button type="button" class="score-btn" data-domain="' +
            d.key +
            '" data-score="' +
            n +
            '" aria-label="' +
            escapeHtml(d.name) +
            " " +
            n +
            '점">' +
            n +
            "점</button>"
          );
        })
        .join("");

      const goldTag = d.goldCritical
        ? '<span class="criterion-gold-note">· 금거래소 별도점검</span>'
        : "";

      return (
        '<div class="criterion-item" data-criterion="' + d.key + '">' +
          '<div class="criterion-top">' +
            '<label for="range-' + d.key + '" class="criterion-name">' +
              escapeHtml(d.name) +
              goldTag +
            "</label>" +
            '<span id="scoreText-' + d.key + '" class="criterion-score-text num"></span>' +
          "</div>" +
          '<div class="score-btn-group" role="group" aria-label="' + escapeHtml(d.name) + ' 점수 선택">' +
            buttons +
          "</div>" +
          '<input id="range-' + d.key + '" type="range" class="range-slider" min="1" max="5" step="1" value="' + d.defaultScore + '" data-domain="' + d.key + '" aria-label="' + escapeHtml(d.name) + ' 슬라이더" />' +
          '<p id="rubric-' + d.key + '" class="criterion-rubric"></p>' +
        "</div>"
      );
    }).join("");
  }

  function syncCriteriaControls() {
    DOMAINS.forEach(function (d) {
      const score = clampScore(state.scores[d.key]);
      const meta = getScoreLabel(score);

      const scoreTextEl = document.getElementById("scoreText-" + d.key);
      const rangeEl = document.getElementById("range-" + d.key);
      const rubricEl = document.getElementById("rubric-" + d.key);

      if (scoreTextEl) {
        scoreTextEl.textContent = score + " / 5점 · " + meta.text;
        scoreTextEl.className = "criterion-score-text num " + meta.cls;
      }
      if (rangeEl) {
        rangeEl.value = String(score);
      }
      if (rubricEl) {
        rubricEl.textContent = d.rubrics[score];
      }

      const btns = el.criteriaList.querySelectorAll('button.score-btn[data-domain="' + d.key + '"]');
      btns.forEach(function (btn) {
        const val = Number(btn.dataset.score);
        const isSelected = val === score;
        btn.classList.toggle("is-selected", isSelected);
        btn.classList.toggle("is-low", isSelected && val <= IMPROVEMENT_MAX_SCORE);
        btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      });
    });

    updateActivePreset();
  }

  function updateActivePreset() {
    el.presetBtns.forEach(function (btn) {
      const preset = PRESETS[btn.dataset.preset];
      const matches =
        preset &&
        DOMAINS.every(function (d) {
          return preset.scores[d.key] === state.scores[d.key];
        });
      btn.classList.toggle("is-active", Boolean(matches));
      btn.setAttribute("aria-pressed", matches ? "true" : "false");
    });
  }

  /* ========================================================================
     Render Diagnosis Result & Gold Exchange Separate Check
     ======================================================================== */
  function renderResult(res) {
    const scoreText = Math.round(res.score100) + "점";
    el.formulaReadout.textContent = res.totalRaw + " ÷ 25 × 100 = " + scoreText;
    el.totalScoreVal.textContent = scoreText;
    el.rawScoreText.textContent = "/ 100점 (" + res.totalRaw + " / 25점)";

    el.scoreHero.className = "score-hero " + res.judgment.tone;
    el.verdictTitle.textContent = res.judgment.label;
    el.verdictTitle.className = "verdict-title " + res.judgment.tone;
    el.verdictDesc.textContent = res.judgment.desc;

    el.gaugeFill.style.width = res.score100.toFixed(1) + "%";
    el.gaugeFill.className = "gauge-fill " + res.judgment.tone;

    el.avgScoreVal.textContent = res.avgScore.toFixed(1) + " / 5.0점";

    if (res.priorityDomains.length > 0) {
      el.priorityCountVal.textContent = res.priorityDomains.length + "개 영역";
      el.priorityCountVal.className = "summary-val is-danger num";
      el.priorityNamesSub.textContent = res.priorityDomains
        .map(function (d) {
          return d.name;
        })
        .join(" · ");
    } else {
      el.priorityCountVal.textContent = "없음 (0개)";
      el.priorityCountVal.className = "summary-val is-ok num";
      el.priorityNamesSub.textContent =
        res.secondaryDomains.length > 0
          ? "3점 보통 영역: " + res.secondaryDomains.map(function (d) { return d.shortName; }).join("·")
          : "전 영역 4점 이상 양호";
    }

    el.goldGateQuickVal.textContent = res.goldGate.quickLabel;
    el.goldGateQuickVal.className = "summary-val " + res.goldGate.quickCls;
    el.goldGateQuickSub.textContent =
      "감정 " + state.scores.appraisal + "점 · 자금 " + state.scores.capital + "점 · 위험관리 " + state.scores.operations + "점";

    // Priority Improvement Areas List
    el.priorityRuleLabel.textContent = "제안 기준: " + IMPROVEMENT_MAX_SCORE + "점 이하 영역";
    if (res.priorityDomains.length > 0) {
      el.priorityList.innerHTML = res.priorityDomains
        .map(function (d) {
          const s = state.scores[d.key];
          return (
            '<div class="priority-item">' +
              '<div class="priority-item-head">' +
                '<span class="priority-item-name">' + escapeHtml(d.name) + "</span>" +
                '<span class="priority-item-score num">' + s + " / 5점 · 우선 보완</span>" +
              "</div>" +
              '<p class="priority-item-guide">' + escapeHtml(d.actionGuide) + "</p>" +
            "</div>"
          );
        })
        .join("");
    } else if (res.secondaryDomains.length > 0) {
      el.priorityList.innerHTML =
        '<div class="priority-item priority-item--ok">' +
          '<div class="priority-item-head">' +
            '<span class="priority-item-name">2점 이하 우선 보완영역 없음</span>' +
            '<span class="priority-item-score">기초 충족</span>' +
          "</div>" +
          '<p class="priority-item-guide">모든 영역이 3점 이상입니다. 아래 3점 영역을 4점 이상으로 끌어올리면 창업 안정성이 더욱 높아집니다.</p>' +
        "</div>" +
        res.secondaryDomains
          .map(function (d) {
            return (
              '<div class="priority-item priority-item--mid">' +
                '<div class="priority-item-head">' +
                  '<span class="priority-item-name">' + escapeHtml(d.name) + " (추가 강화 권장)</span>" +
                  '<span class="priority-item-score num">3 / 5점</span>' +
                "</div>" +
                '<p class="priority-item-guide">' + escapeHtml(d.actionGuide) + "</p>" +
              "</div>"
            );
          })
          .join("");
    } else {
      el.priorityList.innerHTML =
        '<div class="priority-item priority-item--ok">' +
          '<div class="priority-item-head">' +
            '<span class="priority-item-name">전 영역 4점 이상 · 우선 보완영역 없음</span>' +
            '<span class="priority-item-score">준비 양호</span>' +
          "</div>" +
          '<p class="priority-item-guide">5개 핵심 영역이 모두 4점 이상으로 균형 있게 준비되었습니다. 실제 개업 전 법률·행정 절차와 자금 집행 일정을 최종 확인하세요.</p>' +
        "</div>";
    }

    // Gold Exchange Independent Inspection
    el.goldGateBanner.className = "gold-gate-banner " + res.goldGate.tone;
    el.goldGateTitle.textContent = res.goldGate.title;
    el.goldGateDesc.textContent = res.goldGate.desc;

    el.goldCheckList.innerHTML = res.goldChecks
      .map(function (c) {
        return (
          '<div class="gold-check-item">' +
            '<div class="gold-check-head">' +
              '<span class="gold-check-name">' + escapeHtml(c.name) + "</span>" +
              '<span class="gold-check-status num ' + c.status.cls + '">' +
                c.score + "점 · " + escapeHtml(c.status.label) +
              "</span>" +
            "</div>" +
            '<p class="gold-check-detail">' + escapeHtml(c.detail) + "</p>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ========================================================================
     Inline SVG Pentagon Radar Chart & Domain Bars
     ======================================================================== */
  function renderRadarAndBars() {
    const cx = 200;
    const cy = 168;
    const maxR = 104;
    const count = DOMAINS.length;

    function getPoint(index, scoreVal) {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
      const r = (scoreVal / 5) * maxR;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle)
      };
    }

    const svgParts = [];

    // Concentric pentagons (1 to 5)
    for (let ring = 1; ring <= 5; ring++) {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const p = getPoint(i, ring);
        pts.push(p.x.toFixed(1) + "," + p.y.toFixed(1));
      }
      const isRef = ring === 3;
      svgParts.push(
        '<polygon points="' +
          pts.join(" ") +
          '" fill="none" stroke="' +
          (isRef ? "var(--radar-ref)" : "var(--radar-grid)") +
          '" stroke-width="' +
          (isRef ? "1.4" : "1") +
          '"' +
          (isRef ? ' stroke-dasharray="4 3"' : "") +
        " />"
      );
    }

    // Axis spokes + Labels
    DOMAINS.forEach(function (d, i) {
      const outer = getPoint(i, 5);
      svgParts.push(
        '<line x1="' + cx + '" y1="' + cy + '" x2="' + outer.x.toFixed(1) + '" y2="' + outer.y.toFixed(1) + '" stroke="var(--radar-grid)" stroke-width="1" />'
      );

      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
      const labelR = maxR + 28;
      const lx = cx + labelR * Math.cos(angle);
      const ly = cy + labelR * Math.sin(angle);
      const anchor = Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end";
      const score = state.scores[d.key];
      const scoreFill = score <= IMPROVEMENT_MAX_SCORE ? "var(--status-danger)" : "var(--ink-primary)";

      svgParts.push(
        '<text x="' + lx.toFixed(1) + '" y="' + (ly - 2).toFixed(1) + '" text-anchor="' + anchor + '" font-size="11.5" font-weight="600" fill="var(--ink-secondary)">' +
          escapeHtml(d.shortName) +
        "</text>"
      );
      svgParts.push(
        '<text x="' + lx.toFixed(1) + '" y="' + (ly + 13).toFixed(1) + '" text-anchor="' + anchor + '" font-size="11.5" font-weight="700" fill="' + scoreFill + '" style="font-variant-numeric:tabular-nums;">' +
          score + "점" +
        "</text>"
      );
    });

    // User Score Polygon
    const dataPts = DOMAINS.map(function (d, i) {
      const p = getPoint(i, state.scores[d.key]);
      return p.x.toFixed(1) + "," + p.y.toFixed(1);
    });

    svgParts.push(
      '<polygon points="' + dataPts.join(" ") + '" fill="var(--radar-fill)" stroke="var(--radar-stroke)" stroke-width="2.4" stroke-linejoin="round" />'
    );

    // Vertex Dots
    DOMAINS.forEach(function (d, i) {
      const s = state.scores[d.key];
      const p = getPoint(i, s);
      const dotFill = s <= IMPROVEMENT_MAX_SCORE ? "var(--status-danger)" : "var(--radar-stroke)";
      svgParts.push(
        '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.5" fill="' + dotFill + '" stroke="var(--bg-card)" stroke-width="2" />'
      );
    });

    el.radarChart.innerHTML = svgParts.join("");

    // Domain Bar Summary
    el.domainBars.innerHTML = DOMAINS.map(function (d) {
      const s = state.scores[d.key];
      const pct = (s / 5) * 100;
      const meta = getScoreLabel(s);
      const fillCls = s <= 2 ? "is-danger" : s === 3 ? "is-warn" : s === 5 ? "is-ok" : "";
      return (
        '<div class="domain-bar-row">' +
          '<span class="domain-bar-name">' + escapeHtml(d.name) + "</span>" +
          '<div class="domain-bar-track"><div class="domain-bar-fill ' + fillCls + '" style="width: ' + pct + '%;"></div></div>' +
          '<span class="domain-bar-val num">' + s + "점 · " + escapeHtml(meta.text) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  /* ========================================================================
     Saved History (localStorage)
     ======================================================================== */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.history = parsed.slice(0, 12);
        }
      }
    } catch (_err) {
      state.history = [];
    }
  }

  function persistHistory() {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(state.history));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function formatStamp(ts) {
    const d = new Date(ts);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return m + "/" + day + " " + hh + ":" + mm;
  }

  function saveCurrentHistory() {
    const res = evaluateReadiness(state.scores);
    const entry = {
      id: String(Date.now()) + "_" + Math.floor(Math.random() * 1000),
      label: (state.history.length + 1) + "차 진단 (" + formatStamp(Date.now()) + ")",
      scores: Object.assign({}, state.scores),
      totalRaw: res.totalRaw,
      score100: Math.round(res.score100),
      verdict: res.judgment.label,
      tone: res.judgment.tone,
      priorities:
        res.priorityDomains.length > 0
          ? res.priorityDomains.map(function (d) { return d.shortName; }).join("·")
          : "없음",
      goldQuick: res.goldGate.quickLabel,
      goldCls: res.goldGate.quickCls
    };
    state.history.unshift(entry);
    if (state.history.length > 12) {
      state.history = state.history.slice(0, 12);
    }
    persistHistory();
    renderHistory();
    showFeedback("현재 진단 결과를 이력에 저장했습니다.");
  }

  function toneToValClass(tone) {
    if (tone === "is-ok") return "val-ok";
    if (tone === "is-accent") return "val-accent";
    if (tone === "is-warn") return "val-warn";
    return "val-danger";
  }

  function renderHistory() {
    const list = state.history;
    const hasItems = list.length > 0;
    el.historyEmpty.hidden = hasItems;
    el.historyTableWrap.hidden = !hasItems;
    el.clearHistoryBtn.hidden = !hasItems;

    if (!hasItems) {
      el.historyTableBody.innerHTML = "";
      return;
    }

    el.historyTableBody.innerHTML = list
      .map(function (item) {
        return (
          "<tr>" +
            "<td>" + escapeHtml(item.label) + "</td>" +
            '<td class="num ' + toneToValClass(item.tone) + '">' + item.score100 + "점</td>" +
            '<td class="num">' + item.totalRaw + " / 25</td>" +
            '<td class="' + toneToValClass(item.tone) + '">' + escapeHtml(item.verdict) + "</td>" +
            "<td>" + escapeHtml(item.priorities) + "</td>" +
            '<td class="' + toneToValClass(item.goldCls) + '">' + escapeHtml(item.goldQuick) + "</td>" +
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

  function buildCopyText(res) {
    const domainLines = DOMAINS.map(function (d) {
      return "- " + d.name + ": " + state.scores[d.key] + " / 5점";
    });
    const priorityText =
      res.priorityDomains.length > 0
        ? res.priorityDomains.map(function (d) { return d.name + "(" + state.scores[d.key] + "점)"; }).join(", ")
        : "없음 (2점 이하 없음)";

    return [
      "[창업자 준비도 간이 진단표 (51-4 / 295쪽)]",
      "총점: " + Math.round(res.score100) + "점 / 100점 (합계 " + res.totalRaw + " ÷ 25 × 100)",
      "종합 판정: " + res.judgment.label,
      "우선 보완영역(2점 이하): " + priorityText,
      "",
      "[영역별 점수]",
      domainLines.join("\n"),
      "",
      "[금거래소 별도 핵심 점검 (총점과 독립)]",
      "- 종합: " + res.goldGate.quickLabel,
      "- 감정 및 상품지식: " + state.scores.appraisal + "점 (" + res.goldChecks[0].status.label + ")",
      "- 자기자본 여력: " + state.scores.capital + "점 (" + res.goldChecks[1].status.label + ")",
      "- 운영 및 위험관리: " + state.scores.operations + "점 (" + res.goldChecks[2].status.label + ")"
    ].join("\n");
  }

  function copyResults() {
    const res = evaluateReadiness(state.scores);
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
  function renderAll() {
    syncCriteriaControls();
    const res = evaluateReadiness(state.scores);
    renderResult(res);
    renderRadarAndBars();
  }

  function applyScores(nextScores) {
    DOMAINS.forEach(function (d) {
      state.scores[d.key] = clampScore(nextScores[d.key]);
    });
    renderAll();
  }

  function bindEvents() {
    el.themeToggle.addEventListener("click", cycleTheme);

    // 1~5 score buttons (event delegation)
    el.criteriaList.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button.score-btn[data-domain]");
      if (!btn) return;
      const key = btn.dataset.domain;
      const val = clampScore(btn.dataset.score);
      state.scores[key] = val;
      renderAll();
    });

    // Range sliders (event delegation)
    el.criteriaList.addEventListener("input", function (evt) {
      const range = evt.target.closest("input.range-slider[data-domain]");
      if (!range) return;
      const key = range.dataset.domain;
      state.scores[key] = clampScore(range.value);
      renderAll();
    });

    // Presets
    el.presetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const preset = PRESETS[btn.dataset.preset];
        if (!preset) return;
        applyScores(preset.scores);
        showFeedback("'" + preset.label + "' 조건을 적용했습니다.");
      });
    });

    // Action buttons
    el.copyBtn.addEventListener("click", copyResults);
    el.saveHistoryBtn.addEventListener("click", saveCurrentHistory);
    el.saveHistoryTopBtn.addEventListener("click", saveCurrentHistory);
    el.saveFirstHistoryBtn.addEventListener("click", saveCurrentHistory);

    el.resetBtn.addEventListener("click", function () {
      applyScores(PRESETS.textbook.scores);
      showFeedback("교재 기본값(2/3/2/3/3 · 52점)으로 초기화했습니다.");
    });

    // History table load / delete
    el.historyTableBody.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === "load") {
        const found = state.history.find(function (h) {
          return h.id === id;
        });
        if (found && found.scores) {
          applyScores(found.scores);
          showFeedback("'" + found.label + "' 점수를 불러왔습니다.");
        }
      } else if (action === "delete") {
        state.history = state.history.filter(function (h) {
          return h.id !== id;
        });
        persistHistory();
        renderHistory();
      }
    });

    el.clearHistoryBtn.addEventListener("click", function () {
      state.history = [];
      persistHistory();
      renderHistory();
      showFeedback("저장된 진단 이력을 모두 삭제했습니다.");
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */
  function init() {
    loadTheme();
    loadHistory();
    buildCriteriaDom();
    bindEvents();
    renderAll();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
