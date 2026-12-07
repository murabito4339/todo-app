/* log-modal.js : 週1・中長期タスクの学習ログモーダル */

/* ==============================
   週1・中長期 学習ログモーダル
   ============================== */
// 週1・長期の記録を1件足す（1タップ記録と記録画面の両方から使う）
function addProgressLog(task, { delta = 0, note = '' } = {}) {
  const todayStr = getTodayStr();
  const prev = state.tasks[task.id] ? JSON.parse(JSON.stringify(state.tasks[task.id])) : null;
  const record = state.tasks[task.id] || {};
  const before = Number(record.progressValue) || 0;
  record.progressValue = before + delta;
  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  if (!Array.isArray(record.logs)) record.logs = [];
  record.logs.push({ date: todayStr, delta, note });
  if (record.logs.length > 50) record.logs = record.logs.slice(-50);

  const firstToday = record.lastLogRewardDate !== todayStr;
  if (firstToday) record.lastLogRewardDate = todayStr;
  const target = Number(record.target) || 0;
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
    giveReward('目標量に到達！', `「${task.text}」 ${record.progressValue}${record.unit || ''}`, 40, 'sapphire');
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

// 1タップ記録で足す量：前回の量（なければ、目標量があれば1、なければ0）
function getQuickDelta(record) {
  const logs = (record && Array.isArray(record.logs)) ? record.logs : [];
  for (let i = logs.length - 1; i >= 0; i--) if (logs[i].delta > 0) return logs[i].delta;
  return record && Number(record.target) > 0 ? 1 : 0;
}

function getQuickLogLabel(task) {
  const record = state.tasks[task.id] || {};
  const d = getQuickDelta(record);
  return d > 0 ? `+${d}${record.unit || ''}` : 'やった';
}

// カードやホームの「やった」「+10p」ボタン：画面を開かずに1件記録する
function quickLog(taskId, anchorEl) {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  haptic(15);
  const result = addProgressLog(task, { delta: getQuickDelta(state.tasks[task.id]) });
  render();
  rewardProgressLog(task, result, anchorEl);
  showUndoSnackbar(task, result.prev, {
    label: '記録',
    extra: `<button type="button" class="snackbar-action" onclick="openNoteForLastLog('${task.id}')">メモ</button>`
  });
}

// 直前の記録に一言メモを足す（記録画面をメモだけの形で開く）
function openNoteForLastLog(taskId) {
  hideUndoSnackbar();
  openLogModal(taskId, { noteOnly: true });
}

function openLogModal(taskId, opts = {}) {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  activeLogTaskId = taskId;
  logModalNoteOnly = !!opts.noteOnly;
  document.getElementById('log-delta-group').classList.toggle('hidden', logModalNoteOnly);
  document.getElementById('log-target-details').classList.toggle('hidden', logModalNoteOnly);
  document.getElementById('log-save-btn').textContent = logModalNoteOnly ? 'メモを保存' : '保存';

  const record = state.tasks[task.id] || {};
  const pill = document.getElementById('log-priority-pill');
  pill.textContent = task.priority === 2 ? '週1' : '長期';
  pill.className = 'log-priority-pill' + (task.priority === 2 ? ' is-cycle' : '');
  document.getElementById('log-cat-label').textContent = task.category;
  document.getElementById('log-task-title').textContent = task.text;

  const steps = record.steps || 0;
  const curVal = Number(record.progressValue) || 0;
  const target = Number(record.target) || 0;
  const unit = record.unit || '';
  const lastDate = record.lastDoneDate ? fmtDateJa(record.lastDoneDate) : 'まだ';
  const summaryParts = [`累計 ${steps}回`, `最後 ${lastDate}`];
  if (target > 0) summaryParts.push(`現在: ${curVal} / ${target}${unit ? ' ' + unit : ''}`);
  document.getElementById('log-summary-box').textContent = summaryParts.join(' ／ ');

  document.getElementById('log-delta-input').value = String(getQuickDelta(record));
  document.getElementById('log-note-input').value = '';
  document.getElementById('log-current-input').value = curVal > 0 ? String(curVal) : '';
  document.getElementById('log-target-input').value = target > 0 ? String(target) : '';
  document.getElementById('log-unit-input').value = unit;
  document.getElementById('log-target-details').open = false;

  const historyEl = document.getElementById('log-history-list');
  const logs = Array.isArray(record.logs) ? [...record.logs].reverse().slice(0, 8) : [];
  if (logs.length === 0) {
    historyEl.innerHTML = `<div class="home-card-sub">まだメモはありません</div>`;
  } else {
    historyEl.innerHTML = logs.map((l) => {
      const dText = l.delta > 0 ? `+${l.delta}${unit ? ' ' + unit : ''}` : 'メモのみ';
      return `
        <div class="log-history-item">
          <div class="log-history-head"><span>${l.date ? fmtDateJa(l.date) : ''}</span><span>${escapeHtml(dText)}</span></div>
          <div class="log-history-note">${escapeHtml(l.note || '（メモなし）')}</div>
        </div>
      `;
    }).join('');
  }

  const gradBtn = document.getElementById('log-graduate-btn');
  if (task.priority === 3 && !logModalNoteOnly) {
    gradBtn.classList.remove('hidden');
    gradBtn.textContent = isTaskDoneNow(task) ? '進行中に戻す' : '達成にする';
  } else {
    gradBtn.classList.add('hidden');
  }

  openModalEl('log-modal');
}

let logModalNoteOnly = false;

function closeLogModal(fromPopstate = false) {
  closeModalEl('log-modal', fromPopstate);
}

function addLogDelta(amount) {
  const input = document.getElementById('log-delta-input');
  const cur = Math.max(0, parseInt(input.value, 10) || 0);
  input.value = String(cur + amount);
}

function saveLogEntry() {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === activeLogTaskId);
  if (!task) {
    closeLogModal();
    return;
  }
  const note = document.getElementById('log-note-input').value.trim();

  // メモだけ：今日の最後の記録にメモを足す
  if (logModalNoteOnly) {
    const record = state.tasks[task.id] || {};
    const last = Array.isArray(record.logs) ? record.logs[record.logs.length - 1] : null;
    if (note && last && last.date === getTodayStr()) {
      if (!last.note) recordActivity(getTodayStr(), 0, 1, false);
      last.note = note;
      saveState();
    }
    closeLogModal();
    render();
    return;
  }

  const record = state.tasks[task.id] || {};
  const delta = Math.max(0, parseInt(document.getElementById('log-delta-input').value, 10) || 0);
  const curBaseRaw = document.getElementById('log-current-input').value.trim();
  const targetRaw = document.getElementById('log-target-input').value.trim();
  const unitRaw = document.getElementById('log-unit-input').value.trim();

  // 目標量・単位・累計値の手直しを先に反映してから、今回の分を足す
  const baseVal = curBaseRaw === '' ? (Number(record.progressValue) || 0) : Math.max(0, parseInt(curBaseRaw, 10) || 0);
  const newTarget = targetRaw === '' ? 0 : Math.max(0, parseInt(targetRaw, 10) || 0);
  record.progressValue = baseVal;
  if (newTarget > 0) record.target = newTarget;
  else delete record.target;
  if (unitRaw) record.unit = unitRaw;
  else delete record.unit;
  state.tasks[task.id] = record;

  const result = addProgressLog(task, { delta, note });
  closeLogModal();
  render();
  rewardProgressLog(task, result, null);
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
