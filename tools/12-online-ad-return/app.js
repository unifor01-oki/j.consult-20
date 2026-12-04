/* ==========================================================================
   P12 온라인 광고 성과 시뮬레이션 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 39-5. 온라인 광고 수익성 계산기 / 227쪽
   제안 경로: /tools/12-online-ad-return/
   ========================================================================== */

(function () {
  'use strict';

  const MINUS_SIGN = '\u2212';
  const STORAGE_THEME_KEY = 'p12_online_ad_return_theme_v1';

  /**
   * 온라인 광고 채널별 기본 가정값
   * - 'textbook': 교재 227쪽 검수 예시 기본값 (클릭 1,000, 문의 100, 구매 20, 매출 600만원, 차감 후 50만원)
   * - 나머지 6개 채널은 귀금속·소매 매장에서 자주 활용하는 대표 온라인 광고 채널별 임의 가정 예시(직접 수정 가능)
   */
  const CHANNEL_TEMPLATES = [
    {
      id: 'textbook',
      name: '교재 기본',
      shortSub: '227쪽 검수 기준',
      isTextbook: true,
      includedInMix: true,
      desc: '교재 39-5 기본 가정값입니다. 클릭 1,000 · 문의 100 · 구매 20 · 매출 600만원 · 차감 후 공헌이익 50만원이 산출됩니다.',
      defaults: {
        adBudget: 1000000,
        cpc: 1000,
        aov: 300000,
        marginRate: 25,
        clickToInquiry: 10,
        inquiryToPurchase: 20,
      },
    },
    {
      id: 'naver_search',
      name: '네이버 검색·플레이스',
      shortSub: '지역·구매의도 검색',
      isTextbook: false,
      includedInMix: true,
      desc: '지역명·금매입·주얼리 등 목적성 검색 유입(임의 가정 예시). CPC는 다소 높지만 전화·예약 문의 및 매장 방문 전환율이 높습니다.',
      defaults: {
        adBudget: 1000000,
        cpc: 1500,
        aov: 450000,
        marginRate: 20,
        clickToInquiry: 12,
        inquiryToPurchase: 25,
      },
    },
    {
      id: 'meta_insta',
      name: '인스타그램·메타',
      shortSub: '피드·릴스 탐색형',
      isTextbook: false,
      includedInMix: true,
      desc: '디자인 주얼리·선물 수요 발굴용 SNS 광고(임의 가정 예시). 클릭 단가는 낮지만 탐색형 유입이라 클릭→문의 전환율이 상대적으로 낮습니다.',
      defaults: {
        adBudget: 1000000,
        cpc: 550,
        aov: 250000,
        marginRate: 35,
        clickToInquiry: 4.5,
        inquiryToPurchase: 18,
      },
    },
    {
      id: 'karrot_local',
      name: '당근마켓 지역광고',
      shortSub: '반경 3~5km 동네',
      isTextbook: false,
      includedInMix: true,
      desc: '매장 인근 동네 주민 대상 금매입·수선·선물 홍보(임의 가정 예시). 낮은 클릭 비용과 높은 근거리 방문 문의가 특징입니다.',
      defaults: {
        adBudget: 500000,
        cpc: 350,
        aov: 220000,
        marginRate: 30,
        clickToInquiry: 7,
        inquiryToPurchase: 22,
      },
    },
    {
      id: 'youtube_shorts',
      name: '유튜브 쇼츠·영상',
      shortSub: '시세·신뢰 콘텐츠',
      isTextbook: false,
      includedInMix: false,
      desc: '금 시세 해설·제작 과정 영상으로 신뢰를 쌓는 브랜딩형 광고(임의 가정 예시). 클릭 전환은 낮으나 상담 진입 시 객단가가 높은 편입니다.',
      defaults: {
        adBudget: 1200000,
        cpc: 700,
        aov: 600000,
        marginRate: 25,
        clickToInquiry: 3,
        inquiryToPurchase: 25,
      },
    },
    {
      id: 'kakao_biz',
      name: '카카오 비즈·채널',
      shortSub: '단골 리타깃팅',
      isTextbook: false,
      includedInMix: false,
      desc: '기존 상담 고객·카카오 채널 친구 대상 시세 안내 및 행사 발송(임의 가정 예시). 기존 신뢰 덕분에 문의→구매 전환율이 높습니다.',
      defaults: {
        adBudget: 600000,
        cpc: 450,
        aov: 320000,
        marginRate: 30,
        clickToInquiry: 8,
        inquiryToPurchase: 30,
      },
    },
    {
      id: 'naver_shopping',
      name: '스마트스토어 쇼핑검색',
      shortSub: '온라인 즉시 결제',
      isTextbook: false,
      includedInMix: false,
      desc: '네이버 쇼핑 검색 결과 상단 노출형(임의 가정 예시). 상품 비교 후 상세페이지 유입·장바구니/톡톡 문의를 거쳐 온라인 구매로 이어집니다.',
      defaults: {
        adBudget: 1000000,
        cpc: 850,
        aov: 180000,
        marginRate: 30,
        clickToInquiry: 8,
        inquiryToPurchase: 25,
      },
    },
  ];

  /** 상태: 채널별 독립 입력값 + 미디어 믹스 포함 여부 */
  const state = {
    activeChannelId: 'textbook',
    channels: {},
  };

  function initChannelState() {
    CHANNEL_TEMPLATES.forEach(function (tpl) {
      state.channels[tpl.id] = {
        adBudget: String(tpl.defaults.adBudget),
        cpc: String(tpl.defaults.cpc),
        aov: String(tpl.defaults.aov),
        marginRate: String(tpl.defaults.marginRate),
        clickToInquiry: String(tpl.defaults.clickToInquiry),
        inquiryToPurchase: String(tpl.defaults.inquiryToPurchase),
        includedInMix: tpl.includedInMix,
      };
    });
  }

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    channelTabs: document.getElementById('channel-tabs'),
    channelInfoBar: document.getElementById('channel-info-bar'),

    globalError: document.getElementById('global-error'),
    inputBudget: document.getElementById('input-budget'),
    inputCpc: document.getElementById('input-cpc'),
    inputAov: document.getElementById('input-aov'),
    selectMargin: document.getElementById('select-margin'),
    inputMarginCustom: document.getElementById('input-margin-custom'),
    sliderClickInq: document.getElementById('slider-click-inq'),
    inputClickInq: document.getElementById('input-click-inq'),
    sliderInqPur: document.getElementById('slider-inq-pur'),
    inputInqPur: document.getElementById('input-inq-pur'),

    hintBudgetMan: document.getElementById('hint-budget-man'),
    hintAovMan: document.getElementById('hint-aov-man'),
    errBudget: document.getElementById('err-budget'),
    errCpc: document.getElementById('err-cpc'),
    errAov: document.getElementById('err-aov'),
    errMargin: document.getElementById('err-margin'),
    errClickInq: document.getElementById('err-click-inq'),
    errInqPur: document.getElementById('err-inq-pur'),

    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),
    btnResetAll: document.getElementById('btn-reset-all'),

    // Hero results
    heroRevenue: document.getElementById('hero-revenue'),
    heroRevenueSub: document.getElementById('hero-revenue-sub'),
    heroProfitTile: document.getElementById('hero-profit-tile'),
    heroProfit: document.getElementById('hero-profit'),
    heroProfitSub: document.getElementById('hero-profit-sub'),

    // 3-step funnel cards
    funnelClicks: document.getElementById('funnel-clicks'),
    funnelClicksMeta: document.getElementById('funnel-clicks-meta'),
    funnelInquiries: document.getElementById('funnel-inquiries'),
    funnelInquiriesMeta: document.getElementById('funnel-inquiries-meta'),
    funnelPurchases: document.getElementById('funnel-purchases'),
    funnelPurchasesMeta: document.getElementById('funnel-purchases-meta'),

    // Funnel bars
    fbarClickFill: document.getElementById('fbar-click-fill'),
    fbarClickVal: document.getElementById('fbar-click-val'),
    fbarInqFill: document.getElementById('fbar-inq-fill'),
    fbarInqVal: document.getElementById('fbar-inq-val'),
    fbarPurFill: document.getElementById('fbar-pur-fill'),
    fbarPurVal: document.getElementById('fbar-pur-val'),

    // P&L breakdown
    pnlRevVal: document.getElementById('pnl-rev-val'),
    pnlRevFormula: document.getElementById('pnl-rev-formula'),
    pnlContribVal: document.getElementById('pnl-contrib-val'),
    pnlContribFormula: document.getElementById('pnl-contrib-formula'),
    pnlAdVal: document.getElementById('pnl-ad-val'),
    pnlNetVal: document.getElementById('pnl-net-val'),
    pnlNetFormula: document.getElementById('pnl-net-formula'),

    // Efficiency strip
    kpiRoas: document.getElementById('kpi-roas'),
    kpiRoasSub: document.getElementById('kpi-roas-sub'),
    kpiTotalCvr: document.getElementById('kpi-total-cvr'),
    kpiTotalCvrSub: document.getElementById('kpi-total-cvr-sub'),
    kpiCpa: document.getElementById('kpi-cpa'),
    kpiCpaSub: document.getElementById('kpi-cpa-sub'),
    kpiMaxCpc: document.getElementById('kpi-max-cpc'),
    kpiMaxCpcSub: document.getElementById('kpi-max-cpc-sub'),

    // Multi-channel mix table
    mixTableBody: document.getElementById('mix-table-body'),
    mixTableFoot: document.getElementById('mix-table-foot'),
    btnCopyMix: document.getElementById('btn-copy-mix'),

    // Sensitivity matrix
    matrixHead: document.getElementById('matrix-head'),
    matrixBody: document.getElementById('matrix-body'),
    matrixCaption: document.getElementById('matrix-caption'),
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

  function formatManwonHint(value) {
    if (!Number.isFinite(value)) return '';
    const man = value / 10000;
    const absMan = Math.abs(man);
    const formatted = absMan.toLocaleString('ko-KR', {
      minimumFractionDigits: Number.isInteger(absMan) ? 0 : 1,
      maximumFractionDigits: 1,
    });
    return (value < 0 ? MINUS_SIGN : '') + formatted + '만원';
  }

  /** 기대건수: 소수점 허용(최대 2자리), 정수이면 소수점 생략 */
  function formatCount(value) {
    if (!Number.isFinite(value)) return '—';
    const rounded = Math.round(value * 100) / 100;
    return rounded.toLocaleString('ko-KR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  function formatPercent(value, digits) {
    if (!Number.isFinite(value)) return '—';
    const d = typeof digits === 'number' ? digits : 1;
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
     Core Calculation Engine
     ======================================================================== */
  function calculateChannel(chState) {
    const errors = {
      adBudget: '',
      cpc: '',
      aov: '',
      marginRate: '',
      clickToInquiry: '',
      inquiryToPurchase: '',
    };

    const adBudget = parseNumeric(chState.adBudget);
    const cpc = parseNumeric(chState.cpc);
    const aov = parseNumeric(chState.aov);
    const marginRate = parseNumeric(chState.marginRate);
    const clickToInquiry = parseNumeric(chState.clickToInquiry);
    const inquiryToPurchase = parseNumeric(chState.inquiryToPurchase);

    if (!Number.isFinite(adBudget) || adBudget < 0) {
      errors.adBudget = '0원 이상의 광고비를 입력해 주세요.';
    }
    // [구현 시 확인] 클릭당 비용이 0이면 계산하지 않는다.
    if (!Number.isFinite(cpc) || cpc <= 0) {
      errors.cpc = '클릭당 비용(CPC)이 0원 이하이면 클릭 수를 계산할 수 없습니다.';
    }
    if (!Number.isFinite(aov) || aov < 0) {
      errors.aov = '0원 이상의 평균 객단가를 입력해 주세요.';
    }
    if (!Number.isFinite(marginRate) || marginRate < 0 || marginRate > 100) {
      errors.marginRate = '공헌이익률은 0~100% 범위로 입력해 주세요.';
    }
    if (!Number.isFinite(clickToInquiry) || clickToInquiry < 0 || clickToInquiry > 100) {
      errors.clickToInquiry = '클릭→문의 전환율은 0~100% 범위로 입력해 주세요.';
    }
    if (!Number.isFinite(inquiryToPurchase) || inquiryToPurchase < 0 || inquiryToPurchase > 100) {
      errors.inquiryToPurchase = '문의→구매 전환율은 0~100% 범위로 입력해 주세요.';
    }

    if (Object.values(errors).some(Boolean)) {
      return { valid: false, errors };
    }

    // 기대건수는 소수 허용 (중간 반올림 없이 계산)
    const clicks = adBudget / cpc;
    const inquiries = clicks * (clickToInquiry / 100);
    const purchases = inquiries * (inquiryToPurchase / 100);
    const revenue = purchases * aov;
    const grossContribution = revenue * (marginRate / 100);
    const netContribution = grossContribution - adBudget;

    const totalCvr = (clickToInquiry / 100) * (inquiryToPurchase / 100) * 100;
    const roas = adBudget > 0 ? (revenue / adBudget) * 100 : NaN;
    const breakevenRoas = marginRate > 0 ? (100 / marginRate) * 100 : NaN;
    const cpl = inquiries > 0 ? adBudget / inquiries : NaN;
    const cpa = purchases > 0 ? adBudget / purchases : NaN;
    const maxCpc = aov * (marginRate / 100) * (clickToInquiry / 100) * (inquiryToPurchase / 100);

    return {
      valid: true,
      errors,
      adBudget,
      cpc,
      aov,
      marginRate,
      clickToInquiry,
      inquiryToPurchase,
      clicks,
      inquiries,
      purchases,
      revenue,
      grossContribution,
      netContribution,
      totalCvr,
      roas,
      breakevenRoas,
      cpl,
      cpa,
      maxCpc,
    };
  }

  /* ========================================================================
     Rendering Helpers
     ======================================================================== */
  function getActiveTemplate() {
    return (
      CHANNEL_TEMPLATES.find(function (t) {
        return t.id === state.activeChannelId;
      }) || CHANNEL_TEMPLATES[0]
    );
  }

  function getActiveChannelState() {
    return state.channels[state.activeChannelId];
  }

  function renderChannelTabs() {
    let html = '';
    CHANNEL_TEMPLATES.forEach(function (tpl) {
      const selected = tpl.id === state.activeChannelId;
      html +=
        '<button type="button" class="channel-tab" role="tab" aria-selected="' +
        String(selected) +
        '" data-channel-id="' +
        tpl.id +
        '">' +
        '<span class="channel-tab-name">' +
        tpl.name +
        '</span>' +
        '<span class="channel-tab-sub">' +
        tpl.shortSub +
        '</span>' +
        '</button>';
    });
    els.channelTabs.innerHTML = html;

    const tpl = getActiveTemplate();
    const badge = tpl.isTextbook ? '교재 227쪽 원본 기본값' : '실무 참고용 임의 가정 예시 · 자유 수정 가능';
    els.channelInfoBar.innerHTML =
      '<span><strong>' +
      tpl.name +
      ':</strong> ' +
      tpl.desc +
      '</span><span class="channel-info-meta">' +
      badge +
      '</span>';
  }

  function populateMarginSelect() {
    let html = '';
    for (let m = 5; m <= 80; m += 5) {
      html += '<option value="' + m + '">' + m + '%</option>';
    }
    html += '<option value="custom">직접 입력</option>';
    els.selectMargin.innerHTML = html;
  }

  function syncInputsFromActiveChannel() {
    const ch = getActiveChannelState();
    els.inputBudget.value = ch.adBudget;
    els.inputCpc.value = ch.cpc;
    els.inputAov.value = ch.aov;
    els.inputMarginCustom.value = ch.marginRate;

    const numMargin = parseNumeric(ch.marginRate);
    const isPresetMargin =
      Number.isFinite(numMargin) && numMargin >= 5 && numMargin <= 80 && numMargin % 5 === 0;
    els.selectMargin.value = isPresetMargin ? String(numMargin) : 'custom';

    els.inputClickInq.value = ch.clickToInquiry;
    els.inputInqPur.value = ch.inquiryToPurchase;
  }

  function updateSliderBackground(sliderEl, val, min, max) {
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

  function setFieldError(inputEl, errEl, msg) {
    if (!inputEl || !errEl) return;
    errEl.textContent = msg || '';
    inputEl.classList.toggle('is-invalid', Boolean(msg));
  }

  function renderInvalidActive(errors) {
    const firstErr = Object.values(errors).find(Boolean) || '입력값을 확인해 주세요.';
    els.globalError.textContent = firstErr;
    els.globalError.classList.remove('is-hidden');

    els.heroRevenue.textContent = '—';
    els.heroRevenueSub.textContent = '계산 불가';
    els.heroProfit.textContent = '—';
    els.heroProfitSub.textContent = firstErr;
    els.heroProfitTile.classList.remove('is-profit-pos', 'is-profit-neg');

    els.funnelClicks.textContent = '—';
    els.funnelClicksMeta.textContent = '—';
    els.funnelInquiries.textContent = '—';
    els.funnelInquiriesMeta.textContent = '—';
    els.funnelPurchases.textContent = '—';
    els.funnelPurchasesMeta.textContent = '—';

    els.fbarClickFill.style.width = '0%';
    els.fbarClickVal.textContent = '—';
    els.fbarInqFill.style.width = '0%';
    els.fbarInqVal.textContent = '—';
    els.fbarPurFill.style.width = '0%';
    els.fbarPurVal.textContent = '—';

    els.pnlRevVal.textContent = '—';
    els.pnlRevFormula.textContent = '—';
    els.pnlContribVal.textContent = '—';
    els.pnlContribFormula.textContent = '—';
    els.pnlAdVal.textContent = '—';
    els.pnlNetVal.textContent = '—';
    els.pnlNetVal.classList.remove('is-pos', 'is-neg');
    els.pnlNetFormula.textContent = '—';

    els.kpiRoas.textContent = '—';
    els.kpiRoasSub.textContent = '—';
    els.kpiTotalCvr.textContent = '—';
    els.kpiTotalCvrSub.textContent = '—';
    els.kpiCpa.textContent = '—';
    els.kpiCpaSub.textContent = '—';
    els.kpiMaxCpc.textContent = '—';
    els.kpiMaxCpcSub.textContent = '—';

    els.matrixHead.innerHTML = '';
    els.matrixBody.innerHTML =
      '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:16px;">유효한 클릭당 비용(0원 초과)과 조건을 입력하면 민감도 분석표가 표시됩니다.</td></tr>';

    els.btnCopy.disabled = true;
    els.btnCopyTop.disabled = true;
  }

  function renderValidActive(res) {
    els.globalError.classList.add('is-hidden');
    els.btnCopy.disabled = false;
    els.btnCopyTop.disabled = false;

    const roundedNet = Math.round(res.netContribution);

    // 1. Hero Revenue & Net Contribution
    els.heroRevenue.textContent = formatKrw(res.revenue);
    els.heroRevenueSub.textContent =
      formatManwonHint(res.revenue) + ' · 예상 구매 ' + formatCount(res.purchases) + '건';

    els.heroProfit.textContent = formatKrw(res.netContribution);
    els.heroProfitTile.classList.remove('is-profit-pos', 'is-profit-neg');
    if (roundedNet < 0) {
      els.heroProfitTile.classList.add('is-profit-neg');
      els.heroProfitSub.textContent =
        formatManwonHint(res.netContribution) + ' · 광고비 회수 미달 (적자)';
    } else if (roundedNet > 0) {
      els.heroProfitTile.classList.add('is-profit-pos');
      els.heroProfitSub.textContent =
        formatManwonHint(res.netContribution) + ' · 광고비 차감 후 순공헌 흑자';
    } else {
      els.heroProfitSub.textContent = '손익분기점 일치 (차감 후 0원)';
    }

    // 2. 3-Step Funnel Cards
    els.funnelClicks.textContent = formatCount(res.clicks) + '건';
    els.funnelClicksMeta.textContent =
      formatManwonHint(res.adBudget) + ' ÷ ' + formatKrw(res.cpc);

    els.funnelInquiries.textContent = formatCount(res.inquiries) + '건';
    els.funnelInquiriesMeta.textContent =
      '클릭→문의 ' + res.clickToInquiry + '% · CPL ' + (Number.isFinite(res.cpl) ? formatKrw(res.cpl) : '—');

    els.funnelPurchases.textContent = formatCount(res.purchases) + '건';
    els.funnelPurchasesMeta.textContent =
      '문의→구매 ' + res.inquiryToPurchase + '% · CPA ' + (Number.isFinite(res.cpa) ? formatKrw(res.cpa) : '—');

    // 3. Visual Funnel Bars (Log/Proportional readable scaling while keeping true labels)
    const inqRatio = res.clicks > 0 ? Math.min(100, (res.inquiries / res.clicks) * 100) : 0;
    const purRatio = res.clicks > 0 ? Math.min(100, (res.purchases / res.clicks) * 100) : 0;
    els.fbarClickFill.style.width = res.clicks > 0 ? '100%' : '0%';
    els.fbarClickVal.textContent = formatCount(res.clicks) + '건';
    els.fbarInqFill.style.width = (res.inquiries > 0 ? Math.max(3, inqRatio) : 0).toFixed(1) + '%';
    els.fbarInqVal.textContent = formatCount(res.inquiries) + '건 (' + formatPercent(inqRatio, 1) + ')';
    els.fbarPurFill.style.width = (res.purchases > 0 ? Math.max(2, purRatio) : 0).toFixed(1) + '%';
    els.fbarPurVal.textContent = formatCount(res.purchases) + '건 (' + formatPercent(purRatio, 2) + ')';

    // 4. P&L Breakdown
    els.pnlRevVal.textContent = formatKrw(res.revenue);
    els.pnlRevFormula.textContent =
      '구매 ' + formatCount(res.purchases) + '건 × 객단가 ' + formatKrw(res.aov);

    els.pnlContribVal.textContent = formatKrw(res.grossContribution);
    els.pnlContribFormula.textContent =
      '예상 매출 × 공헌이익률 ' + res.marginRate + '%';

    els.pnlAdVal.textContent = res.adBudget > 0 ? MINUS_SIGN + formatKrw(res.adBudget) : '0원';

    els.pnlNetVal.textContent = formatKrw(res.netContribution);
    els.pnlNetVal.classList.remove('is-pos', 'is-neg');
    if (roundedNet > 0) els.pnlNetVal.classList.add('is-pos');
    if (roundedNet < 0) els.pnlNetVal.classList.add('is-neg');
    els.pnlNetFormula.textContent =
      '공헌이익 ' + formatKrw(res.grossContribution) + ' − 광고비 ' + formatKrw(res.adBudget);

    // 5. Efficiency KPI Strip
    els.kpiRoas.textContent = Number.isFinite(res.roas) ? formatPercent(res.roas, 1) : '—';
    els.kpiRoas.classList.remove('is-pos', 'is-neg');
    if (Number.isFinite(res.roas) && Number.isFinite(res.breakevenRoas)) {
      els.kpiRoas.classList.add(res.roas >= res.breakevenRoas ? 'is-pos' : 'is-neg');
      els.kpiRoasSub.textContent = '손익분기 ROAS ' + formatPercent(res.breakevenRoas, 1);
    } else {
      els.kpiRoasSub.textContent = '공헌이익률 0% 또는 광고비 0원';
    }

    els.kpiTotalCvr.textContent = formatPercent(res.totalCvr, 2);
    els.kpiTotalCvrSub.textContent =
      '클릭→문의 ' + res.clickToInquiry + '% × 문의→구매 ' + res.inquiryToPurchase + '%';

    els.kpiCpa.textContent = Number.isFinite(res.cpa) ? formatKrw(res.cpa) : '—';
    els.kpiCpaSub.textContent = Number.isFinite(res.cpl)
      ? '문의당 비용(CPL) ' + formatKrw(res.cpl)
      : '예상 문의 0건';

    els.kpiMaxCpc.textContent = formatKrw(res.maxCpc);
    els.kpiMaxCpc.classList.remove('is-pos', 'is-neg');
    const cpcMargin = res.maxCpc - res.cpc;
    if (cpcMargin >= 0) {
      els.kpiMaxCpc.classList.add('is-pos');
      els.kpiMaxCpcSub.textContent = '현재 CPC 대비 +' + formatKrw(cpcMargin) + ' 여유';
    } else {
      els.kpiMaxCpc.classList.add('is-neg');
      els.kpiMaxCpcSub.textContent = '현재 CPC가 한도보다 ' + formatKrw(Math.abs(cpcMargin)) + ' 초과';
    }

    // 6. Sensitivity Matrix (CPC vs Inquiry-to-Purchase CVR)
    renderSensitivityMatrix(res);
  }

  function renderSensitivityMatrix(res) {
    const cpcFactors = [0.7, 0.85, 1, 1.15, 1.3];
    const purDeltas = [-10, -5, 0, 5, 10];

    let headHtml = '<tr><th>문의→구매 \\ CPC</th>';
    cpcFactors.forEach(function (f) {
      const simCpc = Math.max(10, Math.round((res.cpc * f) / 10) * 10);
      headHtml +=
        '<th>' +
        simCpc.toLocaleString('ko-KR') +
        '원' +
        (f === 1 ? ' (현재)' : '') +
        '</th>';
    });
    headHtml += '</tr>';
    els.matrixHead.innerHTML = headHtml;

    let bodyHtml = '';
    purDeltas.forEach(function (dPur) {
      const simPurRate = Math.max(0, Math.min(100, res.inquiryToPurchase + dPur));
      const rowLabel =
        simPurRate.toFixed(1).replace(/\.0$/, '') +
        '%' +
        (dPur === 0 ? ' (현재)' : dPur > 0 ? ' (+' + dPur + '%p)' : ' (' + MINUS_SIGN + Math.abs(dPur) + '%p)');

      bodyHtml += '<tr><td>' + rowLabel + '</td>';
      cpcFactors.forEach(function (f) {
        const simCpc = Math.max(10, Math.round((res.cpc * f) / 10) * 10);
        const simClicks = res.adBudget / simCpc;
        const simPurchases = simClicks * (res.clickToInquiry / 100) * (simPurRate / 100);
        const simNet = simPurchases * res.aov * (res.marginRate / 100) - res.adBudget;
        const rounded = Math.round(simNet);

        const cls = [];
        if (f === 1 && dPur === 0) cls.push('matrix-cell-base');
        if (rounded < 0) cls.push('matrix-cell-neg');
        else if (rounded > 0) cls.push('matrix-cell-pos');

        bodyHtml += '<td class="tabular ' + cls.join(' ') + '">' + formatKrw(simNet) + '</td>';
      });
      bodyHtml += '</tr>';
    });
    els.matrixBody.innerHTML = bodyHtml;

    els.matrixCaption.textContent =
      '현재 선택된 [' +
      getActiveTemplate().name +
      '] 채널 기준으로 CPC(±15%, ±30%)와 문의→구매 전환율(±5%p, ±10%p) 변동 시 광고비 차감 후 공헌이익입니다.';
  }

  function renderMultiChannelMixTable() {
    let sumBudget = 0;
    let sumClicks = 0;
    let sumInquiries = 0;
    let sumPurchases = 0;
    let sumRevenue = 0;
    let sumNet = 0;
    let includedCount = 0;

    let bodyHtml = '';
    CHANNEL_TEMPLATES.forEach(function (tpl) {
      const ch = state.channels[tpl.id];
      const res = calculateChannel(ch);
      const isActive = tpl.id === state.activeChannelId;

      if (ch.includedInMix && res.valid) {
        includedCount += 1;
        sumBudget += res.adBudget;
        sumClicks += res.clicks;
        sumInquiries += res.inquiries;
        sumPurchases += res.purchases;
        sumRevenue += res.revenue;
        sumNet += res.netContribution;
      }

      const netClass =
        res.valid && Math.round(res.netContribution) < 0
          ? 'text-neg'
          : res.valid && Math.round(res.netContribution) > 0
          ? 'text-pos'
          : '';

      bodyHtml +=
        '<tr class="' +
        (isActive ? 'is-active-channel' : '') +
        '">' +
        '<td><input type="checkbox" class="mix-checkbox" data-mix-toggle="' +
        tpl.id +
        '" ' +
        (ch.includedInMix ? 'checked' : '') +
        ' aria-label="' +
        tpl.name +
        ' 합산 포함" /></td>' +
        '<td><button type="button" class="ch-name-btn" data-select-channel="' +
        tpl.id +
        '">' +
        tpl.name +
        '</button>' +
        (isActive ? '<span class="ch-tag">편집 중</span>' : '') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatKrw(res.adBudget) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatKrw(res.cpc) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatCount(res.clicks) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatCount(res.inquiries) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatCount(res.purchases) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid ? formatKrw(res.revenue) : '—') +
        '</td>' +
        '<td class="tabular">' +
        (res.valid && Number.isFinite(res.roas) ? formatPercent(res.roas, 0) : '—') +
        '</td>' +
        '<td class="tabular ' +
        netClass +
        '">' +
        (res.valid ? formatKrw(res.netContribution) : '계산 불가') +
        '</td>' +
        '</tr>';
    });

    els.mixTableBody.innerHTML = bodyHtml;

    const totalRoas = sumBudget > 0 ? (sumRevenue / sumBudget) * 100 : NaN;
    const totalAvgCpc = sumClicks > 0 ? sumBudget / sumClicks : NaN;
    const totalNetClass =
      Math.round(sumNet) < 0 ? 'text-neg' : Math.round(sumNet) > 0 ? 'text-pos' : '';

    els.mixTableFoot.innerHTML =
      '<tr>' +
      '<td></td>' +
      '<td>선택 채널 합계 (' +
      includedCount +
      '개)</td>' +
      '<td class="tabular">' +
      formatKrw(sumBudget) +
      '</td>' +
      '<td class="tabular">' +
      (Number.isFinite(totalAvgCpc) ? '평균 ' + formatKrw(totalAvgCpc) : '—') +
      '</td>' +
      '<td class="tabular">' +
      formatCount(sumClicks) +
      '</td>' +
      '<td class="tabular">' +
      formatCount(sumInquiries) +
      '</td>' +
      '<td class="tabular">' +
      formatCount(sumPurchases) +
      '</td>' +
      '<td class="tabular">' +
      formatKrw(sumRevenue) +
      '</td>' +
      '<td class="tabular">' +
      (Number.isFinite(totalRoas) ? formatPercent(totalRoas, 0) : '—') +
      '</td>' +
      '<td class="tabular ' +
      totalNetClass +
      '">' +
      formatKrw(sumNet) +
      '</td>' +
      '</tr>';
  }

  function renderAll() {
    renderChannelTabs();

    const ch = getActiveChannelState();
    const budgetNum = parseNumeric(ch.adBudget);
    const aovNum = parseNumeric(ch.aov);
    els.hintBudgetMan.textContent = Number.isFinite(budgetNum) && budgetNum >= 0 ? formatManwonHint(budgetNum) : '';
    els.hintAovMan.textContent = Number.isFinite(aovNum) && aovNum >= 0 ? formatManwonHint(aovNum) : '';

    updateSliderBackground(els.sliderClickInq, parseNumeric(ch.clickToInquiry), 0, 50);
    updateSliderBackground(els.sliderInqPur, parseNumeric(ch.inquiryToPurchase), 0, 100);

    const res = calculateChannel(ch);
    setFieldError(els.inputBudget, els.errBudget, res.errors.adBudget);
    setFieldError(els.inputCpc, els.errCpc, res.errors.cpc);
    setFieldError(els.inputAov, els.errAov, res.errors.aov);
    setFieldError(els.inputMarginCustom, els.errMargin, res.errors.marginRate);
    setFieldError(els.inputClickInq, els.errClickInq, res.errors.clickToInquiry);
    setFieldError(els.inputInqPur, els.errInqPur, res.errors.inquiryToPurchase);

    if (res.valid) {
      renderValidActive(res);
    } else {
      renderInvalidActive(res.errors);
    }

    renderMultiChannelMixTable();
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
    const tpl = getActiveTemplate();
    return [
      '[온라인 광고 성과 시뮬레이션 - ' + tpl.name + ']',
      '입력 조건: 광고비 ' +
        formatKrw(res.adBudget) +
        ' / CPC ' +
        formatKrw(res.cpc) +
        ' / 객단가 ' +
        formatKrw(res.aov) +
        ' / 공헌이익률 ' +
        res.marginRate +
        '% / 클릭→문의 ' +
        res.clickToInquiry +
        '% / 문의→구매 ' +
        res.inquiryToPurchase +
        '%',
      '퍼널 결과: 클릭 ' +
        formatCount(res.clicks) +
        '건 → 문의 ' +
        formatCount(res.inquiries) +
        '건 → 구매 ' +
        formatCount(res.purchases) +
        '건',
      '수익 결과: 예상 매출 ' +
        formatKrw(res.revenue) +
        ' / 공헌이익 ' +
        formatKrw(res.grossContribution) +
        ' / 광고비 차감 후 ' +
        formatKrw(res.netContribution) +
        (Number.isFinite(res.roas) ? ' (ROAS ' + formatPercent(res.roas, 1) + ')' : ''),
    ].join('\n');
  }

  function buildMixSummary() {
    const lines = ['[온라인 광고 채널별 수익성 비교표]'];
    let sumBudget = 0;
    let sumRevenue = 0;
    let sumNet = 0;
    let count = 0;

    CHANNEL_TEMPLATES.forEach(function (tpl) {
      const ch = state.channels[tpl.id];
      const res = calculateChannel(ch);
      if (!ch.includedInMix || !res.valid) return;
      count += 1;
      sumBudget += res.adBudget;
      sumRevenue += res.revenue;
      sumNet += res.netContribution;
      lines.push(
        '- ' +
          tpl.name +
          ' | 광고비 ' +
          formatKrw(res.adBudget) +
          ' | 클릭 ' +
          formatCount(res.clicks) +
          ' | 구매 ' +
          formatCount(res.purchases) +
          ' | 매출 ' +
          formatKrw(res.revenue) +
          ' | 차감 후 ' +
          formatKrw(res.netContribution)
      );
    });

    lines.push('----------------------------------------');
    lines.push(
      '선택 합계 (' +
        count +
        '개) | 총 광고비 ' +
        formatKrw(sumBudget) +
        ' | 총 매출 ' +
        formatKrw(sumRevenue) +
        ' | 총 차감 후 공헌이익 ' +
        formatKrw(sumNet)
    );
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
     Event Binding
     ======================================================================== */
  function selectChannel(channelId) {
    if (!state.channels[channelId]) return;
    state.activeChannelId = channelId;
    syncInputsFromActiveChannel();
    renderAll();
  }

  function resetCurrentChannel() {
    const tpl = getActiveTemplate();
    const cur = getActiveChannelState();
    cur.adBudget = String(tpl.defaults.adBudget);
    cur.cpc = String(tpl.defaults.cpc);
    cur.aov = String(tpl.defaults.aov);
    cur.marginRate = String(tpl.defaults.marginRate);
    cur.clickToInquiry = String(tpl.defaults.clickToInquiry);
    cur.inquiryToPurchase = String(tpl.defaults.inquiryToPurchase);
    syncInputsFromActiveChannel();
    renderAll();
  }

  function resetAllChannels() {
    initChannelState();
    state.activeChannelId = 'textbook';
    syncInputsFromActiveChannel();
    renderAll();
  }

  function bindEvents() {
    els.channelTabs.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-channel-id]');
      if (!btn) return;
      selectChannel(btn.getAttribute('data-channel-id'));
    });

    const bindChInput = function (el, field) {
      el.addEventListener('input', function () {
        getActiveChannelState()[field] = el.value;
        renderAll();
      });
    };

    bindChInput(els.inputBudget, 'adBudget');
    bindChInput(els.inputCpc, 'cpc');
    bindChInput(els.inputAov, 'aov');

    els.selectMargin.addEventListener('change', function () {
      if (els.selectMargin.value !== 'custom') {
        getActiveChannelState().marginRate = els.selectMargin.value;
        els.inputMarginCustom.value = els.selectMargin.value;
        renderAll();
      } else {
        els.inputMarginCustom.focus();
      }
    });

    els.inputMarginCustom.addEventListener('input', function () {
      const val = els.inputMarginCustom.value;
      getActiveChannelState().marginRate = val;
      const num = parseNumeric(val);
      const isPreset = Number.isFinite(num) && num >= 5 && num <= 80 && num % 5 === 0;
      els.selectMargin.value = isPreset ? String(num) : 'custom';
      renderAll();
    });

    els.sliderClickInq.addEventListener('input', function () {
      getActiveChannelState().clickToInquiry = els.sliderClickInq.value;
      els.inputClickInq.value = els.sliderClickInq.value;
      renderAll();
    });

    els.inputClickInq.addEventListener('input', function () {
      getActiveChannelState().clickToInquiry = els.inputClickInq.value;
      renderAll();
    });

    els.sliderInqPur.addEventListener('input', function () {
      getActiveChannelState().inquiryToPurchase = els.sliderInqPur.value;
      els.inputInqPur.value = els.sliderInqPur.value;
      renderAll();
    });

    els.inputInqPur.addEventListener('input', function () {
      getActiveChannelState().inquiryToPurchase = els.inputInqPur.value;
      renderAll();
    });

    // Multi-channel mix table interaction
    els.mixTableBody.addEventListener('click', function (e) {
      const selBtn = e.target.closest('[data-select-channel]');
      if (selBtn) {
        selectChannel(selBtn.getAttribute('data-select-channel'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    els.mixTableBody.addEventListener('change', function (e) {
      const cb = e.target.closest('[data-mix-toggle]');
      if (!cb) return;
      const id = cb.getAttribute('data-mix-toggle');
      if (state.channels[id]) {
        state.channels[id].includedInMix = cb.checked;
        renderMultiChannelMixTable();
      }
    });

    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnReset.addEventListener('click', resetCurrentChannel);
    els.btnResetTop.addEventListener('click', resetCurrentChannel);
    els.btnResetAll.addEventListener('click', resetAllChannels);

    const handleCopySingle = function (btn) {
      const res = calculateChannel(getActiveChannelState());
      if (!res.valid) return;
      copyText(buildSingleSummary(res)).then(function () {
        flashButtonLabel(btn, '복사되었습니다');
      });
    };

    els.btnCopy.addEventListener('click', function () {
      handleCopySingle(els.btnCopy);
    });
    els.btnCopyTop.addEventListener('click', function () {
      handleCopySingle(els.btnCopyTop);
    });

    els.btnCopyMix.addEventListener('click', function () {
      copyText(buildMixSummary()).then(function () {
        flashButtonLabel(els.btnCopyMix, '복사되었습니다');
      });
    });
  }

  // Bootstrap
  initTheme();
  populateMarginSelect();
  initChannelState();
  syncInputsFromActiveChannel();
  bindEvents();
  renderAll();
})();
