const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';

let state = {
  gems: 0,
  streak: 0,
  lastStreakDate: '',
  dailyRewardDate: '',
  soundEnabled: true,
  omcDate: '',
  abcDate: '',
  activeFilter: 'all',      // 'all' | 'event' | '0' | '1' | '2' | '3' | '4'
  hideCompleted: false,
  collapsed: {},            // { [key]: true }
  tasks: {}
};

let currentMdText = '';

// 教科ごとのアイコン
const CATEGORY_ICONS = {
  '数学': '📐',
  '数学オリンピック': '🏅',
  '情報オリンピック': '💻',
  '英語': '🔤',
  '物理': '⚛️',
  '化学': '🧪',
  '古文漢文': '📜',
  'BL4S': '🔬',
  '数学研究': '📚'
};

function getTodayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDays(dateStr1, dateStr2) {
  if (!dateStr1 || !dateStr2) return 999;
  const d1 = new Date(dateStr1 + 'T00:00:00');
  const d2 = new Date(dateStr2 + 'T00:00:00');
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playSound(type) {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    if (type === 'check') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.08);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'reward') {
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.2, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.09 + 0.28);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.28);
      });
    }
  } catch (e) {}
}

function loadState() {
  const saved = localStorage.getItem(STATE_KEY);
  if (saved) {
    state = { ...state, ...JSON.parse(saved) };
  }
  const today = getTodayStr();
  const yesterday = getTodayStr(-1);
  if (state.lastStreakDate && state.lastStreakDate !== today && state.lastStreakDate !== yesterday) {
    state.streak = 0;
    saveState();
  }
}

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

async function initApp() {
  loadState();
  const cachedMd = localStorage.getItem(MD_CACHE_KEY);
  if (cachedMd) {
    currentMdText = cachedMd;
    render();
  } else {
    await fetchExternalMd();
  }
  updateHeaderStats();
}

async function fetchExternalMd() {
  try {
    const res = await fetch('./goals.md?t=' + Date.now());
    if (!res.ok) throw new Error('goals.md not found');
    currentMdText = await res.text();
    localStorage.setItem(MD_CACHE_KEY, currentMdText);
    render();
  } catch (err) {
    document.getElementById('task-sections').innerHTML =
      `<p style="color:#FF4B4B;font-weight:bold;">goals.mdの読み込みに失敗しました。Live ServerまたはGitHub Pagesから開いてください。</p>`;
  }
}

// Markdownパース（句点直後の数字やインデント階層にも対応）
function parseGoalsMd(mdText) {
  const lines = mdText.split('\n');
  let bannerText = '目標に向かって進もう！';
  let currentCategory = 'その他';
  let lastParentPriority = 0;
  const parsedTasks = [];

  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      bannerText = trimmed.replace(/\*\*/g, '');
      return;
    }
    if (trimmed.startsWith('## ')) {
      currentCategory = trimmed.slice(3).trim();
      return;
    }

    const taskMatch = rawLine.match(/^(\s*)-\s\[( |x|X)\]\s(.*)$/);
    if (taskMatch) {
      const isSubtask = taskMatch[1].length >= 2;
      let body = taskMatch[3].trim();
      let priority = isSubtask ? lastParentPriority : 0;

      // 末尾の数字 (0〜4) を抽出（スペースや句点・カッコの直後に対応）
      const pMatch = body.match(/^(.*?)([。．\)\）\s])([0-4])$/);
      if (pMatch) {
        priority = parseInt(pMatch[3], 10);
        const sep = pMatch[2].trim();
        body = (pMatch[1] + sep).trim();
      }

      if (!isSubtask) {
        lastParentPriority = priority;
      }

      const id = `${currentCategory}::${body}`;
      parsedTasks.push({
        id,
        category: currentCategory,
        text: body,
        priority,
        isSubtask
      });
    }
  });

  return { bannerText, tasks: parsedTasks };
}

function isEventToday(task) {
  if (task.priority !== 4) return false;
  const todayStr = getTodayStr();
  const dayOfWeek = new Date().getDay();
  const upper = task.text.toUpperCase();

  if (upper.includes('OMC')) return state.omcDate === todayStr;
  if (upper.includes('ABC')) {
    return state.abcDate ? state.abcDate === todayStr : dayOfWeek === 6;
  }
  return false;
}

function isTaskDoneNow(task) {
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  const diff = diffDays(record.lastDoneDate, todayStr);

  if (task.priority === 0 || task.priority === 4) return record.lastDoneDate === todayStr;
  if (task.priority === 1) return diff < 2;
  if (task.priority === 2) return diff < 14;
  if (task.priority === 3) return !!record.donePermanent;
  return false;
}

function getStatusNote(task) {
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  if (task.priority === 1 && record.lastDoneDate) {
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d === 0) return '✅ 今日完了（次は明後日）';
    if (d === 1) return '☕ 昨日完了（今日はお休み）';
  }
  if (task.priority === 2 && record.lastDoneDate) {
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d < 14) return `✅ ${d}日前に完了（あと${14 - d}日）`;
  }
  if (task.priority === 3) {
    const steps = record.steps || 0;
    return steps > 0 ? `📈 進捗回数: ${steps}回` : '🌱 未着手';
  }
  return '';
}

function renderFilterBar(groups) {
  const bar = document.getElementById('filter-bar');
  const countRemaining = (arr) => arr.filter(t => !isTaskDoneNow(t)).length;

  const tabs = [
    { key: 'all', label: 'すべて', count: Object.values(groups).flat().filter(t => !isTaskDoneNow(t)).length },
    ...(groups.event.length > 0 ? [{ key: 'event', label: '⚡ 当日', count: countRemaining(groups.event) }] : []),
    { key: '0', label: '🔥 Daily', count: countRemaining(groups[0]) },
    { key: '1', label: '⚡ 隔日', count: countRemaining(groups[1]) },
    { key: '2', label: '🗓️ 隔週', count: countRemaining(groups[2]) },
    { key: '3', label: '🏔️ 中長期', count: countRemaining(groups[3]) },
    { key: '4', label: '🏆 イベント', count: countRemaining(groups[4]) }
  ];

  bar.innerHTML = '';
  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.className = 'filter-tab' + (state.activeFilter === tab.key ? ' active' : '');
    btn.innerHTML = `<span>${tab.label}</span><span class="filter-count">${tab.count}</span>`;
    btn.onclick = () => {
      state.activeFilter = tab.key;
      saveState();
      render();
    };
    bar.appendChild(btn);
  });

  const hideBtn = document.getElementById('hide-done-btn');
  hideBtn.classList.toggle('active', state.hideCompleted);
  hideBtn.textContent = state.hideCompleted ? '👁️ 完了済みを非表示中' : '👁️ 完了済みを隠す';
}

function render() {
  const { bannerText, tasks } = parseGoalsMd(currentMdText);
  document.getElementById('goal-banner').textContent = `🎯 ${bannerText}`;

  const groups = { event: [], 0: [], 1: [], 2: [], 3: [], 4: [] };
  tasks.forEach(t => {
    if (t.priority === 4 && isEventToday(t)) {
      groups.event.push(t);
    } else {
      groups[t.priority].push(t);
    }
  });

  // Daily進捗バー更新
  const dailyTotal = groups[0].length;
  const dailyDone = groups[0].filter(t => isTaskDoneNow(t)).length;
  const percent = dailyTotal === 0 ? 0 : Math.round((dailyDone / dailyTotal) * 100);
  document.getElementById('daily-progress-fill').style.width = `${percent}%`;
  document.getElementById('daily-progress-text').textContent = `${dailyDone}/${dailyTotal}`;

  renderFilterBar(groups);

  const container = document.getElementById('task-sections');
  container.innerHTML = '';

  const sectionDefs = [
    { key: 'event', title: '本日開催！特別ミッション', badge: 'TODAY', cls: 'p-event' },
    { key: 0, title: 'Daily タスク', badge: '優先度 0', cls: 'p-0' },
    { key: 1, title: '隔日タスク', badge: '優先度 1', cls: 'p-1' },
    { key: 2, title: '隔週タスク', badge: '優先度 2', cls: 'p-2' },
    { key: 3, title: '中長期目標', badge: '優先度 3', cls: 'p-3' },
    { key: 4, title: '定期イベント（予定日外）', badge: '優先度 4', cls: 'p-4' }
  ];

  let renderedCount = 0;

  sectionDefs.forEach(sec => {
    if (state.activeFilter !== 'all' && String(sec.key) !== state.activeFilter) return;

    const allInSec = groups[sec.key];
    if (allInSec.length === 0) return;

    const visibleInSec = state.hideCompleted
      ? allInSec.filter(t => !isTaskDoneNow(t))
      : allInSec;

    if (visibleInSec.length === 0) return;
    renderedCount++;

    const doneInSec = allInSec.filter(t => isTaskDoneNow(t)).length;
    const secKey = `sec::${sec.key}`;
    const isSecCollapsed = !!state.collapsed[secKey];

    const secEl = document.createElement('section');
    secEl.className = `priority-section ${sec.cls}` + (isSecCollapsed ? ' collapsed' : '');

    // 第1階層ヘッダー
    const secHeader = document.createElement('div');
    secHeader.className = 'section-header';
    secHeader.innerHTML = `
      <div class="section-title">
        <span class="arrow-icon">▼</span>
        <span>${sec.title}</span>
        <span class="section-badge">${sec.badge}</span>
      </div>
      <div class="section-right">
        <span class="section-count">${doneInSec} / ${allInSec.length}</span>
      </div>
    `;
    secHeader.onclick = () => {
      state.collapsed[secKey] = !state.collapsed[secKey];
      saveState();
      secEl.classList.toggle('collapsed');
    };
    secEl.appendChild(secHeader);

    // 第2階層：教科ごとにまとめる
    const secBody = document.createElement('div');
    secBody.className = 'section-body';

    const catMap = new Map();
    visibleInSec.forEach(t => {
      if (!catMap.has(t.category)) catMap.set(t.category, []);
      catMap.get(t.category).push(t);
    });

    catMap.forEach((catTasks, catName) => {
      // そのセクション＆教科での全体完了数を計算
      const allCatTasks = allInSec.filter(t => t.category === catName);
      const doneCatCount = allCatTasks.filter(t => isTaskDoneNow(t)).length;
      const isCatAllDone = doneCatCount === allCatTasks.length;

      const catKey = `cat::${sec.key}::${catName}`;
      const isCatCollapsed = !!state.collapsed[catKey];
      const icon = CATEGORY_ICONS[catName] || '📁';

      const catGroup = document.createElement('div');
      catGroup.className = 'category-group' + (isCatAllDone ? ' all-done' : '') + (isCatCollapsed ? ' collapsed' : '');

      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      catHeader.innerHTML = `
        <div class="category-name">
          <span>${icon}</span>
          <span>${escapeHtml(catName)}</span>
        </div>
        <span class="cat-progress">${isCatAllDone ? '✓ 完了' : `${doneCatCount} / ${allCatTasks.length}`}</span>
      `;
      catHeader.onclick = () => {
        state.collapsed[catKey] = !state.collapsed[catKey];
        saveState();
        catGroup.classList.toggle('collapsed');
      };
      catGroup.appendChild(catHeader);

      const tasksWrap = document.createElement('div');
      tasksWrap.className = 'category-tasks';

      // 第3階層：タスクカード
      catTasks.forEach(task => {
        const done = isTaskDoneNow(task);
        const card = document.createElement('div');
        card.className = 'task-card'
          + (task.isSubtask ? ' subtask' : '')
          + (done ? ' done' : '')
          + (sec.key === 'event' && !done ? ' event-active' : '');

        const checkBtn = document.createElement('button');
        checkBtn.className = 'check-btn';
        checkBtn.textContent = done ? '✓' : '';
        checkBtn.onclick = () => onToggleTask(task, sec.key === 'event');

        const body = document.createElement('div');
        body.className = 'task-body';
        const note = getStatusNote(task);
        const eventBadge = sec.key === 'event' ? `<span class="event-tag">🔥 本日開催日！</span>` : '';

        body.innerHTML = `
          ${(note || eventBadge) ? `<div class="task-meta">${eventBadge}${note ? `<span class="status-tag">${note}</span>` : ''}</div>` : ''}
          <div class="task-title">${escapeHtml(task.text)}</div>
        `;

        card.appendChild(checkBtn);
        card.appendChild(body);

        if (task.priority === 3 && !done) {
          const stepBtn = document.createElement('button');
          stepBtn.className = 'progress-step-btn';
          stepBtn.textContent = '+1 進捗';
          stepBtn.onclick = () => onProgressLongTerm(task);
          card.appendChild(stepBtn);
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
    container.innerHTML = `<div class="empty-msg">🎉 表示中のタスクはすべて完了しています！</div>`;
  }
}

function toggleHideCompleted() {
  state.hideCompleted = !state.hideCompleted;
  saveState();
  render();
}

function toggleAllCollapse() {
  const keys = ['event', 0, 1, 2, 3, 4].map(k => `sec::${k}`);
  const anyOpen = keys.some(k => !state.collapsed[k]);
  keys.forEach(k => { state.collapsed[k] = anyOpen; });
  saveState();
  render();
}

function onToggleTask(task, isTodayEvent) {
  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);

  if (task.priority === 3) {
    record.donePermanent = !wasDone;
    if (!wasDone) record.lastDoneDate = todayStr;
  } else {
    record.lastDoneDate = wasDone ? '' : todayStr;
  }

  state.tasks[task.id] = record;
  saveState();

  if (!wasDone) playSound('check');
  render();

  if (!wasDone && isTodayEvent) {
    giveReward('コンテスト参戦！', `「${task.text}」を達成しました！素晴らしい挑戦です！`, 40);
    return;
  }

  if (!wasDone && task.priority === 3) {
    giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60);
    return;
  }

  if (!wasDone && task.priority === 0) {
    const { tasks } = parseGoalsMd(currentMdText);
    const dailies = tasks.filter(t => t.priority === 0);
    const allDailyDone = dailies.length > 0 && dailies.every(t => isTaskDoneNow(t));

    if (allDailyDone && state.dailyRewardDate !== todayStr) {
      state.dailyRewardDate = todayStr;
      if (state.lastStreakDate !== todayStr) {
        state.streak += 1;
        state.lastStreakDate = todayStr;
      }
      saveState();
      updateHeaderStats();
      giveReward('Daily コンプリート！', '今日のDailyタスクを全部やり切りました！連続記録更新！', 50);
    }
  }
}

function onProgressLongTerm(task) {
  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  state.tasks[task.id] = record;
  saveState();
  render();
  giveReward('中長期目標が進捗！', `「${task.text}」をコツコツ前進（累計 ${record.steps} 回）！`, 15);
}

function giveReward(title, desc, gemAmount) {
  state.gems += gemAmount;
  saveState();
  updateHeaderStats();

  const chest = document.getElementById('chest-emoji');
  const burst = document.getElementById('gem-burst');
  chest.style.animation = 'none';
  burst.style.animation = 'none';
  void chest.offsetWidth;
  chest.style.animation = 'chestShake 0.6s ease-in-out';
  burst.style.animation = 'gemPop 0.9s 0.3s forwards ease-out';

  document.getElementById('reward-title').textContent = title;
  document.getElementById('reward-desc').textContent = desc;
  document.getElementById('reward-gems').textContent = gemAmount;
  document.getElementById('reward-modal').classList.remove('hidden');

  playSound('reward');
}

function closeRewardModal() {
  document.getElementById('reward-modal').classList.add('hidden');
}

function updateHeaderStats() {
  document.getElementById('streak-count').textContent = state.streak;
  document.getElementById('gem-count').textContent = state.gems;
  document.getElementById('sound-btn').textContent = state.soundEnabled ? '🔊' : '🔇';
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  updateHeaderStats();
}

function openScheduleModal() {
  document.getElementById('omc-date-input').value = state.omcDate || '';
  document.getElementById('abc-date-input').value = state.abcDate || '';
  document.getElementById('schedule-modal').classList.remove('hidden');
}
function closeScheduleModal() {
  document.getElementById('schedule-modal').classList.add('hidden');
}
function saveSchedule() {
  state.omcDate = document.getElementById('omc-date-input').value;
  state.abcDate = document.getElementById('abc-date-input').value;
  saveState();
  closeScheduleModal();
  render();
}

function openEditorModal() {
  document.getElementById('md-editor-textarea').value = currentMdText;
  document.getElementById('editor-modal').classList.remove('hidden');
}
function closeEditorModal() {
  document.getElementById('editor-modal').classList.remove('hidden');
  document.getElementById('editor-modal').classList.add('hidden');
}
function saveEditor() {
  currentMdText = document.getElementById('md-editor-textarea').value;
  localStorage.setItem(MD_CACHE_KEY, currentMdText);
  closeEditorModal();
  render();
}
async function reloadFromExternalMd() {
  if (!confirm('GitHub等の元の goals.md を再読み込みして上書きしますか？')) return;
  await fetchExternalMd();
  document.getElementById('md-editor-textarea').value = currentMdText;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

initApp();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
