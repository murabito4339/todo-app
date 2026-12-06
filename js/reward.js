/* reward.js : 宝箱モーダルと、ヘッダーへ Gem を飛ばす演出 */

/* ==============================
   リッチ宝箱＆Gem受け取り演出
   ============================== */
function giveReward(title, desc, gemAmount, chestVariant = 'gold') {
  queueCelebration({ type: 'reward', title, desc, gemAmount, chestVariant });
}

function showRewardStep(title, desc, gemAmount, chestVariant = 'gold', preview = false) {
  if (pendingRewardGems > 0) {
    document.getElementById('gem-count').textContent = state.gems;
  }
  pendingRewardBaseGems = state.gems;
  pendingRewardGems = gemAmount;
  if (!preview) {
    state.gems += gemAmount;
    saveState();
  }
  document.getElementById('gem-count').textContent = pendingRewardBaseGems;
  clearInterval(countInterval);

  const chestBox = document.getElementById('chest-container');
  const heroGem = document.getElementById('reward-gem-hero');
  const countEl = document.getElementById('reward-gems');

  chestBox.innerHTML = getChestSvg(chestVariant);
  chestBox.className = 'chest-container shaking';
  heroGem.className = 'reward-gem-hero';
  countEl.textContent = '0';

  document.getElementById('reward-title').textContent = title;
  document.getElementById('reward-desc').textContent = desc;
  openModalEl('reward-modal');

  playSound('shake');

  setTimeout(() => {
    if (document.getElementById('reward-modal').classList.contains('hidden')) return;
    chestBox.className = 'chest-container opened bouncing';
    heroGem.classList.add('show');
    playSound('open');

    const rect = chestBox.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, 34, true);

    let cur = 0;
    const stepTime = Math.max(18, Math.floor(420 / gemAmount));
    countInterval = setInterval(() => {
      cur++;
      countEl.textContent = cur;
      if (cur % 3 === 0 || cur === gemAmount) playSound('tick', cur);
      if (cur >= gemAmount) clearInterval(countInterval);
    }, stepTime);
  }, 620);
}

function tapChest() {
  const chestBox = document.getElementById('chest-container');
  if (!chestBox.classList.contains('opened')) return;
  chestBox.classList.remove('bouncing');
  void chestBox.offsetWidth;
  chestBox.classList.add('bouncing');
  const rect = chestBox.getBoundingClientRect();
  spawnBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, 12, true);
  playSound('check');
}

function claimReward(fromPopstate = false) {
  clearInterval(countInterval);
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

// プレビューで増やして見せたヘッダーの数字を、本物の値に戻す
function restoreHeaderAfterPreview(delay = 900) {
  setTimeout(() => {
    displayStreakOverride = null;
    displayFreezeOverride = null;
    updateHeaderStats();
  }, delay);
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
      gemPill.classList.remove('bump');
      void gemPill.offsetWidth;
      gemPill.classList.add('bump');
    },
    () => {
      gemCountEl.textContent = endGems;
      setTimeout(() => gemPill.classList.remove('bump'), 200);
      if (onDone) setTimeout(onDone, 250);
    }
  );
}
