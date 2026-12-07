/* scenes.js : 演出ごとの動き（炎・マスコット・宝箱・盾・バッジ・数字ロールなど）
   すべて js/motion.js のばね・放物運動・ノイズで作る。CSS の @keyframes は使わない。

   取り入れているアニメーションの原則
   - 予備動作（anticipation）：跳ぶ前にしゃがむ、宝箱は開く直前に縮こまる
   - つぶしと伸ばし（squash & stretch）：縦に伸びたら横は細く（体積を保つ）
   - フォロースルー：本体が止まっても、腕・蓋・炎の先は少し遅れて揺れが残る
   - 不規則さ：待機中の揺れはノイズ、ジャンプや腕振りの間隔はランダム
*/

/* ---------- 共通の小さな動き ---------- */

// 画面に表示されているか（閉じた画面のタイマーを止めるため）
function isShown(el) {
  return !!el && el.isConnected && el.getClientRects().length > 0;
}

// 体積を保ったつぶし／伸ばし（sy を決めると sx が決まる）
function squashProps(sy) {
  return { scaleY: sy, scaleX: 1 / Math.sqrt(Math.max(0.2, sy)) };
}

// 文字やカードの入場：少しだけ下から、行き過ぎない
function enterSoft(el, delayMs = 0, dy = 10) {
  if (!el) return Promise.resolve();
  Motion.set(el, { y: dy, opacity: 0 });
  return Motion.wait(delayMs).then(() => Motion.to(el, { y: 0, opacity: 1 }, Motion.springs.gentle));
}

// 不透明度だけのフェード（本文など、動かしすぎないもの）
function fadeIn(el, delayMs = 0, durationMs = 260) {
  if (!el) return Promise.resolve();
  el.style.opacity = '0';
  return Motion.wait(delayMs).then(() => Motion.tween(durationMs / 1000, (p) => { el.style.opacity = p.toFixed(3); }, Motion.easeOutCubic, el));
}

// 上から落ちてきて着地（バッジ・トロフィー・盾）。着地の瞬間に onLand を呼ぶ
async function dropAndLand(el, { height = 90, tilt = -10, onLand } = {}) {
  Motion.origin(el, '50% 100%');
  Motion.set(el, { y: -height, rotate: tilt, opacity: 0, scaleX: 1, scaleY: 1 });
  Motion.to(el, { opacity: 1 }, Motion.springs.snappy);
  // 落下中は少し縦に伸びる
  Motion.to(el, squashProps(1.08), Motion.springs.snappy);
  const speed = await Motion.fall(el, { vy: 0, gravity: 2600 });
  if (onLand) onLand();
  // 着地の速さに応じてつぶれる
  const squash = Math.max(0.72, 1 - speed / 2400);
  Motion.set(el, squashProps(squash));
  Motion.to(el, { scaleX: 1, scaleY: 1 }, Motion.springs.pop);
  return Motion.to(el, { rotate: 0 }, Motion.springs.wobbly);
}

// 数字のロール（12 → 13 が下からせり上がる）
function rollNumber(rollEl) {
  if (!rollEl) return Promise.resolve();
  const inner = rollEl.querySelector('.num-roll-inner');
  const h = inner.firstElementChild.getBoundingClientRect().height || rollEl.getBoundingClientRect().height;
  return Motion.to(inner, { y: -h }, { stiffness: 320, damping: 22 });
}

// チェックマークを線で描く（呼んだ瞬間に線を隠し、delayMs 後に描きはじめる）
function drawCheck(svgEl, durationMs = 240, delayMs = 0) {
  if (!svgEl) return Promise.resolve();
  const path = svgEl.querySelector('path');
  if (!path || !path.getTotalLength) return Promise.resolve();
  const len = path.getTotalLength();
  path.style.strokeDasharray = len;
  path.style.strokeDashoffset = len;
  svgEl.style.opacity = '1';
  return Motion.wait(delayMs).then(() =>
    Motion.tween(durationMs / 1000, (p) => { path.style.strokeDashoffset = (len * (1 - p)).toFixed(2); }, Motion.easeOutCubic, svgEl));
}

// 丸いドットがポンと埋まり、少し遅れてチェックが描かれる（週カレンダー）
function popDot(dotEl) {
  if (!dotEl) return;
  Motion.origin(dotEl, '50% 50%', 'border-box');
  Motion.set(dotEl, { scale: 0.55 });
  Motion.to(dotEl, { scale: 1 }, { ...Motion.springs.pop, velocity: { scale: 4 } });
  const svg = dotEl.querySelector('svg');
  if (svg) drawCheck(svg, 240, 70);
}

// ヘッダーの数字などを「トン」と跳ねさせる（連続で呼んでも自然に積み重なる）
function bumpEl(el, strength = 5) {
  if (!el) return;
  Motion.origin(el, '50% 50%', 'border-box');
  Motion.kick(el, { scale: strength });
}

/* ---------- 炎（ストリーク画面） ---------- */

// 3層＋炎の舌をノイズで揺らす。芯は少し遅れて追いかける（重なり合う動き）
// energy（0〜1）：継続日数が長いほど大きく速く揺れる
function startFlameFlicker(flameEl, energy = 0.3) {
  const e = 0.6 + energy * 1.2;
  const layers = [
    { sel: '.fl-outer', amp: 0.035, skew: 2.2, speed: 1.1, lag: 0 },
    { sel: '.fl-mid', amp: 0.06, skew: 3.5, speed: 1.6, lag: 0.08 },
    { sel: '.fl-core', amp: 0.09, skew: 4.5, speed: 2.2, lag: 0.16 }
  ];
  const n = Motion.makeNoise();
  const n2 = Motion.makeNoise();
  layers.forEach((L) => {
    const el = flameEl.querySelector(L.sel);
    if (!el) return;
    Motion.origin(el, '50% 100%');
    Motion.idle(el, 'flicker', (t) => {
      const tt = t - L.lag;
      const stretch = n(tt * L.speed * (0.8 + energy * 0.6)) * L.amp * e;
      return { scaleY: stretch, scaleX: -stretch * 0.5, skewX: n2(tt * L.speed * 0.8) * L.skew * e };
    });
  });
  // 炎の舌：左右ばらばらに伸び縮みし、ときどき大きく跳ねる（勢いがあるほど大きい）
  flameEl.querySelectorAll('.fl-lick').forEach((lick, i) => {
    const nl = Motion.makeNoise();
    const dir = i === 0 ? -1 : 1;
    Motion.origin(lick, i === 0 ? '100% 100%' : '0% 100%');
    const size = 0.35 + energy * 0.75;
    Motion.idle(lick, 'lick', (t) => {
      const v = nl(t * (1.8 + energy * 1.5));
      const reach = Math.max(0, v) * 0.45 * e;
      return { scale: size - 1 + reach, rotate: dir * v * 10 * e, skewX: -dir * v * 6 };
    });
  });
}

// 点火後、炎から火の粉が昇り続ける（勢いがあるほど多い）。画面が閉じたら止まる
function startEmberStream(stage, energy, colors) {
  if (Motion.reduced()) return;
  const loop = () => {
    if (!isShown(stage)) return;
    const r = stage.getBoundingClientRect();
    spawnEmbers(r.left + r.width / 2 + Motion.rand(-r.width * 0.2, r.width * 0.2), r.top + r.height * 0.35, 1 + Math.round(energy * 2), colors);
    setTimeout(loop, Motion.rand(260, 520) * (1.25 - energy * 0.7));
  };
  setTimeout(loop, 200);
}

// 灰色の炎 → 予備動作でしぼむ → 下から伸び上がって点火
async function igniteFlame(stage, onIgnite, energy = 0.3, weak = false) {
  const off = stage.querySelector('.cel-flame-off');
  const on = stage.querySelector('.cel-flame-on');
  Motion.origin(off, '50% 92%', 'border-box');
  Motion.origin(on, '50% 92%', 'border-box');
  // 予備動作：いったん縮こまる（勢いのある日ほど深く）
  await Motion.to(off, squashProps(0.9 - energy * 0.1), { stiffness: 600, damping: 32 });
  if (onIgnite) onIgnite();
  Motion.to(off, { opacity: 0, ...squashProps(1.15) }, Motion.springs.snappy);
  // 点火：低く広い形から、勢いよく縦に伸びて、行き過ぎて戻る。弱火は控えめ
  Motion.set(on, { opacity: 1, scaleY: 0.2, scaleX: 1.5 });
  Motion.to(on, { scaleY: 1 }, { stiffness: 300, damping: weak ? 22 : 13 - energy * 3, velocity: { scaleY: weak ? 4 : 9 + energy * 6 } });
  Motion.to(on, { scaleX: 1 }, { stiffness: 380, damping: 20 });
  startFlameFlicker(on, weak ? 0 : energy);
}

// 色が変わる日：今の色の炎が力をためて縮み → 震えて → 新しい色の炎が内側から噴き上がる
async function upgradeFlameColor(stage, onBurst, energy) {
  const on = stage.querySelector('.cel-flame-on');
  const up = stage.querySelector('.cel-flame-up');
  Motion.origin(up, '50% 92%', 'border-box');
  await Motion.to(on, squashProps(0.78), { stiffness: 500, damping: 30 });
  const n = Motion.makeNoise();
  const start = performance.now();
  const stop = Motion.idle(stage, 'charge', (t) => {
    const p = Math.min(1, (performance.now() - start) / 420);
    return { rotate: n(t * 26) * (1 + 5 * p), x: n(t * 21 + 5) * 3 * p };
  });
  await Motion.wait(420);
  stop();
  if (onBurst) onBurst();
  Motion.to(on, { opacity: 0, ...squashProps(1.3) }, Motion.springs.snappy);
  Motion.set(up, { opacity: 1, scaleY: 0.25, scaleX: 1.6 });
  Motion.to(up, { scaleY: 1 }, { stiffness: 260, damping: 10, velocity: { scaleY: 14 } });
  Motion.to(up, { scaleX: 1 }, { stiffness: 360, damping: 18 });
  startFlameFlicker(up, energy);
}

/* ---------- マスコット「ホムラ」 ---------- */

function mascotParts(wrap) {
  const svg = wrap.querySelector('svg');
  return {
    svg,
    armL: svg && svg.querySelector('.mascot-arm-l'),
    armR: svg && svg.querySelector('.mascot-arm-r'),
    tips: svg ? [...svg.querySelectorAll('.mascot-tip')] : []
  };
}

// 頭の炎はいつも揺らす（ノイズ、3本ばらばら）
function startMascotTips(parts) {
  parts.tips.forEach((tip, i) => {
    const n = Motion.makeNoise();
    Motion.origin(tip, '50% 100%');
    Motion.idle(tip, 'tip', (t) => ({
      rotate: n(t * (1.4 + i * 0.3)) * 7,
      scaleY: n(t * 2.1 + 50) * 0.08
    }));
  });
}

// 腕：ばねでランダムな角度へ。間隔もばらばら（毎回同じ振り方にならない）
function startArmWaves(parts, wrap) {
  const arms = [
    { el: parts.armL, origin: '26px 82px', dir: -1 },
    { el: parts.armR, origin: '93px 80px', dir: 1 }
  ].filter((a) => a.el);
  arms.forEach((a, i) => {
    Motion.origin(a.el, a.origin, 'view-box');
    const loop = () => {
      if (!isShown(wrap) || Motion.reduced()) return;
      Motion.to(a.el, { rotate: a.dir * Motion.rand(4, 22) }, Motion.springs.wobbly);
      a.timer = setTimeout(loop, Motion.rand(220, 520) + i * 40);
    };
    a.timer = setTimeout(loop, i * 120);
  });
}

// 小さく息をするような上下（ノイズでゆらぐので一定のリズムにならない）
function startBreathing(wrap) {
  const n = Motion.makeNoise();
  Motion.origin(wrap, '50% 100%', 'border-box');
  Motion.idle(wrap, 'breath', (t) => {
    const b = n(t * 0.9) * 0.018;
    return { scaleY: b, scaleX: -b * 0.5 };
  });
}

// しゃがむ → 跳ぶ（伸びる）→ 着地（つぶれる）→ 戻る。腕は遅れてついてくる
async function mascotHop(wrap, parts, power = 1) {
  if (!isShown(wrap)) return;
  Motion.origin(wrap, '50% 100%', 'border-box');
  await Motion.to(wrap, squashProps(1 - 0.12 * power), { stiffness: 700, damping: 34 });
  Motion.to(wrap, squashProps(1 + 0.1 * power), Motion.springs.snappy);
  [parts.armL, parts.armR].forEach((arm, i) => arm && Motion.kick(arm, { rotate: (i ? 1 : -1) * 220 * power }, Motion.springs.wobbly));
  let relaxed = false;
  const speed = await Motion.fall(wrap, {
    vy: -560 * Math.sqrt(power),
    gravity: 2400,
    onFrame: (v) => { if (!relaxed && v > -150) { relaxed = true; Motion.to(wrap, { scaleX: 1, scaleY: 1 }, Motion.springs.snappy); } }
  });
  Motion.set(wrap, squashProps(Math.max(0.78, 1 - speed / 2600)));
  Motion.to(wrap, { scaleX: 1, scaleY: 1 }, Motion.springs.pop);
}

// 節目画面：下から跳び出して登場 → 待機中はときどき小さく跳ねる
async function mascotCheerEntrance(wrap) {
  const parts = mascotParts(wrap);
  startMascotTips(parts);
  Motion.origin(wrap, '50% 100%', 'border-box');
  Motion.set(wrap, { y: 30, opacity: 0 });
  await Motion.to(wrap, { y: 0, opacity: 1 }, Motion.springs.gentle);
  await mascotHop(wrap, parts, 1.2);
  startArmWaves(parts, wrap);
  startBreathing(wrap);
  scheduleIdleHops(wrap, parts, 0.45);
}

// 小さいマスコット（パーフェクト・Freeze画面）：静かに出てきて、まれに跳ねる
async function mascotCalmEntrance(wrap, delayMs = 0) {
  const parts = mascotParts(wrap);
  startMascotTips(parts);
  await enterSoft(wrap, delayMs, 14);
  startBreathing(wrap);
  if (parts.armL) startArmWaves(parts, wrap);
  scheduleIdleHops(wrap, parts, 0.35);
}

function scheduleIdleHops(wrap, parts, power) {
  if (Motion.reduced()) return;
  setTimeout(async function hop() {
    if (!isShown(wrap)) return;
    await mascotHop(wrap, parts, power * Motion.rand(0.8, 1.2));
    setTimeout(hop, Motion.rand(2600, 5200));
  }, Motion.rand(1400, 2600));
}

/* ---------- 宝箱 ---------- */

// 開く前のガタガタ：だんだん強く、向きはノイズで不規則に。最後に一瞬縮こまる
function rattleChest(chestEl, durationMs = 620) {
  Motion.origin(chestEl, '50% 90%', 'border-box');
  const n = Motion.makeNoise();
  const start = performance.now();
  const stop = Motion.idle(chestEl, 'rattle', (t) => {
    const p = Math.min(1, (performance.now() - start) / durationMs);
    const amp = 1.5 + 8 * p * p;
    return { rotate: n(t * 22) * amp, x: n(t * 19 + 9) * amp * 0.4, scale: 0.04 * p };
  });
  return Motion.wait(durationMs * 0.8).then(async () => {
    stop();
    await Motion.to(chestEl, squashProps(0.86), { stiffness: 900, damping: 40 });
  });
}

// 蓋がばねで開いて揺れが残る。本体は縦に伸び上がる
function openChest(chestEl) {
  const lid = chestEl.querySelector('.chest-lid-group');
  const beam = chestEl.querySelector('.chest-beam');
  Motion.to(chestEl, { scaleX: 1, scaleY: 1 }, { stiffness: 380, damping: 14, velocity: { scaleY: 5 } });
  if (lid) {
    Motion.origin(lid, '24px 62px', 'view-box');
    Motion.to(lid, { y: -14, rotate: -26 }, { stiffness: 340, damping: 11, velocity: { rotate: -400 } });
  }
  if (beam) Motion.tween(0.35, (p) => beam.setAttribute('opacity', (0.75 * p).toFixed(3)), Motion.easeOutCubic, chestEl);
}

// タップでぽよんと弾む（連打すると速度が積み重なる）
function tapChestBounce(chestEl) {
  Motion.origin(chestEl, '50% 90%', 'border-box');
  Motion.kick(chestEl, { scaleY: -3.5, scaleX: 2.2 }, { stiffness: 420, damping: 14 });
  const lid = chestEl.querySelector('.chest-lid-group');
  if (lid) Motion.kick(lid, { rotate: -260 }, { stiffness: 340, damping: 11 });
}

// 宝箱から飛び出すGem → 待機中はふわふわ漂う（ノイズ）
async function launchHeroGem(gemEl) {
  Motion.origin(gemEl, '50% 50%', 'border-box');
  Motion.set(gemEl, { y: 40, scale: 0.25, rotate: -24, opacity: 0 });
  Motion.to(gemEl, { opacity: 1 }, Motion.springs.snappy);
  Motion.to(gemEl, { rotate: 0 }, Motion.springs.wobbly);
  await Motion.to(gemEl, { y: -8, scale: 1 }, { stiffness: 230, damping: 15, velocity: { y: -500 } });
  const n = Motion.makeNoise();
  Motion.idle(gemEl, 'float', (t) => ({ y: n(t * 0.6) * 5, rotate: n(t * 0.5 + 20) * 4 }));
}

// 背景の光：開いた瞬間に勢いよく回り、空気抵抗でゆっくりに落ち着く
function startSunburst(el, { kick = 0 } = {}) {
  if (!el) return;
  let angle = Math.random() * 30;
  let omega = 4 + kick; // deg/s
  Motion.origin(el, '50% 50%', 'border-box');
  Motion.idle(el, 'spin', (t, dt) => {
    omega += (4 - omega) * Math.min(1, dt * 1.6);
    angle += omega * dt;
    return { rotate: angle };
  });
}

/* ---------- 氷の盾 ---------- */

// 割れる前のふるえ：だんだん強く・速く
function shakeShield(stage, durationMs = 720) {
  Motion.origin(stage, '50% 60%', 'border-box');
  const n = Motion.makeNoise();
  const start = performance.now();
  const stop = Motion.idle(stage, 'shake', (t) => {
    const p = Math.min(1, (performance.now() - start) / durationMs);
    const amp = 1 + 7 * p;
    return { rotate: n(t * (12 + 16 * p)) * amp, scale: 0.08 * p };
  });
  return Motion.wait(durationMs).then(() => {
    stop();
    Motion.set(stage, { scale: 1.08 });
  });
}

// 左右に割れて、重力で落ちながら回って消える
function shatterShield(stage) {
  const crack = stage.querySelector('.shield-crack');
  if (crack) Motion.tween(0.25, (p) => { crack.style.opacity = (p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6).toFixed(3); }, (p) => p, stage);
  Motion.to(stage, { scale: 1 }, Motion.springs.snappy);
  const halves = [['.shield-half-l', -1], ['.shield-half-r', 1]];
  return Motion.wait(110).then(() => Promise.all(halves.map(([sel, dir]) => {
    const el = stage.querySelector(sel);
    if (!el) return null;
    Motion.origin(el, '50% 50%');
    return Motion.fling(el, {
      vx: dir * Motion.rand(140, 200),
      vy: Motion.rand(-260, -200),
      vr: dir * Motion.rand(60, 120),
      gravity: 1500,
      duration: 0.55,
      fadeFrom: 0.15
    });
  })));
}
