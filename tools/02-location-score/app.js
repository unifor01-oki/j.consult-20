/**
 * P02 창업 입지 평가 시뮬레이터 — Pure Vanilla JS (No Build Required)
 * 교재 위치: 14-5. 출점 가능성 평가표 / 89쪽
 * 제안 경로: /tools/02-location-score/
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'p02_location_score_candidates_v1';

  const SCORE_LEVEL_LABELS = {
    1: '매우 미흡',
    2: '미흡',
    3: '보통',
    4: '우수',
    5: '매우 우수',
  };

  const DEFAULT_SCORES = {
    demand: 3,
    competition: 3,
    accessibility: 3,
    profitability: 3,
    logistics: 3,
  };

  const CRITERIA = [
    {
      key: 'demand',
      indexLabel: '01',
      name: '고객 수요',
      shortName: '고객 수요',
      weight: 25,
      summary: '핵심 타깃 고객 규모, 배후 세대·오피스 밀도, 시간대별 유동인구 안정성',
      checkpoints: [
        '반경 500m 내 주 고객층(주거·직장·학생) 규모와 소비 여력',
        '주중·주말 및 시간대별 유동인구 편차와 지속 가능성',
        '해당 업종에 대한 지역 내 반복 구매 수요와 성장 추세',
      ],
      levelDescriptions: {
        1: '유동인구와 배후 수요가 현저히 부족하여 기본 매출 확보가 어렵습니다.',
        2: '배후 수요가 제한적이거나 특정 시간대에만 유입이 편중되어 있습니다.',
        3: '평균 수준의 유동인구와 배후 세대가 형성되어 있으나 차별화 노력이 필요합니다.',
        4: '핵심 타깃 고객층이 두텁고 주중·주말 수요가 안정적으로 유지됩니다.',
        5: '풍부한 배후 수요와 높은 구매력을 갖춘 최상위 상권 수요를 보입니다.',
      },
      barColor: '#1D4ED8',
    },
    {
      key: 'competition',
      indexLabel: '02',
      name: '경쟁 환경',
      shortName: '경쟁 환경',
      weight: 20,
      summary: '동일·유사 업종 밀집도, 대형 브랜드 점유율, 차별화 진입 여지',
      checkpoints: [
        '도보권 내 직접 경쟁 매장 수 및 최근 1년간 개·폐업 동향',
        '상권 내 선도 브랜드의 가격 경쟁력과 고객 충성도 수준',
        '자사 콘셉트·메뉴·서비스로 차별화할 수 있는 시장 공백 여부',
      ],
      levelDescriptions: {
        1: '동일 업종이 과밀 포화 상태이며 출혈 경쟁 위험이 매우 높습니다.',
        2: '강력한 기존 경쟁자가 다수 자리 잡아 초기 고객 확보 부담이 큽니다.',
        3: '경쟁 매장이 존재하지만 상품·서비스 차별화로 공존할 여지가 있습니다.',
        4: '직접 경쟁 강도가 낮고 상권 내 우위를 점하기 유리한 환경입니다.',
        5: '유사 경쟁이 거의 없거나 상권 집객 시너지가 매우 뛰어난 블루오션입니다.',
      },
      barColor: '#0284C7',
    },
    {
      key: 'accessibility',
      indexLabel: '03',
      name: '입지 접근성',
      shortName: '입지 접근성',
      weight: 20,
      summary: '대중교통·보행 동선 연결성, 가시성(간판 노출), 주차 및 출입 편의성',
      checkpoints: [
        '지하철역·버스정류장·주요 횡단보도에서의 도보 접근 시간',
        '주 보행로에서의 매장 전면 노출도(가시성)와 진입 장벽 유무',
        '주차 공간 확보 여부 및 비·눈 등 악천후 시 방문 편의성',
      ],
      levelDescriptions: {
        1: '이면 골목·고층 등으로 가시성이 낮고 대중교통·도보 접근이 불편합니다.',
        2: '주 동선에서 다소 벗어나 있어 목적 방문 유도 없이는 유입이 어렵습니다.',
        3: '기본적인 보행 접근성과 노출은 무난하나 주차나 시인성 보완이 필요합니다.',
        4: '주 보행 동선에 인접해 시인성이 좋고 대중교통 접근이 편리합니다.',
        5: '역세권·코너 1층 등 최고 수준의 가시성과 동선 접근성을 확보했습니다.',
      },
      barColor: '#0D9488',
    },
    {
      key: 'profitability',
      indexLabel: '04',
      name: '수익성',
      shortName: '수익성',
      weight: 25,
      summary: '임대료·보증금·권리금 부담 대비 예상 매출, 손익분기점(BEP) 달성 가능성',
      checkpoints: [
        '예상 월 매출 대비 임대료 및 관리비 비율(적정 임차료율) 검토',
        '초기 투자비(권리금·인테리어·설비) 회수 기간 및 자금 여유도',
        '인건비·원재료비 상승을 고려한 보수적 순이익률 시뮬레이션',
      ],
      levelDescriptions: {
        1: '임대료와 초기 투자비 부담이 과도해 손익분기점 달성이 매우 어렵습니다.',
        2: '고정비 비중이 높아 매출 변동 시 적자 전환 위험이 큽니다.',
        3: '표준 매출 달성 시 손익 유지가 가능하나 임대 조건 협상이 권장됩니다.',
        4: '합리적인 임대 조건과 안정적인 마진 구조로 양호한 수익이 기대됩니다.',
        5: '낮은 고정비 부담과 높은 기대 매출로 투자 회수 및 수익성이 탁월합니다.',
      },
      barColor: '#4F46E5',
    },
    {
      key: 'logistics',
      indexLabel: '05',
      name: '공급물류',
      shortName: '공급물류',
      weight: 10,
      summary: '식자재·상품 납품 차량 진입, 하역 편의성, 창고·저장 공간 확보',
      checkpoints: [
        '납품 차량 주정차 및 새벽·주간 하역 작업 가능 여부',
        '본사 물류센터 또는 주요 거래처로부터의 배송 주기 및 추가 물류비',
        '매장 내 적정 재고 보관을 위한 냉장·냉동·창고 공간 여유도',
      ],
      levelDescriptions: {
        1: '차량 진입 불가 및 저장 공간 부족으로 안정적인 물류 운영이 어렵습니다.',
        2: '하역 동선이 불편하거나 추가 배송비 등 물류 운영 부담이 발생합니다.',
        3: '일반적인 납품과 재고 보관은 가능하나 피크 시 공간 관리가 필요합니다.',
        4: '납품 차량 접근과 하역이 원활하며 매장 내 저장 공간도 충분합니다.',
        5: '물류 동선, 하역 환경, 재고 보관 인프라가 모두 최적화되어 있습니다.',
      },
      barColor: '#64748B',
    },
  ];

  const SCORE_TIERS = [
    {
      id: 'recommend',
      min: 80,
      max: 100,
      rangeLabel: '80 ~ 100점',
      label: '적극 출점 권장',
      shortStatus: '출점 유망',
      summary:
        '수요·입지·수익성 전반의 경쟁력이 우수합니다. 계약 조건 최종 검토 후 출점을 적극 추진할 수 있는 구간입니다.',
      actionGuide:
        '임대차 계약 특약, 인허가 사항, 공사 일정 등 실행 단계의 세부 리스크를 최종 점검하세요.',
      accentColor: '#047857',
    },
    {
      id: 'caution',
      min: 60,
      max: 79,
      rangeLabel: '60 ~ 79점',
      label: '신중한 검토',
      shortStatus: '보완 후 판단',
      summary:
        '출점 가능성은 열려 있으나 일부 항목의 취약점이 존재합니다. 현장 실사와 조건 보완을 거친 뒤 신중하게 결정해야 합니다.',
      actionGuide:
        '점수가 낮은 항목(특히 배점 25점인 고객 수요·수익성)의 임대료 조정 또는 차별화 전략을 먼저 수립하세요.',
      accentColor: '#B45309',
    },
    {
      id: 'hold',
      min: 40,
      max: 59,
      rangeLabel: '40 ~ 59점',
      label: '출점 보류',
      shortStatus: '조건 재설계 필요',
      summary:
        '핵심 입지 요건이나 수익 구조에 뚜렷한 부담이 확인됩니다. 현 조건으로의 출점은 보류하고 대안 입지를 비교해야 합니다.',
      actionGuide:
        '동일 상권 내 대체 점포를 추가 조사하거나, 업종 포맷·임차 면적을 축소해 고정비 구조를 재설계하세요.',
      accentColor: '#C2410C',
    },
    {
      id: 'avoid',
      min: 20,
      max: 39,
      rangeLabel: '20 ~ 39점',
      label: '출점 재고',
      shortStatus: '출점 비추천',
      summary:
        '수요 기반, 경쟁 환경, 수익성 전반에 걸쳐 사업 리스크가 매우 높습니다. 해당 입지는 제외하고 전면 재검토가 필요합니다.',
      actionGuide:
        '기존 후보지 리스트에서 제외하고 상권 선정 기준 자체를 다시 점검한 뒤 새로운 후보지를 발굴하세요.',
      accentColor: '#BE123C',
    },
  ];

  const PRESET_SCENARIOS = [
    {
      id: 'default',
      name: '기본값 (각 3점)',
      description: '전 항목 3점 · 합계 60점 (신중한 검토)',
      scores: { demand: 3, competition: 3, accessibility: 3, profitability: 3, logistics: 3 },
    },
    {
      id: 'perfect',
      name: '만점 예시 (각 5점)',
      description: '전 항목 5점 · 합계 100점 (적극 출점 권장)',
      scores: { demand: 5, competition: 5, accessibility: 5, profitability: 5, logistics: 5 },
    },
    {
      id: 'station-front',
      name: '역세권 고임대료 상권',
      description: '수요·접근성 우수, 경쟁·임대료 부담 · 69점',
      scores: { demand: 5, competition: 2, accessibility: 5, profitability: 2, logistics: 3 },
    },
    {
      id: 'neighborhood',
      name: '주거지 틈새 상권',
      description: '경쟁 완화·수익성 양호, 접근성 보완 필요 · 65점',
      scores: { demand: 3, competition: 4, accessibility: 2, profitability: 4, logistics: 3 },
    },
    {
      id: 'high-risk',
      name: '고위험 입지 예시',
      description: '수요 부족·수익성 저조 · 32점',
      scores: { demand: 1, competition: 2, accessibility: 2, profitability: 1, logistics: 3 },
    },
  ];

  /* ---------- Pure Calculation Helpers ---------- */
  function calculateItemScore(score, weight) {
    return (score / 5) * weight;
  }

  function calculateTotalScore(scores) {
    return CRITERIA.reduce(function (sum, item) {
      return sum + calculateItemScore(scores[item.key], item.weight);
    }, 0);
  }

  function getInterpretation(totalScore) {
    for (let i = 0; i < SCORE_TIERS.length; i++) {
      const t = SCORE_TIERS[i];
      if (totalScore >= t.min && totalScore <= t.max) return t;
    }
    return SCORE_TIERS[SCORE_TIERS.length - 1];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- Inline Crisp SVG Icons ---------- */
  function getTierIconSvg(tierId, size) {
    const px = size || 18;
    const common =
      'width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"';

    if (tierId === 'recommend') {
      return (
        '<svg ' + common + '><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>'
      );
    }
    if (tierId === 'caution') {
      return (
        '<svg ' + common + '><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>'
      );
    }
    if (tierId === 'hold') {
      return (
        '<svg ' + common + '><circle cx="12" cy="12" r="10"></circle><line x1="10" x2="10" y1="15" y2="9"></line><line x1="14" x2="14" y1="15" y2="9"></line></svg>'
      );
    }
    return (
      '<svg ' + common + '><circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path></svg>'
    );
  }

  function getChevronSvg(expanded) {
    const path = expanded ? 'm18 15-6-6-6 6' : 'm6 9 6 6 6-6';
    return (
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      path +
      '"></path></svg>'
    );
  }

  /* ---------- App State ---------- */
  const state = {
    scores: Object.assign({}, DEFAULT_SCORES),
    activeKey: null,
    expandedKeys: {
      demand: false,
      competition: false,
      accessibility: false,
      profitability: false,
      logistics: false,
    },
    savedCandidates: loadSavedCandidates(),
    feedbackTimer: null,
    copyTimer: null,
  };

  function loadSavedCandidates() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function persistSavedCandidates() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedCandidates));
    } catch (_err) {
      // Ignore storage quota or private mode failures
    }
  }

  /* ---------- DOM References ---------- */
  const els = {
    headerResetBtn: document.getElementById('header-reset-btn'),
    panelResetBtn: document.getElementById('panel-reset-btn'),
    navCompareCount: document.getElementById('nav-compare-count'),
    feedbackRegion: document.getElementById('feedback-region'),
    presetBar: document.getElementById('preset-bar'),
    criteriaList: document.getElementById('criteria-list'),
    tierRangeTop: document.getElementById('tier-range-top'),
    gaugeContainer: document.getElementById('gauge-container'),
    verdictBox: document.getElementById('verdict-box'),
    sumFormula: document.getElementById('sum-formula'),
    stackedBar: document.getElementById('stacked-bar'),
    stackedLegend: document.getElementById('stacked-legend'),
    radarContainer: document.getElementById('radar-container'),
    diagnosticBox: document.getElementById('diagnostic-box'),
    siteNameInput: document.getElementById('site-name-input'),
    siteMemoInput: document.getElementById('site-memo-input'),
    saveCandidateBtn: document.getElementById('save-candidate-btn'),
    copyReportBtn: document.getElementById('copy-report-btn'),
    breakdownTotalBadge: document.getElementById('breakdown-total-badge'),
    breakdownBody: document.getElementById('breakdown-body'),
    breakdownFoot: document.getElementById('breakdown-foot'),
    tiersGrid: document.getElementById('tiers-grid'),
    compareCountLabel: document.getElementById('compare-count-label'),
    compareContainer: document.getElementById('compare-container'),
  };

  /* ---------- Feedback Helper ---------- */
  function showFeedback(message) {
    if (state.feedbackTimer) {
      window.clearTimeout(state.feedbackTimer);
    }
    els.feedbackRegion.innerHTML =
      '<p class="feedback-text">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>' +
      '<span>' +
      escapeHtml(message) +
      '</span></p>';

    state.feedbackTimer = window.setTimeout(function () {
      els.feedbackRegion.innerHTML = '';
      state.feedbackTimer = null;
    }, 2400);
  }

  /* ---------- SVG Renderers ---------- */
  function renderGaugeSvg(score, tier) {
    const cx = 140;
    const cy = 128;
    const r = 98;
    const clamped = Math.max(0, Math.min(100, score));

    function polar(radius, angleDeg) {
      const rad = (angleDeg * Math.PI) / 180;
      return {
        x: cx + radius * Math.cos(rad),
        y: cy - radius * Math.sin(rad),
      };
    }

    function arcPath(startScore, endScore) {
      const startAngle = 180 - (startScore / 100) * 180;
      const endAngle = 180 - (endScore / 100) * 180;
      const start = polar(r, startAngle);
      const end = polar(r, endAngle);
      const largeArc = Math.abs(endScore - startScore) > 50 ? 1 : 0;
      return (
        'M ' +
        start.x.toFixed(2) +
        ' ' +
        start.y.toFixed(2) +
        ' A ' +
        r +
        ' ' +
        r +
        ' 0 ' +
        largeArc +
        ' 1 ' +
        end.x.toFixed(2) +
        ' ' +
        end.y.toFixed(2)
      );
    }

    const markerAngle = 180 - (clamped / 100) * 180;
    const markerPos = polar(r, markerAngle);

    const dividers = [40, 60, 80]
      .map(function (val) {
        const angle = 180 - (val / 100) * 180;
        const inner = polar(r - 10, angle);
        const outer = polar(r + 10, angle);
        return (
          '<line x1="' +
          inner.x.toFixed(2) +
          '" y1="' +
          inner.y.toFixed(2) +
          '" x2="' +
          outer.x.toFixed(2) +
          '" y2="' +
          outer.y.toFixed(2) +
          '" stroke="#FFFFFF" stroke-width="2.5"></line>'
        );
      })
      .join('');

    const ticks = [0, 20, 40, 60, 80, 100]
      .map(function (val) {
        const angle = 180 - (val / 100) * 180;
        const pos = polar(r + 24, angle);
        return (
          '<text x="' +
          pos.x.toFixed(2) +
          '" y="' +
          (pos.y + 4).toFixed(2) +
          '" text-anchor="middle" fill="#64748B" font-family="IBM Plex Mono, monospace" font-size="10">' +
          val +
          '</text>'
        );
      })
      .join('');

    return (
      '<svg viewBox="0 0 280 156" class="gauge-svg" role="img" aria-label="종합 입지 평가 점수 100점 만점에 ' +
      score +
      '점, 해석: ' +
      escapeHtml(tier.label) +
      '">' +
      '<path d="' +
      arcPath(0, 100) +
      '" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"></path>' +
      dividers +
      (clamped > 0
        ? '<path d="' +
          arcPath(0, clamped) +
          '" fill="none" stroke="' +
          tier.accentColor +
          '" stroke-width="14" stroke-linecap="round"></path>'
        : '') +
      ticks +
      '<circle cx="' +
      markerPos.x.toFixed(2) +
      '" cy="' +
      markerPos.y.toFixed(2) +
      '" r="7.5" fill="#FFFFFF" stroke="' +
      tier.accentColor +
      '" stroke-width="3.5"></circle>' +
      '<text x="' +
      cx +
      '" y="' +
      (cy - 18) +
      '" text-anchor="middle" fill="#0F172A" font-family="IBM Plex Mono, monospace" font-size="44" font-weight="600">' +
      score +
      '</text>' +
      '<text x="' +
      cx +
      '" y="' +
      (cy + 6) +
      '" text-anchor="middle" fill="#64748B" font-size="12" font-weight="500">/ 100점 만점</text>' +
      '</svg>'
    );
  }

  function renderRadarSvg(scores, accentColor) {
    const size = 280;
    const cx = size / 2;
    const cy = size / 2 + 4;
    const maxRadius = 86;

    function getPoint(index, value) {
      const angle = (Math.PI * 2 * index) / CRITERIA.length - Math.PI / 2;
      const radius = (value / 5) * maxRadius;
      return {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    }

    function polyPoints(values) {
      return values
        .map(function (v, idx) {
          const p = getPoint(idx, v);
          return p.x.toFixed(1) + ',' + p.y.toFixed(1);
        })
        .join(' ');
    }

    const rings = [1, 2, 3, 4, 5]
      .map(function (lv) {
        const pts = polyPoints(CRITERIA.map(function () { return lv; }));
        return (
          '<polygon points="' +
          pts +
          '" fill="none" stroke="' +
          (lv === 3 ? '#CBD5E1' : '#E2E8F0') +
          '" stroke-width="' +
          (lv === 3 ? '1.25' : '1') +
          '"' +
          (lv === 3 ? ' stroke-dasharray="3 3"' : '') +
          '></polygon>'
        );
      })
      .join('');

    const spokes = CRITERIA.map(function (item, idx) {
      const outer = getPoint(idx, 5);
      const isFocused = state.activeKey === item.key;
      return (
        '<line x1="' +
        cx +
        '" y1="' +
        cy +
        '" x2="' +
        outer.x.toFixed(1) +
        '" y2="' +
        outer.y.toFixed(1) +
        '" stroke="' +
        (isFocused ? accentColor : '#E2E8F0') +
        '" stroke-width="' +
        (isFocused ? '1.5' : '1') +
        '"></line>'
      );
    }).join('');

    const baselinePoly = polyPoints(CRITERIA.map(function () { return 3; }));
    const currentPoly = polyPoints(CRITERIA.map(function (c) { return scores[c.key]; }));

    const scaleLabels = [1, 3, 5]
      .map(function (lv) {
        const p = getPoint(0, lv);
        return (
          '<text x="' +
          (p.x + 8).toFixed(1) +
          '" y="' +
          (p.y + 3).toFixed(1) +
          '" fill="#94A3B8" font-family="IBM Plex Mono, monospace" font-size="9">' +
          lv +
          '</text>'
        );
      })
      .join('');

    const axes = CRITERIA.map(function (item, idx) {
      const val = scores[item.key];
      const pt = getPoint(idx, val);
      const labelPt = getPoint(idx, 6.25);
      const weighted = calculateItemScore(val, item.weight);
      const isFocused = state.activeKey === item.key;

      let anchor = 'middle';
      if (labelPt.x < cx - 18) anchor = 'end';
      else if (labelPt.x > cx + 18) anchor = 'start';

      const yOffset = idx === 0 ? -4 : idx === 2 || idx === 3 ? 8 : 2;

      return (
        '<g class="radar-axis-group" data-axis-key="' +
        item.key +
        '">' +
        '<circle cx="' +
        pt.x.toFixed(1) +
        '" cy="' +
        pt.y.toFixed(1) +
        '" r="' +
        (isFocused ? '5.5' : '4') +
        '" fill="#FFFFFF" stroke="' +
        accentColor +
        '" stroke-width="2.5"></circle>' +
        '<text x="' +
        labelPt.x.toFixed(1) +
        '" y="' +
        (labelPt.y + yOffset).toFixed(1) +
        '" text-anchor="' +
        anchor +
        '" fill="' +
        (isFocused ? '#0F172A' : '#334155') +
        '" font-size="11" font-weight="' +
        (isFocused ? '600' : '500') +
        '">' +
        item.shortName +
        '</text>' +
        '<text x="' +
        labelPt.x.toFixed(1) +
        '" y="' +
        (labelPt.y + yOffset + 13).toFixed(1) +
        '" text-anchor="' +
        anchor +
        '" fill="#64748B" font-family="IBM Plex Mono, monospace" font-size="10">' +
        val +
        '점 (' +
        weighted +
        '/' +
        item.weight +
        ')</text>' +
        '</g>'
      );
    }).join('');

    return (
      '<svg viewBox="0 0 ' +
      size +
      ' ' +
      size +
      '" class="radar-svg" role="img" aria-label="5개 입지 평가 항목 균형 방사형 차트">' +
      rings +
      spokes +
      '<polygon points="' +
      baselinePoly +
      '" fill="#94A3B8" fill-opacity="0.08" stroke="#94A3B8" stroke-width="1.25" stroke-dasharray="4 3"></polygon>' +
      '<polygon points="' +
      currentPoly +
      '" fill="' +
      accentColor +
      '" fill-opacity="0.16" stroke="' +
      accentColor +
      '" stroke-width="2.25" stroke-linejoin="round"></polygon>' +
      scaleLabels +
      axes +
      '</svg>' +
      '<div class="radar-legend">' +
      '<span class="radar-legend-item"><span class="radar-line-solid" style="background:' +
      accentColor +
      '"></span>현재 평가 프로파일</span>' +
      '<span class="radar-legend-item"><span class="radar-line-dashed"></span>기본 기준선 (3점 · 60점)</span>' +
      '</div>'
    );
  }

  /* ---------- Section Renderers ---------- */
  function renderPresets() {
    let html = '<span class="preset-label">빠른 예시 적용:</span>';
    PRESET_SCENARIOS.forEach(function (preset) {
      const isMatch = CRITERIA.every(function (c) {
        return state.scores[c.key] === preset.scores[c.key];
      });
      const total = calculateTotalScore(preset.scores);
      html +=
        '<button type="button" class="preset-btn' +
        (isMatch ? ' is-active' : '') +
        '" data-preset-id="' +
        preset.id +
        '" title="' +
        escapeHtml(preset.description) +
        '">' +
        '<span>' +
        escapeHtml(preset.name) +
        '</span>' +
        '<span class="preset-score tabular">' +
        total +
        '점</span>' +
        '</button>';
    });
    els.presetBar.innerHTML = html;
  }

  function renderCriteria() {
    const isDefault = CRITERIA.every(function (c) {
      return state.scores[c.key] === DEFAULT_SCORES[c.key];
    });
    els.panelResetBtn.disabled = isDefault;

    let html = '';
    CRITERIA.forEach(function (c) {
      const score = state.scores[c.key];
      const weighted = calculateItemScore(score, c.weight);
      const fillPct = ((score - 1) / 4) * 100;
      const isHighlighted = state.activeKey === c.key;
      const isExpanded = Boolean(state.expandedKeys[c.key]);

      let buttonsHtml = '';
      for (let opt = 1; opt <= 5; opt++) {
        const selected = score === opt;
        buttonsHtml +=
          '<button type="button" role="radio" aria-checked="' +
          selected +
          '" class="score-btn' +
          (selected ? ' is-selected' : '') +
          '" data-score-key="' +
          c.key +
          '" data-score-val="' +
          opt +
          '">' +
          '<span class="score-btn-num tabular">' +
          opt +
          '점</span>' +
          '<span class="score-btn-label">' +
          SCORE_LEVEL_LABELS[opt] +
          '</span>' +
          '</button>';
      }

      let checkpointsHtml = '';
      if (isExpanded) {
        checkpointsHtml =
          '<ul class="checkpoints-list">' +
          c.checkpoints
            .map(function (pt, idx) {
              return (
                '<li><span class="checkpoint-num">' +
                (idx + 1) +
                '.</span><span>' +
                escapeHtml(pt) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>';
      }

      html +=
        '<div id="criterion-' +
        c.key +
        '" class="criterion-row' +
        (isHighlighted ? ' is-highlighted' : '') +
        '" data-row-key="' +
        c.key +
        '">' +
        '<div class="criterion-top">' +
        '<div class="criterion-heading">' +
        '<span class="criterion-index tabular">' +
        c.indexLabel +
        '.</span>' +
        '<h3 class="criterion-name">' +
        escapeHtml(c.name) +
        '</h3>' +
        '<span class="criterion-sep" aria-hidden="true">·</span>' +
        '<span class="criterion-weight tabular">배점 ' +
        c.weight +
        '점</span>' +
        '</div>' +
        '<div class="criterion-math">' +
        '<span class="criterion-formula tabular">' +
        score +
        ' ÷ 5 × ' +
        c.weight +
        ' =</span>' +
        '<span class="criterion-points tabular">' +
        weighted +
        '<span class="criterion-points-max">/ ' +
        c.weight +
        '점</span></span>' +
        '</div>' +
        '</div>' +
        '<p class="criterion-summary">' +
        escapeHtml(c.summary) +
        '</p>' +
        '<div class="score-grid" role="radiogroup" aria-label="' +
        escapeHtml(c.name) +
        ' 점수 선택 (1~5점)">' +
        buttonsHtml +
        '</div>' +
        '<div class="slider-row">' +
        '<label for="slider-' +
        c.key +
        '" class="sr-only">' +
        escapeHtml(c.name) +
        ' 슬라이더 (현재 ' +
        score +
        '점)</label>' +
        '<span class="slider-bound tabular">1</span>' +
        '<input id="slider-' +
        c.key +
        '" type="range" min="1" max="5" step="1" value="' +
        score +
        '" data-slider-key="' +
        c.key +
        '" class="rubric-slider" style="background:linear-gradient(to right,#1D4ED8 0%,#1D4ED8 ' +
        fillPct +
        '%,#E2E8F0 ' +
        fillPct +
        '%,#E2E8F0 100%)" />' +
        '<span class="slider-bound tabular">5</span>' +
        '</div>' +
        '<div class="criterion-foot">' +
        '<p class="level-guide"><strong class="tabular">' +
        score +
        '점 기준 (' +
        SCORE_LEVEL_LABELS[score] +
        '):</strong> ' +
        escapeHtml(c.levelDescriptions[score]) +
        '</p>' +
        '<button type="button" class="btn-checkpoints" data-expand-key="' +
        c.key +
        '" aria-expanded="' +
        isExpanded +
        '">' +
        '<span>현장 점검 포인트</span>' +
        getChevronSvg(isExpanded) +
        '</button>' +
        '</div>' +
        checkpointsHtml +
        '</div>';
    });

    els.criteriaList.innerHTML = html;
  }

  function renderResults(totalScore, tier) {
    els.tierRangeTop.textContent = tier.rangeLabel;
    els.gaugeContainer.innerHTML = renderGaugeSvg(totalScore, tier);

    els.verdictBox.setAttribute('data-tier', tier.id);
    els.verdictBox.innerHTML =
      '<div class="verdict-title-row tier-text-' +
      tier.id +
      '">' +
      getTierIconSvg(tier.id, 20) +
      '<span class="verdict-label">' +
      escapeHtml(tier.label) +
      '</span>' +
      '<span class="verdict-short">' +
      escapeHtml(tier.shortStatus) +
      '</span>' +
      '</div>' +
      '<p class="verdict-summary">' +
      escapeHtml(tier.summary) +
      '</p>' +
      '<p class="verdict-action"><strong>권장 조치:</strong> ' +
      escapeHtml(tier.actionGuide) +
      '</p>';

    const parts = CRITERIA.map(function (c) {
      return calculateItemScore(state.scores[c.key], c.weight);
    });
    els.sumFormula.textContent = parts.join(' + ') + ' = ' + totalScore + '점';

    els.stackedBar.innerHTML = CRITERIA.map(function (c) {
      const pts = calculateItemScore(state.scores[c.key], c.weight);
      return (
        '<div class="stacked-segment" style="width:' +
        pts +
        '%;background-color:' +
        c.barColor +
        '" title="' +
        escapeHtml(c.name) +
        ': ' +
        pts +
        '점 / ' +
        c.weight +
        '점"></div>'
      );
    }).join('');

    els.stackedLegend.innerHTML = CRITERIA.map(function (c) {
      const pts = calculateItemScore(state.scores[c.key], c.weight);
      return (
        '<span class="legend-item">' +
        '<span class="legend-swatch" style="background-color:' +
        c.barColor +
        '"></span>' +
        '<span>' +
        escapeHtml(c.shortName) +
        '</span>' +
        '<span class="legend-val tabular">' +
        pts +
        '</span>' +
        '</span>'
      );
    }).join('');

    els.radarContainer.innerHTML = renderRadarSvg(state.scores, tier.accentColor);

    // Diagnostic callout
    const entries = CRITERIA.map(function (c) {
      const raw = state.scores[c.key];
      const weighted = calculateItemScore(raw, c.weight);
      return {
        criterion: c,
        raw: raw,
        weighted: weighted,
        gap: c.weight - weighted,
      };
    });
    const maxRaw = Math.max.apply(null, entries.map(function (e) { return e.raw; }));
    const minRaw = Math.min.apply(null, entries.map(function (e) { return e.raw; }));

    if (maxRaw === minRaw) {
      els.diagnosticBox.innerHTML =
        '<p>5개 항목이 모두 <strong class="mono tabular" style="color:#0F172A">' +
        maxRaw +
        '점</strong>으로 균일합니다. 실제 후보지 실사 결과를 반영해 취약 항목과 강점 항목을 구분해 보세요.</p>';
    } else {
      const strengths = entries.filter(function (e) {
        return e.raw === maxRaw && e.raw >= 4;
      });
      const priorities = entries
        .filter(function (e) {
          return e.raw === minRaw && e.raw <= 3;
        })
        .sort(function (a, b) {
          return b.gap - a.gap;
        });

      let diagHtml = '';
      if (strengths.length > 0) {
        diagHtml +=
          '<p><strong class="tier-text-recommend">강점 항목:</strong> ' +
          strengths
            .map(function (s) {
              return escapeHtml(s.criterion.name) + '(' + s.raw + '점)';
            })
            .join(', ') +
          '</p>';
      }
      if (priorities.length > 0) {
        diagHtml +=
          '<p><strong class="tier-text-caution">우선 보완 항목:</strong> ' +
          priorities
            .map(function (p) {
              return (
                escapeHtml(p.criterion.name) +
                '(' +
                p.raw +
                '점 · 잔여 배점 ' +
                p.gap +
                '점)'
              );
            })
            .join(', ') +
          '</p>';
      }
      els.diagnosticBox.innerHTML = diagHtml;
    }
  }

  function renderBreakdownTable(totalScore, tier) {
    els.breakdownTotalBadge.textContent = '현재 합계 ' + totalScore + ' / 100점';

    let rowsHtml = '';
    let rawSum = 0;
    const parts = [];

    CRITERIA.forEach(function (c) {
      const s = state.scores[c.key];
      const weighted = calculateItemScore(s, c.weight);
      const ratio = Math.round((weighted / c.weight) * 100);
      rawSum += s;
      parts.push(weighted);

      rowsHtml +=
        '<tr>' +
        '<td><span class="mono tabular" style="font-size:12px;color:#94A3B8;margin-right:8px">' +
        c.indexLabel +
        '</span><strong>' +
        escapeHtml(c.name) +
        '</strong></td>' +
        '<td class="text-right mono tabular" style="color:#475569">' +
        c.weight +
        '점</td>' +
        '<td class="text-right mono tabular"><strong>' +
        s +
        ' / 5</strong></td>' +
        '<td style="font-size:12px;color:#475569">' +
        SCORE_LEVEL_LABELS[s] +
        '</td>' +
        '<td class="text-right mono tabular" style="font-size:12px;color:#64748B">' +
        s +
        ' ÷ 5 × ' +
        c.weight +
        '</td>' +
        '<td class="text-right mono tabular"><strong>' +
        weighted +
        '점</strong> <span class="ratio-text">(' +
        ratio +
        '%)</span></td>' +
        '</tr>';
    });

    const avg = (rawSum / CRITERIA.length).toFixed(1);
    els.breakdownBody.innerHTML = rowsHtml;
    els.breakdownFoot.innerHTML =
      '<tr>' +
      '<td>합계</td>' +
      '<td class="text-right mono tabular">100점</td>' +
      '<td class="text-right mono tabular" style="font-size:12px;color:#475569">평균 ' +
      avg +
      '점</td>' +
      '<td class="tier-text-' +
      tier.id +
      '" style="font-size:12px">' +
      escapeHtml(tier.label) +
      '</td>' +
      '<td class="text-right mono tabular" style="font-size:12px;color:#475569">' +
      parts.join(' + ') +
      '</td>' +
      '<td class="text-right mono tabular" style="font-size:16px">' +
      totalScore +
      '점</td>' +
      '</tr>';
  }

  function renderTiersGrid(currentTier) {
    els.tiersGrid.innerHTML = SCORE_TIERS.map(function (t) {
      const isActive = t.id === currentTier.id;
      return (
        '<div class="tier-card' +
        (isActive ? ' is-active' : '') +
        '" data-tier="' +
        t.id +
        '">' +
        '<div class="tier-card-top">' +
        '<span class="tier-range tabular">' +
        escapeHtml(t.rangeLabel) +
        '</span>' +
        (isActive
          ? '<span class="tier-current-flag tier-text-' + t.id + '">현재 판정</span>'
          : '') +
        '</div>' +
        '<h3 class="tier-card-heading tier-text-' +
        t.id +
        '">' +
        getTierIconSvg(t.id, 16) +
        '<span>' +
        escapeHtml(t.label) +
        '</span>' +
        '</h3>' +
        '<p class="tier-card-desc">' +
        escapeHtml(t.summary) +
        '</p>' +
        '</div>'
      );
    }).join('');
  }

  function renderSavedCandidates() {
    const count = state.savedCandidates.length;
    els.navCompareCount.textContent = count > 0 ? '(' + count + ')' : '';
    els.compareCountLabel.textContent = count > 0 ? '저장된 후보지 ' + count + '건' : '';

    if (count === 0) {
      els.compareContainer.innerHTML =
        '<div class="empty-box">' +
        '<p class="empty-title">아직 저장된 비교 후보지가 없습니다.</p>' +
        '<p class="empty-desc">우측 평가 결과 패널에서 후보지명을 입력하고 ‘후보지 비교함에 저장’을 누르면 이곳에 비교표가 생성됩니다.</p>' +
        '</div>';
      return;
    }

    const headCols = CRITERIA.map(function (c) {
      return (
        '<th class="text-right">' +
        escapeHtml(c.shortName) +
        '<span class="sub-cell mono">(' +
        c.weight +
        '점)</span></th>'
      );
    }).join('');

    const rowsHtml = state.savedCandidates
      .map(function (cand) {
        const t = getInterpretation(cand.totalScore);
        const cells = CRITERIA.map(function (c) {
          const raw = cand.scores[c.key];
          const pts = calculateItemScore(raw, c.weight);
          return (
            '<td class="text-right mono tabular" style="font-size:12px">' +
            '<strong>' +
            pts +
            '점</strong>' +
            '<span class="sub-cell">(' +
            raw +
            '/5)</span>' +
            '</td>'
          );
        }).join('');

        return (
          '<tr>' +
          '<td>' +
          '<div class="candidate-name">' +
          escapeHtml(cand.name) +
          '</div>' +
          '<div class="candidate-meta">' +
          (cand.memo ? escapeHtml(cand.memo) + ' · ' : '') +
          '저장 ' +
          escapeHtml(cand.createdAt) +
          '</div>' +
          '</td>' +
          cells +
          '<td class="text-right mono tabular" style="font-size:16px"><strong>' +
          cand.totalScore +
          '점</strong></td>' +
          '<td><span class="tier-inline tier-text-' +
          t.id +
          '">' +
          getTierIconSvg(t.id, 14) +
          '<span>' +
          escapeHtml(t.label) +
          '</span></span></td>' +
          '<td class="text-right">' +
          '<div class="compare-actions">' +
          '<button type="button" class="btn-load" data-load-id="' +
          escapeHtml(cand.id) +
          '">' +
          '<span>불러오기</span>' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>' +
          '</button>' +
          '<button type="button" class="btn-delete" data-delete-id="' +
          escapeHtml(cand.id) +
          '" aria-label="' +
          escapeHtml(cand.name) +
          ' 삭제">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>' +
          '</button>' +
          '</div>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    els.compareContainer.innerHTML =
      '<div class="table-scroll">' +
      '<table class="data-table compare-table">' +
      '<thead><tr>' +
      '<th>후보지</th>' +
      headCols +
      '<th class="text-right">총점</th>' +
      '<th>해석</th>' +
      '<th class="text-right">관리</th>' +
      '</tr></thead>' +
      '<tbody>' +
      rowsHtml +
      '</tbody>' +
      '</table>' +
      '</div>';
  }

  function renderAll() {
    const totalScore = calculateTotalScore(state.scores);
    const tier = getInterpretation(totalScore);
    renderPresets();
    renderCriteria();
    renderResults(totalScore, tier);
    renderBreakdownTable(totalScore, tier);
    renderTiersGrid(tier);
    renderSavedCandidates();
  }

  /* ---------- Actions ---------- */
  function resetScores() {
    state.scores = Object.assign({}, DEFAULT_SCORES);
    state.activeKey = null;
    renderAll();
    showFeedback('모든 항목이 기본값(각 3점 · 합계 60점)으로 초기화되었습니다.');
  }

  function updateScore(key, value) {
    const num = Math.max(1, Math.min(5, Number(value)));
    state.scores[key] = num;
    state.activeKey = key;
    renderAll();
  }

  function saveCurrentCandidate() {
    const rawName = els.siteNameInput.value.trim();
    const rawMemo = els.siteMemoInput.value.trim();
    const label = rawName || '후보지 ' + (state.savedCandidates.length + 1);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const total = calculateTotalScore(state.scores);
    const tier = getInterpretation(total);

    const newCandidate = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: label,
      memo: rawMemo,
      scores: Object.assign({}, state.scores),
      totalScore: total,
      tierLabel: tier.label,
      createdAt: hh + ':' + mm,
    };

    state.savedCandidates.unshift(newCandidate);
    persistSavedCandidates();
    els.siteNameInput.value = '';
    els.siteMemoInput.value = '';
    renderSavedCandidates();
    showFeedback('‘' + label + '’ (' + total + '점)을 후보지 비교 목록에 추가했습니다.');
  }

  function copyReportToClipboard() {
    const total = calculateTotalScore(state.scores);
    const tier = getInterpretation(total);
    const siteName = els.siteNameInput.value.trim();
    const siteMemo = els.siteMemoInput.value.trim();

    const lines = [
      '[창업 입지 평가 시뮬레이터 — 출점 가능성 평가표]',
      siteName ? '후보지: ' + siteName : '후보지: 미지정 입지',
    ];
    if (siteMemo) {
      lines.push('메모: ' + siteMemo);
    }
    lines.push('');
    CRITERIA.forEach(function (c) {
      const s = state.scores[c.key];
      const w = calculateItemScore(s, c.weight);
      lines.push(
        '- ' +
          c.name +
          ' (배점 ' +
          c.weight +
          '점): ' +
          s +
          '점(' +
          SCORE_LEVEL_LABELS[s] +
          ') → ' +
          s +
          ' ÷ 5 × ' +
          c.weight +
          ' = ' +
          w +
          '점'
      );
    });
    lines.push('');
    lines.push('총점: ' + total + ' / 100점');
    lines.push('판정 해석: ' + tier.label + ' (' + tier.rangeLabel + ')');
    lines.push('권고 사항: ' + tier.actionGuide);

    const reportText = lines.join('\n');

    function onCopied() {
      if (state.copyTimer) window.clearTimeout(state.copyTimer);
      els.copyReportBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#047857" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>' +
        '<span class="tier-text-recommend">요약 복사됨</span>';
      state.copyTimer = window.setTimeout(function () {
        els.copyReportBtn.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>' +
          '<span>결과 복사</span>';
        state.copyTimer = null;
      }, 2000);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(reportText)
        .then(onCopied)
        .catch(function () {
          fallbackCopy(reportText, onCopied);
        });
    } else {
      fallbackCopy(reportText, onCopied);
    }
  }

  function fallbackCopy(text, onSuccess) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onSuccess();
    } catch (_err) {
      showFeedback('클립보드 복사를 지원하지 않는 환경입니다.');
    }
  }

  /* ---------- Event Delegation ---------- */
  els.headerResetBtn.addEventListener('click', resetScores);
  els.panelResetBtn.addEventListener('click', resetScores);
  els.saveCandidateBtn.addEventListener('click', saveCurrentCandidate);
  els.copyReportBtn.addEventListener('click', copyReportToClipboard);

  els.presetBar.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-preset-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-preset-id');
    const found = PRESET_SCENARIOS.find(function (p) {
      return p.id === id;
    });
    if (!found) return;
    state.scores = Object.assign({}, found.scores);
    state.activeKey = null;
    renderAll();
    showFeedback('‘' + found.name + '’ 시나리오 점수를 적용했습니다.');
  });

  els.criteriaList.addEventListener('click', function (e) {
    const scoreBtn = e.target.closest('[data-score-key]');
    if (scoreBtn) {
      updateScore(
        scoreBtn.getAttribute('data-score-key'),
        scoreBtn.getAttribute('data-score-val')
      );
      return;
    }

    const expandBtn = e.target.closest('[data-expand-key]');
    if (expandBtn) {
      const key = expandBtn.getAttribute('data-expand-key');
      state.expandedKeys[key] = !state.expandedKeys[key];
      renderCriteria();
    }
  });

  els.criteriaList.addEventListener('input', function (e) {
    const slider = e.target.closest('[data-slider-key]');
    if (!slider) return;
    updateScore(slider.getAttribute('data-slider-key'), slider.value);
  });

  els.radarContainer.addEventListener('click', function (e) {
    const axis = e.target.closest('[data-axis-key]');
    if (!axis) return;
    const key = axis.getAttribute('data-axis-key');
    state.activeKey = key;
    renderAll();
    const row = document.getElementById('criterion-' + key);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  els.compareContainer.addEventListener('click', function (e) {
    const loadBtn = e.target.closest('[data-load-id]');
    if (loadBtn) {
      const id = loadBtn.getAttribute('data-load-id');
      const cand = state.savedCandidates.find(function (c) {
        return c.id === id;
      });
      if (!cand) return;
      state.scores = Object.assign({}, cand.scores);
      els.siteNameInput.value = cand.name;
      els.siteMemoInput.value = cand.memo || '';
      renderAll();
      showFeedback('‘' + cand.name + '’ 점수를 시뮬레이터로 불러왔습니다.');
      const section = document.getElementById('evaluator');
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const delBtn = e.target.closest('[data-delete-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-id');
      state.savedCandidates = state.savedCandidates.filter(function (c) {
        return c.id !== id;
      });
      persistSavedCandidates();
      renderSavedCandidates();
    }
  });

  // Initial render (default: all 3점 -> 60점 -> 신중한 검토)
  renderAll();
})();
