/* log-modal.js : 週1・長期タスクの記録シート

   - 全体の目標（例：300ページ、100問）は goals.md の説明行「目標: 300ページ」で決めておく。
     goals.md にない場合は、シートの「全体の目標を決める」から一度だけ決められる（state に保存）。
   - 記録のしかたは目標の単位で変わる：
       ページ・章・節など「どこまで」の単位 → 今どこまで進んだか（例：135ページ）を入れる
       問・題・回など「いくつ」の単位      → 今回やった数（例：3問）を入れる
       目標なし                          → 「記録する」だけ（ひとことメモは任意）
   - 画面に出すのは、進み具合のバー・入力1つ・ひとことメモ・記録ボタンだけ。履歴は「これまで」を押したときだけ。
*/

// 「どこまで進んだか」で入力する単位
const POSITION_UNITS = ['ページ', 'p', 'P', 'ページ目', '章', '節', '項', '話', 'チャプター', 'ch', 'セクション', '講', '回目'];

// タスクの全体の目標：goals.md の「目標: ◯◯」が優先、なければアプリで決めたもの
function getTaskGoal(task) {
  const record = state.tasks[task.id] || {};
  let amount = 0, unit = '', source = '';
  if (task.goal && task.goal.amount > 0) {
    amount = task.goal.amount; unit = task.goal.unit || ''; source = 'md';
  } else if (Number(record.target) > 0) {
    amount = Number(record.target); unit = record.unit || ''; source = 'app';
  }
  if (!amount) return null;
  const mode = POSITION_UNITS.includes(unit) ? 'position' : 'count';
  const current = Math.max(0, Number(record.progressValue) || 0);
  return { amount, unit, mode, source, current, pct: Math.min(100, Math.round((current / amount) * 100)) };
}

// 週1・長期の記録を1件足す（1タップ記録と記録画面の両方から使う）
function addProgressLog(task, { delta = 0, note = '', value = null } = {}) {
  const todayStr = getTodayStr();
  const prev = state.tasks[task.id] ? JSON.parse(JSON.stringify(state.tasks[task.id])) : null;
  const record = state.tasks[task.id] || {};
  const before = Number(record.progressValue) || 0;
  record.progressValue = before + delta;
  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  if (!Array.isArray(record.logs)) record.logs = [];
  record.logs.push(value != null ? { date: todayStr, delta, value, note } : { date: todayStr, delta, note });
  if (record.logs.length > 50) record.logs = record.logs.slice(-50);

  const firstToday = record.lastLogRewardDate !== todayStr;
  if (firstToday) record.lastLogRewardDate = todayStr;
  const goal = getTaskGoal(task);
  const target = goal ? goal.amount : 0;
  const reachedTarget = target > 0 && before < target && record.progressValue >= target;

  state.tasks[task.id] = record;
  recordActivity(todayStr, 1, note ? 1 : 0, false);
  recordDone(task.id, todayStr, 1);
  saveState();
  return { prev, record, firstToday, reachedTarget };
}

// 記録したあとのご褒美。宝箱は目標量に届いたときだけ。ふだんは小さな通知＋ジェム
function rewardProgressLog(task, result, anchorEl) {
  const { record } = result;
  if (result.reachedTarget) {
    const g = getTaskGoal(task);
    giveReward('目標に到達！', `「${task.text}」 ${record.progressValue}${g ? g.unit : ''}`, 40, 'sapphire');
    return;
  }
  if (result.firstToday) {
    const gems = task.priority === 2 ? 20 : 15;
    const label = task.priority === 2 ? '今週の分' : '前進';
    giveToastGems(getIcon(task.priority === 2 ? 'week' : 'mountain', 'md'), `<b>${escapeHtml(task.text)}</b> ${label}`, gems, anchorEl);
    return;
  }
  playSound('check');
  const r = anchorEl && anchorEl.isConnected ? anchorEl.getBoundingClientRect() : null;
  if (r && r.width > 0) spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 10, false);
}

// 「いくつ」で記録するときの初期値：前回の数（なければ1）
function getQuickDelta(record) {
  const logs = (record && Array.isArray(record.logs)) ? record.logs : [];
  for (let i = logs.length - 1; i >= 0; i--) if (logs[i].delta > 0) return logs[i].delta;
  return 1;
}

/* ---------- 記録シート ---------- */

let logGoalDraftOpen = false;

function openLogModal(taskId) {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  activeLogTaskId = taskId;
  const record = state.tasks[task.id] || {};

  const pill = document.getElementById('log-priority-pill');
  pill.textContent = task.priority === 2 ? '週1' : '長期';
  pill.className = 'log-priority-pill' + (task.priority === 2 ? ' is-cycle' : '');
  document.getElementById('log-cat-label').textContent = task.category;
  document.getElementById('log-task-title').textContent = task.text;
  document.getElementById('log-close-btn').innerHTML = getIcon('close', 'sm');

  const goal = getTaskGoal(task);
  logGoalDraftOpen = false;
  document.getElementById('log-goal-amount').value = goal && goal.source === 'app' ? String(goal.amount) : '';
  document.getElementById('log-goal-unit').value = goal && goal.source === 'app' ? goal.unit : '';
  document.getElementById('log-note-input').value = '';

  // 入力の初期値：「どこまで」は今の位置、「いくつ」は前回の数
  const amountInput = document.getElementById('log-amount-input');
  amountInput.value = goal && goal.mode === 'position' ? String(goal.current || '') : String(getQuickDelta(record));
  amountInput.dataset.touched = '';
  amountInput.oninput = () => { amountInput.dataset.touched = '1'; renderLogHint(); };

  // 目標のリンク：goals.md で決めてあるなら出さない
  const goalLink = document.getElementById('log-goal-link');
  goalLink.classList.toggle('hidden', !!(goal && goal.source === 'md'));
  goalLink.textContent = goal ? '目標を変える' : '全体の目標を決める';

  document.getElementById('log-history-list').classList.add('hidden');
  const logs = Array.isArray(record.logs) ? record.logs : [];
  document.getElementById('log-history-link').classList.toggle('hidden', logs.length === 0);

  const gradBtn = document.getElementById('log-graduate-btn');
  gradBtn.classList.toggle('hidden', task.priority !== 3);
  gradBtn.textContent = isTaskDoneNow(task) ? '進行中に戻す' : '達成にする';

  renderLogInputs();
  openModalEl('log-modal');
}

// 目標の有無・単位に合わせて、バーと入力欄を出し分ける
function renderLogInputs() {
  const task = getActiveLogTask();
  if (!task) return;
  const goal = getDraftGoal(task);
  document.getElementById('log-goal-setup').classList.toggle('hidden', !logGoalDraftOpen);

  const goalEl = document.getElementById('log-goal');
  const inputRow = document.getElementById('log-input-row');
  goalEl.classList.toggle('hidden', !goal);
  inputRow.classList.toggle('hidden', !goal);
  if (!goal) return;

  document.getElementById('log-goal-fill').style.width = `${goal.pct}%`;
  document.getElementById('log-goal-label').textContent = `${goal.current}/${goal.amount}${goal.unit}`;
  document.getElementById('log-input-label').textContent = goal.mode === 'position' ? 'どこまで進んだ？' : '今回やった数';
  document.getElementById('log-unit-label').textContent = goal.unit;
  const amountInput = document.getElementById('log-amount-input');
  if (goal.mode === 'position' && !amountInput.dataset.touched) amountInput.value = String(goal.current || '');
  renderLogHint();
}

function renderLogHint() {
  const task = getActiveLogTask();
  const goal = task && getDraftGoal(task);
  const hint = document.getElementById('log-input-hint');
  if (!goal) { hint.textContent = ''; return; }
  const v = Math.max(0, parseInt(document.getElementById('log-amount-input').value, 10) || 0);
  if (goal.mode === 'position') {
    const d = v - goal.current;
    hint.textContent = d > 0 ? `今回 +${d}${goal.unit}` : (d < 0 ? `${-d}${goal.unit} 戻す` : '');
  } else {
    const after = goal.current + v;
    hint.textContent = `記録すると ${after}/${goal.amount}${goal.unit}`;
  }
}

function getActiveLogTask() {
  const { tasks } = parseGoalsMd(currentMdText);
  return tasks.find(t => t.id === activeLogTaskId) || null;
}

// 「全体の目標を決める」を開いている間は、入力中の値で目標を組み立てる
function getDraftGoal(task) {
  if (!logGoalDraftOpen) return getTaskGoal(task);
  const amount = Math.max(0, parseInt(document.getElementById('log-goal-amount').value, 10) || 0);
  const unit = document.getElementById('log-goal-unit').value.trim();
  if (!amount) return null;
  const record = state.tasks[task.id] || {};
  const current = Math.max(0, Number(record.progressValue) || 0);
  return { amount, unit, mode: POSITION_UNITS.includes(unit) ? 'position' : 'count', source: 'draft', current, pct: Math.min(100, Math.round((current / amount) * 100)) };
}

function toggleGoalSetup() {
  logGoalDraftOpen = !logGoalDraftOpen;
  const task = getActiveLogTask();
  if (logGoalDraftOpen && task) {
    const goal = getTaskGoal(task);
    if (goal) {
      document.getElementById('log-goal-amount').value = String(goal.amount);
      document.getElementById('log-goal-unit').value = goal.unit;
    }
    setTimeout(() => document.getElementById('log-goal-amount').focus(), 50);
  }
  renderLogInputs();
}

function stepLogAmount(step) {
  const input = document.getElementById('log-amount-input');
  input.value = String(Math.max(0, (parseInt(input.value, 10) || 0) + step));
  input.dataset.touched = '1';
  renderLogHint();
}

function toggleLogHistory() {
  const task = getActiveLogTask();
  const el = document.getElementById('log-history-list');
  if (!task) return;
  if (!el.classList.contains('hidden')) { el.classList.add('hidden'); return; }
  const record = state.tasks[task.id] || {};
  const goal = getTaskGoal(task);
  const unit = goal ? goal.unit : '';
  const logs = Array.isArray(record.logs) ? [...record.logs].reverse().slice(0, 10) : [];
  el.innerHTML = logs.map((l) => {
    const amount = l.value != null ? `${l.value}${unit}まで` : (l.delta > 0 ? `+${l.delta}${unit}` : '');
    return `<div class="log-history-item">
        <span class="log-history-date">${l.date ? fmtDateJa(l.date) : ''}</span>
        <span class="log-history-amount">${escapeHtml(amount)}</span>
        ${l.note ? `<span class="log-history-note">${escapeHtml(l.note)}</span>` : ''}
      </div>`;
  }).join('');
  el.classList.remove('hidden');
}

function closeLogModal(fromPopstate = false) {
  closeModalEl('log-modal', fromPopstate);
}

function saveLogEntry() {
  const task = getActiveLogTask();
  if (!task) { closeLogModal(); return; }
  const note = document.getElementById('log-note-input').value.trim();
  const record = state.tasks[task.id] || {};

  // 目標をアプリで決めた／変えた
  if (logGoalDraftOpen) {
    const amount = Math.max(0, parseInt(document.getElementById('log-goal-amount').value, 10) || 0);
    const unit = document.getElementById('log-goal-unit').value.trim();
    if (amount > 0) { record.target = amount; if (unit) record.unit = unit; else delete record.unit; }
    else { delete record.target; delete record.unit; }
    state.tasks[task.id] = record;
  }

  const goal = getTaskGoal(task);
  const raw = parseInt(document.getElementById('log-amount-input').value, 10);
  let delta = 0, value = null;
  if (goal && goal.mode === 'position') {
    value = Number.isFinite(raw) ? Math.max(0, raw) : goal.current;
    delta = value - goal.current;
  } else if (goal) {
    delta = Number.isFinite(raw) ? Math.max(0, raw) : 0;
  }

  const prev = state.tasks[task.id] ? JSON.parse(JSON.stringify(state.tasks[task.id])) : null;
  const result = addProgressLog(task, { delta, note, value });
  closeLogModal();
  render();
  rewardProgressLog(task, result, null);
  showUndoSnackbar(task, prev, { label: '記録' });
}

function toggleGraduateLongTerm() {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === activeLogTaskId);
  if (!task || task.priority !== 3) return;

  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);
  if (task.mdChecked) record.mdUnchecked = wasDone;
  record.donePermanent = !wasDone;
  if (!wasDone) {
    record.lastDoneDate = todayStr;
    recordActivity(todayStr, 1, 0, false);
  }
  state.tasks[task.id] = record;
  saveState();
  closeLogModal();
  render();

  if (!wasDone && !record.rewardedPermanent) {
    record.rewardedPermanent = true;
    state.tasks[task.id] = record;
    saveState();
    giveReward('長期目標クリア！', `「${task.text}」を達成`, 60, 'sapphire');
  } else if (!wasDone) {
    playSound('check');
  }
}
