/* reward.js : 宝箱モーダルと、ヘッダーへ Gem を飛ばす演出 */

let rewardOpenSeq = 0;

/* ==============================
   リッチ宝箱＆Gem受け取り演出
   ============================== */
function giveReward(title, desc, gemAmount, chestVariant = 'gold') {
  queueCelebration({ type: 'reward', title, desc, gemAmount, chestVariant });
}

function showRewardStep(title, desc, gemAmount, chestVariant = 'gold') {
  if (pendingRewardGems > 0) {
    document.getElementById('gem-count').textContent = state.gems;
  }
  pendingRewardBaseGems = state.gems;
  pendingRewardGems = gemAmount;
  state.gems += gemAmount;
  saveState();
  document.getElementById('gem-count').textContent = pendingRewardBaseGems;
  clearInterval(countInterval);

  const chestBox = document.getElementById('chest-container');
  const heroGem = document.getElementById('reward-gem-hero');
  const countEl = document.getElementById('reward-gems');
  const card = document.getElementById('reward-card');
  const sunburst = document.querySelector('#reward-modal .sunburst-bg');
  const modal = document.getElementById('reward-modal');

  Motion.stopWithin(modal);
  chestBox.innerHTML = getChestSvg(chestVariant);
  chestBox.className = 'chest-container';
  heroGem.className = 'reward-gem-hero';
  Motion.set(chestBox, { x: 0, y: 0, rotate: 0, scale: 1, scaleX: 1, scaleY: 1 });
  Motion.set(heroGem, { opacity: 0 });
  countEl.textContent = '0';

  document.getElementById('reward-title').textContent = title;
  document.getElementById('reward-desc').textContent = desc;
  openModalEl('reward-modal');

  // カードは控えめに出す（大きく弾ませない）
  Motion.origin(card, '50% 60%', 'border-box');
  Motion.set(card, { scale: 0.94, opacity: 0, y: 12 });
  Motion.to(card, { scale: 1, opacity: 1, y: 0 }, { stiffness: 380, damping: 30 });
  // 背景の光は、開くまで薄く小さく待機
  Motion.set(sunburst, { scale: 0.8, opacity: 0.35 });
  startSunburst(sunburst);

  playSound('shake');
  const opening = ++rewardOpenSeq;

  rattleChest(chestBox, 620).then(() => {
    if (opening !== rewardOpenSeq || modal.classList.contains('hidden')) return;
    chestBox.classList.add('opened');
    openChest(chestBox);
    launchHeroGem(heroGem);
    // 開いた勢いで背景の光が一気に広がって回り、だんだんゆっくりになる
    Motion.to(sunburst, { scale: 1, opacity: 1 }, { stiffness: 160, damping: 14 });
    startSunburst(sunburst, { kick: 160 });
    playSound('open');

    const rect = chestBox.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, 34, true);

    // カウントアップ：最初は速く、終わりに近づくほどゆっくり（ease-out）
    const total = Math.max(0.45, Math.min(0.9, 0.3 + gemAmount * 0.01));
    let shown = 0;
    clearInterval(countInterval);
    Motion.tween(total, (p) => {
      const v = Math.round(gemAmount * p);
      if (v !== shown) {
        shown = v;
        countEl.textContent = v;
        if (v % 3 === 0 || v === gemAmount) playSound('tick', v);
      }
    }, Motion.easeOutCubic, chestBox);
  });
}

function tapChest() {
  const chestBox = document.getElementById('chest-container');
  if (!chestBox.classList.contains('opened')) return;
  tapChestBounce(chestBox);
  const rect = chestBox.getBoundingClientRect();
  spawnBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, 12, true);
  playSound('check');
}

function claimReward(fromPopstate = false) {
  clearInterval(countInterval);
  rewardOpenSeq++;
  Motion.stopWithin(document.getElementById('reward-modal'));
  document.getElementById('reward-gems').textContent = pendingRewardGems;
  const amount = pendingRewardGems;
  const startGems = pendingRewardBaseGems;
  if (amount <= 0) {
    closeModalEl('reward-modal', fromPopstate);
    finishCelebration();
    return;
  }
  pendingRewardGems = 0;
  const fromEl = document.getElementById('reward-counter-icon');
  const fromRect = fromEl.getBoundingClientRect();
  closeModalEl('reward-modal', fromPopstate);
  flyGemsToHeader(fromRect, startGems, amount, finishCelebration);
}

// 画面上の位置からヘッダーのGemへ飛ばし、着弾ごとに数字を増やす
function flyGemsToHeader(fromRect, startGems, amount, onDone) {
  const targetRect = document.getElementById('gem-icon').getBoundingClientRect();
  const flyCount = Math.min(8, Math.max(4, Math.floor(amount / 6)));
  const endGems = startGems + amount;
  const gemCountEl = document.getElementById('gem-count');
  const gemPill = document.getElementById('gem-stat-pill');

  spawnFlyingGems(
    fromRect.left + fromRect.width / 2,
    fromRect.top + fromRect.height / 2,
    targetRect.left + targetRect.width / 2,
    targetRect.top + targetRect.height / 2,
    flyCount,
    (idx) => {
      playSound('gemHit', idx);
      const progress = (idx + 1) / flyCount;
      gemCountEl.textContent = Math.round(startGems + amount * progress);
      // 着弾のたびに速度を足す（連続で当たると自然に大きく跳ねる）
      bumpEl(gemPill, 4);
    },
    () => {
      gemCountEl.textContent = endGems;
      if (onDone) setTimeout(onDone, 250);
    }
  );
}
