const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';
const FREEZE_COST = 50;
const MODAL_IDS = ['reward-modal', 'schedule-modal', 'editor-modal', 'settings-modal'];

let state = {
  gems: 0,
  streak: 0,
  streakFreezes: 0,
  lastStreakDate: '',
  dailyRewardDate: '',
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
  } catch (e) {}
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
  const today = getTodayStr();
  const yesterday = getTodayStr(-1);
  const missedGap = diffDays(state.lastStreakDate, today);
  if (state.lastStreakDate && missedGap > 1) {
    const neededFreezes = missedGap - 1;
    if (state.streak > 0 && state.streakFreezes >= neededFreezes) {
      state.streakFreezes -= neededFreezes;
      state.lastStreakDate = yesterday;
    } else {
      state.streak = 0;
    }
    saveState();
  }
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

  const cachedMd = localStorage.getItem(MD_CACHE_KEY);
  if (cachedMd) {
    currentMdText = cachedMd;
    render();
    checkExternalMdUpdate(true);
  } else {
    await fetchExternalMd();
  }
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
  if (task.priority === 2 && record.lastDoneDate) {
    const d = diffDays(record.lastDoneDate, todayStr);
    if (d < 14) return `${getIcon('checkBadge', 'sm')} <span>${d}日前に完了（あと${14 - d}日）</span>`;
  }
  if (task.priority === 3) {
    const steps = record.steps || 0;
    return steps > 0
      ? `${getIcon('chart', 'sm')} <span>進捗回数: ${steps}回</span>`
      : `${getIcon('sprout', 'sm')} <span>未着手</span>`;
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

  const container = document.getElementById('task-sections');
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
        const card = document.createElement('div');
        card.className = 'task-card'
          + (task.isSubtask ? ' subtask' : '')
          + (done ? ' done' : '')
          + (sec.key === 'event' && !done ? ' event-active' : '');

        const mainHit = document.createElement('div');
        mainHit.className = 'task-main';
        mainHit.setAttribute('role', 'button');
        mainHit.setAttribute('tabindex', '0');

        const noteHtml = getStatusNoteHtml(task);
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

        if (task.priority === 3 && !done) {
          const stepBtn = document.createElement('button');
          stepBtn.type = 'button';
          stepBtn.className = 'progress-step-btn';
          stepBtn.textContent = '+1 進捗';
          stepBtn.onclick = () => onProgressLongTerm(task);
          card.appendChild(stepBtn);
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
      if (state.lastStreakDate !== todayStr) {
        state.streak += 1;
        state.lastStreakDate = todayStr;
      }
      saveState();
      updateHeaderStats();
      giveReward('Daily コンプリート！', '今日のDailyタスクを全部やり切りました！連続記録更新！', 50, 'gold');
    }
  }
}

function onProgressLongTerm(task) {
  const todayStr = getTodayStr();
  const record = state.tasks[task.id] || {};
  record.steps = (record.steps || 0) + 1;
  record.lastDoneDate = todayStr;
  state.tasks[task.id] = record;
  saveState();
  render();
  giveReward('中長期目標が進捗！', `「${task.text}」をコツコツ前進（累計 ${record.steps} 回）！`, 15, 'sapphire');
}

/* ==============================
   リッチ宝箱＆Gem受け取り演出
   ============================== */
function giveReward(title, desc, gemAmount, chestVariant = 'gold') {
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
    return;
  }
  pendingRewardGems = 0;

  const heroRect = document.getElementById('reward-counter-icon').getBoundingClientRect();
  const targetRect = document.getElementById('gem-icon').getBoundingClientRect();

  closeModalEl('reward-modal', fromPopstate);

  const flyCount = Math.min(8, Math.max(4, Math.floor(amount / 6)));
  const endGems = startGems + amount;

  const gemCountEl = document.getElementById('gem-count');
  const gemPill = document.getElementById('gem-stat-pill');

  spawnFlyingGems(
    heroRect.left + heroRect.width / 2,
    heroRect.top + heroRect.height / 2,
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
    }
  );
}

function updateHeaderStats() {
  document.getElementById('streak-icon').innerHTML = getIcon(state.streak > 0 ? 'flame' : 'flameOff', 'md');
  document.getElementById('streak-count').textContent = state.streak;
  document.getElementById('gem-count').textContent = pendingRewardGems > 0 ? pendingRewardBaseGems : state.gems;
  const freezePill = document.getElementById('freeze-stat-pill');
  if (state.streakFreezes > 0) {
    freezePill.classList.remove('hidden');
    document.getElementById('freeze-count').textContent = state.streakFreezes;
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
  state.streakFreezes += 1;
  saveState();
  playSound('gemHit', 2);
  updateHeaderStats();
  renderSettingsModal();
}
function changeDayResetHour(val) {
  const hour = parseInt(val, 10);
  if (!Number.isFinite(hour)) return;
  state.dayResetHour = hour;
  saveState();
  lastRenderedDate = getTodayStr();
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
  if (!document.getElementById('reward-modal').classList.contains('hidden')) {
    claimReward(true);
  } else if (!document.getElementById('schedule-modal').classList.contains('hidden')) {
    closeScheduleModal(true);
  } else if (!document.getElementById('editor-modal').classList.contains('hidden')) {
    closeEditorModal(true);
  } else if (!document.getElementById('settings-modal').classList.contains('hidden')) {
    closeSettingsModal(true);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const today = getTodayStr();
  if (lastRenderedDate && today !== lastRenderedDate) {
    lastRenderedDate = today;
    loadState();
    updateHeaderStats();
    render();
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