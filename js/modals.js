/* modals.js : モーダル共通処理・予定 / MD編集 / 設定・ショップ・戻るボタン対応 */

function hasOpenModal() {
  return MODAL_IDS.some(id => !document.getElementById(id).classList.contains('hidden'));
}

let suppressNextModalPush = false;

function openModalEl(id) {
  const el = document.getElementById(id);
  if (!el.classList.contains('hidden')) return;
  const anyAlreadyOpen = hasOpenModal();
  el.classList.remove('hidden');
  if (!anyAlreadyOpen && !suppressNextModalPush) {
    history.pushState({ sqModal: true }, '');
  }
  suppressNextModalPush = false;
}

// 設定画面から別のモーダルへ切り替える（戻る操作の履歴は1つのまま使い回す）
function swapModal(fromId, openFn) {
  document.getElementById(fromId).classList.add('hidden');
  suppressNextModalPush = true;
  openFn();
}

function closeModalEl(id, fromPopstate = false) {
  const el = document.getElementById(id);
  if (el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  if (!fromPopstate && !hasOpenModal() && history.state && history.state.sqModal) {
    history.back();
  }
}

function openScheduleModal() {
  document.getElementById('omc-date-input').value = state.omcDate || '';
  document.getElementById('abc-date-input').value = state.abcDate || '';
  openModalEl('schedule-modal');
}
function closeScheduleModal(fromPopstate = false) {
  closeModalEl('schedule-modal', fromPopstate);
}
function clearScheduleInput(inputId) {
  document.getElementById(inputId).value = '';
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
  openModalEl('editor-modal');
}
function closeEditorModal(fromPopstate = false) {
  closeModalEl('editor-modal', fromPopstate);
}
function saveEditor() {
  currentMdText = document.getElementById('md-editor-textarea').value;
  state.isCustomMd = true;
  localStorage.setItem(MD_CACHE_KEY, currentMdText);
  saveState();
  closeEditorModal();
  render();
}
async function reloadFromExternalMd() {
  if (!confirm('GitHub等の元の goals.md を再読み込みして上書きしますか？')) return;
  state.isCustomMd = false;
  saveState();
  await fetchExternalMd();
  document.getElementById('md-editor-textarea').value = currentMdText;
}

function openSettingsModal() {
  renderSettingsModal();
  openModalEl('settings-modal');
}
function closeSettingsModal(fromPopstate = false) {
  closeModalEl('settings-modal', fromPopstate);
}
function renderSettingsModal() {
  document.getElementById('shop-freeze-owned').textContent = state.streakFreezes;
  const buyBtn = document.getElementById('buy-freeze-btn');
  buyBtn.disabled = state.gems < FREEZE_COST;
  buyBtn.style.opacity = state.gems < FREEZE_COST ? '0.5' : '1';
  document.getElementById('reset-hour-select').value = String(state.dayResetHour ?? 4);
  updateHeaderStats();
}
function buyStreakFreeze() {
  if (state.gems < FREEZE_COST) {
    alert(`Gemが足りません（あと ${FREEZE_COST - state.gems} 必要です）`);
    return;
  }
  state.gems -= FREEZE_COST;
  const before = state.streakFreezes;
  state.streakFreezes += 1;
  displayFreezeOverride = before;
  saveState();
  updateHeaderStats();
  renderSettingsModal();
  queueCelebration({ type: 'freezeBought', before, after: state.streakFreezes });
}
function changeDayResetHour(val) {
  const hour = parseInt(val, 10);
  if (!Number.isFinite(hour)) return;
  state.dayResetHour = hour;
  saveState();
  lastRenderedDate = getTodayStr();
  selectedContribDate = lastRenderedDate;
  render();
}

window.addEventListener('popstate', () => {
  if (!document.getElementById('celebrate-modal').classList.contains('hidden')) {
    advanceCelebration(true);
  } else if (!document.getElementById('reward-modal').classList.contains('hidden')) {
    claimReward(true);
  } else if (!document.getElementById('schedule-modal').classList.contains('hidden')) {
    closeScheduleModal(true);
  } else if (!document.getElementById('editor-modal').classList.contains('hidden')) {
    closeEditorModal(true);
  } else if (!document.getElementById('settings-modal').classList.contains('hidden')) {
    closeSettingsModal(true);
  } else if (!document.getElementById('weak-modal').classList.contains('hidden')) {
    closeWeakModal(true);
  } else if (!document.getElementById('log-modal').classList.contains('hidden')) {
    closeLogModal(true);
  } else if (activeSubject) {
    closeSubjectPage(true);
  }
});
