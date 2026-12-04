/* ==========================================================================
   P14 개업 전 법률·행정 점검표 — Pure Vanilla JavaScript (Zero Dependencies)
   교재 위치: 41-3. 사업자등록과 개업절차 · 5. 영업 개시 전 점검 / 242쪽
   제안 경로: /tools/14-opening-compliance-checklist/
   ==========================================================================

   [설계 원칙]
   - 교재 242쪽 표의 7개 점검항목 문구를 그대로 반영한다.
   - 체크 상태와 메모는 브라우저에 저장하지 않는다 (새로고침 시 0/7 초기화).
   - 항목 영역 어디를 클릭해도 체크/해제된다 (메모 입력란 제외).
   - 인쇄 시 버튼·진행 막대 등을 제외하고 흑백 점검표 양식으로 출력된다.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_THEME_KEY = 'p14_opening_checklist_theme_v1';

  /** 교재 242쪽 원본 표 7개 항목 (문구 그대로 유지) */
  const CHECKLIST_ITEMS = Object.freeze([
    {
      id: 'item-1',
      num: '01',
      title: '사업소와 거래 유형 확정',
      description: '판매·매입·제작·온라인 등 실제 영업과 품목을 명시한다.',
    },
    {
      id: 'item-2',
      num: '02',
      title: '대상 및 적용 시점 확인',
      description: '신규는 영업 전 등록, 시행 당시 계속사업자는 시행 이후 1년 이내 등록을 준비한다.',
    },
    {
      id: 'item-3',
      num: '03',
      title: '두 등록 절차 관리',
      description: '주얼리업 등록과 세무서 사업자등록의 접수기관·서류·일정을 구분한다.',
    },
    {
      id: 'item-4',
      num: '04',
      title: '영업 신고와 변경 확인',
      description: '사업 개시·휴업·폐업 신고, 중요 사항 변경등록, 해당 시 승계 신고를 점검한다.',
    },
    {
      id: 'item-5',
      num: '05',
      title: '정기교육 및 갱신 일정',
      description: '소양·직무향상교육의 이수 일정을 관리하고, 2년 유효기간 만료 전에 갱신을 준비한다.',
    },
    {
      id: 'item-6',
      num: '06',
      title: '기타 개업 요건 확인',
      description: '사업자 형태·업종, 임대차·건축물 용도, 통신판매 신고, 중고품 의무와 저울 검정 등 적용 요건을 확인한다.',
    },
    {
      id: 'item-7',
      num: '07',
      title: '거래·분쟁·인력 준비',
      description: '거래명세·매입증빙, 현금영수증·세금계산서, 보안·보험·운송계약, 개인정보·CCTV, 근로계약·노무를 점검한다.',
    },
  ]);

  /** 메모리 내 상태 (체크 상태는 저장하지 않음) */
  const state = {
    checked: {},
    memos: {},
    filter: 'all', // 'all' | 'pending' | 'done'
    shopName: '',
    checkDate: '',
  };

  function initState() {
    CHECKLIST_ITEMS.forEach(function (item) {
      state.checked[item.id] = false;
      state.memos[item.id] = '';
    });
    state.filter = 'all';
    state.shopName = '';
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    state.checkDate = yyyy + '-' + mm + '-' + dd;
  }

  /** DOM References */
  const els = {
    btnTheme: document.getElementById('btn-theme'),
    btnPrintTop: document.getElementById('btn-print-top'),
    btnResetTop: document.getElementById('btn-reset-top'),

    // Print header mirrors
    printShopName: document.getElementById('print-shop-name'),
    printCheckDate: document.getElementById('print-check-date'),
    printSummary: document.getElementById('print-summary'),

    // Progress card
    progressCard: document.getElementById('progress-card'),
    progressCount: document.getElementById('progress-count'),
    progressStatusText: document.getElementById('progress-status-text'),
    progressPercent: document.getElementById('progress-percent'),
    progressFill: document.getElementById('progress-fill'),
    filterButtons: document.querySelectorAll('[data-filter]'),
    btnCheckAll: document.getElementById('btn-check-all'),

    // Checklist container
    checklistList: document.getElementById('checklist-list'),
    filterEmpty: document.getElementById('filter-empty'),

    // Side panel: pending list & print metadata
    pendingSubtitle: document.getElementById('pending-subtitle'),
    pendingList: document.getElementById('pending-list'),
    pendingDoneBox: document.getElementById('pending-done-box'),
    inputShopName: document.getElementById('input-shop-name'),
    inputCheckDate: document.getElementById('input-check-date'),
    btnPrint: document.getElementById('btn-print'),
    btnCopy: document.getElementById('btn-copy'),
    btnReset: document.getElementById('btn-reset'),
  };

  /* ========================================================================
     Rendering
     ======================================================================== */
  function buildChecklistDOM() {
    let html = '';
    CHECKLIST_ITEMS.forEach(function (item) {
      html +=
        '<li class="check-item" id="row-' +
        item.id +
        '" data-item-id="' +
        item.id +
        '">' +
        '<div class="check-item-inner">' +
        '<div class="check-box-wrap">' +
        '<input type="checkbox" class="check-native" id="cb-' +
        item.id +
        '" data-cb-id="' +
        item.id +
        '" aria-label="' +
        item.title +
        ' 완료 체크" />' +
        '<span class="check-visual" aria-hidden="true">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
        '</span>' +
        '<span class="print-checkbox-mark" id="print-mark-' +
        item.id +
        '" aria-hidden="true">☐</span>' +
        '</div>' +
        '<div class="check-content">' +
        '<div class="check-head-row">' +
        '<span class="check-title"><span class="check-num tabular">' +
        item.num +
        '</span>' +
        item.title +
        '</span>' +
        '<span class="check-state-label" id="state-label-' +
        item.id +
        '">미완료</span>' +
        '</div>' +
        '<p class="check-desc">' +
        item.description +
        '</p>' +
        '<div class="memo-row">' +
        '<input type="text" class="memo-input" id="memo-' +
        item.id +
        '" data-memo-id="' +
        item.id +
        '" maxlength="80" placeholder="확인 메모 (예: 관할 구청 접수 완료, 00일 예정 · 인쇄 시 함께 출력)" aria-label="' +
        item.title +
        ' 확인 메모" />' +
        '<div class="memo-print-text is-empty" id="memo-print-' +
        item.id +
        '"></div>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '</li>';
    });
    els.checklistList.innerHTML = html;
  }

  function renderAll() {
    const total = CHECKLIST_ITEMS.length;
    let doneCount = 0;
    const pendingItems = [];

    CHECKLIST_ITEMS.forEach(function (item) {
      const isDone = Boolean(state.checked[item.id]);
      if (isDone) {
        doneCount += 1;
      } else {
        pendingItems.push(item);
      }

      const rowEl = document.getElementById('row-' + item.id);
      const cbEl = document.getElementById('cb-' + item.id);
      const labelEl = document.getElementById('state-label-' + item.id);
      const printMarkEl = document.getElementById('print-mark-' + item.id);
      const memoPrintEl = document.getElementById('memo-print-' + item.id);

      if (rowEl) {
        rowEl.classList.toggle('is-checked', isDone);
        const hiddenByFilter =
          (state.filter === 'pending' && isDone) || (state.filter === 'done' && !isDone);
        rowEl.classList.toggle('is-hidden', hiddenByFilter);
      }
      if (cbEl) cbEl.checked = isDone;
      if (labelEl) labelEl.textContent = isDone ? '완료' : '미완료';
      if (printMarkEl) printMarkEl.textContent = isDone ? '☑' : '☐';

      if (memoPrintEl) {
        const memoVal = (state.memos[item.id] || '').trim();
        memoPrintEl.textContent = memoVal ? '메모: ' + memoVal : '';
        memoPrintEl.classList.toggle('is-empty', !memoVal);
      }
    });

    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    const isAllDone = doneCount === total;

    // 1. Progress Card
    els.progressCard.classList.toggle('is-complete', isAllDone);
    els.progressCount.textContent = doneCount + ' / ' + total + ' 완료';
    els.progressPercent.textContent = pct + '%';
    els.progressFill.style.width = pct + '%';

    if (doneCount === 0) {
      els.progressStatusText.textContent = '각 항목 영역을 눌러 개업 전 필수 사항을 점검하세요.';
    } else if (isAllDone) {
      els.progressStatusText.textContent = '7개 점검항목 확인을 모두 마쳤습니다.';
    } else {
      els.progressStatusText.textContent = '미완료 항목이 ' + (total - doneCount) + '건 남아 있습니다.';
    }

    els.btnCheckAll.textContent = isAllDone ? '전체 해제' : '전체 선택';

    // Filter tabs aria-pressed & counts
    els.filterButtons.forEach(function (btn) {
      const f = btn.getAttribute('data-filter');
      btn.setAttribute('aria-pressed', String(f === state.filter));
      if (f === 'all') btn.textContent = '전체 (' + total + ')';
      if (f === 'pending') btn.textContent = '미완료 (' + pendingItems.length + ')';
      if (f === 'done') btn.textContent = '완료 (' + doneCount + ')';
    });

    // Empty state for filter
    const visibleCount =
      state.filter === 'all' ? total : state.filter === 'pending' ? pendingItems.length : doneCount;
    if (visibleCount === 0) {
      els.filterEmpty.classList.remove('is-hidden');
      els.filterEmpty.textContent =
        state.filter === 'pending'
          ? '미완료 항목이 없습니다. 모든 항목의 점검이 완료되었습니다.'
          : '아직 완료로 체크한 항목이 없습니다.';
    } else {
      els.filterEmpty.classList.add('is-hidden');
    }

    // 2. Pending List Sidebar
    if (pendingItems.length === 0) {
      els.pendingSubtitle.textContent = '모든 항목 점검 완료 (7/7)';
      els.pendingList.classList.add('is-hidden');
      els.pendingDoneBox.classList.remove('is-hidden');
    } else {
      els.pendingSubtitle.textContent = '남은 항목 ' + pendingItems.length + '건 (클릭 시 이동)';
      els.pendingList.classList.remove('is-hidden');
      els.pendingDoneBox.classList.add('is-hidden');

      let pHtml = '';
      pendingItems.forEach(function (item) {
        pHtml +=
          '<li>' +
          '<button type="button" class="pending-item-btn" data-jump-id="' +
          item.id +
          '">' +
          '<span><span class="pending-item-num tabular">' +
          item.num +
          '</span>' +
          item.title +
          '</span>' +
          '<span class="pending-arrow" aria-hidden="true">↗</span>' +
          '</button>' +
          '</li>';
      });
      els.pendingList.innerHTML = pHtml;
    }

    // 3. Print Header Metadata
    els.printShopName.textContent = state.shopName.trim() || '미기입 (직접 기입)';
    els.printCheckDate.textContent = state.checkDate || '미기입';
    els.printSummary.textContent = '점검 현황: ' + doneCount + ' / ' + total + ' 완료';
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
    const total = CHECKLIST_ITEMS.length;
    const doneCount = CHECKLIST_ITEMS.filter(function (i) {
      return state.checked[i.id];
    }).length;

    const lines = [
      '[개업 전 법률·행정 점검표 (' + doneCount + '/' + total + ' 완료)]',
    ];
    if (state.shopName.trim()) {
      lines.push('사업소명: ' + state.shopName.trim());
    }
    if (state.checkDate) {
      lines.push('점검일자: ' + state.checkDate);
    }
    lines.push('');

    CHECKLIST_ITEMS.forEach(function (item) {
      const mark = state.checked[item.id] ? '[완료]' : '[미완료]';
      const memo = (state.memos[item.id] || '').trim();
      lines.push(
        item.num +
          '. ' +
          mark +
          ' ' +
          item.title +
          ' — ' +
          item.description +
          (memo ? ' (메모: ' + memo + ')' : '')
      );
    });

    lines.push('');
    lines.push('※ 체크 완료가 법적 등록·적격 여부 확인을 대신하지 않습니다.');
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
     Actions & Event Binding
     ======================================================================== */
  function resetAll() {
    initState();
    CHECKLIST_ITEMS.forEach(function (item) {
      const memoEl = document.getElementById('memo-' + item.id);
      if (memoEl) memoEl.value = '';
    });
    els.inputShopName.value = state.shopName;
    els.inputCheckDate.value = state.checkDate;
    renderAll();
  }

  function toggleAllItems() {
    const allDone = CHECKLIST_ITEMS.every(function (item) {
      return state.checked[item.id];
    });
    CHECKLIST_ITEMS.forEach(function (item) {
      state.checked[item.id] = !allDone;
    });
    renderAll();
  }

  function triggerPrint() {
    window.print();
  }

  function bindEvents() {
    // Full row click toggles checkbox (except clicking memo input)
    els.checklistList.addEventListener('click', function (e) {
      if (e.target.closest('.memo-input')) return;
      const cb = e.target.closest('.check-native');
      if (cb) {
        // Native checkbox click handled by 'change' event
        return;
      }
      const row = e.target.closest('.check-item');
      if (!row) return;
      const id = row.getAttribute('data-item-id');
      if (!id) return;
      state.checked[id] = !state.checked[id];
      renderAll();
    });

    // Keyboard & direct checkbox change
    els.checklistList.addEventListener('change', function (e) {
      const cb = e.target.closest('[data-cb-id]');
      if (!cb) return;
      const id = cb.getAttribute('data-cb-id');
      state.checked[id] = cb.checked;
      renderAll();
    });

    // Memo inputs
    els.checklistList.addEventListener('input', function (e) {
      const memoInput = e.target.closest('[data-memo-id]');
      if (!memoInput) return;
      const id = memoInput.getAttribute('data-memo-id');
      state.memos[id] = memoInput.value;
      const printEl = document.getElementById('memo-print-' + id);
      if (printEl) {
        const trimmed = memoInput.value.trim();
        printEl.textContent = trimmed ? '메모: ' + trimmed : '';
        printEl.classList.toggle('is-empty', !trimmed);
      }
    });

    // Filters
    els.filterButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter') || 'all';
        renderAll();
      });
    });

    // Pending jump buttons
    els.pendingList.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-jump-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-jump-id');
      if (state.filter === 'done') {
        state.filter = 'all';
        renderAll();
      }
      const targetRow = document.getElementById('row-' + id);
      if (targetRow) {
        targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const cb = document.getElementById('cb-' + id);
        if (cb) cb.focus({ preventScroll: true });
      }
    });

    // Optional print metadata
    els.inputShopName.addEventListener('input', function () {
      state.shopName = els.inputShopName.value;
      els.printShopName.textContent = state.shopName.trim() || '미기입 (직접 기입)';
    });

    els.inputCheckDate.addEventListener('input', function () {
      state.checkDate = els.inputCheckDate.value;
      els.printCheckDate.textContent = state.checkDate || '미기입';
    });

    // Toolbar & Side Actions
    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnCheckAll.addEventListener('click', toggleAllItems);
    els.btnReset.addEventListener('click', resetAll);
    els.btnResetTop.addEventListener('click', resetAll);
    els.btnPrint.addEventListener('click', triggerPrint);
    els.btnPrintTop.addEventListener('click', triggerPrint);

    els.btnCopy.addEventListener('click', function () {
      copyText(buildSummaryText()).then(function () {
        flashButtonLabel(els.btnCopy, '복사되었습니다');
      });
    });
  }

  // Bootstrap (Always starts cleanly at 0/7 without persisting check state)
  initTheme();
  initState();
  buildChecklistDOM();
  els.inputShopName.value = state.shopName;
  els.inputCheckDate.value = state.checkDate;
  bindEvents();
  renderAll();
})();
