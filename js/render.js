/* render.js : 画面の描画（下のナビ / 今日 / タスク一覧）とタスクカード
   画面は3つ：
   - 今日  … その日に取り組むタスクを3〜5件選び、それだけを大きく表示する
   - タスク … 優先度 ＞ 教科 ＞ タスク の一覧。上部のチップで優先度を絞り込む（既定は閉じた状態・完了済みは隠す）
   - 記録  … ストリーク・Contributions・振り返り（home.js の renderHomeView）
*/

const PRIORITY_META = {
  event: { icon: 'bolt', title: '本日開催！特別ミッション', short: '本日開催', cls: 'p-event' },
  0: { icon: 'flame', title: 'Daily', short: 'Daily', cls: 'p-0' },
  1: { icon: 'repeat', title: '隔日', short: '隔日', cls: 'p-1' },
  2: { icon: 'week', title: '隔週', short: '隔週', cls: 'p-2' },
  3: { icon: 'mountain', title: '中長期', short: '中長期', cls: 'p-3' },
  4: { icon: 'trophy', title: '定期イベント（予定日外）', short: 'イベント', cls: 'p-4' }
};

// 「今日」タブの選択中（ピッカー表示中だけ使う）
let todayPickerSelection = null;

/* ==============================
   共通
   ============================== */
function groupTasks(tasks) {
  const groups = { event: [], 0: [], 1: [], 2: [], 3: [], 4: [] };
  tasks.forEach(t => {
    if (t.priority === 4 && isEventToday(t)) groups.event.push(t);
    else groups[t.priority].push(t);
  });
  return groups;
}

// 「今日の目標」として今日のうちに済んだか
function isDoneForToday(task) {
  const record = state.tasks[task.id] || {};
  if (task.priority === 0 || task.priority === 4) return isTaskDoneNow(task);
  return record.lastDoneDate === getTodayStr() || (task.mdChecked && !record.mdUnchecked);
}

function switchView(view) {
  if (!VIEW_KEYS.includes(view)) return;
  if (view !== 'today') todayPickerSelection = null;
  state.view = view;
  saveState();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==============================
   下のナビ（3つの画面への移動だけ）
   ============================== */
function renderBottomNav(tasks) {
  const nav = document.getElementById('priority-nav');
  const plan = getTodayPlanTasks(tasks);
  const remainingPlan = plan.filter(t => !isDoneForToday(t)).length;
  const hasPlan = state.todayPlan.date === getTodayStr() && plan.length > 0;

  const tabs = [
    {
      key: 'today', icon: 'target', label: '今日',
      badge: hasPlan ? (remainingPlan > 0 ? String(remainingPlan) : 'done') : 'dot',
      aria: hasPlan ? (remainingPlan > 0 ? `今日 残り${remainingPlan}件` : '今日 すべて完了') : '今日 まだ目標を選んでいません'
    },
    { key: 'tasks', icon: 'layers', label: 'タスク', badge: '', aria: 'タスク一覧' },
    { key: 'record', icon: 'chart', label: '記録', badge: '', aria: '記録と振り返り' }
  ];

  nav.innerHTML = '';
  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = state.view === tab.key;
    btn.className = `nav-tab nav-${tab.key}` + (active ? ' active' : '');
    btn.setAttribute('aria-label', tab.aria);
    if (active) btn.setAttribute('aria-current', 'page');

    let badgeHtml = '';
    if (tab.badge === 'done') badgeHtml = `<span class="nav-badge done-all" aria-hidden="true">${getIcon('check', 'xs')}</span>`;
    else if (tab.badge === 'dot') badgeHtml = `<span class="nav-badge dot" aria-hidden="true"></span>`;
    else if (tab.badge) badgeHtml = `<span class="nav-badge" aria-hidden="true">${tab.badge}</span>`;

    btn.innerHTML = `
      ${badgeHtml}
      <div class="nav-icon-wrap">${getIcon(tab.icon, 'md')}</div>
      <span class="nav-label">${tab.label}</span>
    `;
    btn.onclick = () => switchView(tab.key);
    nav.appendChild(btn);
  });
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

/* ==============================
   描画の入口
   ============================== */
function render() {
  lastRenderedDate = getTodayStr();
  const { bannerText, tasks } = parseGoalsMd(currentMdText);
  const groups = groupTasks(tasks);

  renderBottomNav(tasks);
  renderMdUpdateBanner();

  const todayEl = document.getElementById('today-view');
  const homeEl = document.getElementById('home-view');
  const tasksEl = document.getElementById('tasks-view');
  todayEl.classList.toggle('hidden', state.view !== 'today');
  tasksEl.classList.toggle('hidden', state.view !== 'tasks');
  homeEl.classList.toggle('hidden', state.view !== 'record');

  if (state.view === 'today') renderTodayView(tasks, groups, bannerText);
  else if (state.view === 'tasks') renderTasksView(groups);
  else renderHomeView(tasks);
}

/* ==============================
   タスクカード（今日・タスク一覧で共通）
   ============================== */
function buildTaskCard(task, opts = {}) {
  const isTodayEvent = !!opts.isTodayEvent;
  const done = isTaskDoneNow(task);
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  const card = document.createElement('div');
  const mainHit = document.createElement('div');
  mainHit.className = 'task-main';
  mainHit.setAttribute('role', 'button');
  mainHit.setAttribute('tabindex', '0');

  const noteHtml = getStatusNoteHtml(task);
  const detailHtml = task.detail ? `<div class="task-detail">${escapeHtml(task.detail)}</div>` : '';
  const catHtml = opts.showCategory
    ? `<span class="task-cat-label">${getIcon(CATEGORY_ICON_MAP[task.category] || 'folder', 'sm')}<span>${escapeHtml(task.category)}</span></span>`
    : '';
  const latestLog = Array.isArray(record.logs) && record.logs.length > 0 ? record.logs[record.logs.length - 1] : null;
  const notePreview = latestLog && latestLog.note ? `<div class="lt-note-preview">${escapeHtml(latestLog.note)}</div>` : '';
  const bindOpen = (fn) => {
    mainHit.onclick = fn;
    mainHit.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    };
  };

  if (task.priority === 2) {
    const d = record.lastDoneDate ? diffDays(record.lastDoneDate, todayStr) : 999;
    const inCycle = !!(record.lastDoneDate && d < 14);
    card.className = 'task-card cycle-card'
      + (task.isSubtask && !opts.flat ? ' subtask' : '')
      + (inCycle ? ' cycle-ok' : ' cycle-due');
    mainHit.innerHTML = `
      <span class="cycle-badge" aria-hidden="true">${getIcon(inCycle ? 'checkCircle' : 'clock', 'sm')}</span>
      <div class="task-body">
        ${catHtml}
        <div class="task-title">${escapeHtml(task.text)}</div>${detailHtml}
        <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
        ${notePreview}
      </div>
    `;
    bindOpen(() => openLogModal(task.id));
    card.appendChild(mainHit);
    const logBtn = document.createElement('button');
    logBtn.type = 'button';
    logBtn.className = 'log-open-btn';
    logBtn.textContent = '記録';
    logBtn.onclick = () => openLogModal(task.id);
    card.appendChild(logBtn);
  } else if (task.priority === 3) {
    const target = Number(record.target) || 0;
    const curVal = Number(record.progressValue) || 0;
    const unit = record.unit ? ` ${escapeHtml(record.unit)}` : '';
    const pct = target > 0 ? Math.min(100, Math.round((curVal / target) * 100)) : 0;
    card.className = 'task-card longterm-card'
      + (task.isSubtask && !opts.flat ? ' subtask' : '')
      + (done ? ' done' : '');
    mainHit.innerHTML = `
      <span class="lt-badge" aria-hidden="true">${done ? getIcon('check', 'sm') : getIcon('mountain', 'sm')}</span>
      <div class="task-body">
        ${catHtml}
        <div class="task-title">${escapeHtml(task.text)}</div>${detailHtml}
        ${target > 0 ? `
          <div class="lt-progress-wrap">
            <div class="lt-progress-track"><div class="lt-progress-fill" style="width:${pct}%"></div></div>
            <span class="lt-progress-label">${curVal} / ${target}${unit} (${pct}%)</span>
          </div>
        ` : ''}
        <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
        ${notePreview}
      </div>
    `;
    bindOpen(() => openLogModal(task.id));
    card.appendChild(mainHit);
    const logBtn = document.createElement('button');
    logBtn.type = 'button';
    logBtn.className = 'log-open-btn is-orange';
    logBtn.textContent = done ? '詳細' : '+ 記録';
    logBtn.onclick = () => openLogModal(task.id);
    card.appendChild(logBtn);
  } else {
    card.className = 'task-card'
      + (task.isSubtask && !opts.flat ? ' subtask' : '')
      + (done ? ' done' : '')
      + (isTodayEvent && !done ? ' event-active' : '');
    const eventBadge = isTodayEvent
      ? `<span class="event-tag">${getIcon('bolt', 'sm')} 本日開催日！</span>` : '';
    mainHit.setAttribute('aria-pressed', done ? 'true' : 'false');
    mainHit.innerHTML = `
      <span class="check-btn" aria-hidden="true">${done ? getIcon('check', 'sm') : ''}</span>
      <div class="task-body">
        ${catHtml}
        <div class="task-title">${escapeHtml(task.text)}</div>${detailHtml}
        ${(noteHtml || eventBadge) ? `<div class="task-meta">${eventBadge}${noteHtml ? `<span class="status-tag">${noteHtml}</span>` : ''}</div>` : ''}
      </div>
    `;
    bindOpen(() => onToggleTask(task, isTodayEvent, card));
    card.appendChild(mainHit);
  }
  return card;
}

/* ==============================
   今日
   ============================== */
function getTodayPlanTasks(tasks) {
  const plan = state.todayPlan || { date: '', ids: [] };
  if (plan.date !== getTodayStr()) return [];
  const byId = new Map(tasks.map(t => [t.id, t]));
  return plan.ids.map(id => byId.get(id)).filter(Boolean);
}

// 今日の候補：本日開催のイベント・未完了のDaily / 隔日・そろそろの隔週・未完了の中長期
function getTodayCandidates(tasks) {
  const todayStr = getTodayStr();
  const daysSince = (t) => {
    const rec = state.tasks[t.id] || {};
    return rec.lastDoneDate ? diffDays(rec.lastDoneDate, todayStr) : 999;
  };
  const events = tasks.filter(t => t.priority === 4 && isEventToday(t) && !isTaskDoneNow(t));
  const dailies = tasks.filter(t => t.priority === 0 && !isTaskDoneNow(t));
  const alternate = tasks.filter(t => t.priority === 1 && !isTaskDoneNow(t));
  const longer = tasks
    .filter(t => (t.priority === 2 && !isTaskDoneNow(t)) || (t.priority === 3 && !isTaskDoneNow(t)))
    .sort((a, b) => daysSince(b) - daysSince(a));
  return [
    { key: 'event', title: '本日開催', items: events },
    { key: 'daily', title: 'Daily', items: dailies },
    { key: 'alt', title: '隔日', items: alternate },
    { key: 'long', title: 'そろそろ手を付けたい（隔週・中長期）', items: longer }
  ].filter(g => g.items.length > 0);
}

function renderTodayView(tasks, groups, bannerText) {
  const el = document.getElementById('today-view');
  const plan = getTodayPlanTasks(tasks);
  const hasPlan = state.todayPlan.date === getTodayStr() && plan.length > 0;

  if (!hasPlan || todayPickerSelection) {
    renderTodayPicker(el, tasks, bannerText);
    return;
  }

  const doneCount = plan.filter(t => isDoneForToday(t)).length;
  const total = plan.length;
  const remaining = plan.filter(t => !isDoneForToday(t));
  const finished = plan.filter(t => isDoneForToday(t));
  const planIds = new Set(plan.map(t => t.id));
  const otherDailies = tasks.filter(t => t.priority === 0 && !planIds.has(t.id));
  const otherDailyLeft = otherDailies.filter(t => !isTaskDoneNow(t)).length;
  const missedEvents = groups.event.filter(t => !planIds.has(t.id) && !isTaskDoneNow(t));

  el.innerHTML = `
    <section class="today-hero">
      ${buildProgressRingSvg(doneCount, total)}
      <div class="today-hero-text">
        <div class="today-hero-label">今日の目標</div>
        <div class="today-hero-count"><strong>${doneCount}</strong> / ${total} 完了</div>
        <div class="today-goal-line">${getIcon('target', 'sm')}<span>${escapeHtml(bannerText)}</span></div>
      </div>
      <button type="button" class="duo-btn small-btn gray today-edit-btn" onclick="openTodayPicker()">選び直す</button>
    </section>
    <div id="today-event-slot"></div>
    <div id="today-list" class="today-list"></div>
    <div id="today-finished"></div>
    <div id="today-others"></div>
  `;

  if (missedEvents.length > 0) {
    const names = missedEvents.map(t => escapeHtml(t.text)).join(' / ');
    document.getElementById('today-event-slot').innerHTML = `
      <button type="button" class="today-event-alert" onclick="addTasksToTodayPlan(${escapeHtml(JSON.stringify(missedEvents.map(t => t.id)))})">
        <span class="today-event-alert-left">${getIcon('bolt', 'sm')}<span>本日開催: ${names}</span></span>
        <span class="today-event-alert-cta">今日に追加</span>
      </button>`;
  }

  const listEl = document.getElementById('today-list');
  if (remaining.length === 0) {
    listEl.innerHTML = `
      <div class="today-empty">
        ${getIcon('trophy', 'xl')}
        <div class="today-empty-title">今日の目標を達成しました！</div>
        <div class="today-empty-sub">余力があれば、ほかのタスクにも手を付けてみましょう。</div>
        <div class="today-empty-actions">
          <button type="button" class="duo-btn small-btn blue" onclick="openTodayPicker()">目標を追加する</button>
          <button type="button" class="duo-btn small-btn gray" onclick="switchView('tasks')">タスク一覧を見る</button>
        </div>
      </div>`;
  } else {
    remaining.forEach(t => listEl.appendChild(buildTaskCard(t, { isTodayEvent: isEventToday(t), showCategory: true, flat: true })));
  }

  // 終わったものは小さくまとめる（「完了済みを隠す」がオフなら、そのまま並べる）
  if (finished.length > 0) {
    const finEl = document.getElementById('today-finished');
    if (state.hideCompleted) {
      const det = document.createElement('details');
      det.className = 'today-fold';
      det.innerHTML = `<summary>${getIcon('checkCircle', 'sm')}<span>完了した目標 ${finished.length}件</span>${getIcon('chevronDown', 'xs')}</summary>`;
      const box = document.createElement('div');
      box.className = 'today-fold-body';
      finished.forEach(t => box.appendChild(buildTaskCard(t, { isTodayEvent: isEventToday(t), showCategory: true, flat: true })));
      det.appendChild(box);
      finEl.appendChild(det);
    } else {
      finished.forEach(t => finEl.appendChild(buildTaskCard(t, { isTodayEvent: isEventToday(t), showCategory: true, flat: true })));
    }
  }

  // 目標に選ばなかったDailyは折りたたんでおく（完了すれば普通に記録される）
  if (otherDailies.length > 0) {
    const othersEl = document.getElementById('today-others');
    const det = document.createElement('details');
    det.className = 'today-fold';
    det.innerHTML = `<summary>${getIcon('flame', 'sm')}<span>ほかのDaily（残り ${otherDailyLeft}件）</span>${getIcon('chevronDown', 'xs')}</summary>`;
    const box = document.createElement('div');
    box.className = 'today-fold-body';
    const shown = state.hideCompleted ? otherDailies.filter(t => !isTaskDoneNow(t)) : otherDailies;
    if (shown.length === 0) box.innerHTML = `<div class="home-card-sub">ほかのDailyもすべて完了しています。</div>`;
    shown.forEach(t => box.appendChild(buildTaskCard(t, { showCategory: true, flat: true })));
    det.appendChild(box);
    othersEl.appendChild(det);
  }
}

function buildProgressRingSvg(done, total) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  const allDone = total > 0 && done >= total;
  return `
    <div class="progress-ring${allDone ? ' all-done' : ''}" role="img" aria-label="今日の目標 ${total}件中${done}件完了">
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="${r}" class="ring-track"/>
        <circle cx="32" cy="32" r="${r}" class="ring-fill"
          stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - ratio)).toFixed(2)}"
          transform="rotate(-90 32 32)"/>
      </svg>
      <span class="ring-center">${allDone ? getIcon('check', 'md') : `${Math.round(ratio * 100)}%`}</span>
    </div>`;
}

function renderTodayPicker(el, tasks, bannerText) {
  const groupsList = getTodayCandidates(tasks);
  const todayStr = getTodayStr();
  if (!todayPickerSelection) {
    // 初回は本日開催のイベントだけ選んだ状態から始める
    const preset = state.todayPlan.date === todayStr ? state.todayPlan.ids : [];
    todayPickerSelection = new Set(preset);
    tasks.filter(t => t.priority === 4 && isEventToday(t) && !isTaskDoneNow(t)).forEach(t => {
      if (todayPickerSelection.size < TODAY_PLAN_MAX) todayPickerSelection.add(t.id);
    });
  }
  const isEditing = state.todayPlan.date === todayStr && state.todayPlan.ids.length > 0;
  const sel = todayPickerSelection;
  const count = sel.size;

  if (groupsList.length === 0 && !isEditing) {
    el.innerHTML = `
      <div class="today-empty">
        ${getIcon('trophy', 'xl')}
        <div class="today-empty-title">今日やるべきタスクはもう残っていません</div>
        <div class="today-empty-sub">ゆっくり休むか、記録タブで振り返ってみましょう。</div>
      </div>`;
    return;
  }

  const rowsHtml = groupsList.map(g => `
    <div class="picker-group">
      <div class="picker-group-title">${escapeHtml(g.title)}</div>
      ${g.items.map(t => {
        const on = sel.has(t.id);
        const disabled = !on && count >= TODAY_PLAN_MAX;
        return `
          <button type="button" class="picker-row${on ? ' on' : ''}" aria-pressed="${on}" ${disabled ? 'disabled' : ''}
            data-id="${escapeHtml(t.id)}">
            <span class="picker-check" aria-hidden="true">${on ? getIcon('check', 'sm') : ''}</span>
            <span class="picker-text">
              <span class="picker-title">${escapeHtml(t.text)}</span>
              ${t.detail ? `<span class="picker-detail">${escapeHtml(t.detail)}</span>` : ''}
              <span class="picker-meta">${escapeHtml(t.category)}・${PRIORITY_META[t.priority].short}</span>
            </span>
          </button>`;
      }).join('')}
    </div>`).join('');

  el.innerHTML = `
    <section class="picker-head">
      <div class="picker-heading">${getIcon('target', 'md')}<span>今日やることを選ぼう</span></div>
      <p class="picker-sub">3〜5件くらいがちょうどいい量です。選ばなかったDailyも、終えればちゃんと記録されます。</p>
      <div class="today-goal-line">${getIcon('target', 'sm')}<span>${escapeHtml(bannerText)}</span></div>
    </section>
    <div class="picker-list">${rowsHtml}</div>
    <div class="picker-footer">
      <button type="button" class="duo-btn small-btn gray" onclick="autoPickToday()">おまかせ</button>
      ${isEditing ? `<button type="button" class="duo-btn small-btn gray" onclick="cancelTodayPicker()">キャンセル</button>` : ''}
      <button type="button" class="duo-btn small-btn green picker-start" onclick="confirmTodayPlan()" ${count === 0 ? 'disabled' : ''}>
        ${count === 0 ? '1件以上選んでください' : `${count}件で始める`}
      </button>
    </div>
  `;
  el.querySelectorAll('.picker-row').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      if (sel.has(id)) sel.delete(id);
      else if (sel.size < TODAY_PLAN_MAX) sel.add(id);
      renderTodayPicker(el, tasks, bannerText);
    };
  });
}

function openTodayPicker() {
  todayPickerSelection = null;
  const { tasks } = parseGoalsMd(currentMdText);
  // 選び直すときは、まだ終わっていない目標だけを選んだ状態から始める
  const keep = getTodayPlanTasks(tasks).filter(t => !isDoneForToday(t)).map(t => t.id);
  todayPickerSelection = new Set(keep);
  render();
}

function cancelTodayPicker() {
  todayPickerSelection = null;
  render();
}

function autoPickToday() {
  const { tasks } = parseGoalsMd(currentMdText);
  const sel = new Set();
  const groupsList = getTodayCandidates(tasks);
  const take = (key, n) => {
    const g = groupsList.find(x => x.key === key);
    if (!g) return;
    for (const t of g.items) {
      if (sel.size >= TODAY_PLAN_MAX || n <= 0) break;
      sel.add(t.id);
      n--;
    }
  };
  take('event', TODAY_PLAN_MAX);
  take('daily', 3);
  take('alt', 1);
  take('long', 1);
  take('daily', TODAY_PLAN_MAX);
  todayPickerSelection = sel;
  render();
}

function confirmTodayPlan() {
  if (!todayPickerSelection || todayPickerSelection.size === 0) return;
  const todayStr = getTodayStr();
  const { tasks } = parseGoalsMd(currentMdText);
  // 選び直しのときは、すでに終えた目標も残しておく（進捗リングが減らないように）
  const doneKeep = getTodayPlanTasks(tasks).filter(t => isDoneForToday(t)).map(t => t.id);
  const ids = [...new Set([...doneKeep, ...todayPickerSelection])];
  state.todayPlan = { date: todayStr, ids };
  todayPickerSelection = null;
  saveState();
  playSound('check');
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addTasksToTodayPlan(ids) {
  const todayStr = getTodayStr();
  const cur = state.todayPlan.date === todayStr ? state.todayPlan.ids : [];
  state.todayPlan = { date: todayStr, ids: [...new Set([...cur, ...ids])] };
  saveState();
  render();
}

/* ==============================
   タスク一覧
   ============================== */
function renderTasksView(groups) {
  renderFilterChips(groups);

  const container = document.getElementById('task-sections');
  container.innerHTML = '';
  currentVisibleCatKeys = [];
  currentVisibleSecKeys = [];

  const sectionOrder = ['event', 0, 1, 2, 3, 4];
  const filter = state.taskFilter;
  const isSingleView = filter !== 'all';
  let renderedCount = 0;
  let hasAnyTask = false;

  sectionOrder.forEach(key => {
    if (isSingleView) {
      if (filter === '4') {
        if (key !== 'event' && key !== 4) return;
      } else if (String(key) !== filter) {
        return;
      }
    }
    const meta = PRIORITY_META[key];
    const allInSec = groups[key];
    if (allInSec.length === 0) return;
    hasAnyTask = true;

    const visibleInSec = state.hideCompleted ? allInSec.filter(t => !isTaskDoneNow(t)) : allInSec;
    if (visibleInSec.length === 0) return;
    renderedCount++;

    const doneInSec = allInSec.filter(t => isTaskDoneNow(t)).length;
    const secKey = `sec::${key}`;
    // 「すべて」表示のときだけ優先度の見出しを出す（既定は閉じた状態）。本日開催は目立たせるため開いておく
    const showSectionHeader = !isSingleView || (filter === '4' && groups.event.length > 0);
    const isSecOpen = !showSectionHeader || key === 'event' || !!state.expanded[secKey];
    if (showSectionHeader && key !== 'event') currentVisibleSecKeys.push(secKey);

    const secEl = document.createElement('section');
    secEl.className = `priority-section ${meta.cls}` + (isSecOpen ? '' : ' collapsed');

    if (showSectionHeader) {
      const secHeader = document.createElement('button');
      secHeader.type = 'button';
      secHeader.className = 'section-header';
      secHeader.setAttribute('aria-expanded', String(isSecOpen));
      const remaining = allInSec.length - doneInSec;
      secHeader.innerHTML = `
        <span class="section-title">
          ${getIcon(meta.icon, 'md')}
          <span>${meta.title}</span>
        </span>
        <span class="section-right">
          <span class="section-count">${remaining > 0 ? `残り ${remaining}` : '完了'}</span>
          ${key === 'event' ? '' : `<span class="arrow-icon">${getIcon('chevronDown', 'xs')}</span>`}
        </span>
      `;
      if (key !== 'event') {
        secHeader.onclick = () => {
          const open = !state.expanded[secKey];
          if (open) state.expanded[secKey] = true; else delete state.expanded[secKey];
          saveState();
          secEl.classList.toggle('collapsed', !open);
          secHeader.setAttribute('aria-expanded', String(open));
          updateCollapseAllLabel();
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
      const allCatTasks = allInSec.filter(t => t.category === catName);
      const doneCatCount = allCatTasks.filter(t => isTaskDoneNow(t)).length;
      const isCatAllDone = doneCatCount === allCatTasks.length;
      const catKey = `cat::${key}::${catName}`;
      currentVisibleCatKeys.push(catKey);
      const isCatOpen = key === 'event' || !!state.expanded[catKey];
      const iconName = CATEGORY_ICON_MAP[catName] || 'folder';

      const catGroup = document.createElement('div');
      catGroup.className = 'category-group' + (isCatAllDone ? ' all-done' : '') + (isCatOpen ? '' : ' collapsed');

      const catHeader = document.createElement('button');
      catHeader.type = 'button';
      catHeader.className = 'category-header';
      catHeader.setAttribute('aria-expanded', String(isCatOpen));
      catHeader.innerHTML = `
        <span class="category-name">
          ${getIcon(iconName, 'md')}
          <span>${escapeHtml(catName)}</span>
        </span>
        <span class="category-right">
          <span class="cat-progress">${isCatAllDone ? `${getIcon('check', 'xs')}<span>完了</span>` : `${doneCatCount} / ${allCatTasks.length}`}</span>
          <span class="cat-arrow">${getIcon('chevronDown', 'xs')}</span>
        </span>
      `;
      catHeader.onclick = () => {
        const open = !state.expanded[catKey];
        if (open) state.expanded[catKey] = true; else delete state.expanded[catKey];
        saveState();
        catGroup.classList.toggle('collapsed', !open);
        catHeader.setAttribute('aria-expanded', String(open));
        updateCollapseAllLabel();
      };
      catGroup.appendChild(catHeader);

      const tasksWrap = document.createElement('div');
      tasksWrap.className = 'category-tasks';
      catTasks.forEach(task => tasksWrap.appendChild(buildTaskCard(task, { isTodayEvent: key === 'event' })));
      catGroup.appendChild(tasksWrap);
      secBody.appendChild(catGroup);
    });

    secEl.appendChild(secBody);
    container.appendChild(secEl);
  });

  if (renderedCount === 0) {
    const emptyText = hasAnyTask
      ? 'ここに表示するタスクはすべて完了しています！'
      : 'この優先度のタスクはありません';
    container.innerHTML = `<div class="empty-msg">${getIcon('trophy', 'xl')}<span>${emptyText}</span></div>`;
  }
  updateCollapseAllLabel();
}

function renderFilterChips(groups) {
  const chipsEl = document.getElementById('filter-chips');
  const left = (arr) => arr.filter(t => !isTaskDoneNow(t)).length;
  const allTasks = Object.values(groups).flat();
  const chips = [
    { key: 'all', label: 'すべて', n: left(allTasks) },
    { key: '0', label: 'Daily', n: left(groups[0]) },
    { key: '1', label: '隔日', n: left(groups[1]) },
    { key: '2', label: '隔週', n: left(groups[2]) },
    { key: '3', label: '中長期', n: left(groups[3]) },
    { key: '4', label: 'イベント', n: left([...groups.event, ...groups[4]]), hot: groups.event.some(t => !isTaskDoneNow(t)) }
  ];
  chipsEl.innerHTML = chips.map(c => `
    <button type="button" class="filter-chip${state.taskFilter === c.key ? ' active' : ''}${c.hot ? ' hot' : ''}"
      aria-pressed="${state.taskFilter === c.key}" onclick="setTaskFilter('${c.key}')">
      <span>${c.label}</span><span class="chip-count">${c.n}</span>
    </button>`).join('');

  const hideBtn = document.getElementById('hide-done-btn');
  hideBtn.classList.toggle('active', state.hideCompleted);
  hideBtn.setAttribute('aria-pressed', String(state.hideCompleted));
  hideBtn.innerHTML = `${getIcon('eye', 'sm')} <span>${state.hideCompleted ? '完了済みを隠し中' : '完了済みも表示中'}</span>`;
}

function setTaskFilter(key) {
  if (!TASK_FILTER_KEYS.includes(key)) return;
  state.taskFilter = key;
  saveState();
  render();
}

function updateCollapseAllLabel() {
  const btn = document.getElementById('collapse-all-btn');
  if (!btn) return;
  const keys = [...currentVisibleSecKeys, ...currentVisibleCatKeys];
  const anyOpen = keys.some(k => state.expanded[k]);
  btn.innerHTML = `${getIcon('folder', 'sm')} <span>${anyOpen ? 'すべて閉じる' : 'すべて開く'}</span>`;
}

function jumpToEventsTab() {
  state.view = 'tasks';
  state.taskFilter = '4';
  saveState();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleHideCompleted() {
  state.hideCompleted = !state.hideCompleted;
  saveState();
  render();
}

function toggleAllCollapse() {
  const keys = [...currentVisibleSecKeys, ...currentVisibleCatKeys];
  if (keys.length === 0) return;
  const anyOpen = keys.some(k => state.expanded[k]);
  keys.forEach(k => {
    if (anyOpen) delete state.expanded[k];
    else state.expanded[k] = true;
  });
  saveState();
  render();
}
