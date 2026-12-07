/* home.js : ホーム画面（Contributions グラフ・継続サポート） */

/* ==============================
   ホーム画面（Contributions & 継続サポート）
   ============================== */
function getContribLevel(entry) {
  if (!entry) return 0;
  const c = entry.count || 0;
  if (c === 0 && !entry.dailyDone) return 0;
  if (entry.perfect) return c >= 7 ? 4 : 3;
  if (entry.dailyDone) {
    if (c >= 7) return 4;
    if (c >= 4) return 3;
    return 2;
  }
  if (c >= 7) return 4;
  if (c >= 4) return 3;
  if (c >= 2) return 2;
  return 1;
}

function renderHomeView(tasks) {
  const homeEl = document.getElementById('home-view');
  const todayStr = getTodayStr();
  if (!selectedContribDate) selectedContribDate = todayStr;

  const logMap = state.activityLog || {};
  const activeDays = Object.values(logMap).filter(v => (v.count || 0) > 0 || v.dailyDone).length;
  let recent7Actions = 0;
  for (let i = 0; i < 7; i++) {
    const d = shiftDateStr(todayStr, -i);
    recent7Actions += (logMap[d]?.count || 0);
  }

  const weeksCount = 20;
  const todayDow = new Date(todayStr + 'T00:00:00').getDay();
  const endOffset = 6 - todayDow;
  const startStr = shiftDateStr(todayStr, -(weeksCount * 7 - 1 - endOffset));

  let monthsHtml = '';
  let weeksHtml = '';
  let lastMonth = -1;

  for (let w = 0; w < weeksCount; w++) {
    const weekSun = shiftDateStr(startStr, w * 7);
    const sunDate = new Date(weekSun + 'T00:00:00');
    const m = sunDate.getMonth() + 1;
    let monthLabel = '';
    if (m !== lastMonth && weekSun <= todayStr) {
      monthLabel = `${m}月`;
      lastMonth = m;
    }
    monthsHtml += `<div class="contrib-month-col">${monthLabel}</div>`;

    let cellsHtml = '';
    for (let r = 0; r < 7; r++) {
      const dStr = shiftDateStr(startStr, w * 7 + r);
      if (dStr > todayStr) {
        cellsHtml += `<div class="contrib-cell empty-future"></div>`;
      } else {
        const entry = logMap[dStr];
        const lvl = getContribLevel(entry);
        const sel = selectedContribDate === dStr ? ' selected' : '';
        const frz = (entry && entry.frozen && !entry.dailyDone && lvl === 0) ? ' frozen' : '';
        cellsHtml += `<button type="button" class="contrib-cell lvl-${lvl}${sel}${frz}" data-date="${dStr}" aria-label="${dStr}"></button>`;
      }
    }
    weeksHtml += `<div class="contrib-week">${cellsHtml}</div>`;
  }

  const selEntry = logMap[selectedContribDate] || { count: 0, dailyDone: false, notes: 0 };
  const selDetailText = `${selectedContribDate} : ${selEntry.count || 0} アクション`
    + (selEntry.perfect ? '・Dailyパーフェクト' : (selEntry.dailyDone ? '・ストリーク達成' : ''))
    + (selEntry.notes ? `・メモ ${selEntry.notes}件` : '');

  homeEl.innerHTML = `
    <section class="home-card home-events" id="home-events"></section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('flame', 'md')}<span>学習ストリーク</span></div>
        <span class="home-card-sub">${STREAK_REQUIRED_SUBJECTS}教科のDailyを終えると連続記録+1</span>
      </div>
      <div class="home-stats-grid">
        <div class="home-stat-box accent-orange">
          ${state.streak > 0 ? getFlameIcon(getFlameTier(state.streak), 'lg') : getIcon('flameOff', 'lg')}
          <div>
            <div class="home-stat-val">${state.streak} 日</div>
            <div class="home-stat-lbl">現在のストリーク</div>
          </div>
        </div>
        <div class="home-stat-box">
          ${getIcon('crown', 'lg')}
          <div>
            <div class="home-stat-val">${Math.max(state.bestStreak || 0, state.streak || 0)} 日</div>
            <div class="home-stat-lbl">自己ベスト記録</div>
          </div>
        </div>
        <div class="home-stat-box accent-green">
          ${getIcon('calendar', 'lg')}
          <div>
            <div class="home-stat-val">${activeDays} 日</div>
            <div class="home-stat-lbl">累計アクティブ日</div>
          </div>
        </div>
        <div class="home-stat-box">
          ${getIcon('chart', 'lg')}
          <div>
            <div class="home-stat-val">${recent7Actions} 回</div>
            <div class="home-stat-lbl">直近7日のアクション</div>
          </div>
        </div>
      </div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('sprout', 'md')}<span>学習アクティビティ</span></div>
        <span class="home-card-sub">過去20週間</span>
      </div>
      <div class="contrib-scroll" id="contrib-scroll">
        <div class="contrib-graph">
          <div class="contrib-months">${monthsHtml}</div>
          <div class="contrib-body">
            <div class="contrib-weekdays">
              <span></span><span>月</span><span></span><span>水</span><span></span><span>金</span><span></span>
            </div>
            <div class="contrib-weeks">${weeksHtml}</div>
          </div>
        </div>
      </div>
      <div class="contrib-footer">
        <div class="contrib-detail" id="contrib-detail">${escapeHtml(selDetailText)}</div>
        <div class="contrib-legend">
          <span>少</span>
          <span class="contrib-cell lvl-0"></span>
          <span class="contrib-cell lvl-1"></span>
          <span class="contrib-cell lvl-2"></span>
          <span class="contrib-cell lvl-3"></span>
          <span class="contrib-cell lvl-4"></span>
          <span>多</span>
        </div>
      </div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('sparkles', 'md')}<span>そろそろ触れたい週1・中長期</span></div>
        <span class="home-card-sub">経過日数順</span>
      </div>
      <div class="pickup-list" id="home-pickup-list"></div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('notebook', 'md')}<span>最近の学習メモ</span></div>
        <span class="home-card-sub">最新5件</span>
      </div>
      <div class="memo-feed" id="home-memo-feed"></div>
    </section>
  `;

  renderHomeEvents(tasks);

  homeEl.querySelectorAll('.contrib-cell[data-date]').forEach((cell) => {
    cell.onclick = () => selectContribDate(cell.dataset.date);
  });

  const scrollBox = document.getElementById('contrib-scroll');
  if (scrollBox) scrollBox.scrollLeft = scrollBox.scrollWidth;

  // ピックアップ描画（週1・中長期の未着手/ご無沙汰上位4件）
  const pickupEl = document.getElementById('home-pickup-list');
  const candidates = tasks
    .filter(t => (t.priority === 2 || t.priority === 3) && !t.isGroup && !isTaskDoneNow(t))
    .map(t => {
      const rec = state.tasks[t.id] || {};
      const days = rec.lastDoneDate ? diffDays(rec.lastDoneDate, todayStr) : 999;
      return { task: t, days };
    })
    .sort((a, b) => b.days - a.days)
    .slice(0, 4);

  if (candidates.length === 0) {
    pickupEl.innerHTML = `<div class="home-card-sub">今すぐ再開が必要な週1・中長期目標はありません！</div>`;
  } else {
    candidates.forEach(({ task, days }) => {
      const row = document.createElement('div');
      row.className = 'pickup-item';
      const daysText = days >= 999 ? '未着手' : (days === 0 ? '今日更新' : `${days}日経過`);
      const pLabel = task.priority === 2 ? '週1' : '中長期';
      row.innerHTML = `
        <div class="pickup-info">
          <div class="pickup-meta"><span>${escapeHtml(task.category)}</span><span>•</span><span>${pLabel}</span><span>•</span><span>${daysText}</span></div>
          <div class="pickup-title">${escapeHtml(task.text)}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'duo-btn small-btn blue';
      btn.textContent = '記録';
      btn.onclick = () => openLogModal(task.id);
      row.appendChild(btn);
      pickupEl.appendChild(row);
    });
  }

  // 最近の学習メモ描画
  const memoFeedEl = document.getElementById('home-memo-feed');
  const allMemos = [];
  tasks.forEach((task) => {
    const rec = state.tasks[task.id];
    if (!rec || !Array.isArray(rec.logs)) return;
    rec.logs.forEach((l, idx) => {
      if (l && (l.note || l.delta > 0)) {
        allMemos.push({ task, log: l, idx });
      }
    });
  });
  allMemos.sort((a, b) => {
    if (a.log.date !== b.log.date) return a.log.date < b.log.date ? 1 : -1;
    return b.idx - a.idx;
  });
  const topMemos = allMemos.slice(0, 5);
  if (topMemos.length === 0) {
    memoFeedEl.innerHTML = `<div class="home-card-sub">週1・中長期タスクの「記録」から一言メモを残すと、ここに振り返りが並びます。</div>`;
  } else {
    topMemos.forEach(({ task, log }) => {
      const rec = state.tasks[task.id] || {};
      const unit = rec.unit ? rec.unit : '';
      const deltaStr = log.delta > 0 ? ` (+${log.delta}${unit})` : '';
      const item = document.createElement('div');
      item.className = 'memo-item';
      item.innerHTML = `
        <div class="memo-top">
          <span>${escapeHtml(task.category)} / ${escapeHtml(task.text)}</span>
          <span>${escapeHtml(log.date)}${escapeHtml(deltaStr)}</span>
        </div>
        <div class="memo-text">${escapeHtml(log.note || '進捗を記録しました')}</div>
      `;
      item.onclick = () => openLogModal(task.id);
      memoFeedEl.appendChild(item);
    });
  }
}

function selectContribDate(dateStr) {
  selectedContribDate = dateStr;
  const homeEl = document.getElementById('home-view');
  homeEl.querySelectorAll('.contrib-cell[data-date]').forEach((c) => {
    c.classList.toggle('selected', c.dataset.date === dateStr);
  });
  const entry = (state.activityLog || {})[dateStr] || { count: 0, dailyDone: false, notes: 0 };
  const detailEl = document.getElementById('contrib-detail');
  if (detailEl) {
    detailEl.textContent = `${dateStr} : ${entry.count || 0} アクション`
      + (entry.perfect ? '・Dailyパーフェクト' : (entry.dailyDone ? '・ストリーク達成' : ''))
      + (entry.notes ? `・メモ ${entry.notes}件` : '');
  }
}

/* ==============================
   ホームのイベント欄（旧「イベント」タブ）
   開催日のイベントはここでチェックする。開催日以外は次回の予定日を表示する
   ============================== */
function getNextEventDate(task) {
  const todayStr = getTodayStr();
  const upper = task.text.toUpperCase();
  if (upper.includes('OMC')) return state.omcDate && diffDays(todayStr, state.omcDate) >= 0 ? state.omcDate : '';
  if (upper.includes('ABC')) {
    return (state.abcDate && diffDays(todayStr, state.abcDate) >= 0) ? state.abcDate : getNextSaturdayStr(todayStr);
  }
  return '';
}

function renderHomeEvents(tasks) {
  const box = document.getElementById('home-events');
  if (!box) return;
  const events = tasks.filter(t => t.priority === 4);
  if (events.length === 0) {
    box.classList.add('hidden');
    return;
  }
  const todayStr = getTodayStr();
  const todays = events.filter(t => isEventToday(t));
  const others = events.filter(t => !isEventToday(t))
    .map(t => ({ task: t, date: getNextEventDate(t) }))
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

  box.innerHTML = `
    <div class="home-card-header">
      <div class="home-card-title">${getIcon(todays.length ? 'bolt' : 'trophy', 'md')}<span>イベント</span></div>
      <button type="button" class="duo-btn small-btn gray btn-with-icon" onclick="openScheduleModal()">${getIcon('calendar', 'sm')}<span>予定</span></button>
    </div>
    <div class="home-event-list" id="home-event-list"></div>
  `;
  const list = document.getElementById('home-event-list');

  todays.forEach(task => {
    const done = isTaskDoneNow(task);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'home-event-row today' + (done ? ' done' : '');
    row.setAttribute('aria-pressed', String(done));
    row.innerHTML = `
      <span class="check-btn" aria-hidden="true">${done ? getIcon('check', 'sm') : ''}</span>
      <span class="home-event-main">
        <span class="home-event-name">${escapeHtml(task.text)}</span>
        <span class="home-event-when is-today">${getIcon('bolt', 'xs')}${done ? '参加済み' : '本日開催！'}</span>
      </span>`;
    row.onclick = () => onToggleTask(task, true, row);
    list.appendChild(row);
  });

  others.forEach(({ task, date }) => {
    const d = date ? diffDays(todayStr, date) : -1;
    const when = date
      ? `次回 ${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${d === 1 ? '明日' : `あと${d}日`}）`
      : '予定日が未設定';
    const row = document.createElement('div');
    row.className = 'home-event-row' + (d > 0 && d <= 3 ? ' soon' : '');
    row.innerHTML = `
      <span class="home-event-icon" aria-hidden="true">${getIcon('calendar', 'sm')}</span>
      <span class="home-event-main">
        <span class="home-event-name">${escapeHtml(task.text)}</span>
        <span class="home-event-when">${when}</span>
      </span>`;
    list.appendChild(row);
  });
}
