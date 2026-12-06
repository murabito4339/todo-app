const SVG_PATHS = {
  // 立体ブルーGem（多面カット）
  gem: `<svg viewBox="0 0 32 32" fill="none">
    <polygon points="16,2 28,11 23,28 9,28 4,11" fill="#1CB0F6"/>
    <polygon points="16,2 28,11 16,13 4,11" fill="#7CE0FF"/>
    <polygon points="16,2 16,13 4,11" fill="#B8F0FF"/>
    <polygon points="4,11 16,13 9,28" fill="#1899D6"/>
    <polygon points="28,11 16,13 23,28" fill="#0F7BB0"/>
    <polygon points="16,13 23,28 9,28" fill="#1CB0F6"/>
    <circle cx="10" cy="8" r="1.5" fill="#FFFFFF"/>
  </svg>`,

  // 燃える炎（ストリーク用）
  flame: `<svg viewBox="0 0 32 32" fill="none">
    <path d="M16.5 2C16.5 2 25 8.5 25 18C25 24 21 29 16 29C11 29 7 24.5 7 18.5C7 14 9.5 10.5 11.5 8.5C11.5 11.5 13 13 13 13C13 13 13.5 7 16.5 2Z" fill="#FF9600"/>
    <path d="M16 12C16 12 20.5 16 20.5 21C20.5 24.5 18.5 27 16 27C13.5 27 11.5 24.5 11.5 21C11.5 17.5 14 14.5 16 12Z" fill="#FFC800"/>
    <path d="M16 18C16 18 18 20 18 22.5C18 24.5 17 25.5 16 25.5C15 25.5 14 24.5 14 22.5C14 20.5 16 18 16 18Z" fill="#FFF4B8"/>
  </svg>`,

  // 消えた炎（ストリーク0の時）
  flameOff: `<svg viewBox="0 0 32 32" fill="none">
    <path d="M16.5 2C16.5 2 25 8.5 25 18C25 24 21 29 16 29C11 29 7 24.5 7 18.5C7 14 9.5 10.5 11.5 8.5C11.5 11.5 13 13 13 13C13 13 13.5 7 16.5 2Z" fill="#D4D4D4"/>
    <path d="M16 12C16 12 20.5 16 20.5 21C20.5 24.5 18.5 27 16 27C13.5 27 11.5 24.5 11.5 21C11.5 17.5 14 14.5 16 12Z" fill="#E5E5E5"/>
  </svg>`,

  // ホーム・集計・非二値ログ用アイコン
  home: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3 10.5L12 3L21 10.5V20C21 20.8 20.3 21.5 19.5 21.5H14.5V15H9.5V21.5H4.5C3.7 21.5 3 20.8 3 20V10.5Z" fill="#58CC02" stroke="#46A302" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 3L21 10.5H18L12 5.5L6 10.5H3L12 3Z" fill="#89E219"/>
  </svg>`,

  crown: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3 17L5 7L9.5 11.5L12 5L14.5 11.5L19 7L21 17H3Z" fill="#FFC800" stroke="#CC7800" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="4" y="17" width="16" height="3" rx="1.5" fill="#FF9600"/>
  </svg>`,

  clock: `<svg viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="10" r="8" fill="#E8F8FE" stroke="#1CB0F6" stroke-width="2"/>
    <path d="M10 6V10.5L13 12.5" stroke="#0F7BB0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  notebook: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="5" y="3" width="15" height="18" rx="3" fill="#FFF7E0" stroke="#FF9600" stroke-width="2"/>
    <path d="M9 8H16M9 12H16M9 16H13" stroke="#CC7800" stroke-width="2" stroke-linecap="round"/>
    <path d="M3.5 7H6.5M3.5 12H6.5M3.5 17H6.5" stroke="#FF9600" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  sparkles: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 2L14 9L21 11L14 13L12 20L10 13L3 11L10 9L12 2Z" fill="#FFC800"/>
    <path d="M19 3L19.8 5.2L22 6L19.8 6.8L19 9L18.2 6.8L16 6L18.2 5.2L19 3Z" fill="#FF9600"/>
  </svg>`,

  checkCircle: `<svg viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="10" r="8.5" fill="#1CB0F6"/>
    <path d="M6.5 10.2L9 12.7L14 7.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  // UIアイコン
  soundOn: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 9H8L14 4V20L8 15H4V9Z" fill="#1CB0F6"/>
    <path d="M17 8.5C18.2 9.7 18.2 14.3 17 15.5" stroke="#1CB0F6" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M19.5 6C22 8.8 22 15.2 19.5 18" stroke="#1CB0F6" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,

  soundOff: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 9H8L14 4V20L8 15H4V9Z" fill="#AFAFAF"/>
    <path d="M17 9L21 15M21 9L17 15" stroke="#FF4B4B" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,

  calendar: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="3" y="5" width="18" height="16" rx="4" fill="#FFFFFF" stroke="currentColor" stroke-width="2.2"/>
    <path d="M3 9.5H21" stroke="currentColor" stroke-width="2.2"/>
    <path d="M8 3V6M16 3V6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="8.5" cy="14" r="1.5" fill="#FF4B4B"/>
    <circle cx="15.5" cy="14" r="1.5" fill="#58CC02"/>
  </svg>`,

  edit: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 20H8L19 9L15 5L4 16V20Z" fill="#FFC800" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M13.5 6.5L17.5 10.5" stroke="currentColor" stroke-width="2"/>
  </svg>`,

  target: `<svg viewBox="0 0 28 28" fill="none">
    <circle cx="14" cy="14" r="11" fill="#FFFFFF"/>
    <circle cx="14" cy="14" r="7.5" fill="#FF4B4B"/>
    <circle cx="14" cy="14" r="4" fill="#FFFFFF"/>
    <circle cx="14" cy="14" r="2" fill="#FF4B4B"/>
  </svg>`,

  eye: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M2 12C4.5 7 8 5 12 5C16 5 19.5 7 22 12C19.5 17 16 19 12 19C8 19 4.5 17 2 12Z" fill="#FFFFFF" stroke="currentColor" stroke-width="2.2"/>
    <circle cx="12" cy="12" r="3" fill="currentColor"/>
  </svg>`,

  folder: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3 6C3 4.9 3.9 4 5 4H10L12 6.5H19C20.1 6.5 21 7.4 21 8.5V18C21 19.1 20.1 20 19 20H5C3.9 20 3 19.1 3 18V6Z" fill="#FFC800" stroke="#CC7800" stroke-width="1.8"/>
  </svg>`,

  // 優先度用アイコン
  bolt: `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" fill="#FF4B4B" stroke="#CC2929" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 12C4 7.6 7.6 4 12 4C15.2 4 17.9 5.9 19.2 8.6M20 4V9H15" stroke="#1CB0F6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 12C20 16.4 16.4 20 12 20C8.8 20 6.1 18.1 4.8 15.4M4 20V15H9" stroke="#1CB0F6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  week: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="4" fill="#F3E8FF" stroke="#CE82FF" stroke-width="2.2"/><path d="M3 9H21" stroke="#CE82FF" stroke-width="2.2"/><circle cx="8" cy="14" r="1.8" fill="#A855F7"/><circle cx="12" cy="14" r="1.8" fill="#A855F7"/><circle cx="16" cy="14" r="1.8" fill="#A855F7"/></svg>`,
  mountain: `<svg viewBox="0 0 24 24" fill="none"><path d="M2 20L9.5 6L14.5 14L17.5 10L22 20H2Z" fill="#FF9600"/><path d="M9.5 6L12 10.5L9.5 11.5L7 10.5L9.5 6Z" fill="#FFF4B8"/><path d="M9.5 2V6" stroke="#FF4B4B" stroke-width="2" stroke-linecap="round"/><path d="M9.5 2L14 3.8L9.5 5.5V2Z" fill="#FF4B4B"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none"><path d="M6 4H18V10C18 13.3 15.3 16 12 16C8.7 16 6 13.3 6 10V4Z" fill="#FFC800"/><path d="M6 6H3.5C3.5 9.5 5 11 6 11M18 6H20.5C20.5 9.5 19 11 18 11" stroke="#FF9600" stroke-width="2" stroke-linecap="round"/><path d="M12 16V19M8 20H16" stroke="#CC7800" stroke-width="2.5" stroke-linecap="round"/></svg>`,

  // 教科別アイコン
  math: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 20L20 4V20H4Z" fill="#1CB0F6"/><path d="M10 16H16V10L10 16Z" fill="#FFFFFF"/></svg>`,
  mathOly: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="13" r="8" fill="#FFC800"/><circle cx="12" cy="13" r="5.5" fill="#FF9600"/><path d="M12 8.5L13.4 11.3L16.5 11.8L14.2 14L14.8 17L12 15.6L9.2 17L9.8 14L7.5 11.8L10.6 11.3L12 8.5Z" fill="#FFF4B8"/><path d="M8 3L10 6M16 3L14 6" stroke="#FF4B4B" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  infoOly: `<svg viewBox="0 0 24 24" fill="none"><rect x="2" y="4" width="20" height="16" rx="4" fill="#3C3C3C"/><path d="M6.5 9.5L10 12L6.5 14.5" stroke="#58CC02" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 15H17" stroke="#1CB0F6" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  english: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="14" rx="4" fill="#58CC02"/><path d="M8 18L6 22L12 18" fill="#58CC02"/><path d="M9.5 14L12 7.5L14.5 14M10.3 12H13.7" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  physics: `<svg viewBox="0 0 24 24" fill="none"><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)" stroke="#1CB0F6" stroke-width="2"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)" stroke="#CE82FF" stroke-width="2"/><circle cx="12" cy="12" r="2.8" fill="#FF9600"/></svg>`,
  chemistry: `<svg viewBox="0 0 24 24" fill="none"><path d="M9 3H15M10 3V8.5L5.5 17.5C4.8 19 5.8 20.5 7.5 20.5H16.5C18.2 20.5 19.2 19 18.5 17.5L14 8.5V3" stroke="#4B5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 15.5H16.8L18 18C18.3 18.8 17.7 19.5 16.8 19.5H7.2C6.3 19.5 5.7 18.8 6 18L7.2 15.5Z" fill="#58CC02"/></svg>`,
  classics: `<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="4" width="14" height="16" rx="2" fill="#FFF4D6" stroke="#CC7800" stroke-width="2"/><path d="M9 8V16M15 8V16" stroke="#CC7800" stroke-width="2" stroke-linecap="round"/><rect x="3" y="3" width="18" height="3" rx="1.5" fill="#FF9600"/></svg>`,
  bl4s: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#1E1B4B"/><path d="M3 12H21" stroke="#38BDF8" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="#FFC800"/><circle cx="7" cy="8" r="1.3" fill="#CE82FF"/><circle cx="17" cy="16" r="1.3" fill="#58CC02"/></svg>`,
  research: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 5C6 4 9 4.5 12 6C15 4.5 18 4 21 5V18C18 17 15 17.5 12 19C9 17.5 6 17 3 18V5Z" fill="#CE82FF" stroke="#8942B8" stroke-width="2" stroke-linejoin="round"/><path d="M12 6V19" stroke="#8942B8" stroke-width="2"/></svg>`,

  // ステータス用ミニアイコン
  checkBadge: `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="9" fill="#58CC02"/><path d="M6 10.2L8.8 13L14.2 7.5" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chart: `<svg viewBox="0 0 20 20" fill="none"><path d="M3 15L8 10L11.5 13L17 6" stroke="#FF9600" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 6H17V10" stroke="#FF9600" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  sprout: `<svg viewBox="0 0 20 20" fill="none"><path d="M10 17V9" stroke="#58CC02" stroke-width="2.2" stroke-linecap="round"/><path d="M10 10C10 6 13.5 4 16.5 4.5C16.5 8 14 10.5 10 10Z" fill="#58CC02"/><path d="M10 12C10 8.5 7 6.5 3.5 7C3.5 10.5 6 12.5 10 12Z" fill="#89E219"/></svg>`,
  rest: `<svg viewBox="0 0 20 20" fill="none"><path d="M4 9H14V13C14 15.8 11.8 18 9 18C6.2 18 4 15.8 4 13V9Z" fill="#1CB0F6"/><path d="M14 10H16C17.1 10 17.5 11 17.5 12C17.5 13 17.1 14 16 14H14" stroke="#1899D6" stroke-width="2"/></svg>`,

  // すべてタブ用アイコン
  layers: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 3L3 8L12 13L21 8L12 3Z" fill="#1CB0F6"/>
    <path d="M3 12.5L12 17.5L21 12.5" stroke="#1899D6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3 16.5L12 21.5L21 16.5" stroke="#58CC02" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  settings: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M10.4 3H13.6L14.2 5.4C14.8 5.6 15.4 5.9 15.9 6.3L18.2 5.4L19.8 8.2L17.9 9.8C18 10.5 18 11.2 17.9 11.9L19.8 13.5L18.2 16.3L15.9 15.4C15.4 15.8 14.8 16.1 14.2 16.3L13.6 18.7H10.4L9.8 16.3C9.2 16.1 8.6 15.8 8.1 15.4L5.8 16.3L4.2 13.5L6.1 11.9C6 11.2 6 10.5 6.1 9.8L4.2 8.2L5.8 5.4L8.1 6.3C8.6 5.9 9.2 5.6 9.8 5.4L10.4 3Z" fill="#777777"/>
    <circle cx="12" cy="10.85" r="3" fill="#FFFFFF"/>
  </svg>`,

  shield: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 2.5L4 6V11.8C4 16.7 7.4 20.9 12 22C16.6 20.9 20 16.7 20 11.8V6L12 2.5Z" fill="#1CB0F6" stroke="#0F7BB0" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 5.2L17.2 7.5V11.8C17.2 15.1 14.9 18.1 12 19.1V5.2Z" fill="#7CE0FF"/>
  </svg>`,

  download: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 4V15M12 15L7.5 10.5M12 15L16.5 10.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 18.5H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  upload: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 15V4M12 4L7.5 8.5M12 4L16.5 8.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 18.5H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  refresh: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 12C4 7.6 7.6 4 12 4C15.1 4 17.8 5.8 19.1 8.4M20 4V9H15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 12C20 16.4 16.4 20 12 20C8.9 20 6.2 18.2 4.9 15.6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`
};

function getIcon(name, extraClass = '') {
  const svg = SVG_PATHS[name] || SVG_PATHS.folder;
  return `<span class="svg-icon ${extraClass}">${svg}</span>`;
}

/* ==============================
   オリジナルマスコット「ホムラ」（炎の精）
   差し替えたい場合はこの関数の戻り値（SVG文字列）だけ変えればOK。
   mood: 'happy' | 'cheer' | 'relieved' | 'wow'
   ============================== */
function getMascotSvg(mood = 'happy') {
  const body = '#FF9600', bodyDark = '#CC7800', belly = '#FFC800', tip = '#FF4B4B';
  const armsDown = `
    <ellipse cx="22" cy="86" rx="9" ry="13" transform="rotate(25 22 86)" fill="${body}" stroke="${bodyDark}" stroke-width="3"/>
    <ellipse cx="98" cy="86" rx="9" ry="13" transform="rotate(-25 98 86)" fill="${body}" stroke="${bodyDark}" stroke-width="3"/>`;
  const armsUp = `
    <g class="mascot-arm-l"><ellipse cx="18" cy="56" rx="9" ry="14" transform="rotate(-30 18 56)" fill="${body}" stroke="${bodyDark}" stroke-width="3"/></g>
    <g class="mascot-arm-r"><ellipse cx="102" cy="56" rx="9" ry="14" transform="rotate(30 102 56)" fill="${body}" stroke="${bodyDark}" stroke-width="3"/></g>`;
  const eyesOpen = `
    <ellipse cx="46" cy="70" rx="9" ry="11" fill="#FFFFFF"/>
    <ellipse cx="74" cy="70" rx="9" ry="11" fill="#FFFFFF"/>
    <circle cx="48" cy="72" r="5.5" fill="#3C3C3C"/>
    <circle cx="76" cy="72" r="5.5" fill="#3C3C3C"/>
    <circle cx="50" cy="69" r="2" fill="#FFFFFF"/>
    <circle cx="78" cy="69" r="2" fill="#FFFFFF"/>`;
  const eyesHappy = `
    <path d="M38 72C41 64 51 64 54 72" stroke="#3C3C3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <path d="M66 72C69 64 79 64 82 72" stroke="#3C3C3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
  const eyesRelieved = `
    <path d="M38 70C41 75 51 75 54 70" stroke="#3C3C3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <path d="M66 70C69 75 79 75 82 70" stroke="#3C3C3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <path d="M88 52C92 56 92 60 88 62C84 60 84 56 88 52Z" fill="#7CE0FF"/>`;
  const mouthSmile = `<path d="M52 84C56 92 64 92 68 84Z" fill="#B91C1C" stroke="#3C3C3C" stroke-width="3" stroke-linejoin="round"/>`;
  const mouthBig = `<path d="M50 82C52 96 68 96 70 82Z" fill="#B91C1C" stroke="#3C3C3C" stroke-width="3" stroke-linejoin="round"/><path d="M54 89C58 86 62 86 66 89C64 93 56 93 54 89Z" fill="#FF8A8A"/>`;
  const mouthWow = `<ellipse cx="60" cy="88" rx="6" ry="7" fill="#B91C1C" stroke="#3C3C3C" stroke-width="3"/>`;
  const mouthSoft = `<path d="M53 86C57 90 63 90 67 86" stroke="#3C3C3C" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;

  const parts = {
    happy:    { arms: armsDown, eyes: eyesHappy,    mouth: mouthSmile },
    cheer:    { arms: armsUp,   eyes: eyesHappy,    mouth: mouthBig },
    relieved: { arms: armsDown, eyes: eyesRelieved, mouth: mouthSoft },
    wow:      { arms: armsUp,   eyes: eyesOpen,     mouth: mouthWow }
  }[mood] || {};

  return `
  <svg class="mascot-svg mood-${mood}" viewBox="0 0 120 130" fill="none">
    <ellipse cx="60" cy="124" rx="30" ry="5" fill="rgba(0,0,0,0.12)"/>
    ${parts.arms}
    <g class="mascot-body">
      <!-- 足 -->
      <ellipse cx="46" cy="116" rx="10" ry="6" fill="${bodyDark}"/>
      <ellipse cx="74" cy="116" rx="10" ry="6" fill="${bodyDark}"/>
      <!-- 炎の頭頂（3つの火の先） -->
      <path class="mascot-tip" d="M60 4C66 16 76 20 74 34L46 34C44 22 54 16 60 4Z" fill="${tip}"/>
      <path class="mascot-tip" d="M34 18C40 26 46 28 46 38L30 42C27 32 30 26 34 18Z" fill="${tip}"/>
      <path class="mascot-tip" d="M86 18C90 26 93 32 90 42L74 38C74 28 80 26 86 18Z" fill="${tip}"/>
      <!-- 胴体 -->
      <path d="M60 22C88 22 104 46 104 76C104 102 86 118 60 118C34 118 16 102 16 76C16 46 32 22 60 22Z" fill="${body}" stroke="${bodyDark}" stroke-width="4"/>
      <!-- おなか -->
      <path d="M60 80C78 80 88 92 86 104C80 112 70 115 60 115C50 115 40 112 34 104C32 92 42 80 60 80Z" fill="${belly}"/>
      <!-- ほっぺ -->
      <ellipse cx="34" cy="84" rx="7" ry="4.5" fill="#FF7A7A" opacity="0.75"/>
      <ellipse cx="86" cy="84" rx="7" ry="4.5" fill="#FF7A7A" opacity="0.75"/>
      ${parts.eyes}
      ${parts.mouth}
    </g>
  </svg>`;
}

// ストリーク画面用の大きな炎（3層を別々に揺らす）
function getBigFlameSvg(lit = true) {
  const c = lit
    ? { outer: '#FF9600', outerDark: '#E07B00', mid: '#FFC800', core: '#FFF4B8' }
    : { outer: '#D4D4D4', outerDark: '#BDBDBD', mid: '#E5E5E5', core: '#F2F2F2' };
  return `
  <svg class="big-flame-svg ${lit ? 'lit' : 'unlit'}" viewBox="0 0 120 140" fill="none">
    <g class="fl-outer">
      <path d="M62 4C62 4 104 32 104 82C104 114 84 134 60 134C36 134 16 114 16 84C16 62 28 46 38 36C38 50 46 58 46 58C46 58 46 28 62 4Z" fill="${c.outer}"/>
      <path d="M60 134C84 134 104 114 104 82C104 70 100 60 95 51C98 80 84 116 60 120Z" fill="${c.outerDark}"/>
    </g>
    <g class="fl-mid">
      <path d="M60 50C60 50 84 70 84 96C84 114 74 126 60 126C46 126 36 114 36 96C36 78 48 64 60 50Z" fill="${c.mid}"/>
    </g>
    <g class="fl-core">
      <path d="M60 82C60 82 72 92 72 106C72 116 66 121 60 121C54 121 48 116 48 106C48 96 60 82 60 82Z" fill="${c.core}"/>
    </g>
  </svg>`;
}

// Streak Freeze用の大きな氷の盾（左右に割れる2ピース構成）
function getBigShieldSvg() {
  const half = (side) => {
    const clip = side === 'l'
      ? 'M60 6L60 30L52 46L64 62L54 80L62 98L60 128L8 128L8 6Z'
      : 'M60 6L60 30L52 46L64 62L54 80L62 98L60 128L112 128L112 6Z';
    return `
    <g class="shield-half shield-half-${side}">
      <clipPath id="sq-shield-clip-${side}"><path d="${clip}"/></clipPath>
      <g clip-path="url(#sq-shield-clip-${side})">
        <path d="M60 8L104 22V60C104 92 84 114 60 124C36 114 16 92 16 60V22L60 8Z" fill="#1CB0F6" stroke="#1899D6" stroke-width="5" stroke-linejoin="round"/>
        <path d="M60 20L92 30V60C92 84 78 101 60 110C42 101 28 84 28 60V30L60 20Z" fill="#7CE0FF"/>
        <path d="M60 32V96M36 52L84 78M84 52L36 78" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
        <path d="M34 30L46 26L36 60Z" fill="#E6FAFF" opacity="0.8"/>
      </g>
    </g>`;
  };
  return `
  <svg class="big-shield-svg" viewBox="0 0 120 132" fill="none">
    ${half('l')}${half('r')}
    <path class="shield-crack" d="M60 30L52 46L64 62L54 80L62 98" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </svg>`;
}

// 宝箱SVG（蓋と本体が別グループでアニメーションする）
function getChestSvg(variant = 'gold') {
  const palettes = {
    gold:     { body: '#B45309', bodyDark: '#78350F', trim: '#FFC800', trimLight: '#FFF099', lid: '#D97706' },
    ruby:     { body: '#991B1B', bodyDark: '#7F1D1D', trim: '#FF4B4B', trimLight: '#FCA5A5', lid: '#DC2626' },
    sapphire: { body: '#1E40AF', bodyDark: '#1E3A8A', trim: '#1CB0F6', trimLight: '#93E4FF', lid: '#2563EB' }
  };
  const c = palettes[variant] || palettes.gold;

  return `
  <svg class="chest-svg" viewBox="0 0 140 130" fill="none">
    <!-- 宝箱内部の光の柱（開くと出現） -->
    <polygon class="chest-beam" points="32,68 108,68 130,5 10,5" fill="#FFF7AE" opacity="0"/>

    <!-- 宝箱の本体（下箱） -->
    <g class="chest-body-group">
      <!-- 影 -->
      <ellipse cx="70" cy="118" rx="48" ry="8" fill="rgba(0,0,0,0.12)"/>
      <!-- 箱のベース -->
      <rect x="24" y="64" width="92" height="50" rx="10" fill="${c.body}" stroke="${c.bodyDark}" stroke-width="4"/>
      <!-- 暗い内部 -->
      <rect x="28" y="62" width="84" height="12" rx="4" fill="#3B1A08"/>
      <!-- 縦バンド（左・右） -->
      <rect x="36" y="64" width="12" height="50" fill="${c.trim}"/>
      <rect x="92" y="64" width="12" height="50" fill="${c.trim}"/>
      <!-- 上縁の枠 -->
      <rect x="22" y="62" width="96" height="10" rx="4" fill="${c.trimLight}" stroke="${c.bodyDark}" stroke-width="3"/>
      <!-- 鍵穴プレート -->
      <rect x="61" y="68" width="18" height="22" rx="5" fill="${c.trimLight}" stroke="${c.bodyDark}" stroke-width="3"/>
      <circle cx="70" cy="77" r="3" fill="${c.bodyDark}"/>
      <path d="M68.5 78H71.5L72.5 85H67.5L68.5 78Z" fill="${c.bodyDark}"/>
    </g>

    <!-- 宝箱の蓋（アニメーションでパカッと開く！） -->
    <g class="chest-lid-group">
      <path d="M22 64V44C22 30 34 22 70 22C106 22 118 30 118 44V64H22Z" fill="${c.lid}" stroke="${c.bodyDark}" stroke-width="4"/>
      <!-- 蓋のハイライト -->
      <path d="M32 36C42 29 56 27 70 27C84 27 98 29 108 36" stroke="${c.trimLight}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
      <!-- 蓋の縦バンド -->
      <path d="M36 27V64H48V24C43 24.5 39 25.5 36 27Z" fill="${c.trim}"/>
      <path d="M92 24V64H104V27C101 25.5 97 24.5 92 24Z" fill="${c.trim}"/>
      <!-- 蓋の留め金 -->
      <rect x="63" y="54" width="14" height="12" rx="4" fill="${c.trimLight}" stroke="${c.bodyDark}" stroke-width="3"/>
    </g>
  </svg>`;
}