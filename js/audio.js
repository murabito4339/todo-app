/* audio.js : Web Audio API で合成する効果音 */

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
