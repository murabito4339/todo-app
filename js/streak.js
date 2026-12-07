/* streak.js : ストリークの点火条件（教科を3つ）・弱火で記録をつなぐ・炎の色の段階・ヘッダーの炎

   - その日に Daily を全部終えた教科（「数学」などのタブ）が STREAK_REQUIRED_SUBJECTS 個になると炎がつく。
     Dailyのある教科がそれより少なければ、その全部。
   - 時間がない日は「1教科で記録をつなぐ」（弱火）が使える。ただし
     目立たない文字リンク → 確認画面（大きいボタンは「やっぱりあと◯教科やる」）→ 長押しでやっと確定、
     と、わざと押しにくくしている。直近7日間で WEAK_SAVE_LIMIT 回まで。
     弱火の日も、あとで規定数を終えれば強火に戻る（回数も戻る）。
   - 炎の色は継続日数で変わる（FLAME_TIERS）。同じ色の中でも日数が増えるほど大きく、よく揺れる。
*/

/* ---------- 炎の段階 ---------- */

function getFlameTier(days) {
  let tier = FLAME_TIERS[0];
  for (const t of FLAME_TIERS) if (days >= t.min) tier = t;
  return tier;
}

function getFlameTierIndex(days) {
  let idx = 0;
  FLAME_TIERS.forEach((t, i) => { if (days >= t.min) idx = i; });
  return idx;
}

// 0〜1：炎の勢い。1日目は小さく、365日で最大。対数なので最初の数週間で大きく育つ
function getFlameEnergy(days) {
  if (days <= 0) return 0;
  return Math.max(0, Math.min(1, Math.log(days + 1) / Math.log(366)));
}

/* ---------- 今日の進み具合 ---------- */

// 教科ごとに Daily を全部終えたかを数える（Dailyが1つもない教科は数えない）
function computeTodayStreakProgress(dailies) {
  const list = (dailies || []).filter(t => !t.isGroup);
  const bySubject = new Map();
  list.forEach((t) => {
    if (!bySubject.has(t.category)) bySubject.set(t.category, []);
    bySubject.get(t.category).push(t);
  });
  const doneSubjects = [...bySubject.entries()]
    .filter(([, ts]) => ts.every(t => isTaskDoneNow(t)))
    .map(([name]) => name);
  const total = bySubject.size;
  const done = doneSubjects.length;
  const required = total === 0 ? STREAK_REQUIRED_SUBJECTS : Math.min(STREAK_REQUIRED_SUBJECTS, total);
  todayStreakProgress = { done, required, total, doneSubjects };
  return todayStreakProgress;
}

function isStreakLitToday() {
  return state.lastStreakDate === getTodayStr();
}

function isTodayWeak() {
  const e = (state.activityLog || {})[getTodayStr()];
  return !!(e && e.weak) && isStreakLitToday();
}

// 直近7日（今日を含む）で使った弱火の回数と残り
function weakSavesUsedRecently() {
  const log = state.activityLog || {};
  let used = 0;
  for (let i = 0; i < WEAK_SAVE_WINDOW_DAYS; i++) {
    const e = log[getTodayStr(-i)];
    if (e && e.weak) used++;
  }
  return used;
}
function weakSavesLeft() {
  return Math.max(0, WEAK_SAVE_LIMIT - weakSavesUsedRecently());
}

/* ---------- 点火 ---------- */

// Dailyを完了した直後に呼ぶ。終えた教科が規定数に届いたら点火（または弱火から強火へ）
function checkStreakAfterDaily(cardEl) {
  const { done, required } = todayStreakProgress;
  if (done < required) {
    // まだ届かない：ヘッダーの炎に火の粉を1つ飛ばして「近づいた」ことだけ伝える
    nudgeHeaderFlame();
    return null;
  }
  if (isStreakLitToday()) {
    if (isTodayWeak()) upgradeWeakToStrong();
    return null;
  }
  const step = lightTodayStreak({ weak: false });
  render();
  return step;
}

function lightTodayStreak({ weak = false } = {}) {
  const todayStr = getTodayStr();
  if (state.lastStreakDate === todayStr) return null;
  const from = state.streak;
  state.streak += 1;
  state.lastStreakDate = todayStr;
  state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
  displayStreakOverride = from;
  recordActivity(todayStr, 0, 0, true);
  setActivityWeak(todayStr, weak);
  saveState();
  updateHeaderStats();
  const tierUp = from >= 1 && getFlameTierIndex(state.streak) > getFlameTierIndex(from);
  const step = { type: 'streak', from, to: state.streak, weak, tierUp };
  queueCelebration(step);
  const bonus = getMilestoneBonus(step.to);
  if (bonus > 0) queueCelebration({ type: 'milestone', days: step.to, gems: bonus });
  return step;
}

// 弱火の日に規定数を終えた：強火に戻す（小さく知らせる）
function upgradeWeakToStrong() {
  setActivityWeak(getTodayStr(), false);
  saveState();
  updateHeaderStats(true);
  const tier = getFlameTier(state.streak);
  const toast = document.getElementById('subject-toast');
  if (toast) {
    toast.innerHTML = `${getFlameIcon(tier, 'md')}<span class="subject-toast-text"><b>強火になった！</b> 今日の炎がしっかり燃えています</span>`;
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
    clearTimeout(upgradeWeakToStrong.timer);
    upgradeWeakToStrong.timer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  playSound('ignite');
  haptic([20, 40, 30]);
  const icon = document.getElementById('streak-icon');
  if (icon) {
    const r = icon.getBoundingClientRect();
    spawnEmbers(r.left + r.width / 2, r.top + r.height / 2, 14, tier.embers);
    bumpEl(document.querySelector('.stat-pill.streak'), 7);
  }
  render();
}

/* ---------- ヘッダーの炎 ---------- */

let headerFlameKey = '';

// 点火前は進み具合のリング（3つの弧）を炎のまわりに出す
function streakRingSvg(done, required) {
  const n = Math.max(1, required);
  const r = 15, c = 2 * Math.PI * r, gap = n > 1 ? 4 : 0;
  const seg = c / n - gap;
  let arcs = '';
  for (let i = 0; i < n; i++) {
    const filled = i < done;
    arcs += `<circle cx="18" cy="18" r="${r}" fill="none" stroke="${filled ? 'var(--duo-orange)' : 'var(--duo-gray)'}"
      stroke-width="3" stroke-linecap="round" stroke-dasharray="${seg.toFixed(2)} ${(c - seg).toFixed(2)}"
      stroke-dashoffset="${(-(c / n) * i + c / 4 - gap / 2).toFixed(2)}"/>`;
  }
  return `<svg class="streak-ring" viewBox="0 0 36 36" aria-hidden="true">${arcs}</svg>`;
}

function renderHeaderFlame(shownStreak, force = false) {
  const el = document.getElementById('streak-icon');
  if (!el) return;
  const lit = isStreakLitToday() && displayStreakOverride === null;
  const weak = lit && isTodayWeak();
  const { done, required } = todayStreakProgress;
  const key = `${shownStreak}|${lit}|${weak}|${done}/${required}`;
  if (!force && key === headerFlameKey) return;
  headerFlameKey = key;

  const tier = shownStreak > 0 ? getFlameTier(shownStreak) : null;
  const flame = lit || shownStreak > 0 ? getFlameIcon(tier || FLAME_TIERS[0], 'md') : getIcon('flameOff', 'md');
  el.className = 'streak-icon-wrap' + (lit ? ' lit' : '') + (weak ? ' weak' : '');
  el.innerHTML = (lit ? '' : streakRingSvg(Math.min(done, required), required)) + `<span class="streak-flame">${flame}</span>`;
  const pill = el.closest('.stat-pill');
  if (pill) {
    pill.title = lit
      ? (weak ? `弱火で継続中（あと${Math.max(0, required - done)}教科で強火）` : '今日の炎は点火済み')
      : `あと${Math.max(0, required - done)}教科で今日の炎が点火`;
  }

  const flameEl = el.querySelector('.streak-flame');
  Motion.origin(flameEl, '50% 90%', 'border-box');
  const n = Motion.makeNoise();
  if (lit) {
    // 点火済み：勢いに応じて揺れる（弱火は小さく、静か）
    const energy = weak ? 0.15 : getFlameEnergy(shownStreak);
    const amp = 0.05 + 0.07 * energy;
    if (weak) Motion.set(flameEl, { scale: 0.82 });
    Motion.idle(flameEl, 'flicker', (t) => {
      const s = n(t * (1.6 + energy)) * amp;
      return { scaleY: s, scaleX: -s * 0.5, skewX: n(t * 1.3 + 40) * (3 + 4 * energy) };
    });
  } else if (shownStreak > 0) {
    // まだ点火していない日：ときどき「トクン」と脈打って気づかせる（間隔は不規則）
    let next = 0, beat = -10;
    Motion.idle(flameEl, 'pulse', (t) => {
      if (t > next) { beat = t; next = t + Motion.rand(1.6, 2.8); }
      const k = t - beat;
      const thump = k < 0.5 ? Math.sin(Math.min(1, k / 0.5) * Math.PI) * Math.exp(-k * 4) : 0;
      return { scale: 0.14 * thump, rotate: n(t * 0.8) * 3 };
    });
  }
}

// 規定数に届く前のDaily完了：ヘッダーの炎へ火の粉を送り、少し跳ねさせる
function nudgeHeaderFlame() {
  const el = document.getElementById('streak-icon');
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.width === 0) return;
  const tier = getFlameTier(Math.max(1, state.streak + 1));
  spawnEmbers(r.left + r.width / 2, r.top + r.height * 0.7, 6, tier.embers);
  bumpEl(el.closest('.stat-pill'), 4);
}

/* ---------- Daily一覧の上の「今日の炎」カード ---------- */

function renderStreakGoalCard() {
  const { done, required } = todayStreakProgress;
  const lit = isStreakLitToday();
  const weak = isTodayWeak();
  const days = lit ? state.streak : state.streak + 1;
  const tier = getFlameTier(Math.max(1, days));
  const remain = Math.max(0, required - done);

  let dots = '';
  for (let i = 0; i < required; i++) {
    const on = i < done;
    dots += `<span class="sg-dot${on ? ' on' : ''}" style="${on ? `--sg-color:${tier.outer}` : ''}"></span>`;
  }

  let title, sub;
  if (lit && !weak) {
    title = `今日の炎は点火済み`;
    sub = `${state.streak}日連続・${tier.name}`;
  } else if (lit && weak) {
    title = '弱火で記録をつないでいます';
    sub = `あと${remain}教科で強火に戻せます`;
  } else {
    title = `あと${remain}教科で今日の炎が点火`;
    sub = done === 0 ? '教科のDailyを全部終えると1つ進む' : (state.streak > 0 ? `点火すると ${days}日連続` : '最初の1日をはじめよう');
  }
  // 終えた教科を小さく並べる
  const doneList = (todayStreakProgress.doneSubjects || []).map((name) =>
    `<span class="sg-subject">${getIcon(CATEGORY_ICON_MAP[name] || 'folder', 'xs')}${escapeHtml(name)}</span>`).join('');

  // 「1教科で記録をつなぐ」は、1教科以上終えていて、まだ点火していない日だけ。目立たない文字リンクにする
  const left = weakSavesLeft();
  let weakLink = '';
  if (!lit && done >= 1 && remain > 0 && state.streak > 0) {
    weakLink = left > 0
      ? `<button type="button" class="sg-weak-link" onclick="openWeakModal()">時間がない日は… 1教科で記録をつなぐ</button>`
      : `<span class="sg-weak-link disabled">1教科で記録をつなぐのは、7日間で${WEAK_SAVE_LIMIT}回まで（使い切りました）</span>`;
  }

  return `
    <section class="streak-goal${lit ? ' lit' : ''}${weak ? ' weak' : ''}" id="streak-goal">
      <div class="sg-flame">${lit || state.streak > 0 ? getFlameIcon(tier, 'lg') : getIcon('flameOff', 'lg')}</div>
      <div class="sg-body">
        <div class="sg-title">${title}</div>
        <div class="sg-sub">${sub}</div>
        <div class="sg-dots" aria-label="教科 ${done} / ${required}">${dots}</div>
        ${doneList ? `<div class="sg-subjects">${doneList}</div>` : ''}
      </div>
    </section>
    ${weakLink ? `<div class="sg-weak-row">${weakLink}</div>` : ''}`;
}

/* ---------- 弱火の確認画面（わざと押しにくい） ---------- */

let weakHold = null;

function openWeakModal() {
  if (isStreakLitToday() || weakSavesLeft() <= 0) return;
  const { done, required } = todayStreakProgress;
  const remain = Math.max(0, required - done);
  const left = weakSavesLeft();
  const tier = getFlameTier(state.streak + 1);
  const card = document.getElementById('weak-card');
  card.innerHTML = `
    <div class="weak-compare">
      <div class="weak-flame-box">
        <div class="weak-flame strong">${getFlameIcon(tier, 'xl')}</div>
        <span>あと${remain}教科 → 強火</span>
      </div>
      <div class="weak-flame-box dim">
        <div class="weak-flame small">${getFlameIcon(tier, 'xl')}</div>
        <span>今やめる → 弱火</span>
      </div>
    </div>
    <h2 class="modal-heading weak-heading">今日は1教科だけで記録をつなぐ？</h2>
    <p class="modal-sub">あと<b>${remain}教科</b>のDailyを終えれば、いつもどおり強火で点火できます。どうしても時間がない日だけ使ってください。</p>
    <ul class="weak-terms">
      <li>今日の炎は小さな<b>弱火</b>になります</li>
      <li>使えるのは7日間で${WEAK_SAVE_LIMIT}回まで（いま残り<b>${left}回</b>）</li>
      <li>今日のうちにあと${remain}教科終えれば、強火に戻ります</li>
    </ul>
    <button type="button" class="duo-btn large-btn green" onclick="closeWeakModal()">やっぱり あと${remain}教科やる</button>
    <button type="button" class="weak-hold-btn" id="weak-hold-btn">
      <span class="weak-hold-fill" id="weak-hold-fill"></span>
      <span class="weak-hold-label" id="weak-hold-label">長押しで 1教科で記録をつなぐ</span>
    </button>`;
  bindWeakHold(document.getElementById('weak-hold-btn'));
  openModalEl('weak-modal');
  const c = document.getElementById('weak-card');
  Motion.origin(c, '50% 60%', 'border-box');
  Motion.set(c, { y: 24, opacity: 0 });
  Motion.to(c, { y: 0, opacity: 1 }, Motion.springs.gentle);
  // 強火側の炎は元気に揺らし、弱火側は小さくしぼませておく
  const strong = c.querySelector('.weak-flame.strong');
  const small = c.querySelector('.weak-flame.small');
  const n = Motion.makeNoise();
  Motion.origin(strong, '50% 90%', 'border-box');
  Motion.idle(strong, 'flicker', (t) => { const s = n(t * 2) * 0.09; return { scaleY: s, scaleX: -s * 0.5, skewX: n(t * 1.5 + 9) * 6 }; });
  Motion.origin(small, '50% 90%', 'border-box');
  Motion.set(small, { scale: 0.55, opacity: 0.7 });
}

function closeWeakModal(fromPopstate = false) {
  cancelWeakHold();
  Motion.stopWithin(document.getElementById('weak-modal'));
  closeModalEl('weak-modal', fromPopstate);
}

function bindWeakHold(btn) {
  if (!btn) return;
  const start = (e) => {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (e.repeat) return;
    e.preventDefault();
    beginWeakHold();
  };
  const end = () => cancelWeakHold();
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointerleave', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('keydown', start);
  btn.addEventListener('keyup', end);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

function beginWeakHold() {
  if (weakHold) return;
  const fill = document.getElementById('weak-hold-fill');
  const label = document.getElementById('weak-hold-label');
  const startAt = performance.now();
  const total = Motion.reduced() ? 900 : WEAK_SAVE_HOLD_MS;
  haptic(10);
  weakHold = { raf: 0 };
  const tick = () => {
    const p = Math.min(1, (performance.now() - startAt) / total);
    fill.style.transform = `scaleX(${p.toFixed(3)})`;
    if (p > 0.45) label.textContent = '本当に弱火でいい…？';
    if (p >= 1) { weakHold = null; confirmWeakSave(); return; }
    weakHold.raf = requestAnimationFrame(tick);
  };
  weakHold.raf = requestAnimationFrame(tick);
}

function cancelWeakHold() {
  if (!weakHold) return;
  cancelAnimationFrame(weakHold.raf);
  weakHold = null;
  const fill = document.getElementById('weak-hold-fill');
  const label = document.getElementById('weak-hold-label');
  if (fill) fill.style.transform = 'scaleX(0)';
  if (label) label.textContent = '長押しで 1教科で記録をつなぐ';
}

function confirmWeakSave() {
  haptic([30, 30, 30]);
  const ok = !isStreakLitToday() && todayStreakProgress.done >= 1 && weakSavesLeft() > 0;
  if (ok && !currentCelebration && celebrationQueue.length === 0) {
    // 確認画面からそのままストリーク画面へ切り替える（戻る操作の履歴は1つのまま。
    // ここで history.back() すると、遅れて届く popstate でストリーク画面が閉じてしまう）
    cancelWeakHold();
    Motion.stopWithin(document.getElementById('weak-modal'));
    document.getElementById('weak-modal').classList.add('hidden');
    suppressNextModalPush = true;
  } else {
    closeWeakModal();
  }
  if (!ok) return;
  lightTodayStreak({ weak: true });
  render();
}
