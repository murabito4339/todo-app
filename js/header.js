/* header.js : ヘッダー（ストリーク・Gem・フリーズ数）と静的アイコンの初期化 */

function initStaticIcons() {
  document.getElementById('gem-icon').innerHTML = getIcon('gem', 'md');
  document.getElementById('freeze-icon').innerHTML = getIcon('shield', 'sm');
  document.getElementById('settings-btn').innerHTML = getIcon('settings', 'sm');
  document.getElementById('settings-cal-icon').innerHTML = getIcon('calendar', 'md');
  document.getElementById('settings-edit-icon').innerHTML = getIcon('edit', 'md');
  document.querySelectorAll('.settings-link-chev').forEach(el => { el.innerHTML = getIcon('chevronDown', 'xs'); });
  document.getElementById('reward-gem-hero').innerHTML = getIcon('gem', 'xl');
  document.getElementById('reward-counter-icon').innerHTML = getIcon('gem');
  document.getElementById('modal-cal-icon').innerHTML = getIcon('calendar', 'md');
  document.getElementById('modal-edit-icon').innerHTML = getIcon('edit', 'md');
  document.getElementById('modal-settings-icon').innerHTML = getIcon('settings', 'md');
  document.getElementById('shop-freeze-icon').innerHTML = getIcon('shield', 'md');
  document.getElementById('shop-gem-icon').innerHTML = getIcon('gem', 'sm');
  document.getElementById('export-backup-btn').innerHTML = `${getIcon('download', 'sm')}<span>JSONエクスポート</span>`;
  document.getElementById('import-backup-btn').innerHTML = `${getIcon('upload', 'sm')}<span>JSONインポート</span>`;
}

function updateHeaderStats() {
  const shownStreak = displayStreakOverride !== null ? displayStreakOverride : state.streak;
  document.getElementById('streak-icon').innerHTML = getIcon(shownStreak > 0 ? 'flame' : 'flameOff', 'md');
  document.getElementById('streak-count').textContent = shownStreak;
  document.getElementById('gem-count').textContent = pendingRewardGems > 0 ? pendingRewardBaseGems : state.gems;
  const freezePill = document.getElementById('freeze-stat-pill');
  const shownFreezes = displayFreezeOverride !== null ? displayFreezeOverride : state.streakFreezes;
  if (shownFreezes > 0) {
    freezePill.classList.remove('hidden');
    document.getElementById('freeze-count').textContent = shownFreezes;
  } else {
    freezePill.classList.add('hidden');
  }
  const soundBtn = document.getElementById('sound-btn');
  soundBtn.innerHTML = `${getIcon(state.soundEnabled ? 'soundOn' : 'soundOff', 'sm')}<span>${state.soundEnabled ? 'オン' : 'オフ'}</span>`;
  soundBtn.setAttribute('aria-pressed', String(!!state.soundEnabled));
}

/* テーマ（自動 / ライト / ダーク） */
function getEffectiveTheme() {
  if (state.theme === 'dark' || state.theme === 'light') return state.theme;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme() {
  const theme = getEffectiveTheme();
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#131F24' : '#ffffff');
  document.querySelectorAll('[data-theme-choice]').forEach(btn => {
    const on = btn.dataset.themeChoice === state.theme;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function setTheme(theme) {
  if (!['auto', 'light', 'dark'].includes(theme)) return;
  state.theme = theme;
  saveState();
  applyTheme();
  render();
}

if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => { if (state.theme === 'auto') { applyTheme(); render(); } };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
  else if (mq.addListener) mq.addListener(onChange);
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  updateHeaderStats();
}
