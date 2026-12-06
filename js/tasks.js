/* tasks.js : タスクの完了判定（優先度 0〜4）とチェック時の処理 */

function isEventToday(task) {
  if (task.priority !== 4) return false;
  const todayStr = getTodayStr();
  const dayOfWeek = new Date(todayStr + 'T00:00:00').getDay();
  const upper = task.text.toUpperCase();

  if (upper.includes('OMC')) return state.omcDate === todayStr;
  if (upper.includes('ABC')) return state.abcDate ? state.abcDate === todayStr : dayOfWeek === 6;
  return false;
}

function isTaskDoneNow(task) {
  if (task.isGroup) return task.children.every(c => isTaskDoneNow(c));
  const record = state.tasks[task.id] || {};
  if (task.mdChecked && !record.mdUnchecked) return true;
  const todayStr = getTodayStr();
  const diff = diffDays(record.lastDoneDate, todayStr);

  if (task.priority === 0 || task.priority === 4) return record.lastDoneDate === todayStr;
  if (task.priority === 1) return diff < 2;
  if (task.priority === 2) return diff < 14;
  if (task.priority === 3) return !!record.donePermanent;
  return false;
}

// カードの小さなステータス表示。普段は出さず、期限が近いとき・過ぎたときだけ出す
const STATUS_SOON_DAYS = 3;

function getStatusNoteHtml(task) {
  if (task.isGroup) return '';
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  if (task.mdChecked && !record.mdUnchecked) {
    return `${getIcon('checkBadge', 'sm')} <span>goals.mdで完了済み</span>`;
  }
  if (task.priority === 1 && record.lastDoneDate) {
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d === 1) return `${getIcon('rest', 'sm')} <span>今日はお休み</span>`;
  }
  if (task.priority === 2 && record.lastDoneDate) {
    // 隔週：再開の目安（14日）まで3日を切ったら / 過ぎたら
    const d = diffDays(record.lastDoneDate, todayStr);
    const left = 14 - d;
    if (left <= 0) return `${getIcon('clock', 'sm')} <span>前回から${d}日（再開の目安を過ぎています）</span>`;
    if (left <= STATUS_SOON_DAYS) return `${getIcon('clock', 'sm')} <span>あと${left}日で再開の目安</span>`;
  }
  if (task.priority === 3 && record.lastDoneDate && !record.donePermanent) {
    // 中長期：2週間以上記録がないときだけ
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d >= 14) return `${getIcon('clock', 'sm')} <span>最後の記録から${d}日</span>`;
  }
  if (task.priority === 4 && !isEventToday(task)) {
    const upper = task.text.toUpperCase();
    let target = '';
    if (upper.includes('OMC')) target = state.omcDate;
    else if (upper.includes('ABC')) {
      target = (state.abcDate && diffDays(todayStr, state.abcDate) > 0) ? state.abcDate : getNextSaturdayStr(todayStr);
    }
    const d = target ? diffDays(todayStr, target) : -1;
    if (d > 0 && d <= STATUS_SOON_DAYS) {
      return `${getIcon('calendar', 'sm')} <span>${d === 1 ? '明日' : `${d}日後`}に開催（${target.slice(5).replace('-', '/')}）</span>`;
    }
  }
  return '';
}

function onToggleTask(task, isTodayEvent, cardEl) {
  if (task.isGroup) return; // まとめのタスクは子タスクの完了で決まる
  const todayStr = getTodayStr();
  const prevRecord = state.tasks[task.id] ? { ...state.tasks[task.id] } : null;
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);
  const doneTodayBefore = record.lastDoneDate === todayStr;

  if (task.mdChecked) {
    record.mdUnchecked = wasDone;
  }

  if (task.priority === 3) {
    record.donePermanent = !wasDone;
    if (!wasDone) record.lastDoneDate = todayStr;
  } else {
    record.lastDoneDate = wasDone ? '' : todayStr;
  }

  state.tasks[task.id] = record;
  if (!wasDone) {
    recordActivity(todayStr, 1, 0, false);
    recordDone(task.id, todayStr, 1);
  } else if (doneTodayBefore && task.priority !== 3) {
    // 今日つけたチェックを外したときは、活動ログの回数も戻す
    recordActivity(todayStr, -1, 0, false);
    recordDone(task.id, todayStr, -1);
  }
  saveState();

  if (!wasDone) {
    playSound('check');
    const checkEl = cardEl ? cardEl.querySelector('.check-btn') : null;
    if (checkEl) {
      const rect = checkEl.getBoundingClientRect();
      spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, false);
    }
    showUndoSnackbar(task, prevRecord);
  } else {
    hideUndoSnackbar();
  }
  render();

  if (!wasDone && isTodayEvent) {
    if (record.lastEventRewardDate !== todayStr) {
      record.lastEventRewardDate = todayStr;
      state.tasks[task.id] = record;
      saveState();
      giveReward('コンテスト参戦！', `「${task.text}」を達成！最高の挑戦です！`, 40, 'ruby');
    }
    return;
  }
  if (!wasDone && task.priority === 3) {
    if (!record.rewardedPermanent) {
      record.rewardedPermanent = true;
      state.tasks[task.id] = record;
      saveState();
      giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60, 'sapphire');
    }
    return;
  }
  if (!wasDone && task.priority === 0) {
    // ストリークは「Dailyを1件以上完了」で続く（Duolingoの継続条件の緩和にならう）
    let streakStep = null;
    if (state.lastStreakDate !== todayStr) {
      const from = state.streak;
      state.streak += 1;
      state.lastStreakDate = todayStr;
      state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
      displayStreakOverride = from;
      streakStep = { type: 'streak', from, to: state.streak };
      recordActivity(todayStr, 0, 0, true);
    }

    // Dailyを全部終えた日は「パーフェクト」として Gold宝箱で祝う
    const { tasks } = parseGoalsMd(currentMdText);
    const dailies = tasks.filter(t => t.priority === 0 && !t.isGroup);
    const allDailyDone = dailies.length > 0 && dailies.every(t => isTaskDoneNow(t));
    const isPerfect = allDailyDone && state.dailyRewardDate !== todayStr;
    if (isPerfect) {
      state.dailyRewardDate = todayStr;
      recordActivity(todayStr, 0, 0, true, true);
    }

    if (streakStep || isPerfect) {
      saveState();
      updateHeaderStats();
    }
    if (isPerfect) {
      giveReward('Daily パーフェクト！', '今日のDailyタスクを全部やり切りました！', 50, 'gold');
    }
    if (streakStep) {
      queueCelebration(streakStep);
      const bonus = getMilestoneBonus(streakStep.to);
      if (bonus > 0) queueCelebration({ type: 'milestone', days: streakStep.to, gems: bonus });
    }
  }
}

// 完了直後に「元に戻す」バーを出す（スクロール中の誤タップ対策。確認ダイアログは出さない）
let undoSnackbarTimer = null;
let undoContext = null;

function showUndoSnackbar(task, prevRecord) {
  const el = document.getElementById('undo-snackbar');
  if (!el) return;
  undoContext = { taskId: task.id, prevRecord, date: getTodayStr() };
  el.innerHTML = `
    <span class="snackbar-text">${getIcon('checkCircle', 'sm')}<span>完了にしました：${escapeHtml(task.text)}</span></span>
    <button type="button" class="snackbar-action" onclick="undoLastToggle()">元に戻す</button>
  `;
  el.classList.add('show');
  clearTimeout(undoSnackbarTimer);
  undoSnackbarTimer = setTimeout(hideUndoSnackbar, 6000);
}

function hideUndoSnackbar() {
  clearTimeout(undoSnackbarTimer);
  undoSnackbarTimer = null;
  undoContext = null;
  const el = document.getElementById('undo-snackbar');
  if (el) el.classList.remove('show');
}

function undoLastToggle() {
  if (!undoContext) return;
  const { taskId, prevRecord, date } = undoContext;
  if (prevRecord) state.tasks[taskId] = prevRecord;
  else delete state.tasks[taskId];
  // 宝箱やストリークはすでに受け取った扱いのまま、活動ログの回数だけ戻す
  if (date === getTodayStr()) {
    recordActivity(date, -1, 0, false);
    recordDone(taskId, date, -1);
  }
  saveState();
  hideUndoSnackbar();
  render();
}
