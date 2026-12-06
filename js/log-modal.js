/* log-modal.js : 隔週・中長期タスクの学習ログモーダル */

/* ==============================
   隔週・中長期 学習ログモーダル
   ============================== */
function openLogModal(taskId) {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  activeLogTaskId = taskId;

  const record = state.tasks[task.id] || {};
  const pill = document.getElementById('log-priority-pill');
  pill.textContent = task.priority === 2 ? '隔週リズム' : '中長期目標';
  pill.className = 'log-priority-pill' + (task.priority === 2 ? ' is-cycle' : '');
  document.getElementById('log-cat-label').textContent = task.category;
  document.getElementById('log-task-title').textContent = task.text;

  const steps = record.steps || 0;
  const curVal = Number(record.progressValue) || 0;
  const target = Number(record.target) || 0;
  const unit = record.unit || '';
  const lastDate = record.lastDoneDate || 'なし';
  const summaryParts = [`累計回数: ${steps}回`, `最終記録: ${lastDate}`];
  if (target > 0) summaryParts.push(`現在: ${curVal} / ${target}${unit ? ' ' + unit : ''}`);
  document.getElementById('log-summary-box').textContent = summaryParts.join(' ／ ');

  document.getElementById('log-delta-input').value = '1';
  document.getElementById('log-note-input').value = '';
  document.getElementById('log-current-input').value = curVal > 0 ? String(curVal) : '';
  document.getElementById('log-target-input').value = target > 0 ? String(target) : '';
  document.getElementById('log-unit-input').value = unit;
  document.getElementById('log-target-details').open = false;

  const historyEl = document.getElementById('log-history-list');
  const logs = Array.isArray(record.logs) ? [...record.logs].reverse().slice(0, 8) : [];
  if (logs.length === 0) {
    historyEl.innerHTML = `<div class="home-card-sub">まだ詳細な記録はありません。最初の一歩を残しましょう！</div>`;
  } else {
    historyEl.innerHTML = logs.map((l) => {
      const dText = l.delta > 0 ? `+${l.delta}${unit ? ' ' + unit : ''}` : 'メモのみ';
      return `
        <div class="log-history-item">
          <div class="log-history-head"><span>${escapeHtml(l.date || '')}</span><span>${escapeHtml(dText)}</span></div>
          <div class="log-history-note">${escapeHtml(l.note || '（記録）')}</div>
        </div>
      `;
    }).join('');
  }

  const gradBtn = document.getElementById('log-graduate-btn');
  if (task.priority === 3) {
    gradBtn.classList.remove('hidden');
    gradBtn.textContent = isTaskDoneNow(task) ? '進行中に戻す' : '完全達成にする';
  } else {
    gradBtn.classList.add('hidden');
  }

  openModalEl('log-modal');
}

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

  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const delta = Math.max(0, parseInt(document.getElementById('log-delta-input').value, 10) || 0);
  const note = document.getElementById('log-note-input').value.trim();
  const curBaseRaw = document.getElementById('log-current-input').value.trim();
  const targetRaw = document.getElementById('log-target-input').value.trim();
  const unitRaw = document.getElementById('log-unit-input').value.trim();

  const baseVal = curBaseRaw === '' ? (Number(record.progressValue) || 0) : Math.max(0, parseInt(curBaseRaw, 10) || 0);
  const newTarget = targetRaw === '' ? 0 : Math.max(0, parseInt(targetRaw, 10) || 0);

  record.progressValue = baseVal + delta;
  if (newTarget > 0) record.target = newTarget;
  else delete record.target;
  if (unitRaw) record.unit = unitRaw;
  else delete record.unit;

  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  if (!Array.isArray(record.logs)) record.logs = [];
  record.logs.push({ date: todayStr, delta, note });
  if (record.logs.length > 50) record.logs = record.logs.slice(-50);

  const shouldReward = record.lastLogRewardDate !== todayStr;
  if (shouldReward) record.lastLogRewardDate = todayStr;

  state.tasks[task.id] = record;
  recordActivity(todayStr, 1, note ? 1 : 0, false);
  recordDone(task.id, todayStr, 1);
  saveState();
  closeLogModal();
  render();

  if (shouldReward) {
    const gems = task.priority === 2 ? 20 : 15;
    const title = task.priority === 2 ? '隔週リズムを記録！' : '中長期目標が進捗！';
    giveReward(title, `「${task.text}」を記録しました（累計 ${record.steps} 回）！`, gems, 'sapphire');
  } else {
    playSound('check');
    spawnBurst(window.innerWidth / 2, window.innerHeight * 0.45, 16, false);
  }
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
    giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60, 'sapphire');
  } else if (!wasDone) {
    playSound('check');
  }
}
