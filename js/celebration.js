/* celebration.js : 全画面セレブレーション（ストリーク / 節目 / Streak Freeze）とその再生キュー */

/* ==============================
   セレブレーション（全画面演出）キュー
   reward → streak → milestone のように順番に再生する
   ============================== */
function queueCelebration(step) {
  celebrationQueue.push(step);
  if (!currentCelebration) runNextCelebration();
}

function runNextCelebration() {
  if (currentCelebration || celebrationQueue.length === 0) return;
  currentCelebration = celebrationQueue.shift();
  const step = currentCelebration;
  if (step.type === 'reward') {
    showRewardStep(step.title, step.desc, step.gemAmount, step.chestVariant);
  } else {
    showCelebrateScreen(step);
  }
}

function finishCelebration() {
  currentCelebration = null;
  if (celebrationQueue.length > 0) {
    setTimeout(runNextCelebration, 180);
  }
}

function celebrationLater(fn, ms) {
  celebrationTimers.push(setTimeout(fn, prefersReducedMotion() ? Math.min(ms, 120) : ms));
}
function clearCelebrationTimers() {
  celebrationTimers.forEach(clearTimeout);
  celebrationTimers = [];
}

function checkPendingNotices() {
  if (state.pendingFreezeNotice) {
    const notice = state.pendingFreezeNotice;
    delete state.pendingFreezeNotice;
    saveState();
    queueCelebration({ type: 'freezeUsed', ...notice });
  }
}

// 今週（月〜日）のカレンダー行
function buildWeekRowHtml(highlightDates = [], todayAnimating = false) {
  const today = getTodayStr();
  const [y, m, d] = today.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // 0=日
  const mondayOffset = (dow + 6) % 7;
  const labels = ['月', '火', '水', '木', '金', '土', '日'];
  let html = '';
  for (let i = 0; i < 7; i++) {
    const dStr = shiftDateStr(today, i - mondayOffset);
    const entry = (state.activityLog || {})[dStr];
    let status = 'empty';
    if (dStr > today) status = 'future';
    else if (entry && entry.dailyDone) status = 'done';
    else if (entry && entry.frozen) status = 'frozen';
    const isToday = dStr === today;
    const hl = highlightDates.includes(dStr) ? ' hl' : '';
    let cls = `week-day ${status}${isToday ? ' today' : ''}${hl}`;
    if (isToday && todayAnimating && status === 'done') cls = `week-day done pending today`;
    const iconSvg = status === 'frozen'
      ? `<svg viewBox="0 0 20 20"><path d="M10 2V18M3 6L17 14M17 6L3 14" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/></svg>`
      : `<svg viewBox="0 0 20 20"><path d="M5 10.5L8.5 14L15 6.5" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
    html += `
      <div class="${cls}" data-date="${dStr}">
        <div class="week-label">${labels[i]}</div>
        <div class="week-dot">${iconSvg}</div>
      </div>`;
  }
  return `<div class="week-row">${html}</div>`;
}

function rollNumberHtml(from, to) {
  return `<div class="num-roll"><div class="num-roll-inner"><span>${from}</span><span>${to}</span></div></div>`;
}

function streakMessage(n) {
  if (n === 1) return '最初の1日を達成！明日もDailyを1つ以上やって記録をのばそう。';
  if (n < 7) return `あと${7 - n}日で1週間連続！この調子でいこう。`;
  if (n < 30) return `いい流れ！あと${30 - n}日で30日連続です。`;
  return '素晴らしい継続力！明日も火を絶やさないように。';
}

function showCelebrateScreen(step) {
  clearCelebrationTimers();
  const modal = document.getElementById('celebrate-modal');
  const body = document.getElementById('celebrate-body');
  const btn = document.getElementById('celebrate-btn');
  modal.className = 'celebrate-screen';
  btn.className = 'duo-btn large-btn orange';
  btn.textContent = 'つづける';
  btn.classList.add('btn-wait');

  if (step.type === 'streak') {
    modal.classList.add('theme-streak');
    body.innerHTML = `
      <div class="cel-flame-stage" id="cel-flame-stage">
        <div class="cel-flame cel-flame-off">${getBigFlameSvg(false)}</div>
        <div class="cel-flame cel-flame-on">${getBigFlameSvg(true)}</div>
      </div>
      <div class="cel-streak-num">${rollNumberHtml(step.from, step.to)}</div>
      <div class="cel-streak-label">日連続記録！</div>
      <div class="week-card">${buildWeekRowHtml([], true)}</div>
      <p class="cel-msg">${streakMessage(step.to)}</p>`;
    openModalEl('celebrate-modal');

    celebrationLater(() => {
      const stage = document.getElementById('cel-flame-stage');
      stage.classList.add('ignite');
      playSound('ignite');
      haptic([20, 40, 30]);
      const r = stage.getBoundingClientRect();
      spawnEmbers(r.left + r.width / 2, r.top + r.height * 0.6);
    }, 450);
    celebrationLater(() => {
      body.querySelector('.num-roll').classList.add('rolled');
      playSound('roll');
    }, 950);
    celebrationLater(() => {
      const t = body.querySelector('.week-day.pending');
      if (t) { t.classList.remove('pending'); t.classList.add('pop'); playSound('check'); haptic(15); }
    }, 1450);
    celebrationLater(() => btn.classList.remove('btn-wait'), 1700);

  } else if (step.type === 'milestone') {
    modal.classList.add('theme-milestone');
    pendingRewardBaseGems = state.gems;
    pendingRewardGems = step.gems;
    state.gems += step.gems;
    saveState();
    updateHeaderStats();
    body.innerHTML = `
      <div class="sunburst-bg cel-sunburst"></div>
      <div class="cel-mascot cel-mascot-jump">${getMascotSvg('cheer')}</div>
      <div class="cel-milestone-badge"><span>${step.days}</span><small>日</small></div>
      <h2 class="cel-title">${step.days}日連続達成！</h2>
      <p class="cel-msg">節目のボーナスをどうぞ。ここまで積み上げた自分をほめよう！</p>
      <div class="reward-counter-pill cel-gem-pill" id="cel-gem-pill">${getIcon('gem')}<span class="plus-sign">+</span><span>${step.gems}</span></div>`;
    btn.textContent = 'うけとる';
    btn.classList.replace('orange', 'green');
    openModalEl('celebrate-modal');
    celebrationLater(() => {
      playSound('fanfare');
      haptic([30, 50, 30, 50, 60]);
      const r = body.querySelector('.cel-milestone-badge').getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 40, false);
    }, 350);
    celebrationLater(() => btn.classList.remove('btn-wait'), 1100);

  } else if (step.type === 'perfect') {
    // Dailyパーフェクト：トロフィー → 教科のチェックが順に点灯 → 紙吹雪
    modal.classList.add('theme-perfect');
    const chips = (step.subjects || []).map((name, i) => `
      <span class="perfect-chip" style="animation-delay:${0.55 + i * 0.12}s">
        ${getIcon(CATEGORY_ICON_MAP[name] || 'folder', 'sm')}<span>${escapeHtml(name)}</span>${getIcon('check', 'xs')}
      </span>`).join('');
    body.innerHTML = `
      <div class="sunburst-bg cel-sunburst"></div>
      <div class="cel-trophy" id="cel-trophy">${getIcon('trophy', 'xl')}</div>
      <h2 class="cel-title perfect">Daily パーフェクト！</h2>
      <div class="perfect-count"><b>${step.count}</b> / ${step.count} 完了</div>
      <div class="perfect-chips">${chips}</div>
      <p class="cel-msg">今日のDailyを全部やり切りました。<br>この積み重ねが一番の力になります。</p>
      <div class="cel-mascot cel-mascot-small">${getMascotSvg('cheer')}</div>`;
    btn.textContent = 'やった！';
    btn.classList.replace('orange', 'green');
    openModalEl('celebrate-modal');
    celebrationLater(() => {
      playSound('fanfare');
      haptic([30, 40, 30, 40, 80]);
      const r = document.getElementById('cel-trophy').getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 36, false);
    }, 300);
    // 画面上部のあちこちから紙吹雪
    [700, 1000, 1300].forEach((ms, i) => celebrationLater(() => {
      const w = window.innerWidth;
      spawnBurst(w * (0.2 + 0.3 * i), window.innerHeight * 0.22, 30, false);
      playSound('tick', i);
    }, ms));
    celebrationLater(() => btn.classList.remove('btn-wait'), 1500);

  } else if (step.type === 'freezeUsed') {
    modal.classList.add('theme-ice');
    const daysText = step.used > 1 ? `${step.used}日分のお休み` : '昨日のお休み';
    body.innerHTML = `
      <div class="cel-shield-stage" id="cel-shield-stage">${getBigShieldSvg()}</div>
      <h2 class="cel-title ice">Streak Freezeが<br>記録を守りました！</h2>
      <p class="cel-msg">${daysText}をカバーしたので、<b>${step.streak}日</b>の連続記録はそのままです。</p>
      <div class="week-card ice">${buildWeekRowHtml(step.dates)}</div>
      <div class="freeze-left">残りのStreak Freeze：${rollNumberHtml(step.before, step.after)}個</div>
      <div class="cel-mascot cel-mascot-small">${getMascotSvg('relieved')}</div>`;
    btn.textContent = 'よかった！';
    btn.classList.replace('orange', 'blue');
    displayFreezeOverride = step.before;
    updateHeaderStats();
    openModalEl('celebrate-modal');

    celebrationLater(() => {
      document.getElementById('cel-shield-stage').classList.add('shake');
      playSound('shake');
    }, 400);
    celebrationLater(() => {
      const stage = document.getElementById('cel-shield-stage');
      stage.classList.remove('shake');
      stage.classList.add('cracked');
      playSound('crack');
      haptic([40, 30, 60]);
      const r = stage.getBoundingClientRect();
      spawnIceShards(r.left + r.width / 2, r.top + r.height / 2);
    }, 1150);
    celebrationLater(() => {
      body.querySelectorAll('.week-day.hl').forEach(el => el.classList.add('freeze-in'));
      playSound('chime');
    }, 1650);
    celebrationLater(() => {
      body.querySelector('.freeze-left .num-roll').classList.add('rolled');
    }, 2000);
    celebrationLater(() => btn.classList.remove('btn-wait'), 2100);

  } else if (step.type === 'freezeBought') {
    modal.classList.add('theme-ice');
    body.innerHTML = `
      <div class="cel-shield-stage equip" id="cel-shield-stage">${getBigShieldSvg()}</div>
      <h2 class="cel-title ice">Streak Freezeを装備！</h2>
      <p class="cel-msg">Dailyができなかった日があっても、1日分だけ連続記録を守ってくれます。</p>
      <div class="freeze-left">保有数：${rollNumberHtml(step.before, step.after)}個</div>`;
    btn.textContent = 'OK';
    btn.classList.replace('orange', 'blue');
    openModalEl('celebrate-modal');
    playSound('chime');
    haptic(25);
    celebrationLater(() => {
      const r = document.getElementById('cel-shield-stage').getBoundingClientRect();
      spawnIceShards(r.left + r.width / 2, r.top + r.height / 2, 14, true);
    }, 300);
    celebrationLater(() => body.querySelector('.freeze-left .num-roll').classList.add('rolled'), 650);
    celebrationLater(() => btn.classList.remove('btn-wait'), 800);
  }
}

function advanceCelebration(fromPopstate = false) {
  const step = currentCelebration;
  if (!step || step.type === 'reward') return;
  const btn = document.getElementById('celebrate-btn');
  if (btn.classList.contains('btn-wait') && !fromPopstate) return;
  clearCelebrationTimers();

  if (step.type === 'milestone') {
    const pillRect = document.getElementById('cel-gem-pill').getBoundingClientRect();
    const base = pendingRewardBaseGems, amount = pendingRewardGems;
    pendingRewardGems = 0;
    closeModalEl('celebrate-modal', fromPopstate);
    flyGemsToHeader(pillRect, base, amount, finishCelebration);
    return;
  }

  closeModalEl('celebrate-modal', fromPopstate);

  if (step.type === 'streak') {
    displayStreakOverride = null;
    updateHeaderStats();
    bumpPill(document.querySelector('.stat-pill.streak'), 'ignite-bump');
    const r = document.getElementById('streak-icon').getBoundingClientRect();
    spawnEmbers(r.left + r.width / 2, r.top + r.height / 2, 10);
  } else if (step.type === 'freezeUsed' || step.type === 'freezeBought') {
    displayFreezeOverride = null;
    updateHeaderStats();
    bumpPill(document.getElementById('freeze-stat-pill'), 'bump');
    if (step.type === 'freezeBought') playSound('gemHit', 2);
  }
  setTimeout(finishCelebration, 350);
}

function bumpPill(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 650);
}
