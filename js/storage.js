/* storage.js : localStorage への保存と読み込み、活動ログ、Streak Freeze の自動消費、バックアップ */

// dailyDone: その日にストリークが続いた（Dailyを全部終えた教科が規定数、または弱火）／ weak: 弱火で続けた日／ perfect: Dailyを全部完了した
function recordActivity(dateStr, countDelta = 1, notesDelta = 0, markDaily = false, markPerfect = false) {
  if (!dateStr) return;
  if (!state.activityLog || typeof state.activityLog !== 'object') state.activityLog = {};
  const prev = state.activityLog[dateStr] || { count: 0, dailyDone: false, notes: 0 };
  state.activityLog[dateStr] = {
    count: Math.max(0, (prev.count || 0) + countDelta),
    dailyDone: !!(prev.dailyDone || markDaily),
    notes: Math.max(0, (prev.notes || 0) + notesDelta),
    ...((prev.perfect || markPerfect) ? { perfect: true } : {}),
    ...(prev.frozen ? { frozen: true } : {}),
    ...(prev.weak ? { weak: true } : {})
  };
}

// 弱火（1教科だけで記録をつないだ日）の印をつける／外す
function setActivityWeak(dateStr, weak) {
  recordActivity(dateStr, 0, 0, false);
  if (weak) state.activityLog[dateStr].weak = true;
  else delete state.activityLog[dateStr].weak;
}

// 端末の空き容量が減ってもブラウザに進捗データを消されにくくする（対応ブラウザのみ）
function requestPersistentStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist || !navigator.storage.persisted) return;
    navigator.storage.persisted().then((already) => {
      if (!already) navigator.storage.persist().catch(() => {});
    }).catch(() => {});
  } catch (e) {}
}

function backfillActivityLog() {
  if (!state.activityLog || typeof state.activityLog !== 'object') state.activityLog = {};
  if (state.activityBackfilled) return false;
  Object.values(state.tasks || {}).forEach((rec) => {
    if (!rec) return;
    if (Array.isArray(rec.logs) && rec.logs.length > 0) {
      rec.logs.forEach((l) => {
        if (l && l.date) recordActivity(l.date, 1, l.note ? 1 : 0, false);
      });
    } else if (rec.lastDoneDate) {
      recordActivity(rec.lastDoneDate, 1, 0, false);
    }
  });
  if (state.dailyRewardDate) {
    recordActivity(state.dailyRewardDate, 0, 0, true);
    if ((state.activityLog[state.dailyRewardDate]?.count || 0) === 0) {
      recordActivity(state.dailyRewardDate, 1, 0, true);
    }
  }
  if (state.streak > 0 && state.lastStreakDate) {
    const span = Math.min(state.streak, 140);
    for (let i = 0; i < span; i++) {
      const dStr = shiftDateStr(state.lastStreakDate, -i);
      const prevCount = state.activityLog[dStr]?.count || 0;
      recordActivity(dStr, prevCount === 0 ? 1 : 0, 0, true);
    }
  }
  state.bestStreak = Math.max(state.bestStreak || 0, state.streak || 0);
  state.activityBackfilled = true;
  return true;
}

function loadState() {
  const saved = localStorage.getItem(STATE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        state = { ...state, ...parsed };
        if (!('uiVersion' in parsed)) state.uiVersion = 0; // 旧バージョンの保存データ
      }
    } catch (e) {
      console.warn('Failed to parse saved state:', e);
    }
  }
  if (state.activeFilter === 'event') state.activeFilter = '4';
  let migrated = migrateUiState();
  if (!Number.isFinite(Number(state.dayResetHour))) state.dayResetHour = 4;
  if (!Number.isFinite(Number(state.streakFreezes))) state.streakFreezes = 0;
  if (!Number.isFinite(Number(state.bestStreak))) state.bestStreak = 0;
  state.bestStreak = Math.max(state.bestStreak, state.streak || 0);
  let dirty = backfillActivityLog() || migrated;
  if (backfillDoneLog()) dirty = true;
  if (!state.homeTabSeen) {
    state.activeFilter = 'home';
    state.homeTabSeen = true;
    dirty = true;
  }
  const today = getTodayStr();
  const yesterday = getTodayStr(-1);
  const missedGap = diffDays(state.lastStreakDate, today);
  if (state.lastStreakDate && missedGap > 1) {
    const neededFreezes = missedGap - 1;
    if (state.streak > 0 && state.streakFreezes >= neededFreezes) {
      const before = state.streakFreezes;
      state.streakFreezes -= neededFreezes;
      const frozenDates = [];
      for (let i = 1; i <= neededFreezes; i++) {
        const d = shiftDateStr(state.lastStreakDate, i);
        frozenDates.push(d);
        if (!state.activityLog[d]) state.activityLog[d] = { count: 0, dailyDone: false, notes: 0 };
        state.activityLog[d].frozen = true;
      }
      state.pendingFreezeNotice = { used: neededFreezes, before, after: state.streakFreezes, dates: frozenDates, streak: state.streak };
      state.lastStreakDate = yesterday;
    } else {
      state.streak = 0;
    }
    dirty = true;
  }
  if (dirty) saveState();
}

// v3: 一覧は既定ですべて閉じる・完了済みを隠す（開いている見出しだけを expanded に保存）
function migrateUiState() {
  let changed = false;
  if ((Number(state.uiVersion) || 0) < 3) {
    state.hideCompleted = true;
    state.expanded = {};
    delete state.collapsed;
    // 一時的に入っていた別バージョンの画面設定は使わないので消す
    ['view', 'taskFilter', 'todayPlan', 'theme'].forEach(k => delete state[k]);
    state.uiVersion = 3;
    changed = true;
  }
  // 下のタブは ホーム / Daily / 週1 / 中長期 の4つ（イベントはホーム、隔日は週1にまとめた）
  if (!['home', '0', '2', '3'].includes(String(state.activeFilter))) {
    const f = String(state.activeFilter);
    state.activeFilter = f === '4' ? 'home' : (f === '1' ? '2' : '0');
    changed = true;
  }
  if (!state.expanded || typeof state.expanded !== 'object') { state.expanded = {}; changed = true; }
  if (!state.doneLog || typeof state.doneLog !== 'object') { state.doneLog = {}; changed = true; }
  return changed;
}

/* ---------- 教科ストリーク用：日付ごとのタスク完了・記録回数 ---------- */
function recordDone(taskId, dateStr, delta = 1) {
  if (!taskId || !dateStr) return;
  if (!state.doneLog || typeof state.doneLog !== 'object') state.doneLog = {};
  const day = state.doneLog[dateStr] || {};
  const next = (day[taskId] || 0) + delta;
  if (next > 0) day[taskId] = next;
  else delete day[taskId];
  if (Object.keys(day).length > 0) state.doneLog[dateStr] = day;
  else delete state.doneLog[dateStr];
}

// 既存の記録（週1・中長期のログ、各タスクの最終完了日）から一度だけ補完する
function backfillDoneLog() {
  if (state.doneLogBackfilled) return false;
  Object.entries(state.tasks || {}).forEach(([id, rec]) => {
    if (!rec) return;
    if (Array.isArray(rec.logs) && rec.logs.length > 0) {
      rec.logs.forEach(l => { if (l && l.date) recordDone(id, l.date, 1); });
    } else if (rec.lastDoneDate) {
      recordDone(id, rec.lastDoneDate, 1);
    }
  });
  state.doneLogBackfilled = true;
  return true;
}

// 設定画面の「すべての記録をリセット」：ストリーク・Gem・各タスクの進捗を消す（表示や予定などの設定は残す）
function resetAllProgress() {
  const ok = confirm(
    'ストリーク・自己ベスト・Streak Freeze・Gem・活動ログ・教科ごとの記録・各タスクの進捗とメモをすべて削除します。\n'
    + 'この操作は元に戻せません。必要なら先に「JSONエクスポート」でバックアップしてください。\n\n'
    + '本当にリセットしますか？'
  );
  if (!ok) return;
  Object.assign(state, {
    gems: 0,
    streak: 0,
    bestStreak: 0,
    streakFreezes: 0,
    lastStreakDate: '',
    dailyRewardDate: '',
    activityLog: {},
    activityBackfilled: true,
    doneLog: {},
    doneLogBackfilled: true,
    tasks: {}
  });
  delete state.pendingFreezeNotice;
  celebrationQueue = [];
  displayStreakOverride = null;
  displayFreezeOverride = null;
  if (typeof hideUndoSnackbar === 'function') hideUndoSnackbar();
  saveState();
  updateHeaderStats();
  renderSettingsModal();
  render();
  alert('すべての記録をリセットしました。');
}

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function exportBackupData() {
  const payload = {
    version: 1,
    exportedDate: getTodayStr(),
    state,
    mdText: currentMdText
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `study-quest-backup-${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function importBackupData(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      if (!parsed || typeof parsed !== 'object' || !parsed.state) {
        throw new Error('Invalid backup format');
      }
      if (!confirm('現在の進捗と目標データをバックアップの内容で上書き復元しますか？')) return;
      state = { ...state, ...parsed.state };
      if (!('uiVersion' in parsed.state)) state.uiVersion = 0;
      saveState();
      if (typeof parsed.mdText === 'string' && parsed.mdText.trim()) {
        currentMdText = parsed.mdText;
        localStorage.setItem(MD_CACHE_KEY, currentMdText);
      }
      loadState();
      updateHeaderStats();
      renderSettingsModal();
      render();
      alert('バックアップを復元しました！');
    } catch (e) {
      alert('バックアップファイルの読み込みに失敗しました。正しいJSONファイルか確認してください。');
    }
  };
  reader.readAsText(file);
}
