/* ==========================================================================
   P16 귀금속점 경영진단 간이 평가표 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 46-5. 경영진단 점수표 / 269쪽
   제안 경로: /tools/16-store-health-score/
   ==========================================================================

   [임시 등급 경계 및 우선 개선영역 선정 규칙 — 원본 규칙 확정 시 여기만 수정]
   - 총점 계산식 (동일 배점): 점수 합계 ÷ 25 × 100 (각 영역 1~5점, 만점 25점 → 100점 환산)
   - GRADES 배열:
       80점 이상 : 우수
       70~79점   : 양호
       50~69점   : 개선 필요 (모두 3점 = 60점일 때 '개선 필요')
       50점 미만 : 집중 개선 필요
   - PRIORITY_MAX:
       최저점이 PRIORITY_MAX(3점) 이하인 경우, 최저점에 해당하는 모든 영역을
       우선 개선영역으로 선정한다. (모두 3점이면 5개 영역 모두 표시)
       최저점이 4점 이상이면 우선 개선영역 '없음'으로 표시한다.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_HISTORY_KEY = 'p16_store_health_history_v1';
  const STORAGE_THEME_KEY = 'p16_store_health_theme_v1';

  /** 우선 개선영역 선정 상한 점수 (최저점이 이 값 이하일 때만 선정; 4점 이상이면 없음) */
  const PRIORITY_MAX = 3;

  /** 등급 경계 규칙 (원본 규칙 확정 시 이 배열만 수정) */
  const GRADES = [
    {
      minScore: 80,
      label: '우수',
      className: 'grade-excellent',
      textClass: 'text-excellent',
      rangeText: '80점 이상',
      summary: '5개 경영 영역 전반이 안정적으로 관리되고 있습니다. 강점 영역을 유지하면서 세부 효율을 고도화하세요.',
    },
    {
      minScore: 70,
      label: '양호',
      className: 'grade-good',
      textClass: 'text-good',
      rangeText: '70 ~ 79점',
      summary: '전반적으로 무난한 운영 상태입니다. 상대적으로 점수가 낮은 영역을 보완하면 수익성과 안정성을 한 단계 높일 수 있습니다.',
    },
    {
      minScore: 50,
      label: '개선 필요',
      className: 'grade-warn',
      textClass: 'text-warn',
      rangeText: '50 ~ 69점',
      summary: '핵심 운영 지표의 점검과 보완이 필요한 구간입니다. 아래 우선 개선영역부터 단기 실행 과제를 정해 개선하세요.',
    },
    {
      minScore: 0,
      label: '집중 개선 필요',
      className: 'grade-danger',
      textClass: 'text-danger',
      rangeText: '50점 미만',
      summary: '매출·자금·운영 전반에 구조적 리스크가 큽니다. 손익분기점·운전자금·법률·보안 등 필수 영역부터 즉시 정비해야 합니다.',
    },
  ];

  const LEVEL_LABELS = {
    1: '1점 · 매우 미흡',
    2: '2점 · 미흡',
    3: '3점 · 보통',
    4: '4점 · 양호',
    5: '5점 · 우수',
  };

  /** 5개 진단 영역 (기본값 각 3점 → 60점 '개선 필요', 5개 영역 모두 표시) */
  const DOMAINS = [
    {
      id: 'sales',
      name: '매출·수익성',
      shortName: '매출·수익',
      defaultScore: 3,
      hint: '월 손익분기점 달성 여력, 공헌이익률, 객단가·매출 추이',
      action: '월 고정비 대비 손익분기 매출과 품목별 공헌이익률을 재점검하고 저마진 거래 비중을 조정하세요.',
    },
    {
      id: 'inventory',
      name: '상품·재고',
      shortName: '상품·재고',
      defaultScore: 3,
      hint: '순금·18K·14K·실버 배분 균형, 회전율, 시세 변동 위험 관리',
      action: '품목별 재고 회전율과 보유 순금의 시세 민감도를 점검해 장기 체화 재고를 축소하세요.',
    },
    {
      id: 'customer',
      name: '고객·상권',
      shortName: '고객·상권',
      defaultScore: 3,
      hint: '입지 접근성, 단골 재방문율(LTV), 상담 전환·고객 신뢰도',
      action: '기존 구매 고객의 재방문 주기와 고객생애가치(LTV)를 높일 사후관리·재구매 접점을 구축하세요.',
    },
    {
      id: 'finance',
      name: '자금·정산',
      shortName: '자금·정산',
      defaultScore: 3,
      hint: '중고금 매입 운전자금 여유, 정련·환금 정산 주기, 현금흐름',
      action: '일평균 매입액과 회수기간에 맞춘 예비 운전자금을 확보하고 정련·환금 차익과 정산 일정을 점검하세요.',
    },
    {
      id: 'operations',
      name: '운영·마케팅',
      shortName: '운영·마케팅',
      defaultScore: 3,
      hint: '법률·행정 준수, 운송·보관 보안, 온라인 광고 효율 및 물류비',
      action: '개업·영업 관련 법률 의무, 운송 보상한도, 온라인 광고 ROAS 및 묶음배송 등 운영 효율을 표준화하세요.',
    },
  ];

  const PRESETS = {
    default: { sales: 3, inventory: 3, customer: 3, finance: 3, operations: 3 },
    early: { sales: 2, inventory: 3, customer: 3, finance: 2, operations: 4 },
    stable: { sales: 4, inventory: 4, customer: 4, finance: 4, operations: 4 },
  };

  const state = {
    scores: {
      sales: 3,
      inventory: 3,
      customer: 3,
      finance: 3,
      operations: 3,
    },
    memo: '',
    history: [],
  };

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnCopyTop: document.getElementById('btn-copy-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    presetButtons: document.querySelectorAll('[data-score-preset]'),
    domainList: document.getElementById('domain-list'),
    inputMemo: document.getElementById('input-memo'),
    btnSaveHistory: document.getElementById('btn-save-history'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),

    // Hero score
    scoreHero: document.getElementById('score-hero'),
    scoreBig: document.getElementById('score-big'),
    scoreGrade: document.getElementById('score-grade'),
    scoreRaw: document.getElementById('score-raw'),
    scoreBarFill: document.getElementById('score-bar-fill'),
    scoreSummaryText: document.getElementById('score-summary-text'),

    // Radar chart
    radarSvg: document.getElementById('radar-svg'),

    // Priority improvement areas
    priorityMeta: document.getElementById('priority-meta'),
    priorityList: document.getElementById('priority-list'),
    priorityNone: document.getElementById('priority-none'),

    // Tables
    detailTableBody: document.getElementById('detail-table-body'),
    gradeTableBody: document.getElementById('grade-table-body'),

    // History
    historyCountLabel: document.getElementById('history-count-label'),
    btnCopyHistory: document.getElementById('btn-copy-history'),
    btnClearHistory: document.getElementById('btn-clear-history'),
    historyEmpty: document.getElementById('history-empty'),
    historyTableWrap: document.getElementById('history-table-wrap'),
    historyTableBody: document.getElementById('history-table-body'),
  };

  /* ========================================================================
     Core Evaluation Engine
     ======================================================================== */
  function evaluateStore(scoresMap) {
    const scoreValues = DOMAINS.map(function (d) {
      return Number(scoresMap[d.id]);
    });
    const rawSum = scoreValues.reduce(function (acc, v) {
      return acc + v;
    }, 0);
    const maxRaw = DOMAINS.length * 5; // 25
    const totalScore = Math.round((rawSum / maxRaw) * 100);

    const grade =
      GRADES.find(function (g) {
        return totalScore >= g.minScore;
      }) || GRADES[GRADES.length - 1];

    const minScore = Math.min.apply(null, scoreValues);
    const maxScore = Math.max.apply(null, scoreValues);

    // 우선 개선영역: 최저점이 PRIORITY_MAX(3점) 이하일 때 최저점 영역 모두 선정
    const priorityDomains =
      minScore <= PRIORITY_MAX
        ? DOMAINS.filter(function (d) {
            return Number(scoresMap[d.id]) === minScore;
          })
        : [];

    return {
      rawSum,
      maxRaw,
      totalScore,
      grade,
      minScore,
      maxScore,
      priorityDomains,
    };
  }

  /* ========================================================================
     Pure SVG 5-Axis Radar Chart
     ======================================================================== */
  function renderRadarChart(scoresMap) {
    const cx = 160;
    const cy = 148;
    const radius = 92;
    const levels = 5;
    const count = DOMAINS.length;

    function polarPoint(index, levelVal) {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
      const r = (radius * levelVal) / levels;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
      };
    }

    let svg = '';

    // 5 concentric pentagons
    for (let lv = 1; lv <= levels; lv += 1) {
      const pts = [];
      for (let i = 0; i < count; i += 1) {
        const p = polarPoint(i, lv);
        pts.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
      }
      svg +=
        '<polygon points="' +
        pts.join(' ') +
        '" fill="none" stroke="var(--radar-grid)" stroke-width="' +
        (lv === 3 ? '1.2' : '0.8') +
        '" stroke-dasharray="' +
        (lv === 3 ? '3,3' : 'none') +
        '" />';
    }

    // 5 radial axes + axis labels
    for (let i = 0; i < count; i += 1) {
      const outer = polarPoint(i, levels);
      svg +=
        '<line x1="' +
        cx +
        '" y1="' +
        cy +
        '" x2="' +
        outer.x.toFixed(1) +
        '" y2="' +
        outer.y.toFixed(1) +
        '" stroke="var(--radar-axis)" stroke-width="1" />';

      const labelPos = polarPoint(i, levels + 1.18);
      let anchor = 'middle';
      if (labelPos.x < cx - 20) anchor = 'end';
      else if (labelPos.x > cx + 20) anchor = 'start';

      const scoreVal = scoresMap[DOMAINS[i].id];
      svg +=
        '<text x="' +
        labelPos.x.toFixed(1) +
        '" y="' +
        (labelPos.y + 4).toFixed(1) +
        '" text-anchor="' +
        anchor +
        '" fill="var(--ink-secondary)" font-size="11.5" font-weight="700">' +
        DOMAINS[i].shortName +
        ' (' +
        scoreVal +
        ')</text>';
    }

    // Data polygon
    const dataPts = [];
    const circles = [];
    for (let i = 0; i < count; i += 1) {
      const val = Number(scoresMap[DOMAINS[i].id]);
      const p = polarPoint(i, val);
      dataPts.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
      circles.push(
        '<circle cx="' +
          p.x.toFixed(1) +
          '" cy="' +
          p.y.toFixed(1) +
          '" r="4" fill="var(--radar-stroke)" stroke="var(--bg-card)" stroke-width="1.5" />'
      );
    }

    svg +=
      '<polygon points="' +
      dataPts.join(' ') +
      '" fill="var(--radar-fill)" stroke="var(--radar-stroke)" stroke-width="2.2" stroke-linejoin="round" />';
    svg += circles.join('');

    els.radarSvg.innerHTML = svg;
  }

  /* ========================================================================
     DOM Building & Rendering
     ======================================================================== */
  function buildDomainInputs() {
    let html = '';
    DOMAINS.forEach(function (d) {
      let stepsHtml = '';
      for (let s = 1; s <= 5; s += 1) {
        stepsHtml +=
          '<button type="button" class="step-btn" data-step-domain="' +
          d.id +
          '" data-step-val="' +
          s +
          '">' +
          s +
          '점</button>';
      }

      html +=
        '<div class="domain-item" id="domain-card-' +
        d.id +
        '">' +
        '<div class="domain-top">' +
        '<div class="domain-title-wrap">' +
        '<label for="slider-' +
        d.id +
        '" class="domain-name">' +
        d.name +
        '<span class="domain-priority-note is-hidden" id="prio-tag-' +
        d.id +
        '">우선 개선</span>' +
        '</label>' +
        '<span class="domain-hint">' +
        d.hint +
        '</span>' +
        '</div>' +
        '<div class="domain-score-readout tabular">' +
        '<strong class="domain-score-num" id="score-val-' +
        d.id +
        '">3점</strong>' +
        '<span class="domain-score-level" id="score-lv-' +
        d.id +
        '">3점 · 보통</span>' +
        '</div>' +
        '</div>' +
        '<input type="range" id="slider-' +
        d.id +
        '" data-slider-domain="' +
        d.id +
        '" min="1" max="5" step="1" value="3" class="range-slider" aria-label="' +
        d.name +
        ' 점수" />' +
        '<div class="step-buttons" role="group" aria-label="' +
        d.name +
        ' 점수 버튼">' +
        stepsHtml +
        '</div>' +
        '</div>';
    });
    els.domainList.innerHTML = html;
  }

  function renderAll() {
    const evalRes = evaluateStore(state.scores);
    const priorityIds = new Set(
      evalRes.priorityDomains.map(function (d) {
        return d.id;
      })
    );

    // 1. Update each domain slider, step buttons & highlight
    DOMAINS.forEach(function (d) {
      const val = Number(state.scores[d.id]);
      const cardEl = document.getElementById('domain-card-' + d.id);
      const tagEl = document.getElementById('prio-tag-' + d.id);
      const valEl = document.getElementById('score-val-' + d.id);
      const lvEl = document.getElementById('score-lv-' + d.id);
      const sliderEl = document.getElementById('slider-' + d.id);

      const isPrio = priorityIds.has(d.id);
      if (cardEl) cardEl.classList.toggle('is-priority', isPrio);
      if (tagEl) tagEl.classList.toggle('is-hidden', !isPrio);
      if (valEl) valEl.textContent = val + '점';
      if (lvEl) lvEl.textContent = LEVEL_LABELS[val] || val + '점';

      if (sliderEl) {
        sliderEl.value = String(val);
        const pct = ((val - 1) / 4) * 100;
        sliderEl.style.background =
          'linear-gradient(to right, var(--accent) 0%, var(--accent) ' +
          pct.toFixed(1) +
          '%, var(--bg-track) ' +
          pct.toFixed(1) +
          '%, var(--bg-track) 100%)';
      }

      const stepBtns = document.querySelectorAll('[data-step-domain="' + d.id + '"]');
      stepBtns.forEach(function (btn) {
        btn.classList.toggle('is-active', Number(btn.getAttribute('data-step-val')) === val);
      });
    });

    // 2. Hero Score Card
    els.scoreHero.className = 'score-hero ' + evalRes.grade.className;
    els.scoreBig.textContent = evalRes.totalScore + '점';
    els.scoreGrade.textContent = evalRes.grade.label;
    els.scoreRaw.textContent = '합계 ' + evalRes.rawSum + ' / ' + evalRes.maxRaw + '점 (동일 배점)';
    els.scoreBarFill.style.width = evalRes.totalScore + '%';
    els.scoreSummaryText.textContent = evalRes.grade.summary;

    // 3. Radar Chart
    renderRadarChart(state.scores);

    // 4. Priority Improvement Areas
    if (evalRes.priorityDomains.length === 0) {
      els.priorityMeta.textContent = '최저점 ' + evalRes.minScore + '점 (4점 이상 안정)';
      els.priorityList.classList.add('is-hidden');
      els.priorityNone.classList.remove('is-hidden');
    } else {
      els.priorityMeta.textContent =
        '최저점 ' + evalRes.minScore + '점 · ' + evalRes.priorityDomains.length + '개 영역 선정';
      els.priorityList.classList.remove('is-hidden');
      els.priorityNone.classList.add('is-hidden');

      let pHtml = '';
      evalRes.priorityDomains.forEach(function (d) {
        const sc = state.scores[d.id];
        pHtml +=
          '<li class="priority-card">' +
          '<div class="priority-card-top">' +
          '<span class="priority-card-name">' +
          d.name +
          '</span>' +
          '<span class="priority-card-score tabular">' +
          sc +
          '점 / 5점 (환산 ' +
          sc * 4 +
          '점)</span>' +
          '</div>' +
          '<p class="priority-card-action">' +
          d.action +
          '</p>' +
          '</li>';
      });
      els.priorityList.innerHTML = pHtml;
    }

    // 5. Domain Detail Table
    let dHtml = '';
    DOMAINS.forEach(function (d) {
      const sc = Number(state.scores[d.id]);
      const converted = sc * 4;
      const isPrio = priorityIds.has(d.id);
      let statusText = '보통';
      let statusClass = '';
      if (isPrio) {
        statusText = '우선 개선';
        statusClass = 'text-warn';
      } else if (sc >= 4) {
        statusText = '양호·강점';
        statusClass = 'text-excellent';
      }

      dHtml +=
        '<tr>' +
        '<td>' +
        d.name +
        '</td>' +
        '<td class="tabular">' +
        sc +
        ' / 5</td>' +
        '<td class="tabular">' +
        converted +
        ' / 20점</td>' +
        '<td class="' +
        statusClass +
        '">' +
        statusText +
        '</td>' +
        '</tr>';
    });
    els.detailTableBody.innerHTML = dHtml;

    // 6. Grade Rule Table
    let gHtml = '';
    GRADES.forEach(function (g) {
      const isCur = g.label === evalRes.grade.label;
      gHtml +=
        '<tr class="' +
        (isCur ? 'is-current-grade' : '') +
        '">' +
        '<td>' +
        g.rangeText +
        (isCur ? ' (현재)' : '') +
        '</td>' +
        '<td class="' +
        g.textClass +
        '">' +
        g.label +
        '</td>' +
        '</tr>';
    });
    els.gradeTableBody.innerHTML = gHtml;
  }

  /* ========================================================================
     Diagnostic History Ledger (localStorage)
     ======================================================================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) state.history = parsed;
    } catch (_) {
      state.history = [];
    }
  }

  function persistHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history));
    } catch (_) {
      // ignore
    }
  }

  function renderHistory() {
    const count = state.history.length;
    els.historyCountLabel.textContent = count > 0 ? '저장된 진단 이력 ' + count + '건' : '저장된 진단 이력 없음';
    els.btnCopyHistory.disabled = count === 0;
    els.btnClearHistory.disabled = count === 0;

    if (count === 0) {
      els.historyEmpty.classList.remove('is-hidden');
      els.historyTableWrap.classList.add('is-hidden');
      els.historyTableBody.innerHTML = '';
      return;
    }

    els.historyEmpty.classList.add('is-hidden');
    els.historyTableWrap.classList.remove('is-hidden');

    let html = '';
    state.history.forEach(function (item) {
      const ev = evaluateStore(item.scores);
      const prioNames =
        ev.priorityDomains.length > 0
          ? ev.priorityDomains
              .map(function (d) {
                return d.shortName;
              })
              .join(', ')
          : '없음';

      html +=
        '<tr>' +
        '<td>' +
        escapeHtml(item.memo) +
        '</td>' +
        '<td class="tabular">' +
        ev.totalScore +
        '점 (' +
        ev.rawSum +
        '/25)</td>' +
        '<td class="' +
        ev.grade.textClass +
        '">' +
        ev.grade.label +
        '</td>' +
        '<td>' +
        escapeHtml(prioNames) +
        '</td>' +
        '<td>' +
        '<div class="row-actions">' +
        '<button type="button" class="btn-table-action" data-hist-load="' +
        item.id +
        '">불러오기</button>' +
        '<button type="button" class="btn-table-action is-del" data-hist-del="' +
        item.id +
        '">삭제</button>' +
        '</div>' +
        '</td>' +
        '</tr>';
    });
    els.historyTableBody.innerHTML = html;
  }

  function saveToHistory() {
    const today = new Date();
    const dateStr =
      today.getFullYear() +
      '-' +
      String(today.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(today.getDate()).padStart(2, '0');
    const memo = state.memo.trim() || dateStr + ' 경영진단';

    state.history.unshift({
      id: 'diag_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      memo: memo,
      scores: Object.assign({}, state.scores),
    });
    if (state.history.length > 20) state.history.pop();

    persistHistory();
    renderHistory();
    state.memo = '';
    els.inputMemo.value = '';
    flashButtonLabel(els.btnSaveHistory, '이력에 저장됨');
  }

  function loadFromHistory(id) {
    const found = state.history.find(function (h) {
      return h.id === id;
    });
    if (!found) return;
    state.scores = Object.assign({}, found.scores);
    state.memo = found.memo;
    els.inputMemo.value = state.memo;
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteHistory(id) {
    state.history = state.history.filter(function (h) {
      return h.id !== id;
    });
    persistHistory();
    renderHistory();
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

  function buildSummaryText() {
    const ev = evaluateStore(state.scores);
    const domainStr = DOMAINS.map(function (d) {
      return d.name + ' ' + state.scores[d.id] + '점';
    }).join(' / ');
    const prioStr =
      ev.priorityDomains.length > 0
        ? ev.priorityDomains
            .map(function (d) {
              return d.name;
            })
            .join(', ')
        : '없음 (전 영역 4점 이상)';

    return [
      '[귀금속점 경영진단 간이 평가 결과]',
      '영역 점수: ' + domainStr,
      '총점 및 등급: ' + ev.totalScore + '점 (' + ev.rawSum + '/25점) · ' + ev.grade.label,
      '우선 개선영역: ' + prioStr,
    ].join('\n');
  }

  function buildHistorySummary() {
    const lines = ['[귀금속점 경영진단 이력 (' + state.history.length + '건)]'];
    state.history.forEach(function (item, idx) {
      const ev = evaluateStore(item.scores);
      lines.push(
        idx + 1 + '. ' + item.memo + ' | ' + ev.totalScore + '점 (' + ev.grade.label + ')'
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
     Actions & Events
     ======================================================================== */
  function resetToDefaults() {
    DOMAINS.forEach(function (d) {
      state.scores[d.id] = d.defaultScore;
    });
    state.memo = '';
    els.inputMemo.value = '';
    renderAll();
  }

  function bindEvents() {
    // Sliders
    els.domainList.addEventListener('input', function (e) {
      const slider = e.target.closest('[data-slider-domain]');
      if (!slider) return;
      const id = slider.getAttribute('data-slider-domain');
      state.scores[id] = Number(slider.value);
      renderAll();
    });

    // 1~5 Step Buttons
    els.domainList.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-step-domain]');
      if (!btn) return;
      const id = btn.getAttribute('data-step-domain');
      const val = Number(btn.getAttribute('data-step-val'));
      if (val >= 1 && val <= 5) {
        state.scores[id] = val;
        renderAll();
      }
    });

    // Quick Presets
    els.presetButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.getAttribute('data-score-preset');
        if (!PRESETS[key]) return;
        state.scores = Object.assign({}, PRESETS[key]);
        renderAll();
      });
    });

    els.inputMemo.addEventListener('input', function () {
      state.memo = els.inputMemo.value;
    });

    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnReset.addEventListener('click', resetToDefaults);
    els.btnResetTop.addEventListener('click', resetToDefaults);
    els.btnSaveHistory.addEventListener('click', saveToHistory);

    const handleCopy = function (btn) {
      copyText(buildSummaryText()).then(function () {
        flashButtonLabel(btn, '복사되었습니다');
      });
    };

    els.btnCopy.addEventListener('click', function () {
      handleCopy(els.btnCopy);
    });
    els.btnCopyTop.addEventListener('click', function () {
      handleCopy(els.btnCopyTop);
    });

    // History delegation
    els.historyTableBody.addEventListener('click', function (e) {
      const loadBtn = e.target.closest('[data-hist-load]');
      if (loadBtn) {
        loadFromHistory(loadBtn.getAttribute('data-hist-load'));
        return;
      }
      const delBtn = e.target.closest('[data-hist-del]');
      if (delBtn) {
        deleteHistory(delBtn.getAttribute('data-hist-del'));
      }
    });

    els.btnCopyHistory.addEventListener('click', function () {
      if (state.history.length === 0) return;
      copyText(buildHistorySummary()).then(function () {
        flashButtonLabel(els.btnCopyHistory, '복사되었습니다');
      });
    });

    els.btnClearHistory.addEventListener('click', function () {
      if (state.history.length === 0) return;
      state.history = [];
      persistHistory();
      renderHistory();
    });
  }

  // Bootstrap
  initTheme();
  loadHistory();
  buildDomainInputs();
  bindEvents();
  renderAll();
  renderHistory();
})();
