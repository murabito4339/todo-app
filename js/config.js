/* config.js : 定数・アプリ全体の状態（state）・グローバル変数 */

const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';
const FREEZE_COST = 50;
const WEEKLY_CYCLE_DAYS = 7;   // 「週1」タスク（優先度2）の周期。旧「隔日」（優先度1）もここにまとめた
const SUBJECT_DAILY_GEMS = 10; // 教科のDailyを全部終えたときのボーナス（1日1回）
const MODAL_IDS = ['reward-modal', 'celebrate-modal', 'schedule-modal', 'editor-modal', 'settings-modal', 'log-modal', 'weak-modal'];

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
  hideCompleted: true,        // 完了済みは既定で隠す
  expanded: {},               // 開いているセクション・教科（既定はすべて閉じる）
  doneLog: {},                // { 'YYYY-MM-DD': { タスクID: 回数 } } 教科ごとのストリーク・ヒートマップ用
  doneLogBackfilled: false,
  uiVersion: 3,
  tasks: {}
};

let currentMdText = '';
let currentVisibleCatKeys = [];
let activeSubject = '';      // 教科ストリークページで表示中の教科（空なら通常の一覧）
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

// ストリークの点火条件：その日に Daily を全部終えた教科（「数学」などのタブ）がこの数に届いたら炎がつく
// （Dailyのある教科がこれより少ない日は、その全部）
const STREAK_REQUIRED_SUBJECTS = 3;
// 「時間がない日は1教科で記録をつなぐ」（弱火）は、直近7日間でこの回数まで
const WEAK_SAVE_LIMIT = 2;
const WEAK_SAVE_WINDOW_DAYS = 7;
const WEAK_SAVE_HOLD_MS = 1500;   // 弱火ボタンの長押し時間

// 継続日数で変わる炎の色（min 日以上でその色）。色は Duolingo 風パレットから
const FLAME_TIERS = [
  { min: 1,   key: 'orange', ink: '#D96A00', name: 'オレンジの炎', outer: '#FF9600', outerDark: '#E07B00', mid: '#FFC800', core: '#FFF4B8', embers: ['#FF9600', '#FFC800', '#FF4B4B', '#FFF4B8'] },
  { min: 7,   key: 'red', ink: '#D63A3A',    name: '赤い炎',       outer: '#FF4B4B', outerDark: '#D63A3A', mid: '#FF9600', core: '#FFE27A', embers: ['#FF4B4B', '#FF9600', '#FFC800', '#FFE27A'] },
  { min: 30,  key: 'purple', ink: '#9B4FD6', name: '紫の炎',       outer: '#CE82FF', outerDark: '#A35BDF', mid: '#FF8AD8', core: '#FFF0FB', embers: ['#CE82FF', '#FF8AD8', '#F5D0FF', '#FFFFFF'] },
  { min: 100, key: 'blue', ink: '#0F7BB0',   name: '青い炎',       outer: '#1CB0F6', outerDark: '#1287C2', mid: '#7CE0FF', core: '#FFFFFF', embers: ['#1CB0F6', '#7CE0FF', '#DDF6FF', '#FFFFFF'] },
  { min: 365, key: 'gold', ink: '#A87800',   name: '金の炎',       outer: '#FFC800', outerDark: '#E0A000', mid: '#FFF099', core: '#FFFFFF', embers: ['#FFC800', '#FFF099', '#FFFFFF', '#FF9600'] }
];
let todayStreakProgress = { done: 0, required: STREAK_REQUIRED_SUBJECTS, total: 0, doneSubjects: [] };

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
