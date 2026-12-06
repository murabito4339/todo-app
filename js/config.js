/* config.js : 定数・アプリ全体の状態（state）・グローバル変数 */

const STATE_KEY = 'study_quest_state_v1';
const MD_CACHE_KEY = 'study_quest_md_v1';
const FREEZE_COST = 50;
const WEEKLY_CYCLE_DAYS = 7;   // 「週1」タスク（優先度2）の周期。旧「隔日」（優先度1）もここにまとめた
const SUBJECT_DAILY_GEMS = 10; // 教科のDailyを全部終えたときのボーナス（1日1回）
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
