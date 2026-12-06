/* subject.js : 教科ストリークページ（一覧の教科名を押すと開く）
   AtCoder Problems のユーザーページを参考に、教科ごとに
   現在 / 最長ストリーク・学習日数・累計回数・約1年分のヒートマップ・優先度別の内訳・タスク別の記録・最近の記録を表示する。
   データは state.doneLog（{ 日付: { タスクID: 回数 } }）。タスクIDは「教科::タスク名」なので、先頭の教科名で集計する。 */

const SUBJECT_HEATMAP_WEEKS = 53;
const PRIORITY_LABELS = { 0: 'Daily', 1: '隔日', 2: '隔週', 3: '中長期', 4: 'イベント' };
let selectedSubjectDate = '';

function subjectOfTaskId(id) {
  const i = String(id).indexOf('::');
  return i >= 0 ? id.slice(0, i) : '';
}

// 教科の日ごとの合計回数と、日ごとのタスク内訳
function getSubjectDailyCounts(subject) {
  const counts = {};
  const detail = {};
  Object.entries(state.doneLog || {}).forEach(([date, day]) => {
    Object.entries(day || {}).forEach(([id, n]) => {
      if (subjectOfTaskId(id) !== subject || !(n > 0)) return;
      counts[date] = (counts[date] || 0) + n;
      (detail[date] = detail[date] || []).push({ id, n });
    });
  });
  return { counts, detail };
}

// 連続日数の計算（今日まだやっていなくても、昨日まで続いていれば「継続中」として数える）
function computeStreaks(dateSet) {
  const dates = [...dateSet].sort();
  const today = getTodayStr();
  let longest = 0, longestStart = '', longestEnd = '';
  let run = 0, runStart = '';
  let prev = '';
  dates.forEach(d => {
    if (prev && diffDays(prev, d) === 1) run += 1;
    else { run = 1; runStart = d; }
    if (run > longest) { longest = run; longestStart = runStart; longestEnd = d; }
    prev = d;
  });
  let current = 0;
  let cursor = dateSet.has(today) ? today : getTodayStr(-1);
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = shiftDateStr(cursor, -1);
  }
  return { current, longest, longestStart, longestEnd, lastDate: dates[dates.length - 1] || '' };
}

function getSubjectStreakInfo(subject) {
  const { counts } = getSubjectDailyCounts(subject);
  const dateSet = new Set(Object.keys(counts));
  const s = computeStreaks(dateSet);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { ...s, activeDays: dateSet.size, total };
}

function openSubjectPage(subject) {
  if (!subject) return;
  const wasOpen = !!activeSubject;
  activeSubject = subject;
  selectedSubjectDate = getTodayStr();
  if (!wasOpen) history.pushState({ sqSubject: true }, '');
  render();
  window.scrollTo({ top: 0 });
}

function closeSubjectPage(fromPopstate = false) {
  if (!activeSubject) return;
  activeSubject = '';
  if (!fromPopstate && history.state && history.state.sqSubject) history.back();
  render();
}

function subjectLevel(n) {
  if (!n) return 0;
  if (n >= 5) return 4;
  if (n >= 3) return 3;
  if (n >= 2) return 2;
  return 1;
}

function fmtMD(dateStr) {
  if (!dateStr) return '-';
  const [, m, d] = dateStr.split('-');
  return `${Number(m)}/${Number(d)}`;
}

function renderSubjectPage(subject, tasks) {
  const el = document.getElementById('subject-view');
  const todayStr = getTodayStr();
  if (!selectedSubjectDate) selectedSubjectDate = todayStr;
  const { counts, detail } = getSubjectDailyCounts(subject);
  const info = getSubjectStreakInfo(subject);
  const subjectTasks = tasks.filter(t => t.category === subject && !t.isGroup);
  const taskById = new Map(tasks.map(t => [t.id, t]));
  const nameOf = (id) => (taskById.get(id) ? taskById.get(id).text : id.split('::').slice(1).join(' / '));
  const iconName = CATEGORY_ICON_MAP[subject] || 'folder';

  // ---- ヒートマップ（約1年。右端が今週） ----
  const todayDow = new Date(todayStr + 'T00:00:00').getDay();
  const startStr = shiftDateStr(todayStr, -(SUBJECT_HEATMAP_WEEKS * 7 - 1 - (6 - todayDow)));
  let monthsHtml = '';
  let weeksHtml = '';
  let lastMonth = -1;
  for (let w = 0; w < SUBJECT_HEATMAP_WEEKS; w++) {
    const weekSun = shiftDateStr(startStr, w * 7);
    const m = new Date(weekSun + 'T00:00:00').getMonth() + 1;
    let label = '';
    if (m !== lastMonth && weekSun <= todayStr) { label = `${m}月`; lastMonth = m; }
    monthsHtml += `<div class="contrib-month-col">${label}</div>`;
    let cells = '';
    for (let r = 0; r < 7; r++) {
      const dStr = shiftDateStr(startStr, w * 7 + r);
      if (dStr > todayStr) {
        cells += `<div class="contrib-cell empty-future"></div>`;
      } else {
        const n = counts[dStr] || 0;
        const sel = selectedSubjectDate === dStr ? ' selected' : '';
        cells += `<button type="button" class="contrib-cell lvl-${subjectLevel(n)}${sel}" data-date="${dStr}" aria-label="${dStr} ${n}回"></button>`;
      }
    }
    weeksHtml += `<div class="contrib-week">${cells}</div>`;
  }

  // ---- 優先度別の内訳 ----
  const byPriority = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  const perTask = {};
  Object.values(detail).forEach(list => list.forEach(({ id, n }) => {
    perTask[id] = (perTask[id] || 0) + n;
    const t = taskById.get(id);
    if (t) byPriority[t.priority] += n;
  }));
  const maxP = Math.max(1, ...Object.values(byPriority));
  const priorityRows = [0, 1, 2, 3, 4]
    .filter(p => subjectTasks.some(t => t.priority === p) || byPriority[p] > 0)
    .map(p => `
      <div class="subj-bar-row">
        <span class="subj-bar-label">${PRIORITY_LABELS[p]}</span>
        <span class="subj-bar-track"><span class="subj-bar-fill p${p}" style="width:${Math.round(byPriority[p] / maxP * 100)}%"></span></span>
        <span class="subj-bar-val">${byPriority[p]}回</span>
      </div>`).join('');

  // ---- タスク別の記録 ----
  const taskRows = subjectTasks.map(t => {
    const dates = new Set(Object.keys(detail).filter(d => detail[d].some(x => x.id === t.id)));
    const st = computeStreaks(dates);
    const done = isTaskDoneNow(t);
    return `
      <div class="subj-task-row${done ? ' is-done' : ''}">
        <div class="subj-task-main">
          <div class="subj-task-name">${escapeHtml(t.text)}</div>
          <div class="subj-task-meta">${PRIORITY_LABELS[t.priority]}・最終 ${st.lastDate ? fmtMD(st.lastDate) : '未記録'}</div>
        </div>
        <div class="subj-task-stats">
          <span class="subj-task-streak${st.current > 0 ? ' on' : ''}">${getIcon(st.current > 0 ? 'flame' : 'flameOff', 'xs')}${st.current}</span>
          <span class="subj-task-total">${perTask[t.id] || 0}回</span>
        </div>
      </div>`;
  }).join('');

  // ---- 最近の記録 ----
  const recent = Object.keys(detail).sort().reverse().slice(0, 7)
    .map(d => `
      <div class="subj-recent-row">
        <span class="subj-recent-date">${fmtMD(d)}</span>
        <span class="subj-recent-names">${detail[d].map(x => escapeHtml(nameOf(x.id)) + (x.n > 1 ? ` ×${x.n}` : '')).join('、')}</span>
      </div>`).join('');

  const selList = detail[selectedSubjectDate] || [];
  const selText = `${selectedSubjectDate}：${counts[selectedSubjectDate] || 0}回`
    + (selList.length ? `（${selList.map(x => nameOf(x.id)).join('、')}）` : '');

  el.innerHTML = `
    <div class="subj-head">
      <button type="button" class="subj-back" onclick="closeSubjectPage()" aria-label="一覧に戻る">${getIcon('chevronDown', 'sm')}</button>
      ${getIcon(iconName, 'lg')}
      <h2 class="subj-title">${escapeHtml(subject)}</h2>
    </div>

    <section class="home-card subj-card">
      <div class="subj-stats">
        <div class="subj-stat main${info.current > 0 ? ' on' : ''}">
          <div class="subj-stat-lbl">${getIcon(info.current > 0 ? 'flame' : 'flameOff', 'sm')}現在のストリーク</div>
          <div class="subj-stat-val">${info.current}<small>日</small></div>
        </div>
        <div class="subj-stat">
          <div class="subj-stat-lbl">${getIcon('crown', 'sm')}最長ストリーク</div>
          <div class="subj-stat-val">${info.longest}<small>日</small></div>
          <div class="subj-stat-sub">${info.longest > 0 ? `${fmtMD(info.longestStart)}〜${fmtMD(info.longestEnd)}` : '-'}</div>
        </div>
        <div class="subj-stat">
          <div class="subj-stat-lbl">${getIcon('calendar', 'sm')}学習日数</div>
          <div class="subj-stat-val">${info.activeDays}<small>日</small></div>
        </div>
        <div class="subj-stat">
          <div class="subj-stat-lbl">${getIcon('chart', 'sm')}累計</div>
          <div class="subj-stat-val">${info.total}<small>回</small></div>
          <div class="subj-stat-sub">最終 ${info.lastDate ? fmtMD(info.lastDate) : '-'}</div>
        </div>
      </div>
    </section>

    <section class="home-card subj-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('sprout', 'md')}<span>ヒートマップ</span></div>
        <span class="home-card-sub">過去1年</span>
      </div>
      <div class="contrib-scroll" id="subj-contrib-scroll">
        <div class="contrib-graph">
          <div class="contrib-months">${monthsHtml}</div>
          <div class="contrib-body">
            <div class="contrib-weekdays"><span></span><span>月</span><span></span><span>水</span><span></span><span>金</span><span></span></div>
            <div class="contrib-weeks">${weeksHtml}</div>
          </div>
        </div>
      </div>
      <div class="contrib-footer">
        <div class="contrib-detail" id="subj-contrib-detail">${escapeHtml(selText)}</div>
        <div class="contrib-legend">
          <span>少</span>
          <span class="contrib-cell lvl-0"></span><span class="contrib-cell lvl-1"></span><span class="contrib-cell lvl-2"></span><span class="contrib-cell lvl-3"></span><span class="contrib-cell lvl-4"></span>
          <span>多</span>
        </div>
      </div>
    </section>

    <section class="home-card subj-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('layers', 'md')}<span>優先度別の回数</span></div>
      </div>
      ${priorityRows || `<div class="home-card-sub">まだ記録がありません。</div>`}
    </section>

    <section class="home-card subj-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('target', 'md')}<span>タスク別</span></div>
        <span class="home-card-sub">${getIcon('flame', 'xs')}連続日数・累計</span>
      </div>
      <div class="subj-task-list">${taskRows || `<div class="home-card-sub">この教科のタスクはありません。</div>`}</div>
    </section>

    <section class="home-card subj-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('notebook', 'md')}<span>最近の記録</span></div>
      </div>
      ${recent || `<div class="home-card-sub">タスクを完了・記録すると、ここに並びます。</div>`}
    </section>
  `;

  el.querySelectorAll('.contrib-cell[data-date]').forEach(cell => {
    cell.onclick = () => {
      selectedSubjectDate = cell.dataset.date;
      el.querySelectorAll('.contrib-cell[data-date]').forEach(c => c.classList.toggle('selected', c === cell));
      const list = detail[selectedSubjectDate] || [];
      document.getElementById('subj-contrib-detail').textContent = `${selectedSubjectDate}：${counts[selectedSubjectDate] || 0}回`
        + (list.length ? `（${list.map(x => nameOf(x.id)).join('、')}）` : '');
    };
  });
  const scroll = document.getElementById('subj-contrib-scroll');
  if (scroll) scroll.scrollLeft = scroll.scrollWidth;
}
