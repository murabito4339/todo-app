const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';
const FREEZE_COST = 50;
const MODAL_IDS = ['reward-modal', 'celebrate-modal', 'schedule-modal', 'editor-modal', 'settings-modal', 'log-modal'];

let state = {
  gems: 0,
  streak: 0,
  bestStreak: 0,
  streakFreezes: 0,
  lastStreakDate: '',
  dailyRewardDate: '',
  activityLog: {},
  activityBackfilled: false,
  homeTabSeen: false,
  dayResetHour: 4,
  soundEnabled: true,
  isCustomMd: false,
  omcDate: '',
  abcDate: '',
  activeFilter: '0',
  hideCompleted: false,
  collapsed: {},
  tasks: {}
};

let currentMdText = '';
let currentVisibleCatKeys = [];
let pendingRewardGems = 0;
let pendingRewardBaseGems = 0;
let countInterval = null;
let lastRenderedDate = '';
let pendingRemoteMdText = '';
let selectedContribDate = '';
let activeLogTaskId = '';

// セレブレーション（演出）キュー
let celebrationQueue = [];
let currentCelebration = null;
let celebrationTimers = [];
let displayStreakOverride = null;   // ストリーク画面を見せるまでヘッダーの数字を据え置く
let displayFreezeOverride = null;

// ストリークの節目とボーナスGem
const STREAK_MILESTONES = { 3: 10, 7: 30, 14: 40, 30: 100, 50: 120, 100: 300, 150: 300, 200: 400, 365: 1000 };
function getMilestoneBonus(days) {
  if (STREAK_MILESTONES[days]) return STREAK_MILESTONES[days];
  if (days > 365 && days % 100 === 0) return 500;
  return 0;
}

// 教科アイコン名マッピング（自作SVG）
const CATEGORY_ICON_MAP = {
  '数学': 'math',
  '数学オリンピック': 'mathOly',
  '情報オリンピック': 'infoOly',
  '英語': 'english',
  '物理': 'physics',
  '化学': 'chemistry',
  '古文漢文': 'classics',
  'BL4S': 'bl4s',
  '数学研究': 'research'
};

function getTodayStr(offsetDays = 0) {
  const d = new Date();
  const resetHour = Number.isFinite(Number(state.dayResetHour)) ? Number(state.dayResetHour) : 4;
  d.setHours(d.getHours() - resetHour);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDateStr(dateStr, offsetDays) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextSaturdayStr(baseDateStr) {
  const d = new Date(baseDateStr + 'T00:00:00');
  const diffToSat = (6 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diffToSat);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDays(dateStr1, dateStr2) {
  if (!dateStr1 || !dateStr2) return 999;
  const d1 = new Date(dateStr1 + 'T00:00:00');
  const d2 = new Date(dateStr2 + 'T00:00:00');
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function recordActivity(dateStr, countDelta = 1, notesDelta = 0, markDaily = false) {
  if (!dateStr) return;
  if (!state.activityLog || typeof state.activityLog !== 'object') state.activityLog = {};
  const prev = state.activityLog[dateStr] || { count: 0, dailyDone: false, notes: 0 };
  state.activityLog[dateStr] = {
    count: Math.max(0, (prev.count || 0) + countDelta),
    dailyDone: !!(prev.dailyDone || markDaily),
    notes: Math.max(0, (prev.notes || 0) + notesDelta),
    ...(prev.frozen ? { frozen: true } : {})
  };
}

function backfillActivityLog() {
  if (!state.activityLog || typeof state.activityLog !== 'object') state.activityLog = {};
  if (state.activityBackfilled) return false;
  Object.values(state.tasks || {}).forEach((rec) => {
    if (!rec) return;
    if (Array.isArray(rec.logs) && rec.logs.length > 0) {
      rec.logs.forEach((l) => {
        if (l && l.date) recordActivity(l.date, 1, l.note ? 1 : 0, false);
      });
    } else if (rec.lastDoneDate) {
      recordActivity(rec.lastDoneDate, 1, 0, false);
    }
  });
  if (state.dailyRewardDate) {
    recordActivity(state.dailyRewardDate, 0, 0, true);
    if ((state.activityLog[state.dailyRewardDate]?.count || 0) === 0) {
      recordActivity(state.dailyRewardDate, 1, 0, true);
    }
  }
  if (state.streak > 0 && state.lastStreakDate) {
    const span = Math.min(state.streak, 140);
    for (let i = 0; i < span; i++) {
      const dStr = shiftDateStr(state.lastStreakDate, -i);
      const prevCount = state.activityLog[dStr]?.count || 0;
      recordActivity(dStr, prevCount === 0 ? 1 : 0, 0, true);
    }
  }
  state.bestStreak = Math.max(state.bestStreak || 0, state.streak || 0);
  state.activityBackfilled = true;
  return true;
}

/* ==============================
   Web Audio API サウンドエンジン
   ============================== */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playSound(type, pitchShift = 0) {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    if (type === 'check') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.08);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + 0.18);
    }
    else if (type === 'shake') {
      // 宝箱がガタガタ揺れる音
      [0.08, 0.24, 0.42].forEach((offset, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140 + i * 35, now + offset);
        osc.frequency.exponentialRampToValueAtTime(70, now + offset + 0.07);
        gain.gain.setValueAtTime(0.22, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.01, now + offset + 0.08);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + offset); osc.stop(now + offset + 0.09);
      });
    }
    else if (type === 'open') {
      // 宝箱開封ファンファーレ
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        gain.gain.setValueAtTime(0.2, now + i * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.008, now + i * 0.065 + 0.38);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + i * 0.065); osc.stop(now + i * 0.065 + 0.4);
      });
    }
    else if (type === 'tick') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920 + pitchShift * 18, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.005, now + 0.04);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + 0.045);
    }
    else if (type === 'gemHit') {
      const freqs = [880, 987.77, 1174.66, 1318.51, 1567.98];
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[pitchShift % freqs.length], now);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.008, now + 0.16);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + 0.17);
    }
    else if (type === 'ignite') {
      // ボッと点火：ノイズの立ち上がり＋上昇音
      const len = 0.35;
      const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * len), audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filt = audioCtx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(400, now);
      filt.frequency.exponentialRampToValueAtTime(2400, now + len);
      const ng = audioCtx.createGain();
      ng.gain.setValueAtTime(0.25, now);
      ng.gain.exponentialRampToValueAtTime(0.01, now + len);
      src.connect(filt); filt.connect(ng); ng.connect(audioCtx.destination);
      src.start(now);
      playTones([[587.33, 0.12], [880, 0.19], [1174.66, 0.26]], 'triangle', 0.16, 0.3);
    }
    else if (type === 'roll') {
      playTones([[700, 0], [820, 0.05], [940, 0.1], [1060, 0.15]], 'square', 0.04, 0.04);
    }
    else if (type === 'crack') {
      // パリン：高域ノイズ＋高い倍音
      const len = 0.25;
      const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * len), audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filt = audioCtx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.setValueAtTime(2500, now);
      const ng = audioCtx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      src.connect(filt); filt.connect(ng); ng.connect(audioCtx.destination);
      src.start(now);
      playTones([[2093, 0], [2637, 0.03], [3136, 0.06]], 'sine', 0.08, 0.25);
    }
    else if (type === 'chime') {
      playTones([[1046.5, 0], [1318.5, 0.06], [1568, 0.12], [2093, 0.18]], 'sine', 0.1, 0.5);
    }
    else if (type === 'fanfare') {
      playTones([[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.36], [783.99, 0.52]], 'triangle', 0.18, 0.18);
      playTones([[1046.5, 0.62]], 'triangle', 0.2, 0.6);
    }
  } catch (e) {}
}

// [周波数, 開始オフセット秒] の列を鳴らす小さなヘルパー
function playTones(seq, wave, vol, dur) {
  const now = audioCtx.currentTime;
  seq.forEach(([f, o]) => {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f, now + o);
    g.gain.setValueAtTime(vol, now + o);
    g.gain.exponentialRampToValueAtTime(0.004, now + o + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now + o); osc.stop(now + o + dur + 0.02);
  });
}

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

/* ==============================
   状態管理＆アプリ初期化
   ============================== */
function loadState() {
  const saved = localStorage.getItem(STATE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        state = { ...state, ...parsed };
      }
    } catch (e) {
      console.warn('Failed to parse saved state:', e);
    }
  }
  if (state.activeFilter === 'event') state.activeFilter = '4';
  if (!Number.isFinite(Number(state.dayResetHour))) state.dayResetHour = 4;
  if (!Number.isFinite(Number(state.streakFreezes))) state.streakFreezes = 0;
  if (!Number.isFinite(Number(state.bestStreak))) state.bestStreak = 0;
  state.bestStreak = Math.max(state.bestStreak, state.streak || 0);
  let dirty = backfillActivityLog();
  if (!state.homeTabSeen) {
    state.activeFilter = 'home';
    state.homeTabSeen = true;
    dirty = true;
  }
  const today = getTodayStr();
  const yesterday = getTodayStr(-1);
  const missedGap = diffDays(state.lastStreakDate, today);
  if (state.lastStreakDate && missedGap > 1) {
    const neededFreezes = missedGap - 1;
    if (state.streak > 0 && state.streakFreezes >= neededFreezes) {
      const before = state.streakFreezes;
      state.streakFreezes -= neededFreezes;
      const frozenDates = [];
      for (let i = 1; i <= neededFreezes; i++) {
        const d = shiftDateStr(state.lastStreakDate, i);
        frozenDates.push(d);
        if (!state.activityLog[d]) state.activityLog[d] = { count: 0, dailyDone: false, notes: 0 };
        state.activityLog[d].frozen = true;
      }
      state.pendingFreezeNotice = { used: neededFreezes, before, after: state.streakFreezes, dates: frozenDates, streak: state.streak };
      state.lastStreakDate = yesterday;
    } else {
      state.streak = 0;
    }
    dirty = true;
  }
  if (dirty) saveState();
}

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function initStaticIcons() {
  document.getElementById('gem-icon').innerHTML = getIcon('gem', 'md');
  document.getElementById('freeze-icon').innerHTML = getIcon('shield', 'sm');
  document.getElementById('settings-btn').innerHTML = getIcon('settings', 'sm');
  document.getElementById('schedule-btn-icon').innerHTML = getIcon('calendar', 'sm');
  document.getElementById('editor-btn-icon').innerHTML = getIcon('edit', 'sm');
  document.getElementById('reward-gem-hero').innerHTML = getIcon('gem', 'xl');
  document.getElementById('reward-counter-icon').innerHTML = getIcon('gem');
  document.getElementById('modal-cal-icon').innerHTML = getIcon('calendar', 'md');
  document.getElementById('modal-edit-icon').innerHTML = getIcon('edit', 'md');
  document.getElementById('modal-settings-icon').innerHTML = getIcon('settings', 'md');
  document.getElementById('shop-freeze-icon').innerHTML = getIcon('shield', 'md');
  document.getElementById('shop-gem-icon').innerHTML = getIcon('gem', 'sm');
  document.getElementById('export-backup-btn').innerHTML = `${getIcon('download', 'sm')}<span>JSONエクスポート</span>`;
  document.getElementById('import-backup-btn').innerHTML = `${getIcon('upload', 'sm')}<span>JSONインポート</span>`;
  document.getElementById('collapse-all-btn').innerHTML = `${getIcon('folder', 'sm')} <span>すべて開閉</span>`;
}

async function initApp() {
  loadState();
  initStaticIcons();
  updateHeaderStats();
  lastRenderedDate = getTodayStr();
  selectedContribDate = lastRenderedDate;

  const cachedMd = localStorage.getItem(MD_CACHE_KEY);
  if (cachedMd) {
    currentMdText = cachedMd;
    render();
    checkExternalMdUpdate(true);
  } else {
    await fetchExternalMd();
  }
  checkPendingNotices();
}

async function fetchExternalMd() {
  try {
    const res = await fetch('./goals.md', { cache: 'no-store' });
    if (!res.ok) throw new Error('goals.md not found');
    currentMdText = await res.text();
    pendingRemoteMdText = '';
    localStorage.setItem(MD_CACHE_KEY, currentMdText);
    render();
  } catch (err) {
    document.getElementById('task-sections').innerHTML =
      `<p style="color:#FF4B4B;font-weight:bold;">goals.mdの読み込みに失敗しました。Live ServerまたはGitHub Pagesから開いてください。</p>`;
  }
}

async function checkExternalMdUpdate(autoApplyIfNotCustom = true) {
  try {
    const res = await fetch('./goals.md', { cache: 'no-store' });
    if (!res.ok) return;
    const remoteText = await res.text();
    if (remoteText === currentMdText) {
      pendingRemoteMdText = '';
      renderMdUpdateBanner();
      return;
    }
    if (autoApplyIfNotCustom && !state.isCustomMd) {
      currentMdText = remoteText;
      pendingRemoteMdText = '';
      localStorage.setItem(MD_CACHE_KEY, currentMdText);
      render();
    } else {
      pendingRemoteMdText = remoteText;
      renderMdUpdateBanner();
    }
  } catch (e) {}
}

function applyPendingRemoteMd() {
  if (!pendingRemoteMdText) return;
  currentMdText = pendingRemoteMdText;
  pendingRemoteMdText = '';
  state.isCustomMd = false;
  localStorage.setItem(MD_CACHE_KEY, currentMdText);
  saveState();
  render();
}

function dismissPendingRemoteMd() {
  pendingRemoteMdText = '';
  renderMdUpdateBanner();
}

function parseGoalsMd(mdText) {
  const lines = mdText.split('\n');
  let bannerText = '目標に向かって進もう！';
  let currentCategory = 'その他';
  let lastParentPriority = 0;
  let lastParentBody = '';
  const parsedTasks = [];

  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      bannerText = trimmed.replace(/\*\*/g, '');
      return;
    }
    if (trimmed.startsWith('## ')) {
      currentCategory = trimmed.slice(3).trim();
      return;
    }

    const taskMatch = rawLine.match(/^(\s*)-\s\[( |x|X)\]\s(.*)$/);
    if (taskMatch) {
      const isSubtask = taskMatch[1].length >= 2;
      const mdChecked = taskMatch[2].toLowerCase() === 'x';
      let body = taskMatch[3].trim();
      let priority = isSubtask ? lastParentPriority : 0;

      const tagMatch = body.match(/^(.*?)\s*\[p([0-4])\]$/i);
      if (tagMatch) {
        priority = parseInt(tagMatch[2], 10);
        body = tagMatch[1].trim();
      } else {
        const pMatch = body.match(/^(.*?)([。．\)\）\s])([0-4])$/);
        if (pMatch) {
          priority = parseInt(pMatch[3], 10);
          const sep = pMatch[2].trim();
          body = (pMatch[1] + sep).trim();
        }
      }

      if (!isSubtask) {
        lastParentPriority = priority;
        lastParentBody = body;
      }

      const legacyId = `${currentCategory}::${body}`;
      const id = (isSubtask && lastParentBody)
        ? `${currentCategory}::${lastParentBody}::${body}`
        : legacyId;
      if (id !== legacyId && !state.tasks[id] && state.tasks[legacyId]) {
        state.tasks[id] = { ...state.tasks[legacyId] };
      }

      parsedTasks.push({
        id,
        category: currentCategory,
        text: body,
        priority,
        isSubtask,
        mdChecked
      });
    }
  });

  return { bannerText, tasks: parsedTasks };
}

function isEventToday(task) {
  if (task.priority !== 4) return false;
  const todayStr = getTodayStr();
  const dayOfWeek = new Date(todayStr + 'T00:00:00').getDay();
  const upper = task.text.toUpperCase();

  if (upper.includes('OMC')) return state.omcDate === todayStr;
  if (upper.includes('ABC')) return state.abcDate ? state.abcDate === todayStr : dayOfWeek === 6;
  return false;
}

function isTaskDoneNow(task) {
  const record = state.tasks[task.id] || {};
  if (task.mdChecked && !record.mdUnchecked) return true;
  const todayStr = getTodayStr();
  const diff = diffDays(record.lastDoneDate, todayStr);

  if (task.priority === 0 || task.priority === 4) return record.lastDoneDate === todayStr;
  if (task.priority === 1) return diff < 2;
  if (task.priority === 2) return diff < 14;
  if (task.priority === 3) return !!record.donePermanent;
  return false;
}

function getStatusNoteHtml(task) {
  const record = state.tasks[task.id] || {};
  const todayStr = getTodayStr();
  if (task.mdChecked && !record.mdUnchecked) {
    return `${getIcon('checkBadge', 'sm')} <span>goals.mdで完了済み</span>`;
  }
  if (task.priority === 1 && record.lastDoneDate) {
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d === 0) return `${getIcon('checkBadge', 'sm')} <span>今日完了（次は明後日）</span>`;
    if (d === 1) return `${getIcon('rest', 'sm')} <span>昨日完了（今日はお休み）</span>`;
  }
  if (task.priority === 2) {
    if (!record.lastDoneDate) return `${getIcon('clock', 'sm')} <span>未記録（隔週リズムを作ろう）</span>`;
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d === 0) return `${getIcon('checkCircle', 'sm')} <span>今日記録済み（累計 ${record.steps || 1}回）</span>`;
    if (d < 14) return `${getIcon('checkCircle', 'sm')} <span>${d}日前に実施（目安まであと${14 - d}日）</span>`;
    return `${getIcon('clock', 'sm')} <span>前回から${d}日経過（そろそろ再開目安）</span>`;
  }
  if (task.priority === 3) {
    const steps = record.steps || 0;
    if (steps === 0 && !record.lastDoneDate) return `${getIcon('sprout', 'sm')} <span>未着手（タップで記録・メモ）</span>`;
    const d = record.lastDoneDate ? diffDays(record.lastDoneDate, todayStr) : 999;
    const recentLabel = d === 0 ? '今日' : (d < 999 ? `${d}日前` : '記録あり');
    return `${getIcon('chart', 'sm')} <span>累計 ${steps}回（最終: ${recentLabel}）</span>`;
  }
  if (task.priority === 4 && !isEventToday(task)) {
    const upper = task.text.toUpperCase();
    if (upper.includes('OMC')) {
      const d = diffDays(todayStr, state.omcDate);
      return (state.omcDate && d > 0)
        ? `${getIcon('calendar', 'sm')} <span>次回予定: ${state.omcDate}（あと${d}日）</span>`
        : `${getIcon('calendar', 'sm')} <span>予定日未設定</span>`;
    }
    if (upper.includes('ABC')) {
      const targetDate = (state.abcDate && diffDays(todayStr, state.abcDate) > 0)
        ? state.abcDate
        : getNextSaturdayStr(todayStr);
      const d = diffDays(todayStr, targetDate);
      const label = state.abcDate && diffDays(todayStr, state.abcDate) > 0 ? '次回予定' : '次回(土曜自動)';
      return `${getIcon('calendar', 'sm')} <span>${label}: ${targetDate}（あと${d}日）</span>`;
    }
  }
  return '';
}

function renderNavigationBar(groups) {
  const nav = document.getElementById('priority-nav');
  const countRemaining = (arr) => arr.filter(t => !isTaskDoneNow(t)).length;

  const eventCombined = [...groups.event, ...groups[4]];
  const hasTodayEvent = groups.event.some(t => !isTaskDoneNow(t));

  const tabs = [
    { key: 'home', icon: 'home', label: 'ホーム', theme: 'p-home', total: 0, count: 0 },
    { key: '0', icon: 'flame', label: 'Daily', theme: 'p-0', total: groups[0].length, count: countRemaining(groups[0]) },
    { key: '1', icon: 'repeat', label: '隔日', theme: 'p-1', total: groups[1].length, count: countRemaining(groups[1]) },
    { key: '2', icon: 'week', label: '隔週', theme: 'p-2', total: groups[2].length, count: countRemaining(groups[2]) },
    { key: '3', icon: 'mountain', label: '中長期', theme: 'p-3', total: groups[3].length, count: countRemaining(groups[3]) },
    {
      key: '4',
      icon: hasTodayEvent ? 'bolt' : 'trophy',
      label: 'イベント',
      theme: 'p-4' + (hasTodayEvent ? ' has-today-event' : ''),
      total: eventCombined.length,
      count: hasTodayEvent ? countRemaining(groups.event) : countRemaining(eventCombined)
    },
    {
      key: 'all',
      icon: 'layers',
      label: 'すべて',
      theme: 'p-all',
      total: Object.values(groups).flat().length,
      count: Object.values(groups).flat().filter(t => !isTaskDoneNow(t)).length
    }
  ];

  nav.innerHTML = '';
  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `nav-tab ${tab.theme}` + (state.activeFilter === tab.key ? ' active' : '');

    const isDoneAll = tab.total > 0 && tab.count === 0;
    const badgeHtml = isDoneAll
      ? `<span class="nav-badge done-all">✓</span>`
      : (tab.total > 0 ? `<span class="nav-badge">${tab.count}</span>` : '');

    btn.innerHTML = `
      ${badgeHtml}
      <div class="nav-icon-wrap">${getIcon(tab.icon, 'md')}</div>
      <span class="nav-label">${tab.label}</span>
    `;
    btn.onclick = () => {
      state.activeFilter = tab.key;
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    nav.appendChild(btn);
  });

  const hideBtn = document.getElementById('hide-done-btn');
  hideBtn.classList.toggle('active', state.hideCompleted);
  hideBtn.innerHTML = `${getIcon('eye', 'sm')} <span>${state.hideCompleted ? '完了済みを非表示中' : '完了済みを隠す'}</span>`;
}

function renderMdUpdateBanner() {
  const el = document.getElementById('md-update-banner');
  if (!el) return;
  if (!pendingRemoteMdText) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `
    <div class="md-update-alert">
      <span class="md-update-alert-left">
        ${getIcon('refresh', 'sm')}
        <span>最新の goals.md があります（編集中データあり）</span>
      </span>
      <div class="md-update-alert-actions">
        <button type="button" class="duo-btn small-btn blue" onclick="applyPendingRemoteMd()">反映</button>
        <button type="button" class="duo-btn small-btn gray" onclick="dismissPendingRemoteMd()">閉じる</button>
      </div>
    </div>
  `;
}

function render() {
  lastRenderedDate = getTodayStr();
  const { bannerText, tasks } = parseGoalsMd(currentMdText);
  document.getElementById('goal-banner').innerHTML = `${getIcon('target', 'lg')} <span>${escapeHtml(bannerText)}</span>`;

  const groups = { event: [], 0: [], 1: [], 2: [], 3: [], 4: [] };
  tasks.forEach(t => {
    if (t.priority === 4 && isEventToday(t)) groups.event.push(t);
    else groups[t.priority].push(t);
  });

  const dailyTotal = groups[0].length;
  const dailyDone = groups[0].filter(t => isTaskDoneNow(t)).length;
  const percent = dailyTotal === 0 ? 0 : Math.round((dailyDone / dailyTotal) * 100);
  document.getElementById('daily-progress-fill').style.width = `${percent}%`;
  document.getElementById('daily-progress-text').textContent = `Daily ${dailyDone}/${dailyTotal}`;

  renderNavigationBar(groups);

  // 他タブ閲覧中に未完了の当日イベントがある場合はジャンプバナーを表示
  const alertEl = document.getElementById('today-event-banner');
  const remainingTodayEvents = groups.event.filter(t => !isTaskDoneNow(t));
  if (remainingTodayEvents.length > 0 && state.activeFilter !== '4' && state.activeFilter !== 'all') {
    const names = remainingTodayEvents.map(t => escapeHtml(t.text)).join(' / ');
    alertEl.innerHTML = `
      <button type="button" class="today-event-alert" onclick="jumpToEventsTab()">
        <span class="today-event-alert-left">
          ${getIcon('bolt', 'sm')}
          <span>本日開催: ${names}</span>
        </span>
        <span class="today-event-alert-cta">確認 →</span>
      </button>
    `;
  } else {
    alertEl.innerHTML = '';
  }
  renderMdUpdateBanner();

  const homeEl = document.getElementById('home-view');
  const controlsEl = document.getElementById('controls-area');
  const container = document.getElementById('task-sections');
  if (state.activeFilter === 'home') {
    controlsEl.classList.add('hidden');
    container.classList.add('hidden');
    homeEl.classList.remove('hidden');
    renderHomeView(tasks);
    return;
  }
  homeEl.classList.add('hidden');
  controlsEl.classList.remove('hidden');
  container.classList.remove('hidden');

  container.innerHTML = '';
  currentVisibleCatKeys = [];

  const sectionDefs = [
    { key: 'event', icon: 'bolt', title: '本日開催！特別ミッション', badge: 'TODAY', cls: 'p-event' },
    { key: 0, icon: 'flame', title: 'Daily タスク', badge: '優先度 0', cls: 'p-0' },
    { key: 1, icon: 'repeat', title: '隔日タスク', badge: '優先度 1', cls: 'p-1' },
    { key: 2, icon: 'week', title: '隔週タスク', badge: '優先度 2', cls: 'p-2' },
    { key: 3, icon: 'mountain', title: '中長期目標', badge: '優先度 3', cls: 'p-3' },
    { key: 4, icon: 'trophy', title: '定期イベント（予定日外）', badge: '優先度 4', cls: 'p-4' }
  ];

  const isSingleView = state.activeFilter !== 'all';
  let renderedCount = 0;
  let hasAnyTaskInSelectedFilter = false;

  sectionDefs.forEach(sec => {
    if (isSingleView) {
      if (state.activeFilter === '4') {
        if (sec.key !== 'event' && sec.key !== 4) return;
      } else if (String(sec.key) !== state.activeFilter) {
        return;
      }
    }

    const allInSec = groups[sec.key];
    if (allInSec.length === 0) return;
    hasAnyTaskInSelectedFilter = true;

    const visibleInSec = state.hideCompleted ? allInSec.filter(t => !isTaskDoneNow(t)) : allInSec;
    if (visibleInSec.length === 0) return;
    renderedCount++;

    const doneInSec = allInSec.filter(t => isTaskDoneNow(t)).length;
    const secKey = `sec::${sec.key}`;
    const isSecCollapsed = isSingleView ? false : !!state.collapsed[secKey];

    // 単一タブ時は重複するセクションヘッダーを省略（イベントタブで当日開催があるときだけ区別のため表示）
    const showSectionHeader = !isSingleView || (state.activeFilter === '4' && groups.event.length > 0);

    const secEl = document.createElement('section');
    secEl.className = `priority-section ${sec.cls}`
      + (isSingleView ? ' single-view' : '')
      + (isSecCollapsed ? ' collapsed' : '');

    if (showSectionHeader) {
      const secHeader = document.createElement('div');
      secHeader.className = 'section-header';
      secHeader.innerHTML = `
        <div class="section-title">
          <span class="arrow-icon">▼</span>
          ${getIcon(sec.icon, 'md')}
          <span>${sec.title}</span>
          <span class="section-badge">${sec.badge}</span>
        </div>
        <div class="section-right">
          <span class="section-count">${doneInSec} / ${allInSec.length}</span>
        </div>
      `;
      if (!isSingleView) {
        secHeader.onclick = () => {
          state.collapsed[secKey] = !state.collapsed[secKey];
          saveState();
          secEl.classList.toggle('collapsed');
        };
      }
      secEl.appendChild(secHeader);
    }

    const secBody = document.createElement('div');
    secBody.className = 'section-body';

    const catMap = new Map();
    visibleInSec.forEach(t => {
      if (!catMap.has(t.category)) catMap.set(t.category, []);
      catMap.get(t.category).push(t);
    });

    catMap.forEach((catTasks, catName) => {
      const allCatTasks = allInSec.filter(t => t.category === catName);
      const doneCatCount = allCatTasks.filter(t => isTaskDoneNow(t)).length;
      const isCatAllDone = doneCatCount === allCatTasks.length;

      const catKey = `cat::${sec.key}::${catName}`;
      currentVisibleCatKeys.push(catKey);
      const isCatCollapsed = !!state.collapsed[catKey];
      const iconName = CATEGORY_ICON_MAP[catName] || 'folder';

      const catGroup = document.createElement('div');
      catGroup.className = 'category-group' + (isCatAllDone ? ' all-done' : '') + (isCatCollapsed ? ' collapsed' : '');

      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      catHeader.innerHTML = `
        <div class="category-name">
          ${getIcon(iconName, 'md')}
          <span>${escapeHtml(catName)}</span>
        </div>
        <div class="category-right">
          <span class="cat-progress">${isCatAllDone ? '✓ 完了' : `${doneCatCount} / ${allCatTasks.length}`}</span>
          <span class="cat-arrow">▼</span>
        </div>
      `;
      catHeader.onclick = () => {
        state.collapsed[catKey] = !state.collapsed[catKey];
        saveState();
        catGroup.classList.toggle('collapsed');
      };
      catGroup.appendChild(catHeader);

      const tasksWrap = document.createElement('div');
      tasksWrap.className = 'category-tasks';

      catTasks.forEach(task => {
        const done = isTaskDoneNow(task);
        const record = state.tasks[task.id] || {};
        const todayStr = getTodayStr();
        const card = document.createElement('div');
        const mainHit = document.createElement('div');
        mainHit.className = 'task-main';
        mainHit.setAttribute('role', 'button');
        mainHit.setAttribute('tabindex', '0');

        const noteHtml = getStatusNoteHtml(task);

        if (task.priority === 2) {
          const d = record.lastDoneDate ? diffDays(record.lastDoneDate, todayStr) : 999;
          const inCycle = !!(record.lastDoneDate && d < 14);
          const latestLog = Array.isArray(record.logs) && record.logs.length > 0 ? record.logs[record.logs.length - 1] : null;
          card.className = 'task-card cycle-card'
            + (task.isSubtask ? ' subtask' : '')
            + (inCycle ? ' cycle-ok' : ' cycle-due');

          mainHit.innerHTML = `
            <span class="cycle-badge" aria-hidden="true">${getIcon(inCycle ? 'checkCircle' : 'clock', 'sm')}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>
              <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
              ${latestLog && latestLog.note ? `<div class="lt-note-preview">${escapeHtml(latestLog.note)}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => openLogModal(task.id);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openLogModal(task.id);
            }
          };
          card.appendChild(mainHit);

          const logBtn = document.createElement('button');
          logBtn.type = 'button';
          logBtn.className = 'log-open-btn';
          logBtn.textContent = '記録';
          logBtn.onclick = () => openLogModal(task.id);
          card.appendChild(logBtn);
        } else if (task.priority === 3) {
          const latestLog = Array.isArray(record.logs) && record.logs.length > 0 ? record.logs[record.logs.length - 1] : null;
          const target = Number(record.target) || 0;
          const curVal = Number(record.progressValue) || 0;
          const unit = record.unit ? ` ${escapeHtml(record.unit)}` : '';
          const pct = target > 0 ? Math.min(100, Math.round((curVal / target) * 100)) : 0;

          card.className = 'task-card longterm-card'
            + (task.isSubtask ? ' subtask' : '')
            + (done ? ' done' : '');

          mainHit.innerHTML = `
            <span class="lt-badge" aria-hidden="true">${done ? '✓' : getIcon('mountain', 'sm')}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>
              ${target > 0 ? `
                <div class="lt-progress-wrap">
                  <div class="lt-progress-track"><div class="lt-progress-fill" style="width:${pct}%"></div></div>
                  <span class="lt-progress-label">${curVal} / ${target}${unit} (${pct}%)</span>
                </div>
              ` : ''}
              <div class="task-meta"><span class="status-tag">${noteHtml}</span></div>
              ${latestLog && latestLog.note ? `<div class="lt-note-preview">${escapeHtml(latestLog.note)}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => openLogModal(task.id);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openLogModal(task.id);
            }
          };
          card.appendChild(mainHit);

          const logBtn = document.createElement('button');
          logBtn.type = 'button';
          logBtn.className = 'log-open-btn is-orange';
          logBtn.textContent = done ? '詳細' : '+ 記録';
          logBtn.onclick = () => openLogModal(task.id);
          card.appendChild(logBtn);
        } else {
          card.className = 'task-card'
            + (task.isSubtask ? ' subtask' : '')
            + (done ? ' done' : '')
            + (sec.key === 'event' && !done ? ' event-active' : '');

          const eventBadge = sec.key === 'event'
            ? `<span class="event-tag">${getIcon('bolt', 'sm')} 本日開催日！</span>` : '';

          mainHit.innerHTML = `
            <span class="check-btn" aria-hidden="true">${done ? '✓' : ''}</span>
            <div class="task-body">
              <div class="task-title">${escapeHtml(task.text)}</div>
              ${(noteHtml || eventBadge) ? `<div class="task-meta">${eventBadge}${noteHtml ? `<span class="status-tag">${noteHtml}</span>` : ''}</div>` : ''}
            </div>
          `;
          mainHit.onclick = () => onToggleTask(task, sec.key === 'event', card);
          mainHit.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleTask(task, sec.key === 'event', card);
            }
          };
          card.appendChild(mainHit);
        }

        tasksWrap.appendChild(card);
      });

      catGroup.appendChild(tasksWrap);
      secBody.appendChild(catGroup);
    });

    secEl.appendChild(secBody);
    container.appendChild(secEl);
  });

  if (renderedCount === 0) {
    const emptyText = hasAnyTaskInSelectedFilter
      ? '表示中のタスクはすべて完了しています！'
      : 'この優先度のタスクはありません';
    container.innerHTML = `<div class="empty-msg">${getIcon('trophy', 'xl')}<span>${emptyText}</span></div>`;
  }
}

function jumpToEventsTab() {
  state.activeFilter = '4';
  saveState();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleHideCompleted() {
  state.hideCompleted = !state.hideCompleted;
  saveState();
  render();
}

function toggleAllCollapse() {
  if (state.activeFilter === 'all') {
    const keys = ['event', 0, 1, 2, 3, 4].map(k => `sec::${k}`);
    const anyOpen = keys.some(k => !state.collapsed[k]);
    keys.forEach(k => { state.collapsed[k] = anyOpen; });
  } else {
    if (currentVisibleCatKeys.length === 0) return;
    const anyOpen = currentVisibleCatKeys.some(k => !state.collapsed[k]);
    currentVisibleCatKeys.forEach(k => { state.collapsed[k] = anyOpen; });
  }
  saveState();
  render();
}

function onToggleTask(task, isTodayEvent, cardEl) {
  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);

  if (task.mdChecked) {
    record.mdUnchecked = wasDone;
  }

  if (task.priority === 3) {
    record.donePermanent = !wasDone;
    if (!wasDone) record.lastDoneDate = todayStr;
  } else {
    record.lastDoneDate = wasDone ? '' : todayStr;
  }

  state.tasks[task.id] = record;
  if (!wasDone) recordActivity(todayStr, 1, 0, false);
  saveState();

  if (!wasDone) {
    playSound('check');
    const checkEl = cardEl ? cardEl.querySelector('.check-btn') : null;
    if (checkEl) {
      const rect = checkEl.getBoundingClientRect();
      spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, false);
    }
  }
  render();

  if (!wasDone && isTodayEvent) {
    if (record.lastEventRewardDate !== todayStr) {
      record.lastEventRewardDate = todayStr;
      state.tasks[task.id] = record;
      saveState();
      giveReward('コンテスト参戦！', `「${task.text}」を達成！最高の挑戦です！`, 40, 'ruby');
    }
    return;
  }
  if (!wasDone && task.priority === 3) {
    if (!record.rewardedPermanent) {
      record.rewardedPermanent = true;
      state.tasks[task.id] = record;
      saveState();
      giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60, 'sapphire');
    }
    return;
  }
  if (!wasDone && task.priority === 0) {
    const { tasks } = parseGoalsMd(currentMdText);
    const dailies = tasks.filter(t => t.priority === 0);
    const allDailyDone = dailies.length > 0 && dailies.every(t => isTaskDoneNow(t));

    if (allDailyDone && state.dailyRewardDate !== todayStr) {
      state.dailyRewardDate = todayStr;
      let streakStep = null;
      if (state.lastStreakDate !== todayStr) {
        const from = state.streak;
        state.streak += 1;
        state.lastStreakDate = todayStr;
        state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
        displayStreakOverride = from;
        streakStep = { type: 'streak', from, to: state.streak };
      }
      recordActivity(todayStr, 0, 0, true);
      saveState();
      updateHeaderStats();
      giveReward('Daily コンプリート！', '今日のDailyタスクを全部やり切りました！', 50, 'gold');
      if (streakStep) {
        queueCelebration(streakStep);
        const bonus = getMilestoneBonus(streakStep.to);
        if (bonus > 0) queueCelebration({ type: 'milestone', days: streakStep.to, gems: bonus });
      }
    }
  }
}

/* ==============================
   ホーム画面（Contributions & 継続サポート）
   ============================== */
function getContribLevel(entry) {
  if (!entry) return 0;
  const c = entry.count || 0;
  if (c === 0 && !entry.dailyDone) return 0;
  if (entry.dailyDone) {
    if (c >= 7) return 4;
    if (c >= 4) return 3;
    return 2;
  }
  if (c >= 7) return 4;
  if (c >= 4) return 3;
  if (c >= 2) return 2;
  return 1;
}

function renderHomeView(tasks) {
  const homeEl = document.getElementById('home-view');
  const todayStr = getTodayStr();
  if (!selectedContribDate) selectedContribDate = todayStr;

  const logMap = state.activityLog || {};
  const activeDays = Object.values(logMap).filter(v => (v.count || 0) > 0 || v.dailyDone).length;
  let recent7Actions = 0;
  for (let i = 0; i < 7; i++) {
    const d = shiftDateStr(todayStr, -i);
    recent7Actions += (logMap[d]?.count || 0);
  }

  const weeksCount = 20;
  const todayDow = new Date(todayStr + 'T00:00:00').getDay();
  const endOffset = 6 - todayDow;
  const startStr = shiftDateStr(todayStr, -(weeksCount * 7 - 1 - endOffset));

  let monthsHtml = '';
  let weeksHtml = '';
  let lastMonth = -1;

  for (let w = 0; w < weeksCount; w++) {
    const weekSun = shiftDateStr(startStr, w * 7);
    const sunDate = new Date(weekSun + 'T00:00:00');
    const m = sunDate.getMonth() + 1;
    let monthLabel = '';
    if (m !== lastMonth && weekSun <= todayStr) {
      monthLabel = `${m}月`;
      lastMonth = m;
    }
    monthsHtml += `<div class="contrib-month-col">${monthLabel}</div>`;

    let cellsHtml = '';
    for (let r = 0; r < 7; r++) {
      const dStr = shiftDateStr(startStr, w * 7 + r);
      if (dStr > todayStr) {
        cellsHtml += `<div class="contrib-cell empty-future"></div>`;
      } else {
        const entry = logMap[dStr];
        const lvl = getContribLevel(entry);
        const sel = selectedContribDate === dStr ? ' selected' : '';
        const frz = (entry && entry.frozen && !entry.dailyDone && lvl === 0) ? ' frozen' : '';
        cellsHtml += `<button type="button" class="contrib-cell lvl-${lvl}${sel}${frz}" data-date="${dStr}" aria-label="${dStr}"></button>`;
      }
    }
    weeksHtml += `<div class="contrib-week">${cellsHtml}</div>`;
  }

  const selEntry = logMap[selectedContribDate] || { count: 0, dailyDone: false, notes: 0 };
  const selDetailText = `${selectedContribDate} : ${selEntry.count || 0} アクション`
    + (selEntry.dailyDone ? '・Daily達成' : '')
    + (selEntry.notes ? `・メモ ${selEntry.notes}件` : '');

  homeEl.innerHTML = `
    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('flame', 'md')}<span>学習ストリーク</span></div>
        <span class="home-card-sub">Daily完了で連続記録+1</span>
      </div>
      <div class="home-stats-grid">
        <div class="home-stat-box accent-orange">
          ${getIcon(state.streak > 0 ? 'flame' : 'flameOff', 'lg')}
          <div>
            <div class="home-stat-val">${state.streak} 日</div>
            <div class="home-stat-lbl">現在のストリーク</div>
          </div>
        </div>
        <div class="home-stat-box">
          ${getIcon('crown', 'lg')}
          <div>
            <div class="home-stat-val">${Math.max(state.bestStreak || 0, state.streak || 0)} 日</div>
            <div class="home-stat-lbl">自己ベスト記録</div>
          </div>
        </div>
        <div class="home-stat-box accent-green">
          ${getIcon('calendar', 'lg')}
          <div>
            <div class="home-stat-val">${activeDays} 日</div>
            <div class="home-stat-lbl">累計アクティブ日</div>
          </div>
        </div>
        <div class="home-stat-box">
          ${getIcon('chart', 'lg')}
          <div>
            <div class="home-stat-val">${recent7Actions} 回</div>
            <div class="home-stat-lbl">直近7日のアクション</div>
          </div>
        </div>
      </div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('sprout', 'md')}<span>学習アクティビティ</span></div>
        <span class="home-card-sub">過去20週間</span>
      </div>
      <div class="contrib-scroll" id="contrib-scroll">
        <div class="contrib-graph">
          <div class="contrib-months">${monthsHtml}</div>
          <div class="contrib-body">
            <div class="contrib-weekdays">
              <span></span><span>月</span><span></span><span>水</span><span></span><span>金</span><span></span>
            </div>
            <div class="contrib-weeks">${weeksHtml}</div>
          </div>
        </div>
      </div>
      <div class="contrib-footer">
        <div class="contrib-detail" id="contrib-detail">${escapeHtml(selDetailText)}</div>
        <div class="contrib-legend">
          <span>少</span>
          <span class="contrib-cell lvl-0"></span>
          <span class="contrib-cell lvl-1"></span>
          <span class="contrib-cell lvl-2"></span>
          <span class="contrib-cell lvl-3"></span>
          <span class="contrib-cell lvl-4"></span>
          <span>多</span>
        </div>
      </div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('sparkles', 'md')}<span>そろそろ触れたい隔週・中長期</span></div>
        <span class="home-card-sub">経過日数順</span>
      </div>
      <div class="pickup-list" id="home-pickup-list"></div>
    </section>

    <section class="home-card">
      <div class="home-card-header">
        <div class="home-card-title">${getIcon('notebook', 'md')}<span>最近の学習メモ</span></div>
        <span class="home-card-sub">最新5件</span>
      </div>
      <div class="memo-feed" id="home-memo-feed"></div>
    </section>
  `;

  homeEl.querySelectorAll('.contrib-cell[data-date]').forEach((cell) => {
    cell.onclick = () => selectContribDate(cell.dataset.date);
  });

  const scrollBox = document.getElementById('contrib-scroll');
  if (scrollBox) scrollBox.scrollLeft = scrollBox.scrollWidth;

  // ピックアップ描画（隔週・中長期の未着手/ご無沙汰上位4件）
  const pickupEl = document.getElementById('home-pickup-list');
  const candidates = tasks
    .filter(t => (t.priority === 2 || t.priority === 3) && !isTaskDoneNow(t))
    .map(t => {
      const rec = state.tasks[t.id] || {};
      const days = rec.lastDoneDate ? diffDays(rec.lastDoneDate, todayStr) : 999;
      return { task: t, days };
    })
    .sort((a, b) => b.days - a.days)
    .slice(0, 4);

  if (candidates.length === 0) {
    pickupEl.innerHTML = `<div class="home-card-sub">今すぐ再開が必要な隔週・中長期目標はありません！</div>`;
  } else {
    candidates.forEach(({ task, days }) => {
      const row = document.createElement('div');
      row.className = 'pickup-item';
      const daysText = days >= 999 ? '未着手' : (days === 0 ? '今日更新' : `${days}日経過`);
      const pLabel = task.priority === 2 ? '隔週' : '中長期';
      row.innerHTML = `
        <div class="pickup-info">
          <div class="pickup-meta"><span>${escapeHtml(task.category)}</span><span>•</span><span>${pLabel}</span><span>•</span><span>${daysText}</span></div>
          <div class="pickup-title">${escapeHtml(task.text)}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'duo-btn small-btn blue';
      btn.textContent = '記録';
      btn.onclick = () => openLogModal(task.id);
      row.appendChild(btn);
      pickupEl.appendChild(row);
    });
  }

  // 最近の学習メモ描画
  const memoFeedEl = document.getElementById('home-memo-feed');
  const allMemos = [];
  tasks.forEach((task) => {
    const rec = state.tasks[task.id];
    if (!rec || !Array.isArray(rec.logs)) return;
    rec.logs.forEach((l, idx) => {
      if (l && (l.note || l.delta > 0)) {
        allMemos.push({ task, log: l, idx });
      }
    });
  });
  allMemos.sort((a, b) => {
    if (a.log.date !== b.log.date) return a.log.date < b.log.date ? 1 : -1;
    return b.idx - a.idx;
  });
  const topMemos = allMemos.slice(0, 5);
  if (topMemos.length === 0) {
    memoFeedEl.innerHTML = `<div class="home-card-sub">隔週・中長期タスクの「記録」から一言メモを残すと、ここに振り返りが並びます。</div>`;
  } else {
    topMemos.forEach(({ task, log }) => {
      const rec = state.tasks[task.id] || {};
      const unit = rec.unit ? rec.unit : '';
      const deltaStr = log.delta > 0 ? ` (+${log.delta}${unit})` : '';
      const item = document.createElement('div');
      item.className = 'memo-item';
      item.innerHTML = `
        <div class="memo-top">
          <span>${escapeHtml(task.category)} / ${escapeHtml(task.text)}</span>
          <span>${escapeHtml(log.date)}${escapeHtml(deltaStr)}</span>
        </div>
        <div class="memo-text">${escapeHtml(log.note || '進捗を記録しました')}</div>
      `;
      item.onclick = () => openLogModal(task.id);
      memoFeedEl.appendChild(item);
    });
  }
}

function selectContribDate(dateStr) {
  selectedContribDate = dateStr;
  const homeEl = document.getElementById('home-view');
  homeEl.querySelectorAll('.contrib-cell[data-date]').forEach((c) => {
    c.classList.toggle('selected', c.dataset.date === dateStr);
  });
  const entry = (state.activityLog || {})[dateStr] || { count: 0, dailyDone: false, notes: 0 };
  const detailEl = document.getElementById('contrib-detail');
  if (detailEl) {
    detailEl.textContent = `${dateStr} : ${entry.count || 0} アクション`
      + (entry.dailyDone ? '・Daily達成' : '')
      + (entry.notes ? `・メモ ${entry.notes}件` : '');
  }
}

/* ==============================
   隔週・中長期 学習ログモーダル
   ============================== */
function openLogModal(taskId) {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  activeLogTaskId = taskId;

  const record = state.tasks[task.id] || {};
  const pill = document.getElementById('log-priority-pill');
  pill.textContent = task.priority === 2 ? '隔週リズム' : '中長期目標';
  pill.className = 'log-priority-pill' + (task.priority === 2 ? ' is-cycle' : '');
  document.getElementById('log-cat-label').textContent = task.category;
  document.getElementById('log-task-title').textContent = task.text;

  const steps = record.steps || 0;
  const curVal = Number(record.progressValue) || 0;
  const target = Number(record.target) || 0;
  const unit = record.unit || '';
  const lastDate = record.lastDoneDate || 'なし';
  const summaryParts = [`累計回数: ${steps}回`, `最終記録: ${lastDate}`];
  if (target > 0) summaryParts.push(`現在: ${curVal} / ${target}${unit ? ' ' + unit : ''}`);
  document.getElementById('log-summary-box').textContent = summaryParts.join(' ／ ');

  document.getElementById('log-delta-input').value = '1';
  document.getElementById('log-note-input').value = '';
  document.getElementById('log-current-input').value = curVal > 0 ? String(curVal) : '';
  document.getElementById('log-target-input').value = target > 0 ? String(target) : '';
  document.getElementById('log-unit-input').value = unit;
  document.getElementById('log-target-details').open = false;

  const historyEl = document.getElementById('log-history-list');
  const logs = Array.isArray(record.logs) ? [...record.logs].reverse().slice(0, 8) : [];
  if (logs.length === 0) {
    historyEl.innerHTML = `<div class="home-card-sub">まだ詳細な記録はありません。最初の一歩を残しましょう！</div>`;
  } else {
    historyEl.innerHTML = logs.map((l) => {
      const dText = l.delta > 0 ? `+${l.delta}${unit ? ' ' + unit : ''}` : 'メモのみ';
      return `
        <div class="log-history-item">
          <div class="log-history-head"><span>${escapeHtml(l.date || '')}</span><span>${escapeHtml(dText)}</span></div>
          <div class="log-history-note">${escapeHtml(l.note || '（記録）')}</div>
        </div>
      `;
    }).join('');
  }

  const gradBtn = document.getElementById('log-graduate-btn');
  if (task.priority === 3) {
    gradBtn.classList.remove('hidden');
    gradBtn.textContent = isTaskDoneNow(task) ? '進行中に戻す' : '完全達成にする';
  } else {
    gradBtn.classList.add('hidden');
  }

  openModalEl('log-modal');
}

function closeLogModal(fromPopstate = false) {
  closeModalEl('log-modal', fromPopstate);
}

function addLogDelta(amount) {
  const input = document.getElementById('log-delta-input');
  const cur = Math.max(0, parseInt(input.value, 10) || 0);
  input.value = String(cur + amount);
}

function saveLogEntry() {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === activeLogTaskId);
  if (!task) {
    closeLogModal();
    return;
  }

  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const delta = Math.max(0, parseInt(document.getElementById('log-delta-input').value, 10) || 0);
  const note = document.getElementById('log-note-input').value.trim();
  const curBaseRaw = document.getElementById('log-current-input').value.trim();
  const targetRaw = document.getElementById('log-target-input').value.trim();
  const unitRaw = document.getElementById('log-unit-input').value.trim();

  const baseVal = curBaseRaw === '' ? (Number(record.progressValue) || 0) : Math.max(0, parseInt(curBaseRaw, 10) || 0);
  const newTarget = targetRaw === '' ? 0 : Math.max(0, parseInt(targetRaw, 10) || 0);

  record.progressValue = baseVal + delta;
  if (newTarget > 0) record.target = newTarget;
  else delete record.target;
  if (unitRaw) record.unit = unitRaw;
  else delete record.unit;

  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  if (!Array.isArray(record.logs)) record.logs = [];
  record.logs.push({ date: todayStr, delta, note });
  if (record.logs.length > 50) record.logs = record.logs.slice(-50);

  const shouldReward = record.lastLogRewardDate !== todayStr;
  if (shouldReward) record.lastLogRewardDate = todayStr;

  state.tasks[task.id] = record;
  recordActivity(todayStr, 1, note ? 1 : 0, false);
  saveState();
  closeLogModal();
  render();

  if (shouldReward) {
    const gems = task.priority === 2 ? 20 : 15;
    const title = task.priority === 2 ? '隔週リズムを記録！' : '中長期目標が進捗！';
    giveReward(title, `「${task.text}」を記録しました（累計 ${record.steps} 回）！`, gems, 'sapphire');
  } else {
    playSound('check');
    spawnBurst(window.innerWidth / 2, window.innerHeight * 0.45, 16, false);
  }
}

function toggleGraduateLongTerm() {
  const { tasks } = parseGoalsMd(currentMdText);
  const task = tasks.find(t => t.id === activeLogTaskId);
  if (!task || task.priority !== 3) return;

  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  const wasDone = isTaskDoneNow(task);
  if (task.mdChecked) record.mdUnchecked = wasDone;
  record.donePermanent = !wasDone;
  if (!wasDone) {
    record.lastDoneDate = todayStr;
    recordActivity(todayStr, 1, 0, false);
  }
  state.tasks[task.id] = record;
  saveState();
  closeLogModal();
  render();

  if (!wasDone && !record.rewardedPermanent) {
    record.rewardedPermanent = true;
    state.tasks[task.id] = record;
    saveState();
    giveReward('中長期目標クリア！', `「${task.text}」をやり遂げました！`, 60, 'sapphire');
  } else if (!wasDone) {
    playSound('check');
  }
}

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

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function haptic(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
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
  if (n === 1) return '最初の1日を達成！明日もDailyをクリアして記録をのばそう。';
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
  document.getElementById('sound-btn').innerHTML = getIcon(state.soundEnabled ? 'soundOn' : 'soundOff', 'sm');
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  updateHeaderStats();
}

function hasOpenModal() {
  return MODAL_IDS.some(id => !document.getElementById(id).classList.contains('hidden'));
}

function openModalEl(id) {
  const el = document.getElementById(id);
  if (!el.classList.contains('hidden')) return;
  const anyAlreadyOpen = hasOpenModal();
  el.classList.remove('hidden');
  if (!anyAlreadyOpen) {
    history.pushState({ sqModal: true }, '');
  }
}

function closeModalEl(id, fromPopstate = false) {
  const el = document.getElementById(id);
  if (el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  if (!fromPopstate && !hasOpenModal() && history.state && history.state.sqModal) {
    history.back();
  }
}

function openScheduleModal() {
  document.getElementById('omc-date-input').value = state.omcDate || '';
  document.getElementById('abc-date-input').value = state.abcDate || '';
  openModalEl('schedule-modal');
}
function closeScheduleModal(fromPopstate = false) {
  closeModalEl('schedule-modal', fromPopstate);
}
function clearScheduleInput(inputId) {
  document.getElementById(inputId).value = '';
}
function saveSchedule() {
  state.omcDate = document.getElementById('omc-date-input').value;
  state.abcDate = document.getElementById('abc-date-input').value;
  saveState();
  closeScheduleModal();
  render();
}

function openEditorModal() {
  document.getElementById('md-editor-textarea').value = currentMdText;
  openModalEl('editor-modal');
}
function closeEditorModal(fromPopstate = false) {
  closeModalEl('editor-modal', fromPopstate);
}
function saveEditor() {
  currentMdText = document.getElementById('md-editor-textarea').value;
  state.isCustomMd = true;
  localStorage.setItem(MD_CACHE_KEY, currentMdText);
  saveState();
  closeEditorModal();
  render();
}
async function reloadFromExternalMd() {
  if (!confirm('GitHub等の元の goals.md を再読み込みして上書きしますか？')) return;
  state.isCustomMd = false;
  saveState();
  await fetchExternalMd();
  document.getElementById('md-editor-textarea').value = currentMdText;
}

function openSettingsModal() {
  renderSettingsModal();
  openModalEl('settings-modal');
}
function closeSettingsModal(fromPopstate = false) {
  closeModalEl('settings-modal', fromPopstate);
}
function renderSettingsModal() {
  document.getElementById('shop-freeze-owned').textContent = state.streakFreezes;
  const buyBtn = document.getElementById('buy-freeze-btn');
  buyBtn.disabled = state.gems < FREEZE_COST;
  buyBtn.style.opacity = state.gems < FREEZE_COST ? '0.5' : '1';
  document.getElementById('reset-hour-select').value = String(state.dayResetHour ?? 4);
}
function buyStreakFreeze() {
  if (state.gems < FREEZE_COST) {
    alert(`Gemが足りません（あと ${FREEZE_COST - state.gems} 必要です）`);
    return;
  }
  state.gems -= FREEZE_COST;
  const before = state.streakFreezes;
  state.streakFreezes += 1;
  displayFreezeOverride = before;
  saveState();
  updateHeaderStats();
  renderSettingsModal();
  queueCelebration({ type: 'freezeBought', before, after: state.streakFreezes });
}
function changeDayResetHour(val) {
  const hour = parseInt(val, 10);
  if (!Number.isFinite(hour)) return;
  state.dayResetHour = hour;
  saveState();
  lastRenderedDate = getTodayStr();
  selectedContribDate = lastRenderedDate;
  render();
}
function exportBackupData() {
  const payload = {
    version: 1,
    exportedDate: getTodayStr(),
    state,
    mdText: currentMdText
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `study-quest-backup-${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function importBackupData(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      if (!parsed || typeof parsed !== 'object' || !parsed.state) {
        throw new Error('Invalid backup format');
      }
      if (!confirm('現在の進捗と目標データをバックアップの内容で上書き復元しますか？')) return;
      state = { ...state, ...parsed.state };
      saveState();
      if (typeof parsed.mdText === 'string' && parsed.mdText.trim()) {
        currentMdText = parsed.mdText;
        localStorage.setItem(MD_CACHE_KEY, currentMdText);
      }
      loadState();
      updateHeaderStats();
      renderSettingsModal();
      render();
      alert('バックアップを復元しました！');
    } catch (e) {
      alert('バックアップファイルの読み込みに失敗しました。正しいJSONファイルか確認してください。');
    }
  };
  reader.readAsText(file);
}

window.addEventListener('popstate', () => {
  if (!document.getElementById('celebrate-modal').classList.contains('hidden')) {
    advanceCelebration(true);
  } else if (!document.getElementById('reward-modal').classList.contains('hidden')) {
    claimReward(true);
  } else if (!document.getElementById('schedule-modal').classList.contains('hidden')) {
    closeScheduleModal(true);
  } else if (!document.getElementById('editor-modal').classList.contains('hidden')) {
    closeEditorModal(true);
  } else if (!document.getElementById('settings-modal').classList.contains('hidden')) {
    closeSettingsModal(true);
  } else if (!document.getElementById('log-modal').classList.contains('hidden')) {
    closeLogModal(true);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const today = getTodayStr();
  if (lastRenderedDate && today !== lastRenderedDate) {
    lastRenderedDate = today;
    selectedContribDate = today;
    loadState();
    updateHeaderStats();
    render();
    checkPendingNotices();
  } else if (!state.isCustomMd) {
    checkExternalMdUpdate(true);
  }
});

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

initApp();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}