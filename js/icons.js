/* icons.js : 自作SVGアイコン（Duolingo風）
   描き方のルール
   - 線画ではなく「塗り」で描く。線を使うときは太め（2.2px以上）・角は丸く。
   - 立体感は「ベース色＋下側/右側に同系の濃い色（影）」で出す。丸やタイルは下に1〜1.5pxずらした濃い色を敷く。
   - ツヤは白の半透明（fill-opacity）で小さく入れる。
   - グラデーションと id 付きの要素（clipPath など）は使わない（複数配置でIDが衝突するため）。
   色: 緑 #58CC02/#58A700, 青 #1CB0F6/#1899D6, 赤 #FF4B4B/#EA2B2B, 橙 #FF9600/#CD7900,
       黄 #FFC800/#E5A800, 紫 #CE82FF/#A568CC, 灰 #AFAFAF/#8C8C8C, 濃灰 #4B4B4B/#2E2E2E */

const SVG_PATHS = {
  // ---- ステータス（Gem・ストリーク） ----
  gem: `<svg viewBox="0 0 32 32" fill="none">
    <path d="M9.5 4.5H22.5L28.5 12L16 28L3.5 12Z" fill="#1CB0F6" stroke="#1CB0F6" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M9.5 4.5H22.5L28.5 12H3.5Z" fill="#84D8FF" stroke="#84D8FF" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M16 12H28.5L16 28Z" fill="#1899D6"/>
    <path d="M12.5 4.5H19.5L21.5 12H10.5Z" fill="#B8EBFF"/>
    <path d="M8 8.5L9.5 6.5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  flame: `<svg viewBox="0 0 32 32" fill="none">
    <path d="M16.5 2.5C16.5 2.5 25.5 9 25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C10.7 29.5 6.5 25 6.5 19C6.5 14.5 9 11 11.5 9C11.5 12 13 13.5 13 13.5C13 13.5 13.5 7.5 16.5 2.5Z" fill="#FF9600"/>
    <path d="M25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C19 27 20.5 23.5 20 19.5C22 19.5 24 19 25.4 17.2Z" fill="#E08600"/>
    <path d="M16 12.5C16 12.5 21 16.5 21 21.5C21 25 18.8 27.5 16 27.5C13.2 27.5 11 25 11 21.5C11 18 13.7 15 16 12.5Z" fill="#FFC800"/>
    <path d="M16 18.5C16 18.5 18.2 20.5 18.2 23C18.2 24.8 17.2 26 16 26C14.8 26 13.8 24.8 13.8 23C13.8 21 16 18.5 16 18.5Z" fill="#FFF0A8"/>
    <path d="M10 16.5C9.6 17.8 9.5 19 9.6 20.2" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  flameOff: `<svg viewBox="0 0 32 32" fill="none">
    <path d="M16.5 2.5C16.5 2.5 25.5 9 25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C10.7 29.5 6.5 25 6.5 19C6.5 14.5 9 11 11.5 9C11.5 12 13 13.5 13 13.5C13 13.5 13.5 7.5 16.5 2.5Z" fill="#E5E5E5"/>
    <path d="M25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C19 27 20.5 23.5 20 19.5C22 19.5 24 19 25.4 17.2Z" fill="#D0D0D0"/>
    <path d="M16 12.5C16 12.5 21 16.5 21 21.5C21 25 18.8 27.5 16 27.5C13.2 27.5 11 25 11 21.5C11 18 13.7 15 16 12.5Z" fill="#F2F2F2"/>
  </svg>`,

  // ---- ナビ・見出し ----
  home: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 11.5L12 4.5L20 11.5V19A2 2 0 0 1 18 21H6A2 2 0 0 1 4 19Z" fill="#58CC02"/>
    <path d="M4 17.5H20V19A2 2 0 0 1 18 21H6A2 2 0 0 1 4 19Z" fill="#58A700"/>
    <rect x="9.5" y="13.5" width="5" height="7.5" rx="1.6" fill="#FFFFFF"/>
    <path d="M2.8 11.5L12 3.6L21.2 11.5" stroke="#58A700" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="6" y="11.5" width="2" height="3.5" rx="1" fill="#FFFFFF" fill-opacity="0.55"/>
  </svg>`,

  crown: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4 8.5L8.2 12.2L12 5.5L15.8 12.2L20 8.5L18.6 18H5.4Z" fill="#FFC800" stroke="#FFC800" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M5 15.5H19L18.6 18.6C18.5 19.4 17.9 20 17.1 20H6.9C6.1 20 5.5 19.4 5.4 18.6Z" fill="#E5A800"/>
    <circle cx="12" cy="5" r="2" fill="#FF4B4B"/>
    <circle cx="3.8" cy="8" r="1.8" fill="#FFC800"/>
    <circle cx="20.2" cy="8" r="1.8" fill="#FFC800"/>
    <circle cx="12" cy="13" r="1.5" fill="#1CB0F6"/>
    <path d="M7.2 14L8.3 12.6" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,

  clock: `<svg viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="11" r="8.3" fill="#1899D6"/>
    <circle cx="10" cy="9.6" r="8.3" fill="#1CB0F6"/>
    <circle cx="10" cy="9.6" r="5.8" fill="#FFFFFF"/>
    <path d="M10 6.6V9.8L12.3 11.2" stroke="#4B4B4B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  notebook: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="5" y="4.5" width="15" height="18" rx="3" fill="#CD7900"/>
    <rect x="5" y="3" width="15" height="18" rx="3" fill="#FF9600"/>
    <rect x="8.5" y="6" width="8.5" height="12" rx="1.6" fill="#FFF3D6"/>
    <path d="M10.6 9.4H15M10.6 12.2H15M10.6 15H13.2" stroke="#FF9600" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M3.8 7.5H6.5M3.8 12H6.5M3.8 16.5H6.5" stroke="#CD7900" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,

  sparkles: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M10.5 3.5L12.6 9.4L18.5 11.5L12.6 13.6L10.5 19.5L8.4 13.6L2.5 11.5L8.4 9.4Z" fill="#FFC800" stroke="#FFC800" stroke-width="2" stroke-linejoin="round"/>
    <path d="M2.5 11.5H18.5L12.6 13.6L10.5 19.5L8.4 13.6Z" fill="#E5A800"/>
    <path d="M18.5 2.5L19.5 4.8L21.8 5.8L19.5 6.8L18.5 9.1L17.5 6.8L15.2 5.8L17.5 4.8Z" fill="#FF9600" stroke="#FF9600" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M18.5 19L19.1 20.4L20.5 21L19.1 21.6L18.5 23L17.9 21.6L16.5 21L17.9 20.4Z" fill="#FFC800"/>
  </svg>`,

  checkCircle: `<svg viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="11" r="8.3" fill="#1899D6"/>
    <circle cx="10" cy="9.6" r="8.3" fill="#1CB0F6"/>
    <path d="M6.3 9.9L8.8 12.4L13.8 7.4" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  // ---- ヘッダー・UI ----
  soundOn: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3.5 9.5C3.5 8.7 4.2 8 5 8H8L12.4 4.3C13.1 3.7 14 4.2 14 5.1V18.9C14 19.8 13.1 20.3 12.4 19.7L8 16H5C4.2 16 3.5 15.3 3.5 14.5Z" fill="#1CB0F6"/>
    <path d="M3.5 12.6H14V18.9C14 19.8 13.1 20.3 12.4 19.7L8 16H5C4.2 16 3.5 15.3 3.5 14.5Z" fill="#1899D6"/>
    <path d="M17.2 9C18.4 10.6 18.4 13.4 17.2 15" stroke="#1CB0F6" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M19.8 6.5C22.2 9.4 22.2 14.6 19.8 17.5" stroke="#1CB0F6" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  soundOff: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3.5 9.5C3.5 8.7 4.2 8 5 8H8L12.4 4.3C13.1 3.7 14 4.2 14 5.1V18.9C14 19.8 13.1 20.3 12.4 19.7L8 16H5C4.2 16 3.5 15.3 3.5 14.5Z" fill="#AFAFAF"/>
    <path d="M3.5 12.6H14V18.9C14 19.8 13.1 20.3 12.4 19.7L8 16H5C4.2 16 3.5 15.3 3.5 14.5Z" fill="#8C8C8C"/>
    <path d="M17 9.5L21.5 14.5M21.5 9.5L17 14.5" stroke="#FF4B4B" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`,

  calendar: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="3" y="4.5" width="18" height="17" rx="4" fill="#D7D7D7"/>
    <rect x="3" y="4" width="18" height="16" rx="4" fill="#FFFFFF"/>
    <rect x="4" y="5" width="16" height="14" rx="3" fill="#FFFFFF" stroke="#E5E5E5" stroke-width="2"/>
    <path d="M3 8C3 5.8 4.8 4 7 4H17C19.2 4 21 5.8 21 8V9.5H3Z" fill="#FF4B4B"/>
    <path d="M8 2.6V5.8M16 2.6V5.8" stroke="#EA2B2B" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="6.5" y="12" width="3" height="2.6" rx="1" fill="#58CC02"/>
    <rect x="10.5" y="12" width="3" height="2.6" rx="1" fill="#AFAFAF"/>
    <rect x="14.5" y="12" width="3" height="2.6" rx="1" fill="#AFAFAF"/>
    <rect x="6.5" y="15.4" width="3" height="2.4" rx="1" fill="#AFAFAF"/>
    <rect x="10.5" y="15.4" width="3" height="2.4" rx="1" fill="#AFAFAF"/>
  </svg>`,

  edit: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M15.6 5.4L18.6 8.4L8.6 18.4L4.2 19.8L5.6 15.4Z" fill="#FFC800" stroke="#FFC800" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M17.1 6.9L18.6 8.4L8.6 18.4L7.1 16.9Z" fill="#E5A800"/>
    <path d="M5.6 15.4L8.6 18.4L4.2 19.8Z" fill="#FFE2B3" stroke="#FFE2B3" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M4.2 19.8L4.7 18.2L5.8 19.3Z" fill="#4B4B4B"/>
    <path d="M15.6 5.4L17 4C17.6 3.4 18.6 3.4 19.2 4L20 4.8C20.6 5.4 20.6 6.4 20 7L18.6 8.4Z" fill="#FF4B4B"/>
  </svg>`,

  target: `<svg viewBox="0 0 28 28" fill="none">
    <circle cx="14" cy="15.4" r="11" fill="#EA2B2B"/>
    <circle cx="14" cy="13.8" r="11" fill="#FF4B4B"/>
    <circle cx="14" cy="13.8" r="7.4" fill="#FFFFFF"/>
    <circle cx="14" cy="13.8" r="4" fill="#FF4B4B"/>
    <path d="M6.6 9.6C7.3 8.3 8.3 7.3 9.6 6.6" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  eye: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M2.2 12C4.8 7.3 8.2 5.4 12 5.4C15.8 5.4 19.2 7.3 21.8 12C19.2 16.7 15.8 18.6 12 18.6C8.2 18.6 4.8 16.7 2.2 12Z" fill="currentColor"/>
    <circle cx="12" cy="12" r="4.2" fill="#FFFFFF"/>
    <circle cx="12" cy="12" r="2.2" fill="currentColor"/>
  </svg>`,

  folder: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M3 6.5C3 5.1 4.1 4 5.5 4H9.3C9.9 4 10.4 4.2 10.8 4.6L12.2 6H18.5C19.9 6 21 7.1 21 8.5V17.5C21 18.9 19.9 20 18.5 20H5.5C4.1 20 3 18.9 3 17.5Z" fill="#E5A800"/>
    <path d="M3 10.5C3 9.1 4.1 8 5.5 8H18.5C19.9 8 21 9.1 21 10.5V17.5C21 18.9 19.9 20 18.5 20H5.5C4.1 20 3 18.9 3 17.5Z" fill="#FFC800"/>
    <rect x="5.5" y="10.5" width="5" height="2" rx="1" fill="#FFFFFF" fill-opacity="0.6"/>
  </svg>`,

  // ---- 優先度 ----
  bolt: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M13.5 2.5L4.5 13.5H11.5L10.5 21.5L19.5 10.5H12.5Z" fill="#FF4B4B" stroke="#FF4B4B" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12.5 10.5H19.5L10.5 21.5L11.5 13.5Z" fill="#EA2B2B" stroke="#EA2B2B" stroke-width="2" stroke-linejoin="round"/>
    <path d="M11.2 6.2L8.6 9.6" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  repeat: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4.5 12A7.5 7.5 0 0 1 18.3 8" stroke="#1CB0F6" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M19.6 3.8V8.6H14.8" stroke="#1CB0F6" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19.5 12A7.5 7.5 0 0 1 5.7 16" stroke="#1899D6" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M4.4 20.2V15.4H9.2" stroke="#1899D6" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  week: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="3" y="5.5" width="18" height="16.5" rx="4" fill="#A568CC"/>
    <rect x="3" y="4" width="18" height="16.5" rx="4" fill="#CE82FF"/>
    <rect x="5.5" y="9" width="13" height="9" rx="2" fill="#FFFFFF"/>
    <circle cx="8.8" cy="13.5" r="1.6" fill="#CE82FF"/>
    <circle cx="12" cy="13.5" r="1.6" fill="#CE82FF"/>
    <circle cx="15.2" cy="13.5" r="1.6" fill="#A568CC"/>
    <path d="M8 2.6V5.8M16 2.6V5.8" stroke="#A568CC" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  mountain: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M2.5 20.5L10 7L14.2 14L16.8 10.5L21.5 20.5Z" fill="#FF9600" stroke="#FF9600" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M10 7L14.2 14L13.2 20.5H10Z" fill="#CD7900"/>
    <path d="M16.8 10.5L21.5 20.5H16.8Z" fill="#CD7900" stroke="#CD7900" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M10 7L12.3 10.9L11 11.8L10 10.9L8.9 12L7.8 10.9Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round"/>
    <path d="M10 2.5V7" stroke="#777777" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M10.2 2.4L14.2 3.9L10.2 5.4Z" fill="#FF4B4B" stroke="#FF4B4B" stroke-width="1" stroke-linejoin="round"/>
  </svg>`,

  trophy: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M6.6 6.5H4.2C3.5 6.5 3 7 3.1 7.7C3.4 10 4.8 11.5 7 11.8M17.4 6.5H19.8C20.5 6.5 21 7 20.9 7.7C20.6 10 19.2 11.5 17 11.8" stroke="#E5A800" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M6 3.5H18V9.5A6 6 0 0 1 6 9.5Z" fill="#FFC800"/>
    <path d="M12 3.5H18V9.5A6 6 0 0 1 12 15.5Z" fill="#E5A800"/>
    <rect x="10.5" y="15" width="3" height="3.5" fill="#E5A800"/>
    <rect x="7" y="18" width="10" height="3.5" rx="1.5" fill="#CD7900"/>
    <rect x="8" y="5.5" width="2" height="5" rx="1" fill="#FFFFFF" fill-opacity="0.6"/>
  </svg>`,

  // ---- 教科（色付きの立体タイル＋白い記号） ----
  math: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#1899D6"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#1CB0F6"/>
    <path d="M6.5 7.5H17.5M9.6 7.5V16M14.4 7.5V14.2C14.4 15.4 15 16 16.2 16" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  mathOly: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#CD7900"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#FF9600"/>
    <path d="M7.4 4.6H10.6L12.9 9.6H9.7Z" fill="#FFF3D6"/>
    <path d="M16.6 4.6H13.4L11.1 9.6H14.3Z" fill="#FFFFFF"/>
    <circle cx="12" cy="13.4" r="4.6" fill="#FFC800" stroke="#FFFFFF" stroke-width="1.6"/>
    <path d="M12 10.9L12.8 12.5L14.5 12.7L13.2 13.9L13.6 15.6L12 14.8L10.4 15.6L10.8 13.9L9.5 12.7L11.2 12.5Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="0.6" stroke-linejoin="round"/>
  </svg>`,
  infoOly: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#2E2E2E"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#4B4B4B"/>
    <path d="M6.5 8L10 11.2L6.5 14.4" stroke="#89E219" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12.5 15H17.2" stroke="#84D8FF" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,
  english: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#58A700"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#58CC02"/>
    <path d="M8 16.2L12 6.2L16 16.2M9.5 12.7H14.5" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  physics: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#A568CC"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#CE82FF"/>
    <ellipse cx="12" cy="11.5" rx="7" ry="2.5" stroke="#FFFFFF" stroke-width="1.5"/>
    <ellipse cx="12" cy="11.5" rx="7" ry="2.5" transform="rotate(60 12 11.5)" stroke="#FFFFFF" stroke-width="1.5"/>
    <ellipse cx="12" cy="11.5" rx="7" ry="2.5" transform="rotate(-60 12 11.5)" stroke="#FFFFFF" stroke-width="1.5"/>
    <circle cx="12" cy="11.5" r="1.9" fill="#FFC800"/>
  </svg>`,
  chemistry: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#EA2B2B"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#FF4B4B"/>
    <path d="M10.5 6H13.5V9.6L16.9 15.6C17.4 16.5 16.8 17.6 15.7 17.6H8.3C7.2 17.6 6.6 16.5 7.1 15.6L10.5 9.6Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round"/>
    <path d="M8.6 13.6H15.4L16.4 15.4C16.7 16 16.3 16.7 15.6 16.7H8.4C7.7 16.7 7.3 16 7.6 15.4Z" fill="#FFB2B2"/>
    <path d="M9.4 5.6H14.6" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,
  classics: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#E5A800"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#FFC800"/>
    <path d="M17 5L12 10" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M12.6 9.4L10.6 11.4" stroke="#A86F00" stroke-width="3" stroke-linecap="round"/>
    <path d="M10.6 11.3C11.4 12 11.4 13.2 10.6 14.1C9.4 15.4 7.2 16.2 6.3 16.8C6.8 15.8 7.6 13.7 8.9 12.3C9.6 11.5 10 10.8 10.6 11.3Z" fill="#4B4B4B"/>
    <path d="M12.5 17H17.5" stroke="#A86F00" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  bl4s: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#1453A3"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#2B70C9"/>
    <path d="M5.5 11.5H9M15 11.5H18.5" stroke="#84D8FF" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M12 7L13.2 10.3L16.5 11.5L13.2 12.7L12 16L10.8 12.7L7.5 11.5L10.8 10.3Z" fill="#FFC800" stroke="#FFC800" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="16.5" cy="7.2" r="1.2" fill="#FFFFFF"/>
    <circle cx="7.5" cy="15.8" r="1.2" fill="#FFFFFF"/>
  </svg>`,
  research: `<svg viewBox="0 0 24 24" fill="none">
    <rect x="2" y="3.5" width="20" height="19" rx="5.5" fill="#E06AB5"/>
    <rect x="2" y="2" width="20" height="19" rx="5.5" fill="#FF86D0"/>
    <path d="M5.5 7C7.5 6.3 9.8 6.5 12 7.8C14.2 6.5 16.5 6.3 18.5 7V16.2C16.5 15.5 14.2 15.7 12 17C9.8 15.7 7.5 15.5 5.5 16.2Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M12 7.8V16.6" stroke="#FF86D0" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  // ---- ステータス用ミニアイコン ----
  checkBadge: `<svg viewBox="0 0 20 20" fill="none">
    <circle cx="10" cy="11" r="8.3" fill="#58A700"/>
    <circle cx="10" cy="9.6" r="8.3" fill="#58CC02"/>
    <path d="M6.3 9.9L8.8 12.4L13.8 7.4" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  chart: `<svg viewBox="0 0 20 20" fill="none">
    <path d="M3 15L7.8 10.2L11 13.2L16.4 7.4" stroke="#FF9600" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12.6 6.4H17.2V11" stroke="#FF9600" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  sprout: `<svg viewBox="0 0 20 20" fill="none">
    <path d="M10 17.5V10" stroke="#58A700" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M10 10.5C10 6.4 13.4 4 17 4.5C17 8.3 14.3 10.8 10 10.5Z" fill="#58CC02"/>
    <path d="M10 10.5C12.5 9.5 14.5 7.8 15.8 5.6C16.6 5.3 17 4.5 17 4.5C17 8.3 14.3 10.8 10 10.5Z" fill="#58A700"/>
    <path d="M10 12.5C10 9 7.2 6.8 3.5 7.2C3.5 10.8 6.1 13 10 12.5Z" fill="#89E219"/>
  </svg>`,
  rest: `<svg viewBox="0 0 20 20" fill="none">
    <path d="M14 11.2H15.6C16.8 11.2 17.6 12 17.6 13C17.6 14 16.8 14.8 15.6 14.8H14" stroke="#1899D6" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M3.5 9.5H14.5V14C14.5 16.2 12.7 18 10.5 18H7.5C5.3 18 3.5 16.2 3.5 14Z" fill="#1CB0F6"/>
    <path d="M3.6 15H14.4C14 16.7 12.4 18 10.5 18H7.5C5.6 18 4 16.7 3.6 15Z" fill="#1899D6"/>
    <path d="M7 3.5C6.3 4.5 7.7 5.3 7 6.5M10.8 3.5C10.1 4.5 11.5 5.3 10.8 6.5" stroke="#AFAFAF" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,

  // ---- すべてタブ ----
  layers: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 21L3.5 16.6L12 12.2L20.5 16.6Z" fill="#58CC02" stroke="#58CC02" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 17L3.5 12.6L12 8.2L20.5 12.6Z" fill="#FFC800" stroke="#FFC800" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 13L3.5 8.6L12 4.2L20.5 8.6Z" fill="#1CB0F6" stroke="#1CB0F6" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 13L20.5 8.6" stroke="#1899D6" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 17L20.5 12.6" stroke="#E5A800" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 21L20.5 16.6" stroke="#58A700" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  settings: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 2.6V6M12 18V21.4M2.6 12H6M18 12H21.4M5.4 5.4L7.8 7.8M16.2 16.2L18.6 18.6M5.4 18.6L7.8 16.2M16.2 7.8L18.6 5.4" stroke="#AFAFAF" stroke-width="4"/>
    <circle cx="12" cy="12" r="6.8" fill="#AFAFAF"/>
    <path d="M5.4 13.4C6 16.5 8.7 18.8 12 18.8C15.3 18.8 18 16.5 18.6 13.4Z" fill="#8C8C8C"/>
    <circle cx="12" cy="12" r="2.8" fill="#FFFFFF"/>
  </svg>`,

  shield: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 3L4.5 6.2V11.8C4.5 16.4 7.6 20.3 12 21.5C16.4 20.3 19.5 16.4 19.5 11.8V6.2Z" fill="#1CB0F6" stroke="#1CB0F6" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 3L19.5 6.2V11.8C19.5 16.4 16.4 20.3 12 21.5Z" fill="#1899D6" stroke="#1899D6" stroke-width="2" stroke-linejoin="round"/>
    <path d="M7.6 8.2V11.6C7.6 13.4 8.3 15 9.4 16.2" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  download: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 4V14.5M12 14.5L7.5 10M12 14.5L16.5 10" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 19H19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  upload: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M12 15V4.5M12 4.5L7.5 9M12 4.5L16.5 9" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 19H19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  refresh: `<svg viewBox="0 0 24 24" fill="none">
    <path d="M4.5 12A7.5 7.5 0 0 1 18.3 8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M19.6 3.8V8.6H14.8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19.5 12A7.5 7.5 0 0 1 5.7 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  // ---- 文字記号（✓ ▼）の置き換え：周りの文字色に合わせる ----
  check: `<svg viewBox="0 0 20 20" fill="none">
    <path d="M4.5 10.3L8.2 14L15.5 6.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  chevronDown: `<svg viewBox="0 0 20 20" fill="none">
    <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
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

// ストリーク画面用の大きな炎（3層＋左右の炎の舌を別々に揺らす）
// palette: FLAME_TIERS の1段（outer / outerDark / mid / core）。省略時はオレンジ
function getBigFlameSvg(lit = true, palette = null) {
  const p = palette || FLAME_TIERS[0];
  const c = lit
    ? { outer: p.outer, outerDark: p.outerDark, mid: p.mid, core: p.core }
    : { outer: '#D4D4D4', outerDark: '#BDBDBD', mid: '#E5E5E5', core: '#F2F2F2' };
  const licks = lit ? `
    <g class="fl-lick fl-lick-l"><path d="M42 92C26 84 20 64 26 44C30 60 38 66 48 72Z" fill="${c.outerDark}"/></g>
    <g class="fl-lick fl-lick-r"><path d="M78 92C94 84 100 64 94 44C90 60 82 66 72 72Z" fill="${c.outerDark}"/></g>` : '';
  return `
  <svg class="big-flame-svg ${lit ? 'lit' : 'unlit'}" viewBox="0 0 120 140" fill="none">
    ${licks}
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

// ヘッダー・ホーム用の小さな炎（継続日数の段階の色で塗る）
function getFlameIcon(palette = null, extraClass = '') {
  if (!palette) return getIcon('flameOff', extraClass);
  const p = palette;
  return `<span class="svg-icon ${extraClass}"><svg viewBox="0 0 32 32" fill="none">
    <path d="M16.5 2.5C16.5 2.5 25.5 9 25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C10.7 29.5 6.5 25 6.5 19C6.5 14.5 9 11 11.5 9C11.5 12 13 13.5 13 13.5C13 13.5 13.5 7.5 16.5 2.5Z" fill="${p.outer}"/>
    <path d="M25.5 18.5C25.5 24.5 21.3 29.5 16 29.5C19 27 20.5 23.5 20 19.5C22 19.5 24 19 25.4 17.2Z" fill="${p.outerDark}"/>
    <path d="M16 12.5C16 12.5 21 16.5 21 21.5C21 25 18.8 27.5 16 27.5C13.2 27.5 11 25 11 21.5C11 18 13.7 15 16 12.5Z" fill="${p.mid}"/>
    <path d="M16 18.5C16 18.5 18.2 20.5 18.2 23C18.2 24.8 17.2 26 16 26C14.8 26 13.8 24.8 13.8 23C13.8 21 16 18.5 16 18.5Z" fill="${p.core}"/>
    <path d="M10 16.5C9.6 17.8 9.5 19 9.6 20.2" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
  </svg></span>`;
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