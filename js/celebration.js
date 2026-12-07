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
  // 進行中の演出（async の流れ）を打ち切り、画面内の動きを止める
  celebrationSeq++;
  const modal = document.getElementById('celebrate-modal');
  if (modal) Motion.stopWithin(modal);
}

// 演出の流れの中で「この画面がまだ表示中か」を確かめるための番号
let celebrationSeq = 0;
function celebrationAlive() {
  const seq = celebrationSeq;
  return () => seq === celebrationSeq;
}
// alive() が false になったら以降を実行しない待ち時間
async function celebrationStep(alive, ms) {
  await Motion.wait(ms);
  return alive();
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
    const weakCls = (status === 'done' && entry && entry.weak) ? ' weak' : '';
    let cls = `week-day ${status}${isToday ? ' today' : ''}${hl}${weakCls}`;
    if (isToday && todayAnimating && status === 'done') cls = `week-day done pending today${weakCls}`;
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
  if (n === 1) return `最初の1日を達成！明日も${STREAK_REQUIRED_SUBJECTS}教科のDailyを終えて記録をのばそう。`;
  if (n < 7) return `あと${7 - n}日で1週間連続！この調子でいこう。`;
  if (n < 30) return `いい流れ！あと${30 - n}日で30日連続です。`;
  return '素晴らしい継続力！明日も火を絶やさないように。';
}

function weakStreakMessage() {
  const { done, required } = todayStreakProgress;
  const remain = Math.max(0, required - done);
  return remain > 0
    ? `今日は弱火で記録をつなぎました。あと${remain}教科終えれば、今日のうちに強火に戻せます。`
    : '今日は弱火で記録をつなぎました。明日はしっかり燃やそう。';
}

function showCelebrateScreen(step) {
  clearCelebrationTimers();
  const alive = celebrationAlive();
  const modal = document.getElementById('celebrate-modal');
  const body = document.getElementById('celebrate-body');
  const btn = document.getElementById('celebrate-btn');
  modal.className = 'celebrate-screen';
  btn.className = 'duo-btn large-btn orange';
  btn.textContent = 'つづける';
  btn.classList.add('btn-wait');
  const $ = (sel) => body.querySelector(sel);

  if (step.type === 'streak') {
    const tier = getFlameTier(step.to);
    const prevTier = getFlameTier(Math.max(1, step.from));
    const energy = getFlameEnergy(step.to);
    const weak = !!step.weak;
    const tierUp = !!step.tierUp && !weak;
    modal.classList.add('theme-streak', `flame-${(tierUp ? prevTier : tier).key}`);
    if (weak) modal.classList.add('is-weak');
    const labelTitle = weak ? '日連続（弱火）' : '日連続記録！';
    body.innerHTML = `
      <div class="cel-flame-stage" id="cel-flame-stage">
        <div class="cel-flame cel-flame-off">${getBigFlameSvg(false)}</div>
        <div class="cel-flame cel-flame-on">${getBigFlameSvg(true, tierUp ? prevTier : tier)}</div>
        ${tierUp ? `<div class="cel-flame cel-flame-up">${getBigFlameSvg(true, tier)}</div>` : ''}
      </div>
      ${tierUp ? `<div class="cel-tier-chip" id="cel-tier-chip" style="--tier-color:${tier.outer}">${getFlameIcon(tier, 'sm')}<span>炎が<b>${tier.name}</b>になった！</span></div>` : ''}
      <div class="cel-streak-num" style="color:${weak ? 'var(--duo-orange-ink)' : tier.ink}">${rollNumberHtml(step.from, step.to)}</div>
      <div class="cel-streak-label">${labelTitle}</div>
      <div class="week-card">${buildWeekRowHtml([], true)}</div>
      <p class="cel-msg">${weak ? weakStreakMessage() : streakMessage(step.to)}</p>`;
    openModalEl('celebrate-modal');

    const stage = $('#cel-flame-stage');
    const off = $('.cel-flame-off');
    // 継続日数が長いほど大きな炎。弱火は小さく
    const stageScale = weak ? 0.72 : 0.86 + energy * 0.26;
    Motion.origin(stage, '50% 95%', 'border-box');
    Motion.set(stage, { scale: stageScale });
    Motion.origin(off, '50% 92%', 'border-box');
    Motion.set(off, { scale: 0.85, opacity: 0 });
    Motion.to(off, { scale: 1, opacity: 1 }, Motion.springs.gentle);
    const chip = $('#cel-tier-chip');
    if (chip) Motion.set(chip, { opacity: 0, scale: 0.6 });
    enterSoft($('.cel-streak-num'), 80);
    enterSoft($('.cel-streak-label'), 120);
    enterSoft($('.week-card'), 180, 8);
    fadeIn($('.cel-msg'), 300);

    (async () => {
      if (!await celebrationStep(alive, 420)) return;
      await igniteFlame(stage, () => {
        playSound('ignite');
        haptic(weak ? 15 : [20, 40, 30]);
        const r = stage.getBoundingClientRect();
        spawnEmbers(r.left + r.width / 2, r.top + r.height * 0.6, weak ? 8 : 18 + Math.round(energy * 20), (tierUp ? prevTier : tier).embers);
      }, energy, weak);
      if (tierUp) {
        if (!await celebrationStep(alive, 650)) return;
        await upgradeFlameColor(stage, () => {
          playSound('fanfare');
          haptic([30, 40, 30, 40, 60]);
          const r = stage.getBoundingClientRect();
          spawnEmbers(r.left + r.width / 2, r.top + r.height * 0.55, 40, tier.embers);
          spawnBurst(r.left + r.width / 2, r.top + r.height * 0.4, 24, false);
          modal.classList.replace(`flame-${prevTier.key}`, `flame-${tier.key}`);
          Motion.origin(chip, '50% 50%', 'border-box');
          Motion.to(chip, { opacity: 1, scale: 1 }, Motion.springs.pop);
        }, energy);
      }
      if (!weak) startEmberStream(stage, energy, tier.embers);
      if (!await celebrationStep(alive, tierUp ? 300 : 420)) return;
      rollNumber($('.num-roll'));
      playSound('roll');
      // 数字が変わる瞬間、炎がひと呼吸ふくらむ
      Motion.kick(stage, { scale: weak ? 1 : 3 + energy * 3 }, { stiffness: 300, damping: 14 });
      if (!await celebrationStep(alive, 480)) return;
      const t = $('.week-day.pending');
      if (t) {
        t.classList.remove('pending');
        popDot(t.querySelector('.week-dot'));
        playSound('check');
        haptic(15);
      }
      if (!await celebrationStep(alive, 260)) return;
      btn.classList.remove('btn-wait');
    })();

  } else if (step.type === 'milestone') {
    modal.classList.add('theme-milestone');
    pendingRewardBaseGems = state.gems;
    pendingRewardGems = step.gems;
    state.gems += step.gems;
    saveState();
    updateHeaderStats();
    body.innerHTML = `
      <div class="sunburst-bg cel-sunburst"></div>
      <div class="cel-mascot">${getMascotSvg('cheer')}</div>
      <div class="cel-milestone-badge"><span>${step.days}</span><small>日</small></div>
      <h2 class="cel-title">${step.days}日連続達成！</h2>
      <p class="cel-msg">節目のボーナスをどうぞ。ここまで積み上げた自分をほめよう！</p>
      <div class="reward-counter-pill cel-gem-pill" id="cel-gem-pill">${getIcon('gem')}<span class="plus-sign">+</span><span>${step.gems}</span></div>`;
    btn.textContent = 'うけとる';
    btn.classList.replace('orange', 'green');
    openModalEl('celebrate-modal');

    const sunburst = $('.cel-sunburst');
    const badge = $('.cel-milestone-badge');
    const pill = $('#cel-gem-pill');
    Motion.set(sunburst, { scale: 0.5, opacity: 0 });
    Motion.set(badge, { opacity: 0 });
    Motion.set(pill, { opacity: 0, scale: 0.7 });
    mascotCheerEntrance($('.cel-mascot'));
    enterSoft($('.cel-title'), 380);
    fadeIn($('.cel-msg'), 480);

    (async () => {
      if (!await celebrationStep(alive, 200)) return;
      // マスコットの顔に重ならないよう、少しだけ上から落とす
      await dropAndLand(badge, {
        height: 36,
        onLand: () => {
          if (!alive()) return;
          playSound('fanfare');
          haptic([30, 50, 30, 50, 60]);
          const r = badge.getBoundingClientRect();
          spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 40, false);
          Motion.to(sunburst, { scale: 1, opacity: 0.8 }, { stiffness: 120, damping: 16 });
          startSunburst(sunburst, { kick: 140 });
        }
      });
      if (!await celebrationStep(alive, 120)) return;
      Motion.origin(pill, '50% 50%', 'border-box');
      Motion.to(pill, { opacity: 1, scale: 1 }, Motion.springs.pop);
      if (!await celebrationStep(alive, 380)) return;
      btn.classList.remove('btn-wait');
    })();

  } else if (step.type === 'perfect') {
    // Dailyパーフェクト：トロフィーが落ちてくる → 教科のチェックが順に描かれる → 紙吹雪
    modal.classList.add('theme-perfect');
    const chips = (step.subjects || []).map((name) => `
      <span class="perfect-chip">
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

    const sunburst = $('.cel-sunburst');
    const trophy = $('#cel-trophy');
    const chipEls = [...body.querySelectorAll('.perfect-chip')];
    Motion.set(sunburst, { scale: 0.5, opacity: 0 });
    Motion.set(trophy, { opacity: 0 });
    chipEls.forEach((c) => {
      Motion.origin(c, '50% 50%', 'border-box');
      Motion.set(c, { opacity: 0, scale: 0.75 });
      const check = c.querySelector('.svg-icon:last-child svg');
      if (check) check.style.opacity = '0';
    });
    enterSoft($('.cel-title'), 300);
    enterSoft($('.perfect-count'), 380, 8);
    fadeIn($('.cel-msg'), 520);
    mascotCalmEntrance($('.cel-mascot-small'), 600);

    (async () => {
      if (!await celebrationStep(alive, 120)) return;
      await dropAndLand(trophy, {
        height: 120,
        tilt: 8,
        onLand: () => {
          if (!alive()) return;
          playSound('fanfare');
          haptic([30, 40, 30, 40, 80]);
          const r = trophy.getBoundingClientRect();
          spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 36, false);
          Motion.to(sunburst, { scale: 1, opacity: 0.8 }, { stiffness: 120, damping: 16 });
          startSunburst(sunburst, { kick: 120 });
        }
      });
      // 教科チップ：ひとつずつ出て、少し遅れてチェックが描かれる（間隔は少しだけゆらす）
      for (const c of chipEls) {
        if (!alive()) return;
        Motion.to(c, { opacity: 1, scale: 1 }, Motion.springs.pop);
        drawCheck(c.querySelector('.svg-icon:last-child svg'), 200, 90);
        await Motion.wait(Motion.rand(60, 95));
      }
      // 画面上部のあちこちから紙吹雪（位置も間隔も少しずつずらす）
      for (let i = 0; i < 3; i++) {
        if (!await celebrationStep(alive, Motion.rand(220, 330))) return;
        const w = window.innerWidth;
        spawnBurst(w * (0.18 + 0.32 * i + Motion.rand(-0.05, 0.05)), window.innerHeight * Motion.rand(0.18, 0.26), 28, false);
        playSound('tick', i);
      }
      if (!await celebrationStep(alive, 150)) return;
      btn.classList.remove('btn-wait');
    })();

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

    const stage = $('#cel-shield-stage');
    Motion.origin(stage, '50% 60%', 'border-box');
    Motion.set(stage, { scale: 0.6, opacity: 0 });
    Motion.to(stage, { scale: 1, opacity: 1 }, Motion.springs.pop);
    enterSoft($('.cel-title'), 120);
    fadeIn($('.cel-msg'), 220);
    enterSoft($('.week-card'), 260, 8);
    enterSoft($('.freeze-left'), 340, 8);
    mascotCalmEntrance($('.cel-mascot-small'), 450);

    (async () => {
      if (!await celebrationStep(alive, 400)) return;
      playSound('shake');
      await shakeShield(stage, 720);
      if (!alive()) return;
      playSound('crack');
      haptic([40, 30, 60]);
      const r = stage.getBoundingClientRect();
      spawnIceShards(r.left + r.width / 2, r.top + r.height / 2);
      shatterShield(stage);
      if (!await celebrationStep(alive, 480)) return;
      body.querySelectorAll('.week-day.hl').forEach((el, i) => {
        el.classList.add('freeze-in');
        setTimeout(() => popDot(el.querySelector('.week-dot')), i * 80);
      });
      playSound('chime');
      if (!await celebrationStep(alive, 350)) return;
      rollNumber($('.freeze-left .num-roll'));
      if (!await celebrationStep(alive, 150)) return;
      btn.classList.remove('btn-wait');
    })();

  } else if (step.type === 'freezeBought') {
    modal.classList.add('theme-ice');
    body.innerHTML = `
      <div class="cel-shield-stage" id="cel-shield-stage">${getBigShieldSvg()}</div>
      <h2 class="cel-title ice">Streak Freezeを装備！</h2>
      <p class="cel-msg">Dailyができなかった日があっても、1日分だけ連続記録を守ってくれます。</p>
      <div class="freeze-left">保有数：${rollNumberHtml(step.before, step.after)}個</div>`;
    btn.textContent = 'OK';
    btn.classList.replace('orange', 'blue');
    openModalEl('celebrate-modal');

    const stage = $('#cel-shield-stage');
    Motion.set(stage, { opacity: 0 });
    enterSoft($('.cel-title'), 200);
    fadeIn($('.cel-msg'), 300);
    enterSoft($('.freeze-left'), 360, 8);

    (async () => {
      await dropAndLand(stage, {
        height: 120,
        tilt: -6,
        onLand: () => {
          if (!alive()) return;
          playSound('chime');
          haptic(25);
          const r = stage.getBoundingClientRect();
          spawnIceShards(r.left + r.width / 2, r.top + r.height * 0.85, 14, true);
        }
      });
      if (!await celebrationStep(alive, 200)) return;
      rollNumber($('.freeze-left .num-roll'));
      if (!await celebrationStep(alive, 150)) return;
      btn.classList.remove('btn-wait');
    })();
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
    bumpEl(document.querySelector('.stat-pill.streak'), step.weak ? 3 : 7);
    const r = document.getElementById('streak-icon').getBoundingClientRect();
    spawnEmbers(r.left + r.width / 2, r.top + r.height / 2, step.weak ? 4 : 10, getFlameTier(step.to).embers);
    render();
  } else if (step.type === 'freezeUsed' || step.type === 'freezeBought') {
    displayFreezeOverride = null;
    updateHeaderStats();
    bumpEl(document.getElementById('freeze-stat-pill'), 5);
    if (step.type === 'freezeBought') playSound('gemHit', 2);
  }
  setTimeout(finishCelebration, 350);
}
