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

function spawnBurst(originX, originY, count = 26, includeGems = true) {
  const colors = ['#FFC800', '#58CC02', '#1CB0F6', '#FF4B4B', '#CE82FF'];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const speed = 4 + Math.random() * 9;
    const isGem = includeGems && i < 10;
    particles.push({
      kind: isGem ? 'gem' : (Math.random() > 0.4 ? 'star' : 'confetti'),
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (includeGems ? 2 : 0),
      gravity: 0.28,
      size: isGem ? (7 + Math.random() * 5) : (5 + Math.random() * 6),
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      color: colors[i % colors.length],
      life: 1.0,
      decay: 0.015 + Math.random() * 0.012
    });
  }
  startFxLoop();
}

// ストリークの火の粉（上向きにふわっと舞う）
function spawnEmbers(originX, originY, count = 22) {
  const colors = ['#FF9600', '#FFC800', '#FF4B4B', '#FFF4B8'];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = 2.5 + Math.random() * 6;
    particles.push({
      kind: 'ember', x: originX + (Math.random() - 0.5) * 30, y: originY,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      gravity: -0.04, size: 3 + Math.random() * 4, rot: 0, vRot: 0,
      color: colors[i % colors.length], life: 1.0, decay: 0.018 + Math.random() * 0.015
    });
  }
  startFxLoop();
}

// 氷の破片（盾が割れるとき）／ sparkleOnly=true でキラキラだけ
function spawnIceShards(originX, originY, count = 26, sparkleOnly = false) {
  const colors = ['#FFFFFF', '#B8F0FF', '#7CE0FF', '#1CB0F6'];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (sparkleOnly ? 2 : 4) + Math.random() * (sparkleOnly ? 4 : 8);
    particles.push({
      kind: sparkleOnly ? 'star' : 'shard', x: originX, y: originY,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
      gravity: sparkleOnly ? 0.05 : 0.32, size: 5 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2, vRot: (Math.random() - 0.5) * 0.4,
      color: colors[i % colors.length], life: 1.0, decay: 0.014 + Math.random() * 0.01
    });
  }
  startFxLoop();
}

function spawnFlyingGems(startX, startY, targetX, targetY, count, onEachHit, onAllDone) {
  let completed = 0;
  for (let i = 0; i < count; i++) {
    const ctrlX = startX + (Math.random() - 0.5) * 180;
    const ctrlY = Math.min(startY, targetY) - 60 + Math.random() * 120;
    flyingGems.push({
      sx: startX + (Math.random() - 0.5) * 30,
      sy: startY + (Math.random() - 0.5) * 20,
      cx: ctrlX,
      cy: ctrlY,
      tx: targetX,
      ty: targetY,
      t: -i * 0.14,
      speed: 0.042,
      size: 11,
      rot: 0,
      index: i,
      onHit: () => {
        onEachHit(i);
        completed++;
        if (completed === count && onAllDone) onAllDone();
      }
    });
  }
  startFxLoop();
}

function startFxLoop() {
  if (fxAnimating) return;
  fxAnimating = true;
  requestAnimationFrame(fxLoop);
}

function fxLoop() {
  fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  // 通常パーティクル更新
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.vx *= 0.985;
    p.rot += p.vRot;
    p.life -= p.decay;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'gem') {
      drawGemPolygon(fxCtx, p.x, p.y, p.size, p.rot, p.life);
    } else if (p.kind === 'star') {
      drawStar(fxCtx, p.x, p.y, p.size, p.rot, p.color, p.life);
    } else if (p.kind === 'ember') {
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size * (0.4 + p.life * 0.6), 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    } else if (p.kind === 'shard') {
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, p.life);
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
      fxCtx.save();
      fxCtx.globalAlpha = p.life;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      fxCtx.restore();
    }
  }

  // 飛行Gem（2次ベジェ曲線でヘッダーへ飛ぶ）
  for (let i = flyingGems.length - 1; i >= 0; i--) {
    const g = flyingGems[i];
    g.t += g.speed;
    if (g.t < 0) continue;

    if (g.t >= 1) {
      g.onHit();
      flyingGems.splice(i, 1);
      continue;
    }

    const e = g.t * g.t;
    const inv = 1 - e;
    const x = inv * inv * g.sx + 2 * inv * e * g.cx + e * e * g.tx;
    const y = inv * inv * g.sy + 2 * inv * e * g.cy + e * e * g.ty;
    g.rot += 0.22;
    drawGemPolygon(fxCtx, x, y, g.size * (1 - e * 0.25), g.rot, 1);
  }

  if (particles.length > 0 || flyingGems.length > 0) {
    requestAnimationFrame(fxLoop);
  } else {
    fxAnimating = false;
  }
}
