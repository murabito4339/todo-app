const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';

// 状態データの初期値
let state = {
  gems: 0,
  streak: 0,
  lastStreakDate: '',       // 最後にDaily全クリした日 (YYYY-MM-DD)
  dailyRewardDate: '',      // 今日すでにDaily宝箱を受け取ったか
  soundEnabled: true,
  omcDate: '',              // ユーザーが設定した次回OMC日
  abcDate: '',              // ユーザーが設定した次回ABC日
  // タスクごとの進捗履歴 { [taskId]: { lastDoneDate: 'YYYY-MM-DD', steps: 0, donePermanent: false } }
  tasks: {}
};

let currentMdText = '';

// ローカルタイム基準で YYYY-MM-DD を返す（日本時間ズレ防止）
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

// Web Audio APIでDuolingo風の効果音を鳴らす（音声ファイル不要）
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
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.08); // G5
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'reward') {
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C-E-G-C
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
  } catch (e) { /* ignore audio errors */ }
}

function loadState() {
  const saved = localStorage.getItem(STATE_KEY);
  if (saved) {
    state = { ...state, ...JSON.parse(saved) };
  }
  // 連続達成日が昨日より前ならストリーク切れ判定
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

// goals.md（外部ファイル）を読み込む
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
      `<p style="color:#FF4B4B;font-weight:bold;">goals.mdの読み込みに失敗しました。ローカルファイル直開きではなく、Live ServerまたはGitHub Pagesから開いてください。</p>`;
  }
}

// Markdownをパースしてタスク配列に変換
function parseGoalsMd(mdText) {
  const lines = mdText.split('\n');
  let bannerText = '目標に向かって進もう！';
  let currentCategory = 'その他';
  const parsedTasks = [];

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    if (line.startsWith('**') && line.endsWith('**')) {
      bannerText = line.replace(/\*\*/g, '');
      return;
    }
    if (line.startsWith('## ')) {
      currentCategory = line.slice(3).trim();
      return;
    }
    const taskMatch = line.match(/^-\s\[( |x|X)\]\s(.*)$/);
    if (taskMatch) {
      let body = taskMatch[2].trim();
      let priority = 0;

      // 末尾の数字 (0〜4) を抽出
      const pMatch = body.match(/\s([0-4])$/);
      if (pMatch) {
        priority = parseInt(pMatch[1], 10);
        body = body.slice(0, pMatch.index).trim();
      }

      // 一意ID（カテゴリ + 先頭テキストで作成）
      const id = `${currentCategory}::${body}`;
      parsedTasks.push({
        id,
        category: currentCategory,
        text: body,
        priority
      });
    }
  });

  return { bannerText, tasks: parsedTasks };
}

// OMC / ABC の当日判定
function isEventToday(task) {
  if (task.priority !== 4) return false;
  const todayStr = getTodayStr();
  const dayOfWeek = new Date().getDay(); // 0:日, 6:土
  const upper = task.text.toUpperCase();

  if (upper.includes('OMC')) {
    return state.omcDate === todayStr;
  }
  if (upper.includes('ABC')) {
    if (state.abcDate) {
      return state.abcDate === todayStr;
    }
    // 未設定時は毎週土曜日をABC開催日とみなす
    return dayOfWeek === 6;
  }
  return false;
}

// タスクが現在「完了状態」か判定
function isTaskDoneNow(task) {
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  const diff = diffDays(record.lastDoneDate, todayStr);

  if (task.priority === 0 || task.priority === 4) {
    return record.lastDoneDate === todayStr;
  }
  if (task.priority === 1) {
    // 隔日：今日やったか、昨日やった（＝今日は休み）なら完了扱い表示
    return diff < 2;
  }
  if (task.priority === 2) {
    // 隔週：14日以内なら完了扱い
    return diff < 14;
  }
  if (task.priority === 3) {
    return !!record.donePermanent;
  }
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

function render() {
  const { bannerText, tasks } = parseGoalsMd(currentMdText);
  document.getElementById('goal-banner').textContent = `🎯 ${bannerText}`;

  // グループ分け
  const groups = {
    event: [], // 当日開催イベント(4)
    0: [],     // Daily
    1: [],     // 隔日
    2: [],     // 隔週
    3: [],     // 中長期
    4: []      // その他イベント（非開催日）
  };

  tasks.forEach(t => {
    if (t.priority === 4 && isEventToday(t)) {
      groups.event.push(t);
    } else {
      groups[t.priority].push(t);
    }
  });

  // Daily進捗計算
  const dailyTotal = groups[0].length;
  const dailyDone = groups[0].filter(t => isTaskDoneNow(t)).length;
  const percent = dailyTotal === 0 ? 0 : Math.round((dailyDone / dailyTotal) * 100);
  document.getElementById('daily-progress-fill').style.width = `${percent}%`;
  document.getElementById('daily-progress-text').textContent = `${dailyDone}/${dailyTotal}`;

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

  sectionDefs.forEach(sec => {
    const list = groups[sec.key];
    if (list.length === 0) return;

    const secEl = document.createElement('section');
    secEl.className = sec.cls;
    secEl.innerHTML = `
      <div class="section-header">
        <div class="section-title">
          <span>${sec.title}</span>
          <span class="section-badge">${sec.badge}</span>
        </div>
      </div>
    `;

    list.forEach(task => {
      const done = isTaskDoneNow(task);
      const card = document.createElement('div');
      card.className = 'task-card' + (done ? ' done' : '') + (sec.key === 'event' && !done ? ' event-active' : '');

      const checkBtn = document.createElement('button');
      checkBtn.className = 'check-btn';
      checkBtn.textContent = done ? '✓' : '';
      checkBtn.onclick = () => onToggleTask(task, sec.key === 'event');

      const body = document.createElement('div');
      body.className = 'task-body';
      const note = getStatusNote(task);
      const eventBadge = sec.key === 'event' ? `<span class="event-tag">🔥 本日開催日！</span>` : '';

      body.innerHTML = `
        <div class="task-meta">
          <span class="cat-tag">${escapeHtml(task.category)}</span>
          ${eventBadge}
          ${note ? `<span class="status-tag">${note}</span>` : ''}
        </div>
        <div class="task-title">${escapeHtml(task.text)}</div>
      `;

      card.appendChild(checkBtn);
      card.appendChild(body);

      // 中長期目標(3)には「今日進めた！」ボタンをつける
      if (task.priority === 3 && !done) {
        const stepBtn = document.createElement('button');
        stepBtn.className = 'progress-step-btn';
        stepBtn.textContent = '+1 進捗';
        stepBtn.onclick = () => onProgressLongTerm(task);
        card.appendChild(stepBtn);
      }

      secEl.appendChild(card);
    });

    container.appendChild(secEl);
  });
}

function onToggleTask(task, isTodayEvent) {
  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);

  if (task.priority === 3) {
    record.donePermanent = !wasDone;
    if (!wasDone) record.lastDoneDate = todayStr;
  } else {
    if (wasDone) {
      record.lastDoneDate = '';
    } else {
      record.lastDoneDate = todayStr;
    }
  }

  state.tasks[task.id] = record;
  saveState();

  if (!wasDone) {
    playSound('check');
  }

  render();

  // ご褒美判定①：本日開催イベント(OMC/ABC)参加チェック
  if (!wasDone && isTodayEvent) {
    giveReward('コンテスト参戦！', `「${task.text}」を達成しました！素晴らしい挑戦です！`, 40);
    return;
  }

  // ご褒美判定②：中長期目標の完全達成
  if (!wasDone && task.priority === 3) {
    giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60);
    return;
  }

  // ご褒美判定③：Dailyタスク(0)をすべて完了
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

  // アニメーションリセット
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

// 予定モーダル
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

// MD編集モーダル
function openEditorModal() {
  document.getElementById('md-editor-textarea').value = currentMdText;
  document.getElementById('editor-modal').classList.remove('hidden');
}
function closeEditorModal() {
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

// Service Worker登録
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}