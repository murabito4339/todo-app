/* storage.js : localStorage への保存と読み込み、活動ログ、Streak Freeze の自動消費、バックアップ */

// dailyDone: その日にストリークが続いた（Dailyを1件以上完了）／ perfect: Dailyを全部完了した
function recordActivity(dateStr, countDelta = 1, notesDelta = 0, markDaily = false, markPerfect = false) {
  if (!dateStr) return;
  if (!state.activityLog || typeof state.activityLog !== 'object') state.activityLog = {};
  const prev = state.activityLog[dateStr] || { count: 0, dailyDone: false, notes: 0 };
  state.activityLog[dateStr] = {
    count: Math.max(0, (prev.count || 0) + countDelta),
    dailyDone: !!(prev.dailyDone || markDaily),
    notes: Math.max(0, (prev.notes || 0) + notesDelta),
    ...((prev.perfect || markPerfect) ? { perfect: true } : {}),
    ...(prev.frozen ? { frozen: true } : {})
  };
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
      }
    } catch (e) {
      console.warn('Failed to parse saved state:', e);
    }
  }
  if (state.activeFilter === 'event') state.activeFilter = '4';
  if (!Number.isFinite(Number(state.dayResetHour))) state.dayResetHour = 4;
  if (!Number.isFinite(Number(state.streakFreezes))) state.streakFreezes = 0;
  if (!Number.isFinite(Number(state.bestStreak))) state.bestStreak = 0;
  state.bestStreak = Math.max(state.bestStreak, state.streak || 0);
  let dirty = backfillActivityLog();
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
