/* fx.js : Canvas パーティクル（紙吹雪・火の粉・氷の破片）と飛行 Gem */

/* ==============================
   Canvas パーティクル＆飛行Gem
   ============================== */
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');
let particles = [];
let flyingGems = [];
let fxAnimating = false;

function resizeFxCanvas() {
  const dpr = window.devicePixelRatio || 1;
  fxCanvas.width = window.innerWidth * dpr;
  fxCanvas.height = window.innerHeight * dpr;
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeFxCanvas);
resizeFxCanvas();

function drawGemPolygon(ctx, x, y, size, rot, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  const s = size;

  // 外形
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.85, -s * 0.25);
  ctx.lineTo(s * 0.52, s * 0.9);
  ctx.lineTo(-s * 0.52, s * 0.9);
  ctx.lineTo(-s * 0.85, -s * 0.25);
  ctx.closePath();
  ctx.fillStyle = '#1CB0F6';
  ctx.fill();

  // 上面ハイライト
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.85, -s * 0.25);
  ctx.lineTo(0, -s * 0.08);
  ctx.lineTo(-s * 0.85, -s * 0.25);
  ctx.closePath();
  ctx.fillStyle = '#8BE4FF';
  ctx.fill();

  // 右下シャドウ面
  ctx.beginPath();
  ctx.moveTo(s * 0.85, -s * 0.25);
  ctx.lineTo(s * 0.52, s * 0.9);
  ctx.lineTo(0, -s * 0.08);
  ctx.closePath();
  ctx.fillStyle = '#0F7BB0';
  ctx.fill();

  ctx.restore();
}

function drawStar(ctx, x, y, size, rot, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size);
    ctx.lineTo(Math.cos(angle + Math.PI / 4) * size * 0.35, Math.sin(angle + Math.PI / 4) * size * 0.35);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* 粒子は実時間（秒）で動かす。単位：速度 px/s、加速度 px/s²。
   - 紙吹雪：空気抵抗が大きく、ひらひら裏返る（scaleY = cos）。左右にノイズでゆれる
   - 星：軽くて、きらっと瞬いてから消える
   - Gem：重くて抵抗が小さい（放物線がはっきり出る）
   - 火の粉：浮力で上がり、ゆらぎながら小さくなる
   どれも寿命の最後の3割で消える（最初から一様に薄くならない） */
const FX_RAND = (a, b) => a + Math.random() * (b - a);
const fxNoise = (typeof Motion !== 'undefined') ? Motion.makeNoise(7.3) : (t) => Math.sin(t);

function fxFade(p) {
  const left = 1 - p.age / p.lifeTime;
  return left > 0.3 ? 1 : Math.max(0, left / 0.3);
}

function spawnBurst(originX, originY, count = 26, includeGems = true) {
  if (prefersReducedMotion()) count = Math.min(count, 8);
  const colors = ['#FFC800', '#58CC02', '#1CB0F6', '#FF4B4B', '#CE82FF'];
  for (let i = 0; i < count; i++) {
    // 真上寄りに多く飛ぶよう、角度に偏りをつける
    const spread = (Math.random() + Math.random() - 1) * Math.PI * 0.75;
    const angle = -Math.PI / 2 + spread;
    const isGem = includeGems && i < 10;
    const kind = isGem ? 'gem' : (Math.random() > 0.45 ? 'confetti' : 'star');
    const speed = (isGem ? FX_RAND(300, 620) : FX_RAND(260, 720)) * (0.75 + Math.random() * 0.25);
    const base = {
      kind,
      x: originX + FX_RAND(-6, 6),
      y: originY + FX_RAND(-6, 6),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (isGem ? 120 : 0),
      rot: Math.random() * Math.PI * 2,
      vRot: FX_RAND(-6, 6),
      color: colors[(i + Math.floor(Math.random() * 2)) % colors.length],
      age: 0,
      seed: Math.random() * 100
    };
    if (kind === 'gem') Object.assign(base, { gravity: 1300, drag: 0.6, size: FX_RAND(7, 12), lifeTime: FX_RAND(1.0, 1.4) });
    else if (kind === 'star') Object.assign(base, { gravity: 380, drag: 2.2, size: FX_RAND(4, 10), lifeTime: FX_RAND(0.7, 1.2) });
    else Object.assign(base, { gravity: 900, drag: FX_RAND(2.2, 3.6), size: FX_RAND(6, 11), lifeTime: FX_RAND(1.2, 1.9), flip: FX_RAND(6, 14), sway: FX_RAND(40, 110) });
    particles.push(base);
  }
  startFxLoop();
}

// ストリークの火の粉（浮力で上がり、ゆらぎながら小さくなる）
function spawnEmbers(originX, originY, count = 22, palette = null) {
  if (prefersReducedMotion()) count = Math.min(count, 6);
  const colors = palette || ['#FF9600', '#FFC800', '#FF4B4B', '#FFF4B8'];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() + Math.random() - 1) * Math.PI * 0.55;
    const speed = FX_RAND(120, 380);
    particles.push({
      kind: 'ember', x: originX + FX_RAND(-18, 18), y: originY + FX_RAND(-6, 6),
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      gravity: -FX_RAND(80, 200), drag: FX_RAND(1.6, 2.8), sway: FX_RAND(60, 140),
      size: FX_RAND(2.5, 6.5), rot: 0, vRot: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      age: 0, lifeTime: FX_RAND(0.6, 1.2), seed: Math.random() * 100
    });
  }
  startFxLoop();
}

// 氷の破片（盾が割れるとき）／ sparkleOnly=true でキラキラだけ
function spawnIceShards(originX, originY, count = 26, sparkleOnly = false) {
  if (prefersReducedMotion()) count = Math.min(count, 8);
  const colors = ['#FFFFFF', '#B8F0FF', '#7CE0FF', '#1CB0F6'];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = sparkleOnly ? FX_RAND(90, 280) : FX_RAND(220, 640);
    const size = FX_RAND(4, 13);
    particles.push({
      kind: sparkleOnly ? 'star' : 'shard', x: originX + FX_RAND(-10, 10), y: originY + FX_RAND(-10, 10),
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 120,
      // 大きい破片ほど重く、抵抗が小さい
      gravity: sparkleOnly ? 160 : 1500, drag: sparkleOnly ? 2.4 : 2.8 - size * 0.12,
      size, rot: Math.random() * Math.PI * 2, vRot: FX_RAND(-10, 10) * (10 / (size + 4)),
      color: colors[Math.floor(Math.random() * colors.length)],
      age: 0, lifeTime: FX_RAND(0.8, 1.3), seed: Math.random() * 100
    });
  }
  startFxLoop();
}

/* 飛行Gem：最初は外向きに散らばって飛び出し、だんだん強くなる引力でヘッダーへ吸い込まれる。
   決まった曲線をなぞらないので、1個ずつ違う軌道になる。 */
function spawnFlyingGems(startX, startY, targetX, targetY, count, onEachHit, onAllDone) {
  let completed = 0;
  const reduce = prefersReducedMotion();
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + FX_RAND(-1.3, 1.3);
    const sp = FX_RAND(260, 520);
    flyingGems.push({
      x: startX + FX_RAND(-14, 14),
      y: startY + FX_RAND(-10, 10),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      tx: targetX,
      ty: targetY,
      delay: reduce ? 0 : i * FX_RAND(0.06, 0.1),
      age: 0,
      size: FX_RAND(10, 12),
      rot: FX_RAND(-0.5, 0.5),
      vRot: FX_RAND(-8, 8),
      onHit: () => {
        onEachHit(i);
        completed++;
        if (completed === count && onAllDone) onAllDone();
      }
    });
  }
  startFxLoop();
}

let fxLastTime = 0;
function startFxLoop() {
  if (fxAnimating) return;
  fxAnimating = true;
  fxLastTime = performance.now();
  requestAnimationFrame(fxLoop);
}

function fxLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - fxLastTime) / 1000));
  fxLastTime = now;
  fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  // 通常パーティクル更新
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.lifeTime) {
      particles.splice(i, 1);
      continue;
    }
    const k = Math.exp(-p.drag * dt); // 空気抵抗（速度に比例）
    p.vx *= k;
    p.vy = p.vy * k + p.gravity * dt;
    let sway = 0;
    if (p.sway) sway = fxNoise(p.seed + p.age * 2.2) * p.sway;
    p.x += (p.vx + sway) * dt;
    p.y += p.vy * dt;
    p.rot += p.vRot * dt;
    const alpha = fxFade(p);

    if (p.kind === 'gem') {
      drawGemPolygon(fxCtx, p.x, p.y, p.size, p.rot, alpha);
    } else if (p.kind === 'star') {
      // 出てすぐ一度きらっと大きくなる
      const tw = 1 + 0.35 * Math.max(0, 1 - Math.abs(p.age - 0.12) / 0.12);
      drawStar(fxCtx, p.x, p.y, p.size * tw, p.rot, p.color, alpha);
    } else if (p.kind === 'ember') {
      const life = 1 - p.age / p.lifeTime;
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, Math.max(0.5, p.size * (0.3 + life * 0.7)), 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    } else if (p.kind === 'shard') {
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = p.color;
      fxCtx.strokeStyle = '#1899D6';
      fxCtx.lineWidth = 1;
      fxCtx.beginPath();
      fxCtx.moveTo(0, -p.size);
      fxCtx.lineTo(p.size * 0.6, p.size * 0.5);
      fxCtx.lineTo(-p.size * 0.5, p.size * 0.3);
      fxCtx.closePath();
      fxCtx.fill();
      fxCtx.stroke();
      fxCtx.restore();
    } else {
      // 紙吹雪：裏返りながら落ちる（縦の幅が cos で変わる）
      const flip = Math.cos(p.seed + p.age * p.flip);
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.scale(1, Math.abs(flip) < 0.08 ? 0.08 : flip);
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      fxCtx.restore();
    }
  }

  // 飛行Gem（引力と減衰で、ヘッダーへ吸い込まれる）
  for (let i = flyingGems.length - 1; i >= 0; i--) {
    const g = flyingGems[i];
    if (g.delay > 0) { g.delay -= dt; continue; }
    g.age += dt;
    const dx = g.tx - g.x, dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    // 時間がたつほど引力を強くし、減衰も強めて行き過ぎを防ぐ
    const pull = 20 + 650 * Math.min(1, g.age / 0.7) ** 2;
    const damp = 2 + 34 * Math.min(1, g.age / 0.7);
    g.vx += (dx * pull - g.vx * damp) * dt;
    g.vy += (dy * pull - g.vy * damp) * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rot += g.vRot * dt;

    if (dist < 14 || g.age > 1.6 || prefersReducedMotion()) {
      g.onHit();
      flyingGems.splice(i, 1);
      continue;
    }
    // 近づくほど少し小さく（ヘッダーのアイコンの大きさに合わせる）
    const shrink = Math.min(1, dist / 160);
    drawGemPolygon(fxCtx, g.x, g.y, g.size * (0.75 + 0.25 * shrink), g.rot, 1);
  }

  if (particles.length > 0 || flyingGems.length > 0) {
    requestAnimationFrame(fxLoop);
  } else {
    fxAnimating = false;
  }
}
