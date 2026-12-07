# AGENT.md - Study Quest 開発引き継ぎ仕様書

このファイルは、AIコーディングアシスタントがこのプロジェクトの設計思想・仕様・制約を即座に理解し、一貫性を保ったまま機能追加や修正を行うためのドキュメントです。

---

## 1. プロジェクト概要
- **アプリ名**: Study Quest
- **目的**: 大学受験・数学オリンピック・情報オリンピック・BL4S・数学研究などの学習タスクを、外部Markdownファイル（`goals.md`）から読み込み、Androidスマホ（PWA）でゲーミフィケーション要素付きで進捗管理する。
- **ターゲット環境**: Android版 Google Chrome（PWAとしてホーム画面にインストールして `standalone` 動作）。GitHub Pages でホスティング。
- **技術スタック**: ビルドツール・外部JSライブラリ一切なしの **Pure HTML / CSS / Vanilla JavaScript** + **Canvas 2D** + **Web Audio API** + **SVG**。

---

## 2. ファイル構成と役割（関心の分離）
※ **`index.html` 内に目標データ（Markdown）をハードコードせず、必ず `goals.md` に分離すること。**

| ファイル / フォルダ | 役割 |
| :--- | :--- |
| `index.html` | UIの骨格。ステータスバー、進捗バー、各モーダル、全画面セレブレーション、`#fx-canvas`（最前面演出用）。CSS / JS の読み込み順もここで決まる。 |
| `css/` | 画面パーツごとのスタイル（下表）。 |
| `js/` | 機能ごとのスクリプト（下表）。ビルドなしの通常の `<script>` で、関数・変数はグローバルに共有される。 |
| `goals.md` | ユーザーの目標・タスクリスト本体（`fetch('./goals.md')` で読み込む）。 |
| `manifest.json` | PWAマニフェスト（`display: "standalone"`, `theme_color: "#ffffff"`。ヘッダーの白とそろえる）。 |
| `sw.js` | Service Worker（Network First戦略）。現在のキャッシュ名は `study-quest-v20`。 |
| `icon-192.png` / `icon-512.png` | PWAインストール要件用のアプリアイコン画像。 |

### `js/`（`index.html` での読み込み順）
| 順 | ファイル | 役割 |
| :---: | :--- | :--- |
| 1 | `config.js` | 定数（`STATE_KEY`, `FREEZE_COST`, `MODAL_IDS`, `STREAK_MILESTONES` など）、`state` の初期値、グローバル変数。**他のファイルより必ず先に読み込む。** |
| 2 | `utils.js` | `getTodayStr` などの日付計算、`escapeHtml`、`haptic`（振動）、`prefersReducedMotion`。 |
| 3 | `icons.js` | 自作SVGアイコン集（`SVG_PATHS`, `getIcon`）、宝箱（`getChestSvg`）、マスコット（`getMascotSvg`）、大きな炎（`getBigFlameSvg`）、氷の盾（`getBigShieldSvg`）。 |
| 4 | `storage.js` | `loadState` / `saveState`、活動ログ（`recordActivity`）、**Streak Freezeの自動消費**、バックアップの書き出し・読み込み。 |
| 5 | `audio.js` | Web Audio APIの効果音（`playSound`, `playTones`）。 |
| 2b | `motion.js` | 自作モーションエンジン（`Motion.to` ばね / `Motion.kick` 速度を足す / `Motion.fall` 放物運動 / `Motion.fling` / `Motion.idle` ノイズの揺れ / `Motion.stopWithin`）。 |
| 6 | `fx.js` | Canvasパーティクル（`spawnBurst`, `spawnEmbers`, `spawnIceShards`）と飛行Gem（`spawnFlyingGems`）。 |
| 6b | `scenes.js` | 演出ごとの動き（炎の点火とゆらぎ、マスコットのジャンプ・腕・呼吸、宝箱、盾、バッジの落下、数字ロール、チェックの線描き）。 |
| 7 | `markdown.js` | `goals.md` の取得・更新チェック・パース（`parseGoalsMd`）。 |
| 8 | `tasks.js` | 完了判定（`isTaskDoneNow`, `isEventToday`）、状態表示、チェック時の処理（`onToggleTask`）。 |
| 8b | `streak.js` | ストリークの点火条件（Dailyを全部終えた教科が `STREAK_REQUIRED_SUBJECTS` 個）、弱火（1教科で記録をつなぐ）の確認画面、炎の色の段階（`getFlameTier` / `getFlameEnergy`）、ヘッダーの炎と点火リング、Daily一覧の「今日の炎」カード。 |
| 9 | `render.js` | タスク一覧・ボトムナビ・バナーの描画（`render`）と表示切替。 |
| 10 | `home.js` | ホーム画面（Contributionsグラフ・継続サポート）。 |
| 10b | `subject.js` | 教科ストリークページ（`openSubjectPage` / `closeSubjectPage` / `renderSubjectPage`、`getSubjectStreakInfo`）。 |
| 11 | `log-modal.js` | 週1・中長期タスクの学習ログモーダル。 |
| 12 | `reward.js` | 宝箱モーダル（`giveReward`, `showRewardStep`, `claimReward`）とヘッダーへのGem飛行（`flyGemsToHeader`）。 |
| 13 | `celebration.js` | 演出キュー（`queueCelebration`）と全画面セレブレーション（`showCelebrateScreen`, `advanceCelebration`）。 |
| 14 | `header.js` | ヘッダーの数値更新（`updateHeaderStats`）、静的アイコンの初期化。 |
| 15 | `modals.js` | モーダル共通（`openModalEl` / `closeModalEl`）、予定・MD編集・設定・ショップ、戻るボタン（`popstate`）対応。 |
| 16 | `main.js` | `initApp` によるアプリ起動、日付変更の検知、Service Worker登録。**必ず最後に読み込む。** |

### `css/`
| ファイル | 役割 |
| :--- | :--- |
| `base.css` | カラー変数（`:root`）、リセット、`#fx-canvas`、SVGアイコンのサイズ。 |
| `buttons.css` | 立体ボタン（`.duo-btn` 系）。 |
| `header.css` | 上部ステータスバーとDaily進捗バー。 |
| `layout.css` | メイン領域・各種バナー・表示切替チップ・ボトムナビ。 |
| `tasks.css` | 3階層のタスク一覧。 |
| `modals.css` | モーダル共通・予定 / MD編集 / 設定・ショップ。 |
| `reward.css` | 宝箱モーダルとGem受け取り演出。 |
| `home.css` | ホーム画面とContributionsグラフ。 |
| `log-modal.css` | 週1・中長期カードと学習ログモーダル。 |
| `celebration.css` | 全画面セレブレーション（ストリーク / 節目 / Streak Freeze）。 |
| `streak.css` | ヘッダーの点火リング・「今日の炎」カード・弱火の確認画面・炎の色の段階ごとの背景。 |

### ファイルを追加・分割するときのルール
- 新しい `js/*.js` / `css/*.css` を作ったら、`index.html` の読み込みタグと `sw.js` の `URLS_TO_CACHE` の両方に追加する。
- トップレベルで他ファイルの変数を**読み込み時に**参照するコードは、参照先より後のファイルに置く（関数の中から呼ぶだけなら順番は関係ない）。
- HTMLの `onclick="..."` から呼ばれる関数があるため、ES Modules（`type="module"`）には変えない。変える場合は `window` への公開が必要。

---

## 3. デザイン＆実装の絶対ルール（AIへの制約）
1. **標準絵文字（Emoji）の使用禁止**:
   - UI・アイコン・ご褒美演出にはOS標準の絵文字を使わず、すべて `js/icons.js` 内の自作フラットポリゴンSVG（またはCanvas描画）を使用すること。
   - 新しいアイコンを追加する場合は `js/icons.js` の `SVG_PATHS` に追加する。
   - アイコンの描き方: 線画ではなく塗りで描き、下側・右側に同系の濃い色（影）を重ねて立体感を出す。教科アイコンは「色付きの立体タイル＋白い記号」で統一する（詳細は `js/icons.js` 冒頭のコメント）。`✓` `▼` などの文字記号も使わず、`check` / `chevronDown` アイコンを使う。
   - SVG内に `<linearGradient id="...">` を使うと、画面上に複数箇所配置・非表示切替した際にID衝突で透明になるバグが起きるため、**単色ポリゴンの塗り分け（フラット＆クリスプ表現）** を維持すること。
2. **Duolingo風UIテイストの維持**:
   - カラーパレット: Green `#58CC02`, Blue `#1CB0F6`, Gold `#FFC800`, Orange `#FF9600`, Red `#FF4B4B`, Purple `#CE82FF`, Border `#E5E5E5`。
   - **文字のコントラスト（WCAG AA 4.5:1）**: 明るいブランド色は面・枠・アイコンに使い、文字には `css/base.css` の文字用トークンを使う。明るい面の上の文字は `--on-bright`（#1F1F1F）、白背景の色付き文字は `--duo-green-ink` / `--duo-blue-ink` / `--duo-orange-ink` / `--duo-red-ink`。明るい緑・青・橙の上に白文字を載せない。
   - **タップ領域**: ボタンやタップできる要素は 48px 四方以上を確保する（見た目が小さいアイコンボタンは `::after` で領域だけ広げる）。
   - **ズーム禁止にしない**: viewport に `user-scalable=no` / `maximum-scale` を付けない。
   - ボタン・カードは角丸（`12px〜16px`）＋太めの下ボーダー（`border-bottom: 3px〜4px`）＋押下時 `translateY(2px)` の立体感を持たせる。
3. **日付処理のタイムゾーン注意**:
   - `toISOString()`（UTC）は使用禁止（日本時間で朝9時まで日付がズレるため）。必ず `js/utils.js` の `getTodayStr()`（`state.dayResetHour` 考慮済み・ローカルタイム基準の `YYYY-MM-DD` 文字列）を使うこと。
4. **Service Worker更新ルール**:
   - 新しいファイルを追加したり JS/CSS を大きく更新した際は、必ず `sw.js` の `CACHE_NAME`（例: `v6` → `v7`）を更新し、`URLS_TO_CACHE` に漏れがないか確認すること。

---

## 4. `goals.md` のパース仕様と階層表示
### パース仕様 (`parseGoalsMd`)
- `**テキスト**`: 画面上部の目標バナーに表示。
- `## 教科名`: 第2階層のカテゴリ名（`CATEGORY_ICON_MAP` と紐付け）。
- `- [ ] 内容 N`: タスク行。
  - `[pN]` タグまたは行末の数字 `N`（`0`〜`4`）を優先度として抽出（正規表現 `/^(.*?)([。．\)\）\s])([0-4])$/` により、全角・半角スペースや句点 `。`・カッコ直後の数字にも対応）。省略時は `0`。
  - `- [x]` で記述されたタスクは完了済みとして扱う。
  - 行頭に2文字以上の空白がある場合（`  - [ ] ...`）は `isSubtask = true`（第3階層のインデント表示）とし、親タスクの優先度を引き継ぐ。
- `  - 目標: 300ページ`（字下げあり・「目標:」で始まる）: 週1・長期タスクの全体の目標（`task.goal`）。説明には出さない。
- `  - テキスト`（字下げあり・チェックボックスなし）: 直前のタスクの説明（`task.detail`）。複数行は ` / ` でつなぐ。IDには含めない。カードではタスク名の下に1行で省略表示する。
- タスク名はカード上で最大2行に切る。名前は短くし、量や手順は説明に書く方針。
- 子タスクを持つ親は `isGroup = true`（`children` に子の配列）。親はチェックできず、`isTaskDoneNow` は子が全部終わったとき true。件数（ナビのバッジ・Daily進捗・教科の x / y・Daily全完了の判定・ピックアップ・教科ページ）には数えない。カードは `.group-card`（子の進捗バー付き）。
- 階層は2段まで（それ以上深い字下げも子タスク扱い）。
- タスクIDは親タスクが `${category}::${body}`、子タスクが `${category}::${parentBody}::${body}` で生成されるため、並び順を変えても進捗履歴は維持される（文言を変えると別タスク扱いになる）。

### 3階層UI構造
- **ボトムナビ**: `ホーム` / `0` Daily / `2` 週1 / `3` 中長期 の4つ（`state.activeFilter`）。「イベント」「すべて」「隔日」タブは廃止（旧 `1` は `2` に移行）。
  - 優先度4（定期イベント）は**ホーム画面の「イベント」欄**（`renderHomeEvents`、`js/home.js`）に出す。開催日はそこでチェックでき、ホームのタブに赤いバッジが付く。他のタブを見ているときは「本日開催」バナーからホームへ移動する。
  - 旧データの `activeFilter` が `'4'` ならホーム、`'all'` などならDailyに移行する（`migrateUiState`）。
- **第1階層**: 優先度ごとに1画面。セクション見出しは出さない。
- **第2階層**: 教科ボックス（`.category-group`）。該当セクション内のタスクを出現順にグルーピング。全完了で緑色表示。見出しは2つのボタンに分かれる：左の教科名で**教科ストリークページ**、右の「0 / 3」と矢印で開閉。
- **既定はすべて閉じる・完了済みを隠す**。開いている見出しだけを `state.expanded` に保存する（本日開催イベントのセクションは常に開く）。
- **第3階層**: タスクカード（`.task-card`）およびインデントされた子タスク（`.subtask`）。教科の中身（`.category-tasks`）は1段（左の細い線つき）、子タスクはさらに1段（L字の線で親とつなぐ）字下げする。

---

## 5. 重要度（0〜4）ロジックと日時判定
| 番号 | 種別 | 完了・リセット判定 | ご褒美・備考 |
| :---: | :--- | :--- | :--- |
| `0` | **Daily** | 当日完了で完了。日付が変わると自動リセット。 | **Dailyを全部終えた教科（「数学」などのタブ）が `STREAK_REQUIRED_SUBJECTS`（3）個**で🔥ストリーク+1（1日1回。Dailyのある教科が3つ未満の日は全部）。時間がない日は「1教科で記録をつなぐ」（弱火、7日間で2回まで）。全Daily完了は「パーフェクト」の全画面演出（`perfect`）→ **Gold宝箱 (+50 💎)**。教科のDailyを全部終えると `giveSubjectDailyBonus` で **+10 💎**（`state.subjectDailyRewards[教科] = 日付` で1日1回）。 |
| `2` | **週1** | `diffDays(lastDoneDate, today) < WEEKLY_CYCLE_DAYS`（7）で完了扱い。7日経過でリセット。旧 `1`（隔日）はパース時に `2` へ読み替える。 | 残り2日から表示。 |
| `3` | **中長期** | 自動リセットなし（`donePermanent` で完了）。 | 「+1 進捗」ボタンで進捗回数を加算し **Sapphire宝箱 (+15 💎)**。完全達成で **(+60 💎)**。 |
| `4` | **周期イベント** | 当日のみ完了。翌日リセット。 | `OMC`: `state.omcDate` 一致日で当日昇格。<br>`ABC`: `state.abcDate` 一致日（未設定時は毎週土曜）で当日昇格。<br>当日チェックで **Ruby宝箱 (+40 💎)**。 |

---

## 6. 状態管理（`localStorage`）
- `study_quest_state_v1`:
  ```json
  {
    "gems": 0,
    "streak": 0,
    "streakFreezes": 0,
    "lastStreakDate": "YYYY-MM-DD",
    "dailyRewardDate": "YYYY-MM-DD",
    "dayResetHour": 4,
    "soundEnabled": true,
    "isCustomMd": false,
    "omcDate": "YYYY-MM-DD",
    "abcDate": "YYYY-MM-DD",
    "activeFilter": "0",
    "hideCompleted": true,
    "expanded": {},
    "doneLog": { "YYYY-MM-DD": { "教科::タスク名": 1 } },
    "uiVersion": 3,
    "bestStreak": 0,
    "activityLog": { "YYYY-MM-DD": { "count": 0, "dailyDone": false, "notes": 0, "frozen": false } },
    "pendingFreezeNotice": { "used": 1, "before": 2, "after": 1, "dates": ["YYYY-MM-DD"], "streak": 12 },
    "tasks": {
      "教科::タスク名": { "lastDoneDate": "YYYY-MM-DD", "steps": 0, "donePermanent": false }
    }
  }
  ```
- `activityLog[日付].dailyDone` はストリークが続いた日（Dailyを全部終えた教科が規定数、または弱火）、`perfect` はDailyを全部完了した日。
- `activityLog[日付].frozen` はStreak Freezeで守った日（カレンダーとContributionsで水色表示）。
- `pendingFreezeNotice` は `loadState()` でフリーズを消費したときだけ入り、起動後に「記録を守りました」画面を出したら削除される。
- `study_quest_md_v1`: アプリ内で編集または `fetch('./goals.md')` で取得したMarkdownテキストのキャッシュ。

---

## 7. 演出仕様

### 7-1. 演出キュー
演出はすべて `queueCelebration(step)` に積み、1つ終わるごとに次を再生する（`finishCelebration()`）。
`giveReward()` もキュー経由で宝箱を出すため、宝箱 → ストリーク → 節目の順番が崩れない。

| `step.type` | 画面 | 発生タイミング |
| :--- | :--- | :--- |
| `reward` | 宝箱モーダル | Daily全完了（パーフェクト）・中長期達成・イベント参加など |
| `streak` | ストリーク画面（炎の点火 → 数字ロール → 今週カレンダーの今日が埋まる） | その日最初のDaily完了でストリーク+1 |
| `perfect` | Dailyパーフェクト（トロフィー → 教科のチェックが順に点灯 → 紙吹雪） | Daily全完了。この後にGold宝箱 |
| `milestone` | 節目画面（マスコット＋バッジ＋ボーナスGem） | ストリークが `STREAK_MILESTONES` の日数に到達 |
| `freezeUsed` | 氷の盾が割れる → 休んだ日が氷マスに → 残数が減る | 起動時・日付変更時に `pendingFreezeNotice` があれば |
| `freezeBought` | 盾が回転して装備される | ショップで購入 |

- ストリーク画面を見せるまで、ヘッダーの数字は `displayStreakOverride` で前の値のまま据え置く（フリーズ数は `displayFreezeOverride`）。
- 「つづける」ボタンは演出が終わるまで非表示（`.btn-wait`）。タイマーは `celebrationLater()` で登録し、画面を閉じるときにまとめて解除する。
- 動きを減らす設定（`prefers-reduced-motion`）がオンなら、待ち時間を短くしアニメーションをほぼ無効にする。

### 7-0. 週1・長期の記録（記録シート）
- **全体の目標は先に決めておく**：goals.md のタスクの説明行に `  - 目標: 300ページ` のように書く（数字＋単位）。説明には出さず `task.goal` になる。goals.md にない場合は、記録シートの「全体の目標を決める」から一度だけ決められる（`state.tasks[id].target / unit`）。goals.md の目標が優先。
- **記録のしかたは単位で変える**（`getTaskGoal` の `mode`）
  - ページ・章・節・話など（`POSITION_UNITS`）→「どこまで進んだ？」：今の位置を入れる（初期値は今の位置）。差分が今回の量になる。
  - それ以外（問・題・回など）→「今回やった数」：初期値は前回の数。
  - 目標なし → 入力欄は出さず「記録する」だけ。
- 記録シートに出すのは、進み具合のバー・入力1つ（−/＋つき）・ひとことメモ（1行、任意）・「記録する」だけ。履歴は「これまで」を押したときだけ、長期は「達成にする」も小さなリンクで。
- カードの「記録」ボタン・カード本体・ホームの「記録」ボタンは、どれも記録シートを開く。目標のあるカードには進み具合のバーを出す。
- 記録後は下のバーに「元に戻す」。ご褒美：その日最初の記録は小さな通知＋ジェム（`giveToastGems`、週1 20 / 長期 15）。宝箱の全画面は目標に届いたとき（+40）と長期目標の達成時だけ。取り消して押し直しても二重にはもらえない。

### 7-1a. 画面の文言（UXライティング）
「AIっぽい文章」に戻さないためのルール。
- **用語はひとつに決める**：連続日数＝「連続記録」（数字は「◯日連続」）／ Daily＝「毎日」／ 中長期＝「長期」／ Gem＝「ジェム」／ Streak Freeze＝「休み券」（枚）／ 学習1回＝「件」／ 一言メモ＝「メモ」（ボタンは「メモする」）。「ストリーク」「記録をつなぐ」「アクション」「アクティブ」「振り返り」は画面に出さない（コード内の名前はそのまま）。
- **1画面1メッセージ。ルールの説明は1か所だけ**（「教科ごとに毎日タスクを全部やると1つ進む」は今日の炎カードで、まだ0教科のときだけ）。
- **褒めるときは数字と事実で**（「7日連続！」「あと23日で紫の炎。」）。「積み重ねが力になります」「自分をほめよう」のような、どこにでも置ける励ましは書かない。
- **感嘆符は1画面1つまで**。ボタン・確認・失敗の画面には付けない。
- **ボタンは押した結果か「OK / 閉じる / 次へ / 保存」**。「やった！」「よかった！」のように気持ちをボタンに言わせない。
- 文体は短い常体（「〜する」「〜した」）。操作の説明だけは「〜できます」も可。1画面で混ぜない。
- 数字と単位の間にスペースを入れない（「0日」「2/3」）。日付は `fmtDateJa()` で「12/7（月）」。ISO形式（2026-12-07）は画面に出さない。
- 炎・弱火・強火の比喩は名前だけ使い、文章で説明し直さない（「今日の炎がしっかり燃えています」は書かない）。

### 7-1b. アニメーションの作り方（ルール）
- **動きはすべてコードで作る**（数枚の絵を切り替える方式は使わない）。演出の動きは `js/motion.js` のばね・放物運動・ノイズと、`js/scenes.js` の演出関数で作り、CSS の `@keyframes` は増やさない。
- **同じバウンス曲線を使い回さない**。`cubic-bezier(0.34, 1.56, 0.64, 1)` は使わない。CSS で動かす小さなUIは `var(--ease-out)`（行き過ぎない）を使う。
- ばねは `Motion.springs` のプリセットを使う：文字・カードの入場は `gentle`（行き過ぎない）、数字の切り替えは `snappy`、着地は `pop`、蓋や腕などの付属パーツは `wobbly`、ヘッダーの跳ねは `bump`。
- 取り入れる原則：予備動作（跳ぶ前にしゃがむ・開く前に縮む）、つぶしと伸ばし（`squashProps` で体積を保つ）、フォロースルー（腕・蓋・炎の芯が遅れて揺れる）。
- 待機中の揺れはサイン波の無限ループではなく `Motion.makeNoise()` のノイズで作り、ジャンプや腕振りの間隔はランダムにする。
- 下からのフェードインを全部の要素に時間差で並べない。見出しだけ少し動かし、本文は不透明度だけ。
- 粒子（`fx.js`）は実時間（秒）で動かし、空気抵抗・重力・浮力を種類ごとに変える。寿命の最後の3割で消す。
- 演出の流れは `async` で書き、待つたびに `celebrationStep(alive, ms)` で画面が閉じられていないか確かめる。画面を閉じたら `Motion.stopWithin()` で止める。
- `prefers-reduced-motion` がオンなら、ばねは即座に目標値、待機中の揺れは動かさず、粒子は数を減らす（`Motion.reduced()`）。

### 7-1c. ストリークの炎（点火条件・弱火・色の段階）
- 点火条件：その日に Daily を全部終えた教科（「数学」などのタブ）が `STREAK_REQUIRED_SUBJECTS`（3）個（Dailyのある教科がそれより少なければ全部）。Dailyが1つもない教科は数えない。進み具合は `render()` で `computeTodayStreakProgress()` が `todayStreakProgress` に入れ、ヘッダーの炎のまわりのリングと、Daily一覧の先頭の「今日の炎」カードに出す。届く前のDaily完了では、ヘッダーの炎へ火の粉を送るだけ（`nudgeHeaderFlame`）。
- **弱火（1教科で記録をつなぐ）はわざと押しにくくする**：1教科以上終えていて未点火の日だけ、カードの下に灰色の小さな文字リンクを出す → 確認画面（`weak-modal`）では大きい緑ボタンが「やっぱり あと◯教科やる」、つなぐ側は長押し（`WEAK_SAVE_HOLD_MS`）でやっと確定。直近7日で `WEAK_SAVE_LIMIT`（2）回まで。弱火の日は `activityLog[日付].weak = true` で、炎は小さく静か。同じ日に規定数を終えたら `upgradeWeakToStrong()` で強火に戻し、回数も戻る。
- 炎の色：`FLAME_TIERS`（1日〜オレンジ / 7日〜赤 / 30日〜紫 / 100日〜青 / 365日〜金）。同じ色の中でも `getFlameEnergy(日数)`（対数、0〜1）で、炎の大きさ・揺れの強さ・炎の舌・火の粉の量が育つ。色が変わる日はストリーク画面で「力をためて震え → 新しい色が噴き上がる」演出（`upgradeFlameColor`）と「炎が◯◯になった！」チップを出す。
- ヘッダーの炎：点火済みの日はノイズで揺れ（弱火は小さく）、未点火の日は不規則な間隔で「トクン」と脈打つ。

### 7-2. 宝箱とGem
1. 薄いサンバースト（`.sunburst-bg`）の上で宝箱がだんだん強くガタガタ揺れ（ノイズ、`shake` 音）、最後に一瞬縮こまる。
2. 約`620ms` 後に蓋がばねで開き（揺れが残る）、サンバーストが勢いよく回ってゆっくりになり、ヒーローGem＋パーティクル（`spawnBurst`）＋ファンファーレ（`open` 音）＋カウントアップ（`tick` 音）。
3. 「うけとる！」で `flyGemsToHeader()` がヘッダーの `#gem-icon` へGemを飛ばし、着弾ごとに数値加算＋バウンス（`gemHit` 音）。節目画面のボーナスGemも同じ関数を使う。

### 7-3. マスコット
- オリジナルキャラクター「ホムラ」（炎の精）。`getMascotSvg(mood)` で `happy` / `cheer` / `relieved` / `wow` の表情を出し分ける。
- 他社の既存キャラクターは使わない。差し替える場合は `getMascotSvg()` の戻り値だけを変える。
- 設定：毎日の努力を薪にして育つ焚き火の子。負けず嫌いで少しせっかち、根は面倒見がいい。
- **「平均的なかわいさ」に戻さない**（AIっぽく見える原因だったもの）：正円の胴体、完全な左右対称、同じ大きさの炎、均一な線、白目＋中央の黒目＋白ハイライト、楕円のほっぺ、楕円の影は使わない。
- 形のルール：体そのものが炎（下が重いしずく型、上は右へたなびく）。頭の炎は大・中・小（高さ ≈ 1 : 0.6 : 0.35）、離れた火の粉を1つ。腕・目・眉・口は左右で形か大きさを変える。影はピル型。
- 線のルール：外形は `paint-order="stroke"` で背面に太い縁（見える幅 約4px、色 `#C2410C`）、眉・口など内側の線は 2〜3.4px。
- 色は 体 `#FF8A1F` / 芯 `#FFD43B`（根元から立ちのぼる内炎）/ 縁 `#C2410C` / 火の粉 `#FFF0A8` ＋ 目口の焦げ茶 `#3A1A14`。
- 表情は目と口だけで変えない：眉（炎の切れ端）の角度・腕・頭の大きい炎の伸び方（`tip` 倍率）を一緒に変える。
- 変えたら、全部を黒で塗って 24〜32px で「炎の子」と読めるか（シルエットテスト）を確かめる。
- 動かす部品のクラス：`.mascot-tip`（頭の炎3本）、`.mascot-arm-l` / `.mascot-arm-r`（腕、回転の中心は `js/scenes.js` の `startArmWaves`）。

---

### 7-4. カードのステータス表示
- `getStatusNoteHtml`（`js/tasks.js`）は、普段は何も出さず、期限が近いとき・過ぎたときだけ表示する（`STATUS_SOON_DAYS` = 3）。
  - 週1: 再開の目安（7日）まで2日以内、または過ぎたとき。中長期: 最後の記録から14日以上。定期イベント: 開催の3日前から。

### 7-5. 教科ストリーク
- `state.doneLog` に「日付 → タスクID → 回数」を保存する（`recordDone`、`js/storage.js`）。タスクの完了（`onToggleTask`）・学習ログの記録（`saveLogEntry`）で+1、今日の完了を外したとき・元に戻したときに-1。
- 初回だけ、既存の `tasks[id].logs` と `lastDoneDate` から補完する（`backfillDoneLog`）。
- 教科のストリーク＝その教科のタスクを1つ以上完了・記録した日が連続した日数。今日がまだでも昨日まで続いていれば継続中。
- 教科ページは `history.pushState({ sqSubject: true })` で開き、Androidの戻る操作で一覧に戻る。ボトムナビを押しても閉じる。
- `uiVersion` が3未満の保存データは `migrateUiState()` で移行する（`collapsed` を破棄し、閉じる・完了済みを隠すを既定に）。
- 設定画面の「すべての記録をリセット」（`resetAllProgress()`）は、Gem・ストリーク・Freeze・活動ログ・`doneLog`・`tasks` を消し、設定は残す。
- ヘッダーはストリーク・Gem・Freezeと設定ボタンだけ。効果音・予定・goals.md編集は設定画面にある（設定から別モーダルへは `swapModal` で切り替え、戻る操作の履歴を増やさない）。

### 7-6. 元に戻すバー
- タスクを完了にすると、ボトムナビの上に「元に戻す」バーを約6秒表示する（`showUndoSnackbar` / `undoLastToggle`、`js/tasks.js`）。
- 元に戻すと、そのタスクの記録を完了前の状態に戻し、活動ログの回数を1減らす。受け取った宝箱やストリークは戻さない。
- 完了・未完了の切り替えに確認ダイアログは出さない。

## 8. 今後の拡張アイデア（未実装）
- Gem演出の強化（着弾時の「+15」表示、Gemのきらめき、加速するカウントアップ）。
- ストリークが途切れたときの画面と、再点火の演出。
- タスクをチェックしたときのコンボ表示・進捗バーの光。
- ダークモード（CSS変数＋`prefers-color-scheme`）。
- ストリークが途切れたときの「修復チャレンジ」、Streak Freezeの所持上限（2個）。
- 演出の3段階化（標準／控えめ／オフ）と、1日1回の通知。
