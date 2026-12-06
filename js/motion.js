/* motion.js : コードで動きを作る小さなモーションエンジン（ばね物理・放物運動・ノイズの揺らぎ）

   方針（なぜ CSS の @keyframes をやめたか）
   - 決まった曲線（同じ cubic-bezier）を全部に使うと、動きが一様になって「テンプレっぽく」見える。
     ここでは減衰ばね（stiffness / damping / mass）で動かすので、距離や初速によって動きが自然に変わる。
   - ばねは途中で何度たたいても（連打・連続着弾）不自然に巻き戻らない。速度が引き継がれる。
   - 待機中の揺れ（炎のゆらぎ・呼吸など）はサイン波ではなくノイズで作るので、同じ動きのくり返しにならない。
   - 時間は実時間（秒）で進めるので、60Hz / 120Hz の端末どちらでも同じ速さで動く。
   - 動きを減らす設定（prefers-reduced-motion）がオンなら、ばねは即座に目標値へ、待機中の揺れは動かさない。

   使い方
     Motion.set(el, { y: 20, opacity: 0 })                 すぐにその値にする
     await Motion.to(el, { y: 0, opacity: 1 }, Motion.springs.gentle)   ばねで目標値へ（止まったら resolve）
     Motion.kick(el, { scale: 6 })                          今の目標値のまま速度だけ加える（バウンド）
     await Motion.fall(el, { vy: -500, gravity: 2200 })     放物運動。y が 0 に戻ったら（着地）resolve
     Motion.idle(el, 'flicker', (t, dt) => ({ rotate: … }))  毎フレーム加算する揺れ（止めるまで続く）
     Motion.stopWithin(root)                                root 内の動きをすべて止める
*/

const Motion = (() => {
  // ---------- ばねのプリセット（減衰比 ζ = damping / (2√(stiffness·mass))） ----------
  const springs = {
    // 文字・カードの入場：行き過ぎない（ζ≈1）
    gentle: { stiffness: 170, damping: 26 },
    // 数字やUIの切り替え：素早く、ほんの少しだけ行き過ぎる（ζ≈0.67）
    snappy: { stiffness: 500, damping: 30 },
    // 着地・ポンと出る：お祝い用に少し弾む（ζ≈0.45）
    pop: { stiffness: 420, damping: 18 },
    // 蓋・腕などの付属パーツ：遅れて揺れが残る（フォロースルー, ζ≈0.37）
    wobbly: { stiffness: 260, damping: 12 },
    // ヘッダーの数字の跳ね：硬くて短い
    bump: { stiffness: 700, damping: 20 }
  };

  const reduced = () => (typeof prefersReducedMotion === 'function' ? prefersReducedMotion() : false);

  // ---------- 1次元ノイズ（滑らかなランダム。-1〜1） ----------
  function makeNoise(seed = Math.random() * 1000) {
    const table = new Float32Array(256);
    let s = Math.floor(seed * 9973) % 2147483647 || 1;
    for (let i = 0; i < 256; i++) {
      s = (s * 16807) % 2147483647;
      table[i] = (s / 2147483647) * 2 - 1;
    }
    const n1 = (t) => {
      const i = Math.floor(t);
      const f = t - i;
      const u = f * f * f * (f * (f * 6 - 15) + 10); // smootherstep
      return table[i & 255] * (1 - u) + table[(i + 1) & 255] * u;
    };
    // 2オクターブ重ねて、ゆっくりした大きな揺れ＋細かい揺れにする
    return (t) => n1(t) * 0.7 + n1(t * 2.3 + 31.7) * 0.3;
  }

  // ---------- 1本のばね ----------
  class Spring {
    constructor(value, cfg) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.configure(cfg);
    }
    configure(cfg = {}) {
      this.stiffness = cfg.stiffness ?? 300;
      this.damping = cfg.damping ?? 22;
      this.mass = cfg.mass ?? 1;
      // 止まったとみなす閾値（不透明度や倍率は細かく、px や角度は粗く）
      this.restDelta = cfg.restDelta ?? 0.001;
      this.restSpeed = cfg.restSpeed ?? 0.01;
    }
    step(dt) {
      // 半陰的オイラー法を細かい刻みで回す（硬いばねでも発散しない）
      const h = 1 / 480;
      let remain = dt;
      while (remain > 1e-6) {
        const d = Math.min(h, remain);
        const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
        this.velocity += (force / this.mass) * d;
        this.value += this.velocity * d;
        remain -= d;
      }
    }
    atRest() {
      return Math.abs(this.velocity) < this.restSpeed && Math.abs(this.value - this.target) < this.restDelta;
    }
  }

  // ---------- 要素ごとの状態（リグ） ----------
  const DEFAULTS = { x: 0, y: 0, rotate: 0, skewX: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1 };
  const REST = { x: 0.05, y: 0.05, rotate: 0.05, skewX: 0.05, scale: 0.001, scaleX: 0.001, scaleY: 0.001, opacity: 0.002 };
  const rigs = new Map(); // el -> rig
  const actors = new Set(); // 毎フレーム呼ぶもの
  let running = false;
  let lastTime = 0;

  function getRig(el) {
    let rig = rigs.get(el);
    if (!rig) {
      rig = { el, springs: {}, idles: new Map(), offsets: {}, waiters: [], hasOpacity: false };
      rigs.set(el, rig);
    }
    return rig;
  }

  function springFor(rig, prop) {
    if (!rig.springs[prop]) {
      rig.springs[prop] = new Spring(DEFAULTS[prop] ?? 0, { restDelta: REST[prop], restSpeed: REST[prop] * 4 });
    }
    return rig.springs[prop];
  }

  function value(rig, prop) {
    const s = rig.springs[prop];
    return s ? s.value : (DEFAULTS[prop] ?? 0);
  }

  function render(rig) {
    const o = rig.offsets;
    const x = value(rig, 'x') + (o.x || 0);
    const y = value(rig, 'y') + (o.y || 0);
    const r = value(rig, 'rotate') + (o.rotate || 0);
    const sk = value(rig, 'skewX') + (o.skewX || 0);
    const s = value(rig, 'scale') * (1 + (o.scale || 0));
    const sx = value(rig, 'scaleX') * (1 + (o.scaleX || 0)) * s;
    const sy = value(rig, 'scaleY') * (1 + (o.scaleY || 0)) * s;
    rig.el.style.transform =
      `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) skewX(${sk.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    if (rig.hasOpacity) rig.el.style.opacity = Math.max(0, Math.min(1, value(rig, 'opacity'))).toFixed(3);
  }

  // ---------- フレームループ ----------
  function ensureLoop() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    // タブ復帰などで dt が大きくなりすぎないようにする
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const t = now / 1000;

    actors.forEach((a) => {
      if (a.update(dt, t) === false) {
        actors.delete(a);
        if (a.done) a.done();
      }
    });

    rigs.forEach((rig) => {
      // 画面から外された要素（作り直したアイコンなど）は動きごと捨てる
      if (!rig.el.isConnected) {
        rigs.delete(rig.el);
        const w = rig.waiters; rig.waiters = [];
        w.forEach((fn) => fn());
        return;
      }
      let moving = false;
      for (const prop in rig.springs) {
        const s = rig.springs[prop];
        if (!s.atRest()) {
          s.step(dt);
          if (s.atRest()) { s.value = s.target; s.velocity = 0; }
          else moving = true;
        }
      }
      rig.offsets = {};
      rig.idles.forEach((fn) => {
        const off = fn(t, dt) || {};
        for (const k in off) rig.offsets[k] = (rig.offsets[k] || 0) + off[k];
      });
      if (moving || rig.idles.size || rig.dirty) render(rig);
      rig.dirty = false;
      if (!moving && rig.waiters.length) {
        const w = rig.waiters;
        rig.waiters = [];
        w.forEach((fn) => fn());
      }
    });

    const busy = actors.size > 0 || [...rigs.values()].some((r) => r.idles.size > 0 || Object.values(r.springs).some((s) => !s.atRest()));
    if (busy) requestAnimationFrame(loop);
    else running = false;
  }

  // ---------- 公開API ----------
  function origin(el, value, box = 'fill-box') {
    el.style.transformOrigin = value;
    el.style.transformBox = box;
  }

  function set(el, props) {
    const rig = getRig(el);
    for (const p in props) {
      const s = springFor(rig, p);
      s.value = s.target = props[p];
      s.velocity = 0;
      if (p === 'opacity') rig.hasOpacity = true;
    }
    render(rig);
    rig.dirty = true;
  }

  // ばねで目標値へ。cfg.velocity で初速（例: { scaleY: 6 }）を与えられる
  function to(el, props, cfg = springs.gentle) {
    const rig = getRig(el);
    for (const p in props) {
      const s = springFor(rig, p);
      s.configure({ ...cfg, restDelta: REST[p], restSpeed: REST[p] * 4 });
      s.target = props[p];
      if (cfg.velocity && cfg.velocity[p] != null) s.velocity += cfg.velocity[p];
      if (p === 'opacity') rig.hasOpacity = true;
    }
    if (reduced()) {
      for (const p in props) { const s = rig.springs[p]; s.value = s.target; s.velocity = 0; }
      render(rig);
      return Promise.resolve();
    }
    ensureLoop();
    return new Promise((resolve) => rig.waiters.push(resolve));
  }

  // 目標はそのままで速度だけ足す（連打してもきれいに積み重なる）
  function kick(el, velocities, cfg = springs.bump) {
    if (reduced()) return;
    const rig = getRig(el);
    for (const p in velocities) {
      const s = springFor(rig, p);
      s.configure({ ...cfg, restDelta: REST[p], restSpeed: REST[p] * 4 });
      s.velocity += velocities[p];
    }
    ensureLoop();
  }

  // 放物運動（y は下が正）。上に投げて、y が floor に戻ったら着地として resolve する
  function fall(el, { vy = -400, vx = 0, gravity = 2200, floor = 0, onFrame } = {}) {
    const rig = getRig(el);
    const sy = springFor(rig, 'y');
    const sx = springFor(rig, 'x');
    if (reduced()) {
      sy.value = sy.target = floor; sy.velocity = 0;
      render(rig);
      return Promise.resolve(0);
    }
    return new Promise((resolve) => {
      let v = vy;
      const actor = {
        el,
        update(dt) {
          v += gravity * dt;
          sy.value += v * dt;
          sy.target = sy.value; sy.velocity = 0;
          sx.value += vx * dt; sx.target = sx.value;
          if (onFrame) onFrame(v);
          rig.dirty = true;
          if (v > 0 && sy.value >= floor) {
            sy.value = sy.target = floor;
            actor.landSpeed = v;
            return false;
          }
          return true;
        },
        done() { resolve(actor.landSpeed || 0); }
      };
      actors.add(actor);
      ensureLoop();
    });
  }

  // 自由に飛ぶ（割れた盾の破片など）。着地はしない。duration 秒で終わる
  function fling(el, { vx = 0, vy = 0, vr = 0, gravity = 1400, duration = 0.6, fadeFrom = 0.3 } = {}) {
    const rig = getRig(el);
    if (reduced()) { set(el, { opacity: 0 }); return Promise.resolve(); }
    const sx = springFor(rig, 'x'), sy = springFor(rig, 'y'), sr = springFor(rig, 'rotate'), so = springFor(rig, 'opacity');
    rig.hasOpacity = true;
    return new Promise((resolve) => {
      let age = 0;
      const startOpacity = so.value;
      actors.add({
        el,
        update(dt) {
          age += dt;
          vy += gravity * dt;
          sx.value = sx.target = sx.value + vx * dt;
          sy.value = sy.target = sy.value + vy * dt;
          sr.value = sr.target = sr.value + vr * dt;
          const k = Math.max(0, (age / duration - fadeFrom) / (1 - fadeFrom));
          so.value = so.target = startOpacity * (1 - k);
          rig.dirty = true;
          return age < duration;
        },
        done: resolve
      });
      ensureLoop();
    });
  }

  // 0→1 の進み具合で任意の値を動かす（線の描画など、ばねにしにくいもの用）
  function tween(duration, onUpdate, ease = easeOutCubic, el = null) {
    if (reduced() || duration <= 0) { onUpdate(1); return Promise.resolve(); }
    return new Promise((resolve) => {
      let age = 0;
      actors.add({
        el,
        update(dt) {
          age += dt;
          const p = Math.min(1, age / duration);
          onUpdate(ease(p));
          return p < 1;
        },
        done: resolve
      });
      ensureLoop();
    });
  }

  // 毎フレーム呼ばれ、戻り値のオフセット（{ y, rotate, scaleY, … }）を加算する
  function idle(el, name, fn) {
    if (reduced()) return () => {};
    const rig = getRig(el);
    rig.idles.set(name, fn);
    ensureLoop();
    return () => { rig.idles.delete(name); rig.dirty = true; };
  }

  function stopIdle(el, name) {
    const rig = rigs.get(el);
    if (!rig) return;
    if (name) rig.idles.delete(name); else rig.idles.clear();
    rig.dirty = true;
  }

  // root の中の動きをすべて止める（画面を閉じたとき用）。待っている Promise は解放する
  function stopWithin(root) {
    rigs.forEach((rig) => {
      if (root.contains(rig.el)) {
        rig.idles.clear();
        for (const p in rig.springs) { const s = rig.springs[p]; s.value = s.target; s.velocity = 0; }
        const w = rig.waiters; rig.waiters = [];
        w.forEach((fn) => fn());
      }
    });
    actors.forEach((a) => {
      if (a.el && root.contains(a.el)) { actors.delete(a); if (a.done) a.done(); }
    });
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 60) : ms));
  }

  function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function easeInOutSine(p) { return -(Math.cos(Math.PI * p) - 1) / 2; }

  const rand = (a, b) => a + Math.random() * (b - a);

  return { springs, set, to, kick, fall, fling, tween, idle, stopIdle, stopWithin, wait, origin, makeNoise, rand, easeOutCubic, easeInOutSine, reduced };
})();
