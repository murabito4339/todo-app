/* render.js : タスク一覧・ボトムナビ・バナーの描画と表示切替 */

function renderNavigationBar(groups) {
  const nav = document.getElementById('priority-nav');
  // 件数には「まとめ」（子タスクを持つ親）を数えない
  const countRemaining = (arr) => arr.filter(t => !t.isGroup && !isTaskDoneNow(t)).length;
  const countAll = (arr) => arr.filter(t => !t.isGroup).length;

  // イベント（優先度4）はホームにまとめた。開催日は「ホーム」に赤いバッジを出す
  const hasTodayEvent = groups.event.some(t => !isTaskDoneNow(t));

  const tabs = [
    {
      key: 'home',
      icon: 'home',
      label: 'ホーム',
      theme: 'p-home' + (hasTodayEvent ? ' has-today-event' : ''),
      total: countAll(groups.event),
      count: countRemaining(groups.event)
    },
    { key: '0', icon: 'flame', label: '毎日', theme: 'p-0', total: countAll(groups[0]), count: countRemaining(groups[0]) },
    { key: '2', icon: 'week', label: '週1', theme: 'p-2', total: countAll(groups[2]), count: countRemaining(groups[2]) },
    { key: '3', icon: 'mountain', label: '長期', theme: 'p-3', total: countAll(groups[3]), count: countRemaining(groups[3]) }
  ];

  nav.innerHTML = '';
  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `nav-tab ${tab.theme}` + (state.activeFilter === tab.key ? ' active' : '');

    const isDoneAll = tab.total > 0 && tab.count === 0;
    const badgeHtml = isDoneAll
      ? `<span class="nav-badge done-all">${getIcon('check', 'xs')}</span>`
      : (tab.total > 0 ? `<span class="nav-badge">${tab.count}</span>` : '');

    btn.innerHTML = `
      ${badgeHtml}
      <div class="nav-icon-wrap">${getIcon(tab.icon, 'md')}</div>
      <span class="nav-label">${tab.label}</span>
    `;
    btn.onclick = () => {
      closeSubjectPage(true);
      state.activeFilter = tab.key;
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    nav.appendChild(btn);
  });

  const hideBtn = document.getElementById('hide-done-btn');
  hideBtn.classList.toggle('active', state.hideCompleted);
  const collapseBtn = document.getElementById('collapse-all-btn');
  if (collapseBtn) {
    const anyOpen = (currentVisibleCatKeys || []).some(k => state.expanded[k]);
    collapseBtn.innerHTML = `${getIcon('folder', 'sm')} <span>${anyOpen ? '全部たたむ' : '全部ひらく'}</span>`;
  }
  hideBtn.innerHTML = `${getIcon('eye', 'sm')} <span>${state.hideCompleted ? '完了を表示' : '完了を隠す'}</span>`;
}

function renderMdUpdateBanner() {
  const el = document.getElementById('md-update-banner');
  if (!el) return;
  if (!pendingRemoteMdText) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `
    <div class="md-update-alert">
      <span class="md-update-alert-left">
        ${getIcon('refresh', 'sm')}
        <span>最新の goals.md があります（編集中データあり）</span>
      </span>
      <div class="md-update-alert-actions">
        <button type="button" class="duo-btn small-btn blue" onclick="applyPendingRemoteMd()">反映</button>
        <button type="button" class="duo-btn small-btn gray" onclick="dismissPendingRemoteMd()">閉じる</button>
      </div>
    </div>
  `;
}

function render() {
  lastRenderedDate = getTodayStr();
  const { bannerText, tasks } = parseGoalsMd(currentMdText);
  const banner = document.getElementById('goal-banner');
  banner.hidden = !bannerText;
  banner.innerHTML = `${getIcon('target', 'lg')} <span>${escapeHtml(bannerText)}</span>`;

  const groups = { event: [], 0: [], 1: [], 2: [], 3: [], 4: [] };
  tasks.forEach(t => {
    if (t.priority === 4 && isEventToday(t)) groups.event.push(t);
    else groups[t.priority].push(t);
  });

  computeTodayStreakProgress(groups[0]);
  updateHeaderStats();
  const dailyTotal = groups[0].filter(t => !t.isGroup).length;
  const dailyDone = groups[0].filter(t => !t.isGroup && isTaskDoneNow(t)).length;
  const percent = dailyTotal === 0 ? 0 : Math.round((dailyDone / dailyTotal) * 100);
  document.getElementById('daily-progress-fill').style.width = `${percent}%`;
  document.getElementById('daily-progress-text').textContent = `今日 ${dailyDone}/${dailyTotal}`;

  renderNavigationBar(groups);

  // 他タブ閲覧中に未完了の当日イベントがある場合はジャンプバナーを表示
  const alertEl = document.getElementById('today-event-banner');
  const remainingTodayEvents = groups.event.filter(t => !isTaskDoneNow(t));
  if (remainingTodayEvents.length > 0 && state.activeFilter !== 'home') {
    const names = remainingTodayEvents.map(t => escapeHtml(t.text)).join(' / ');
    alertEl.innerHTML = `
      <button type="button" class="today-event-alert" onclick="jumpToEventsTab()">
        <span class="today-event-alert-left">
          ${getIcon('bolt', 'sm')}
          <span>今日のコンテスト: ${names}</span>
        </span>
        <span class="today-event-alert-cta">見る</span>
      </button>
    `;
  } else {
    alertEl.innerHTML = '';
  }
  renderMdUpdateBanner();

  const homeEl = document.getElementById('home-view');
  const controlsEl = document.getElementById('controls-area');
  const container = document.getElementById('task-sections');
  const subjectEl = document.getElementById('subject-view');
  if (activeSubject) {
    controlsEl.classList.add('hidden');
    container.classList.add('hidden');
    homeEl.classList.add('hidden');
    subjectEl.classList.remove('hidden');
    renderSubjectPage(activeSubject, tasks);
    return;
  }
  subjectEl.classList.add('hidden');
  if (state.activeFilter === 'home') {
    controlsEl.classList.add('hidden');
    container.classList.add('hidden');
    homeEl.classList.remove('hidden');
    renderHomeView(tasks);
    return;
  }
  homeEl.classList.add('hidden');
  controlsEl.classList.remove('hidden');
  container.classList.remove('hidden');

  container.innerHTML = '';
  currentVisibleCatKeys = [];

  // Daily の一覧の先頭に「今日の炎」（あと何個で点火か）を出す
  if (state.activeFilter === '0' || state.activeFilter === 'all') {
    container.insertAdjacentHTML('beforeend', renderStreakGoalCard());
  }

  const sectionDefs = [
    { key: 'event', icon: 'bolt', title: '今日のコンテスト', badge: 'TODAY', cls: 'p-event' },
    { key: 0, icon: 'flame', title: '毎日', badge: '優先度 0', cls: 'p-0' },
    { key: 2, icon: 'week', title: '週1', badge: '優先度 2', cls: 'p-2' },
    { key: 3, icon: 'mountain', title: '長期', badge: '優先度 3', cls: 'p-3' },
    { key: 4, icon: 'trophy', title: 'コンテスト（今日以外）', badge: '優先度 4', cls: 'p-4' }
  ];

  const isSingleView = state.activeFilter !== 'all';
  let renderedCount = 0;
  let hasAnyTaskInSelectedFilter = false;

  sectionDefs.forEach(sec => {
    if (isSingleView) {
      if (state.activeFilter === '4') {
        if (sec.key !== 'event' && sec.key !== 4) return;
      } else if (String(sec.key) !== state.activeFilter) {
        return;
      }
    }

    const allInSec = groups[sec.key];
    if (allInSec.length === 0) return;
    hasAnyTaskInSelectedFilter = true;

    const visibleInSec = state.hideCompleted ? allInSec.filter(t => !isTaskDoneNow(t)) : allInSec;
    if (visibleInSec.length === 0) return;
    renderedCount++;

    const doneInSec = allInSec.filter(t => !t.isGroup && isTaskDoneNow(t)).length;
    const secKey = `sec::${sec.key}`;
    // 既定は閉じた状態。本日開催のイベントだけは目立たせるため開いておく
    const isSecCollapsed = isSingleView ? false : (sec.key !== 'event' && !state.expanded[secKey]);

    // 単一タブ時は重複するセクションヘッダーを省略（イベントタブで当日開催があるときだけ区別のため表示）
    const showSectionHeader = !isSingleView || (state.activeFilter === '4' && groups.event.length > 0);

    const secEl = document.createElement('section');
    secEl.className = `priority-section ${sec.cls}`
      + (isSingleView ? ' single-view' : '')
      + (isSecCollapsed ? ' collapsed' : '');

    if (showSectionHeader) {
      const secHeader = document.createElement('div');
      secHeader.className = 'section-header';
      secHeader.innerHTML = `
        <div class="section-title">
          <span class="arrow-icon">${getIcon('chevronDown', 'xs')}</span>
          ${getIcon(sec.icon, 'md')}
          <span>${sec.title}</span>
          <span class="section-badge">${sec.badge}</span>
        </div>
        <div class="section-right">
          <span class="section-count">${doneInSec} / ${allInSec.filter(t => !t.isGroup).length}</span>
        </div>
      `;
      if (!isSingleView) {
        secHeader.onclick = () => {
          const open = !state.expanded[secKey];
          if (open) state.expanded[secKey] = true; else delete state.expanded[secKey];
          saveState();
          secEl.classList.toggle('collapsed', !open);
        };
      }
      secEl.appendChild(secHeader);
    }

    const secBody = document.createElement('div');
    secBody.className = 'section-body';

    const catMap = new Map();
    visibleInSec.forEach(t => {
      if (!catMap.has(t.category)) catMap.set(t.category, []);
      catMap.get(t.category).push(t);
    });

    catMap.forEach((catTasks, catName) => {
      const allCatTasks = allInSec.filter(t => t.category === catName && !t.isGroup);
      const doneCatCount = allCatTasks.filter(t => isTaskDoneNow(t)).length;
      const isCatAllDone = doneCatCount === allCatTasks.length;

      const catKey = `cat::${sec.key}::${catName}`;
      currentVisibleCatKeys.push(catKey);
      const isCatCollapsed = sec.key !== 'event' && !state.expanded[catKey];
      const iconName = CATEGORY_ICON_MAP[catName] || 'folder';

      const catGroup = document.createElement('div');
      catGroup.className = 'category-group' + (isCatAllDone ? ' all-done' : '') + (isCatCollapsed ? ' collapsed' : '');

      // 教科名を押すと教科ストリークページ、右側（進捗と矢印）を押すと開閉
      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      const subjStreak = getSubjectStreakInfo(catName).current;
      catHeader.innerHTML = `
        <button type="button" class="category-name" aria-label="${escapeHtml(catName)}の記録を見る">
          ${getIcon(iconName, 'md')}
          <span class="category-name-text">${escapeHtml(catName)}</span>
          ${subjStreak > 0 ? `<span class="cat-streak-chip">${getIcon('flame', 'xs')}${subjStreak}</span>` : ''}
          <span class="cat-name-chev" aria-hidden="true">${getIcon('chevronDown', 'xs')}</span>
        </button>
        <button type="button" class="category-right" aria-expanded="${!isCatCollapsed}" aria-label="${escapeHtml(catName)}のタスクを${isCatCollapsed ? '開く' : '閉じる'}">
          <span class="cat-progress">${isCatAllDone ? `${getIcon('check', 'xs')}<span>完了</span>` : `${doneCatCount}/${allCatTasks.length}`}</span>
          <span class="cat-arrow">${getIcon('chevronDown', 'xs')}</span>
        </button>
      `;
      catHeader.querySelector('.category-name').onclick = () => openSubjectPage(catName);
      const toggleBtn = catHeader.querySelector('.category-right');
      toggleBtn.onclick = () => {
        const open = !state.expanded[catKey];
        if (open) state.expanded[catKey] = true; else delete state.expanded[catKey];
        saveState();
        catGroup.classList.toggle('collapsed', !open);
        toggleBtn.setAttribute('aria-expanded', String(open));
        toggleBtn.setAttribute('aria-label', `${catName}のタスクを${open ? '閉じる' : '開く'}`);
      };
      catGroup.appendChild(catHeader);

      const tasksWrap = document.createElement('div');
      tasksWrap.className = 'category-tasks';

      catTasks.forEach(task => {
        const done = isTaskDoneNow(task);
        const record = state.tasks[task.id] || {};
        const todayStr = getTodayStr();
        const card = document.createElement('div');
        const mainHit = document.createElement('div');
        mainHit.className = 'task-main';
        mainHit.setAttribute('role', 'button');
        mainHit.setAttribute('tabindex', '0');

        const noteHtml = getStatusNoteHtml(task);

        if (task.isGroup) {
          // まとめ：子タスクの進み具合だけを表示（タップしても何もしない）
          const kids = task.children;
          const kidsDone = kids.filter(c => isTaskDoneNow(c)).length;
          const pct = Math.round(kidsDone / kids.length * 100);
          card.className = 'task-card group-card' + (done ? ' done' : '');
          mainHit.removeAttribute('role');
          mainHit.removeAttribute('tabindex');
          mainHit.innerHTML = `
            <span class="group-badge" aria-hidden="true">${getIcon(done ? 'check' : 'layers', 'sm')}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>${task.detail ? `<div class="task-detail">${escapeHtml(task.detail)}</div>` : ''}
              <div class="group-progress" aria-label="${kids.length}件中${kidsDone}件完了">
                <div class="group-progress-track"><div class="group-progress-fill" style="width:${pct}%"></div></div>
                <span class="group-progress-label">${kidsDone} / ${kids.length}</span>
              </div>
            </div>
          `;
          card.appendChild(mainHit);
        } else if (task.priority === 2) {
          const d = record.lastDoneDate ? diffDays(record.lastDoneDate, todayStr) : 999;
          const inCycle = !!(record.lastDoneDate && d < WEEKLY_CYCLE_DAYS);
          const latestLog = Array.isArray(record.logs) && record.logs.length > 0 ? record.logs[record.logs.length - 1] : null;
          card.className = 'task-card cycle-card'
            + (task.isSubtask ? ' subtask' : '')
            + (inCycle ? ' cycle-ok' : ' cycle-due');

          mainHit.innerHTML = `
            <span class="cycle-badge" aria-hidden="true">${getIcon(inCycle ? 'checkCircle' : 'clock', 'sm')}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>${task.detail ? `<div class="task-detail">${escapeHtml(task.detail)}</div>` : ''}
              <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
              ${latestLog && latestLog.note ? `<div class="lt-note-preview">${escapeHtml(latestLog.note)}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => openLogModal(task.id);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openLogModal(task.id);
            }
          };
          card.appendChild(mainHit);

          // 右のボタンは1タップで記録。カード本体をタップすると記録画面（量・メモ・目標）
          const logBtn = document.createElement('button');
          logBtn.type = 'button';
          logBtn.className = 'log-open-btn';
          logBtn.textContent = getQuickLogLabel(task);
          logBtn.setAttribute('aria-label', `${task.text}をやったことにする`);
          logBtn.onclick = () => quickLog(task.id, card);
          card.appendChild(logBtn);
        } else if (task.priority === 3) {
          const latestLog = Array.isArray(record.logs) && record.logs.length > 0 ? record.logs[record.logs.length - 1] : null;
          const target = Number(record.target) || 0;
          const curVal = Number(record.progressValue) || 0;
          const unit = record.unit ? ` ${escapeHtml(record.unit)}` : '';
          const pct = target > 0 ? Math.min(100, Math.round((curVal / target) * 100)) : 0;

          card.className = 'task-card longterm-card'
            + (task.isSubtask ? ' subtask' : '')
            + (done ? ' done' : '');

          mainHit.innerHTML = `
            <span class="lt-badge" aria-hidden="true">${done ? getIcon('check', 'sm') : getIcon('mountain', 'sm')}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>${task.detail ? `<div class="task-detail">${escapeHtml(task.detail)}</div>` : ''}
              ${target > 0 ? `
                <div class="lt-progress-wrap">
                  <div class="lt-progress-track"><div class="lt-progress-fill" style="width:${pct}%"></div></div>
                  <span class="lt-progress-label">${curVal} / ${target}${unit} (${pct}%)</span>
                </div>
              ` : ''}
              <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
              ${latestLog && latestLog.note ? `<div class="lt-note-preview">${escapeHtml(latestLog.note)}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => openLogModal(task.id);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openLogModal(task.id);
            }
          };
          card.appendChild(mainHit);

          const logBtn = document.createElement('button');
          logBtn.type = 'button';
          logBtn.className = 'log-open-btn is-orange';
          logBtn.textContent = done ? '詳細' : getQuickLogLabel(task);
          if (!done) logBtn.setAttribute('aria-label', `${task.text}を${getQuickLogLabel(task)}記録する`);
          logBtn.onclick = done ? () => openLogModal(task.id) : () => quickLog(task.id, card);
          card.appendChild(logBtn);
        } else {
          card.className = 'task-card'
            + (task.isSubtask ? ' subtask' : '')
            + (done ? ' done' : '')
            + (sec.key === 'event' && !done ? ' event-active' : '');

          const eventBadge = sec.key === 'event'
            ? `<span class="event-tag">${getIcon('bolt', 'sm')} 今日開催</span>` : '';

          mainHit.innerHTML = `
            <span class="check-btn" aria-hidden="true">${done ? getIcon('check', 'sm') : ''}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>${task.detail ? `<div class="task-detail">${escapeHtml(task.detail)}</div>` : ''}
              ${(noteHtml || eventBadge) ? `<div class="task-meta">${eventBadge}${noteHtml ? `<span class="status-tag">${noteHtml}</span>` : ''}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => onToggleTask(task, sec.key === 'event', card);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleTask(task, sec.key === 'event', card);
            }
          };
          card.appendChild(mainHit);
        }

        tasksWrap.appendChild(card);
      });

      catGroup.appendChild(tasksWrap);
      secBody.appendChild(catGroup);
    });

    secEl.appendChild(secBody);
    container.appendChild(secEl);
  });

  if (renderedCount === 0) {
    const emptyText = hasAnyTaskInSelectedFilter
      ? '全部完了'
      : 'タスクはありません';
    container.innerHTML = `<div class="empty-msg">${getIcon('trophy', 'xl')}<span>${emptyText}</span></div>`;
  }
}

function jumpToEventsTab() {
  closeSubjectPage();
  state.activeFilter = 'home';
  saveState();
  render();
  const el = document.getElementById('home-events');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleHideCompleted() {
  state.hideCompleted = !state.hideCompleted;
  saveState();
  render();
}

function toggleAllCollapse() {
  const keys = currentVisibleCatKeys;
  if (keys.length === 0) return;
  const anyOpen = keys.some(k => state.expanded[k]);
  keys.forEach(k => {
    if (anyOpen) delete state.expanded[k];
    else state.expanded[k] = true;
  });
  saveState();
  render();
}
