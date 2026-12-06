/* preview.js : 演出プレビュー（設定画面から各演出を呼び出して確認する。Gem・ストリーク・フリーズ数などの実データは変えない） */

const PREVIEW_ITEMS = [
  { key: 'flow',        label: 'Daily完了の流れ（通し）', color: 'green' },
  { key: 'chestGold',   label: '宝箱：Gold',              color: 'orange' },
  { key: 'chestRuby',   label: '宝箱：Ruby',              color: 'orange' },
  { key: 'chestSapph',  label: '宝箱：Sapphire',          color: 'orange' },
  { key: 'streak',      label: 'ストリーク画面',          color: 'orange' },
  { key: 'streakFirst', label: 'ストリーク（初日 0→1）',  color: 'orange' },
  { key: 'milestone',   label: '節目画面（7日）',         color: 'orange' },
  { key: 'milestone100',label: '節目画面（100日）',       color: 'orange' },
  { key: 'freezeUsed',  label: 'フリーズ消費（1日分）',   color: 'blue' },
  { key: 'freezeUsed2', label: 'フリーズ消費（2日分）',   color: 'blue' },
  { key: 'freezeBought',label: 'フリーズ購入',            color: 'blue' },
  { key: 'mascot',      label: 'マスコットの表情一覧',    color: 'gray' }
];

function renderPreviewPanel() {
  const el = document.getElementById('preview-buttons');
  if (!el) return;
  el.innerHTML = PREVIEW_ITEMS.map(it =>
    `<button type="button" class="duo-btn small-btn ${it.color}" onclick="runPreview('${it.key}')">${it.label}</button>`
  ).join('');
}

// 実データに近い数字で見せる（ストリークが0なら12日として見せる）
function previewBaseStreak() {
  return state.streak > 0 ? state.streak : 12;
}

function buildPreviewSteps(key) {
  const today = getTodayStr();
  const base = previewBaseStreak();
  const P = { preview: true };
  switch (key) {
    case 'flow': {
      const to = base + 1;
      return [
        { ...P, type: 'reward', title: 'Daily コンプリート！', desc: '今日のDailyタスクを全部やり切りました！', gemAmount: 50, chestVariant: 'gold' },
        { ...P, type: 'streak', from: base, to, forceDone: [today] },
        { ...P, type: 'milestone', days: 7, gems: 30 }
      ];
    }
    case 'chestGold':  return [{ ...P, type: 'reward', title: 'Daily コンプリート！', desc: '（プレビュー）Gold宝箱', gemAmount: 50, chestVariant: 'gold' }];
    case 'chestRuby':  return [{ ...P, type: 'reward', title: 'コンテスト参戦！', desc: '（プレビュー）Ruby宝箱', gemAmount: 40, chestVariant: 'ruby' }];
    case 'chestSapph': return [{ ...P, type: 'reward', title: '進捗を記録！', desc: '（プレビュー）Sapphire宝箱', gemAmount: 15, chestVariant: 'sapphire' }];
    case 'streak':      return [{ ...P, type: 'streak', from: base, to: base + 1, forceDone: [today] }];
    case 'streakFirst': return [{ ...P, type: 'streak', from: 0, to: 1, forceDone: [today] }];
    case 'milestone':    return [{ ...P, type: 'milestone', days: 7, gems: getMilestoneBonus(7) }];
    case 'milestone100': return [{ ...P, type: 'milestone', days: 100, gems: getMilestoneBonus(100) }];
    case 'freezeUsed': {
      const y = getTodayStr(-1);
      const done = [2, 3, 4, 5, 6].map(i => getTodayStr(-i));
      return [{ ...P, type: 'freezeUsed', used: 1, before: 2, after: 1, dates: [y], streak: base, forceDone: done }];
    }
    case 'freezeUsed2': {
      const dates = [getTodayStr(-2), getTodayStr(-1)];
      const done = [3, 4, 5, 6].map(i => getTodayStr(-i));
      return [{ ...P, type: 'freezeUsed', used: 2, before: 3, after: 1, dates, streak: base, forceDone: done }];
    }
    case 'freezeBought': {
      const before = state.streakFreezes;
      return [{ ...P, type: 'freezeBought', before, after: before + 1 }];
    }
    case 'mascot': return [{ ...P, type: 'mascotGallery' }];
  }
  return [];
}

function runPreview(key) {
  if (currentCelebration) return; // 再生中は受け付けない
  const steps = buildPreviewSteps(key);
  if (steps.length === 0) return;
  closeSettingsModal();
  // 設定モーダルを閉じたときの「戻る」処理が終わってから再生する
  setTimeout(() => {
    steps.forEach(step => {
      if (step.type === 'streak') displayStreakOverride = step.from;
      queueCelebration(step);
    });
  }, 400);
}

function setPreviewBadge(on) {
  const el = document.getElementById('preview-badge');
  if (el) el.classList.toggle('hidden', !on);
}

// マスコットの表情一覧（全画面）
function buildMascotGalleryHtml() {
  const moods = [['happy', 'ふつう'], ['cheer', 'お祝い'], ['relieved', '安心'], ['wow', 'びっくり']];
  return `
    <h2 class="cel-title">ホムラの表情</h2>
    <div class="mascot-gallery">
      ${moods.map(([m, l]) => `
        <div class="mascot-gallery-item">
          <div class="cel-mascot">${getMascotSvg(m)}</div>
          <div class="mascot-gallery-label">${l}<small>${m}</small></div>
        </div>`).join('')}
    </div>
    <p class="cel-msg">js/icons.js の getMascotSvg() で描いています。</p>`;
}
