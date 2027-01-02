// 2D ARCADE FIGHT — Multi-Language Pack (KO / EN / JA / ZH)
window.I18N = (() => {
  const ORDER = ["ko", "en", "ja", "zh"];
  const LABELS = { ko: "KO", en: "EN", ja: "JA", zh: "ZH" };

  const DICT = {
    ko: {
      pauseTitle: "일시정지",
      toVillage: "마을로",
      needMore: "{0} C 모자라요",
      mute: "음소거",
      pauseResume: "계속하기",
      pauseSettings: "설정",
      pauseLobby: "로비로 나가기",
      play: "대전",
      secPeople: "사람들과 하기",
      secSolo: "혼자 연습",
      dummySub: "시간 제한 없는 연습",
      shop: "상점",
      inv: "보관함",
      dummy: "샌드백",
      selectMode: "대전",
      mode1v1: "1:1 대전",
      mode1v1Sub: "실제 사람과 3판 2선승",
      mode2v2: "2:2 팀전",
      mode2v2Sub: "사람들과 한 팀, 빈자리는 AI가 채워요",
      modeAI: "AI 대전",
      modeAISub: "바로 시작하는 1:1",
      modeWave: "웨이브 돌파",
      modeWaveSub: "몬스터와 오니 보스",
      stageHeader: "싸울 곳",
      lobbyBtn: "로비",
      shopTitle: "상점",
      invTitle: "보관함",
      tabSkins: "파이터",
      tabOwnedSkins: "내 파이터",
      tabTitles: "칭호",
      equipped: "장착중",
      owned: "보유함",
      equip: "장착하기",
      buy: "구매",
      unlock: "해제",
      locked: "잠김",
      ultLabel: "필살기",
      dashLabel: "대시",
      dashReady: "준비",
      btnLeft: "◀",
      btnRight: "▶",
      btnLight: "평타",
      btnHeavy: "강공",
      btnUlt: "필살",
      btnGuard: "가드",
      btnDash: "대시",
      btnJump: "점프",
      skip: "건너뛰기",
      tutNext: "[SPACE / 클릭] 다음 ▶",
      hubNext: "[{light} / 클릭] 다음 ▶",
      tut1Title: "TUTORIAL 1 / 5 · 이동 & 덤블링 점프",
      tut1Msg: "[{left} / {right}]로 이동하고 [{jump}]로 360° 덤블링 점프!",
      tut2Title: "TUTORIAL 2 / 5 · 평타 3연타 콤보",
      tut2Msg: "목인 샌드백 앞에서 [{light}] 키로 3회 공격!",
      tut2Far: "샌드백이 멀어요. [{left} / {right}]로 바짝 다가간 뒤 [{light}] 키로 공격!",
      tut3Title: "TUTORIAL 3 / 5 · 강공격 & 무적 대시",
      tut3Msg: "[{heavy}] 강공격 어퍼컷 또는 [{dash}] 무적 대시 사용!",
      tut4Title: "TUTORIAL 4 / 5 · 가드 & 패링 자세",
      tut4Msg: "[{guard}] 키를 눌러 가드(적중 직전 패링) 해보기!",
      tut5Title: "TUTORIAL 5 / 5 · 잡기",
      tut5Msg: "[{guard}]를 누른 채 [{light}]! 막고 있는 상대도 던집니다. 내가 잡혔을 때 같은 키를 누르면 풀 수 있어요.",
      trainStats: "연습 기록",
      loading: "16비트 스프라이트 불러오는 중...",
      loadDone: "준비 완료!",
      updTitle: "새 버전이 나왔어요",
      updBtn: "최신 버전 다운로드",
      updLater: "나중에",
      updDefaultNotes: "새로운 버그 수정 및 콘텐츠가 업데이트되었습니다.",
      modeLobby: "로비",
      modeTutorial: "튜토리얼",
      modeWaveTag: "웨이브 ",
      mode2v2Tag: "2:2 팀전",
      mode1v1Tag: "1:1 대전",
      winBanner: "VICTORY!",
      loseBanner: "DEFEAT",
      timeOverWin: "TIME OVER · VICTORY!",
      timeOverLose: "TIME OVER · DEFEAT",
      rewardCoin: "보상",
      noCoins: "코인 부족",
      needCoins: "필요",
      achUnlock: "업적 달성!",
      titleUnlocked: "칭호 해금!",
      welcomeSub: "좌측 메뉴에서 모드를 선택하세요!",
      tutStartSub: "기본 기술을 익혀 보세요!",
      trainSub: "J/K/E/F 로 목인 샌드백을 타격하세요!",
      settingsTitle: "설정",
      setAudio: "오디오",
      setBgmVol: "배경음악 볼륨",
      setSfxVol: "효과음 볼륨",
      setGraphics: "화면 / 효과",
      setCrt: "CRT 스캔라인",
      setShake: "화면 흔들림",
      setBoxes: "판정 박스 표시 (연습, F7)",
      boxInfo: "선딜 {0} · 지속 {1} · 후딜 {2} · 맞히면 {3} · 막히면 {4}",
      boxCancel: "캔슬 가능!",
      comboDmg: "데미지", comboScale: "보정",
      setDmg: "데미지 숫자 표시",
      setFlash: "타격 플래시",
      setVoice: "아나운서 목소리",
      setGameplay: "게임플레이",
      setAiDiff: "AI 난이도",
      aiEasy: "쉬움",
      aiNormal: "보통",
      aiHard: "지옥",
      setLang: "언어 (Language)",
      setReset: "기본값 초기화",
      mmSearching: "대전 상대를 찾는 중...",
      mmWaitingReal: "실제 플레이어가 연결될 때까지 대기 중...",
      mmNoPlayer: "아직 상대가 없습니다. AI와 플레이하시겠습니까?",
      mmAcceptAI: "예, 바로 AI와 하기",
      mmDeclineWait: "아니요, 계속 기다리기",
      mmCancel: "취소",
      modeOnlineTag: "온라인 대전",
      otNextOnline: "새 상대 찾기", otNextWave: "WAVE 1부터", otNextFoe: "새 상대와", otAgainSame: "같은 상대와", otGone: "상대가 나갔어요", otWaiting: "기다리는 중", otAsked: "상대가 원해요!", otDemo: "다음 시험 장면",
      mmRoomJoin: "입장",
      mmRoomPh: "방 코드",
      mmRoomOpening: "방을 만드는 중...",
      mmRoomReady: "친구에게 이 코드를 알려 주세요.\n입장을 기다리는 중...",
      mmJoining: "방에 접속하는 중...",
      mmNoRoom: "방을 찾지 못했거나 연결할 수 없습니다.\n코드를 확인해 주세요.",
      mmBadCode: "방 코드 5자리를 입력해 주세요.",
      mmOffline: "온라인 서버에 연결할 수 없습니다.\n인터넷 연결을 확인해 주세요.",
      netOppLeft: "상대가 나갔습니다 · +50 C",
      netLost: "상대와 연결이 끊겼습니다",
      modeFriend: "친구랑 하기",
      modeFriendSub: "방 코드로 만나거나 한 컴퓨터에서 둘이",
      mmTitle1: "1:1 상대 찾기",
      mmTitle2: "2:2 팀 찾기",
      mmFriendTitle: "친구랑 하기",
      mmRoom1: "친구와 1:1",
      mmRoom2: "친구와 2:2",
      mmFriendHint: "방을 만들거나 친구의 방 코드를 입력하세요.",
      mmGathering: "사람이 모이는 중입니다. 네 명이 되면 시작합니다.",
      mmStart: "지금 시작 (빈자리는 AI)",
      mmRoomCreate1: "1:1 방 만들기",
      mmRoomCreate2: "2:2 방 만들기",
      mmLocal: "한 컴퓨터에서 둘이 하기",
      mmRoomClosed: "방이 닫혔습니다.",
      netSeatAI: "나가서 AI가 대신 싸웁니다",
      netHostLeft: "방장이 나가 대전이 끝났습니다"
    },
    en: {
      pauseTitle: "PAUSED",
      toVillage: "Village",
      needMore: "{0} C short",
      mute: "Mute",
      pauseResume: "Resume",
      pauseSettings: "Settings",
      pauseLobby: "Quit to Lobby",
      play: "Versus",
      secPeople: "With other people",
      secSolo: "Solo practice",
      dummySub: "Practice with no time limit",
      shop: "Shop",
      inv: "Inventory",
      dummy: "Dummy",
      selectMode: "Versus",
      mode1v1: "1v1 Versus",
      mode1v1Sub: "Real players, best of 3",
      mode2v2: "2v2 Team",
      mode2v2Sub: "Team up online, AI fills empty seats",
      modeAI: "AI Duel",
      modeAISub: "Instant 1v1",
      modeWave: "Wave Rush",
      modeWaveSub: "Monsters and the Oni boss",
      stageHeader: "Arena",
      lobbyBtn: "Lobby",
      shopTitle: "Shop",
      invTitle: "Inventory",
      tabSkins: "Fighters",
      tabOwnedSkins: "My fighters",
      tabTitles: "Titles",
      equipped: "Equipped",
      owned: "Owned",
      equip: "Equip",
      buy: "Buy",
      unlock: "Unequip",
      locked: "Locked",
      ultLabel: "SUPER",
      dashLabel: "DASH",
      dashReady: "READY",
      btnLeft: "◀",
      btnRight: "▶",
      btnLight: "HIT",
      btnHeavy: "HVY",
      btnUlt: "ULT",
      btnGuard: "GRD",
      btnDash: "DSH",
      btnJump: "JMP",
      skip: "Skip",
      tutNext: "[SPACE / Click] Next ▶",
      hubNext: "[{light} / Click] Next ▶",
      tut1Title: "TUTORIAL 1 / 5 · Move & Flip Jump",
      tut1Msg: "Move with [{left} / {right}] and press [{jump}] to somersault jump!",
      tut2Title: "TUTORIAL 2 / 5 · 3-Hit Combo",
      tut2Msg: "Hit the Training Dummy 3 times with [{light}]!",
      tut2Far: "Too far! Step right up to the dummy with [{left} / {right}], then hit it with [{light}].",
      tut3Title: "TUTORIAL 3 / 5 · Heavy & Invuln Dash",
      tut3Msg: "Use [{heavy}] Heavy Uppercut or [{dash}] Invincible Dash!",
      tut4Title: "TUTORIAL 4 / 5 · Guard & Parry",
      tut4Msg: "Hold [{guard}] to Guard (time it right for Perfect Parry)!",
      tut5Title: "TUTORIAL 5 / 5 · Throw",
      tut5Msg: "Hold [{guard}] and press [{light}] to throw, even a blocking foe. Press the same keys to break free when grabbed.",
      trainStats: "Training",
      loading: "Loading 16-bit sprites...",
      loadDone: "Ready!",
      updTitle: "A new version is out",
      updBtn: "Download Latest",
      updLater: "Later",
      updDefaultNotes: "New bug fixes and content updates are available.",
      modeLobby: "Lobby",
      modeTutorial: "Tutorial",
      modeWaveTag: "Wave ",
      mode2v2Tag: "2v2 Team",
      mode1v1Tag: "1v1 Versus",
      winBanner: "VICTORY!",
      loseBanner: "DEFEAT",
      timeOverWin: "TIME OVER · VICTORY!",
      timeOverLose: "TIME OVER · DEFEAT",
      rewardCoin: "Reward",
      noCoins: "Not enough coins",
      needCoins: "Need",
      achUnlock: "ACHIEVEMENT!",
      titleUnlocked: "Title Unlocked!",
      welcomeSub: "Pick a mode from the left menu!",
      tutStartSub: "Learn the basic controls!",
      trainSub: "Hit the dummy with J / K / E / F!",
      settingsTitle: "Settings",
      setAudio: "Audio",
      setBgmVol: "BGM Volume",
      setSfxVol: "SFX Volume",
      setGraphics: "Graphics / FX",
      setCrt: "CRT Scanlines",
      setShake: "Screen Shake",
      setBoxes: "Show Hitboxes (Training, F7)",
      boxInfo: "Startup {0} · Active {1} · Recovery {2} · On hit {3} · On block {4}",
      boxCancel: "Cancel OK!",
      comboDmg: "DAMAGE", comboScale: "SCALE",
      setDmg: "Damage Popups",
      setFlash: "Hit Flash",
      setVoice: "Announcer",
      setGameplay: "Gameplay",
      setAiDiff: "AI Difficulty",
      aiEasy: "Easy",
      aiNormal: "Normal",
      aiHard: "Hard",
      setLang: "Language",
      setReset: "Reset Defaults",
      mmSearching: "Searching for an opponent...",
      mmWaitingReal: "Waiting until a real player connects...",
      mmNoPlayer: "No opponent yet. Play against AI instead?",
      mmAcceptAI: "Yes, play AI now",
      mmDeclineWait: "No, keep waiting",
      mmCancel: "Cancel",
      modeOnlineTag: "Online",
      otNextOnline: "Find a new opponent", otNextWave: "From WAVE 1", otNextFoe: "New opponent", otAgainSame: "Same opponent", otGone: "Opponent left", otWaiting: "Waiting", otAsked: "They want a rematch!", otDemo: "Next test scene",
      mmRoomJoin: "Join",
      mmRoomPh: "CODE",
      mmRoomOpening: "Creating a room...",
      mmRoomReady: "Share this code with a friend.\nWaiting for them to join...",
      mmJoining: "Joining the room...",
      mmNoRoom: "Room not found or connection failed.\nPlease check the code.",
      mmBadCode: "Enter the 5-character room code.",
      mmOffline: "Cannot reach the online server.\nPlease check your internet connection.",
      netOppLeft: "Opponent left · +50 C",
      netLost: "Connection to opponent lost",
      modeFriend: "Play with a Friend",
      modeFriendSub: "Meet by room code or share one computer",
      mmTitle1: "FINDING A 1v1 OPPONENT",
      mmTitle2: "FINDING A 2v2 TEAM",
      mmFriendTitle: "PLAY WITH A FRIEND",
      mmRoom1: "1v1 WITH A FRIEND",
      mmRoom2: "2v2 WITH FRIENDS",
      mmFriendHint: "Create a room or enter your friend's room code.",
      mmGathering: "Players are gathering. The match starts at four.",
      mmStart: "Start now (AI fills gaps)",
      mmRoomCreate1: "Create 1v1 Room",
      mmRoomCreate2: "Create 2v2 Room",
      mmLocal: "2 Players on This Computer",
      mmRoomClosed: "The room was closed.",
      netSeatAI: "left. AI takes over.",
      netHostLeft: "The host left, so the match ended"
    },
    ja: {
      pauseTitle: "ポーズ",
      toVillage: "村へ",
      needMore: "あと {0} C",
      mute: "消音",
      pauseResume: "つづける",
      pauseSettings: "設定",
      pauseLobby: "ロビーに戻る",
      play: "対戦",
      secPeople: "みんなと対戦",
      secSolo: "ひとりで練習",
      dummySub: "時間制限なしの練習",
      shop: "ショップ",
      inv: "持ち物",
      dummy: "サンドバッグ",
      selectMode: "対戦",
      mode1v1: "1:1 対戦",
      mode1v1Sub: "実際の相手と2本先取",
      mode2v2: "2:2 チーム戦",
      mode2v2Sub: "オンラインでチーム戦、空きはAI",
      modeAI: "AI 対戦",
      modeAISub: "すぐ始まる1:1",
      modeWave: "ウェーブ突破",
      modeWaveSub: "モンスターと炎鬼ボス",
      stageHeader: "戦う場所",
      lobbyBtn: "ロビー",
      shopTitle: "ショップ",
      invTitle: "持ち物",
      tabSkins: "ファイター",
      tabOwnedSkins: "マイファイター",
      tabTitles: "称号",
      equipped: "装備中",
      owned: "所持済",
      equip: "装備する",
      buy: "購入",
      unlock: "外す",
      locked: "未解放",
      ultLabel: "必殺技",
      dashLabel: "ダッシュ",
      dashReady: "準備OK",
      btnLeft: "◀",
      btnRight: "▶",
      btnLight: "弱撃",
      btnHeavy: "強撃",
      btnUlt: "必殺",
      btnGuard: "防御",
      btnDash: "回避",
      btnJump: "跳躍",
      skip: "スキップ",
      tutNext: "[SPACE / クリック] 次へ ▶",
      hubNext: "[{light} / クリック] 次へ ▶",
      tut1Title: "TUTORIAL 1 / 5 · 移動 & 宙返りジャンプ",
      tut1Msg: "[{left} / {right}]で移動し、[{jump}]で360°宙返りジャンプ！",
      tut2Title: "TUTORIAL 2 / 5 · 3連コンボ",
      tut2Msg: "サンドバッグの前で[{light}]を3回押して攻撃！",
      tut2Far: "[{left} / {right}]でサンドバッグの前まで移動してから[{light}]で攻撃！",
      tut3Title: "TUTORIAL 3 / 5 · 強攻撃 & 無敵ダッシュ",
      tut3Msg: "[{heavy}]強攻撃または[{dash}]無敵ダッシュを使おう！",
      tut4Title: "TUTORIAL 4 / 5 · ガード & パリィ",
      tut4Msg: "[{guard}]キーでガード(直前でジャストパリィ)！",
      tut5Title: "TUTORIAL 5 / 5 · 投げ",
      tut5Msg: "[{guard}]を押しながら[{light}]! ガード中の相手も投げられます。つかまれた時も同じキーで抜けられます。",
      trainStats: "練習記録",
      loading: "16ビットスプライト読込中...",
      loadDone: "準備完了！",
      updTitle: "新しいバージョンがあります",
      updBtn: "最新版をダウンロード",
      updLater: "あとで",
      updDefaultNotes: "新しいバグ修正とコンテンツが追加されました。",
      modeLobby: "ロビー",
      modeTutorial: "チュートリアル",
      modeWaveTag: "ウェーブ ",
      mode2v2Tag: "2:2 チーム戦",
      mode1v1Tag: "1:1 対戦",
      winBanner: "VICTORY!",
      loseBanner: "DEFEAT",
      timeOverWin: "TIME OVER · VICTORY!",
      timeOverLose: "TIME OVER · DEFEAT",
      rewardCoin: "報酬",
      noCoins: "コイン不足",
      needCoins: "必要",
      achUnlock: "実績達成！",
      titleUnlocked: "称号解放！",
      welcomeSub: "左メニューからモードを選んでください！",
      tutStartSub: "基本操作を覚えましょう！",
      trainSub: "J / K / E / F でサンドバッグを攻撃！",
      settingsTitle: "設定",
      setAudio: "オーディオ",
      setBgmVol: "BGM音量",
      setSfxVol: "効果音音量",
      setGraphics: "画面 / エフェクト",
      setCrt: "CRTスキャンライン",
      setShake: "画面シェイク",
      setBoxes: "判定ボックス表示 (練習, F7)",
      boxInfo: "発生 {0} · 持続 {1} · 硬直 {2} · ヒット時 {3} · ガード時 {4}",
      boxCancel: "キャンセル可能!",
      comboDmg: "ダメージ", comboScale: "補正",
      setDmg: "ダメージ表示",
      setFlash: "ヒットフラッシュ",
      setVoice: "アナウンサーの声",
      setGameplay: "ゲームプレイ",
      setAiDiff: "AI難易度",
      aiEasy: "簡単",
      aiNormal: "普通",
      aiHard: "地獄",
      setLang: "言語 (Language)",
      setReset: "初期設定に戻す",
      mmSearching: "対戦相手を検索中...",
      mmWaitingReal: "実プレイヤーの接続を待機中...",
      mmNoPlayer: "まだ相手がいません。AIと対戦しますか？",
      mmAcceptAI: "はい、すぐAIと対戦",
      mmDeclineWait: "いいえ、待ち続ける",
      mmCancel: "キャンセル",
      modeOnlineTag: "オンライン",
      otNextOnline: "新しい相手を探す", otNextWave: "WAVE 1から", otNextFoe: "新しい相手と", otAgainSame: "同じ相手と", otGone: "相手が退出しました", otWaiting: "待機中", otAsked: "相手が希望しています!", otDemo: "次のテスト場面",
      mmRoomJoin: "入室",
      mmRoomPh: "コード",
      mmRoomOpening: "部屋を作成中...",
      mmRoomReady: "このコードを友達に伝えてください。\n入室を待っています...",
      mmJoining: "部屋に接続中...",
      mmNoRoom: "部屋が見つからないか、接続できません。\nコードを確認してください。",
      mmBadCode: "5文字の部屋コードを入力してください。",
      mmOffline: "オンラインサーバーに接続できません。\nインターネット接続を確認してください。",
      netOppLeft: "相手が退出しました · +50 C",
      netLost: "相手との接続が切れました",
      modeFriend: "友達と遊ぶ",
      modeFriendSub: "部屋コードで集合、1台で2人もOK",
      mmTitle1: "1:1 対戦相手を検索",
      mmTitle2: "2:2 チームを検索",
      mmFriendTitle: "友達と遊ぶ",
      mmRoom1: "友達と1:1",
      mmRoom2: "友達と2:2",
      mmFriendHint: "部屋を作るか、友達の部屋コードを入力してください。",
      mmGathering: "プレイヤーが集まっています。4人で開始します。",
      mmStart: "今すぐ開始 (空きはAI)",
      mmRoomCreate1: "1:1の部屋を作る",
      mmRoomCreate2: "2:2の部屋を作る",
      mmLocal: "1台のPCで2人プレイ",
      mmRoomClosed: "部屋が閉じられました。",
      netSeatAI: "が退出し、AIが交代します",
      netHostLeft: "ホストが退出したため終了しました"
    },
    zh: {
      pauseTitle: "暂停",
      toVillage: "回村",
      needMore: "还差 {0} C",
      mute: "静音",
      pauseResume: "继续",
      pauseSettings: "设置",
      pauseLobby: "返回大厅",
      play: "对战",
      secPeople: "与他人对战",
      secSolo: "单人练习",
      dummySub: "不限时练习",
      shop: "商店",
      inv: "仓库",
      dummy: "木人桩",
      selectMode: "对战",
      mode1v1: "1v1 对战",
      mode1v1Sub: "真实玩家，三局两胜",
      mode2v2: "2v2 组队",
      mode2v2Sub: "联机组队，空位由AI补上",
      modeAI: "AI 对战",
      modeAISub: "立即开始1v1",
      modeWave: "波次挑战",
      modeWaveSub: "怪物与炎鬼首领",
      stageHeader: "对战场地",
      lobbyBtn: "大厅",
      shopTitle: "商店",
      invTitle: "仓库",
      tabSkins: "斗士",
      tabOwnedSkins: "我的斗士",
      tabTitles: "称号",
      equipped: "已装备",
      owned: "已拥有",
      equip: "装备",
      buy: "购买",
      unlock: "卸下",
      locked: "未解锁",
      ultLabel: "必杀技",
      dashLabel: "冲刺",
      dashReady: "就绪",
      btnLeft: "◀",
      btnRight: "▶",
      btnLight: "轻击",
      btnHeavy: "重击",
      btnUlt: "必杀",
      btnGuard: "格挡",
      btnDash: "冲刺",
      btnJump: "跳跃",
      skip: "跳过",
      tutNext: "[SPACE / 点击] 下一句 ▶",
      hubNext: "[{light} / 点击] 下一句 ▶",
      tut1Title: "TUTORIAL 1 / 5 · 移动与空翻跳",
      tut1Msg: "按 [{left} / {right}] 移动，按 [{jump}] 进行360°空翻跳！",
      tut2Title: "TUTORIAL 2 / 5 · 轻击3连招",
      tut2Msg: "在木人桩前按 [{light}] 攻击3次！",
      tut2Far: "先按 [{left} / {right}] 移动到木人桩前，再按 [{light}] 攻击！",
      tut3Title: "TUTORIAL 3 / 5 · 重击与无敌冲刺",
      tut3Msg: "使用 [{heavy}] 重击或 [{dash}] 无敌冲刺！",
      tut4Title: "TUTORIAL 4 / 5 · 格挡与弹反",
      tut4Msg: "按住 [{guard}] 格挡（命中瞬间可完美弹反）！",
      tut5Title: "TUTORIAL 5 / 5 · 投掷",
      tut5Msg: "按住 [{guard}] 再按 [{light}]！防御中的对手也能摔出去。被抓住时按同样的键即可挣脱。",
      trainStats: "练习记录",
      loading: "正在加载16位像素素材...",
      loadDone: "准备就绪！",
      updTitle: "新版本已发布",
      updBtn: "下载最新版本",
      updLater: "稍后",
      updDefaultNotes: "已发布新的Bug修复与内容更新。",
      modeLobby: "大厅",
      modeTutorial: "教程",
      modeWaveTag: "波次 ",
      mode2v2Tag: "2v2 组队",
      mode1v1Tag: "1v1 对战",
      winBanner: "VICTORY!",
      loseBanner: "DEFEAT",
      timeOverWin: "TIME OVER · VICTORY!",
      timeOverLose: "TIME OVER · DEFEAT",
      rewardCoin: "奖励",
      noCoins: "金币不足",
      needCoins: "需要",
      achUnlock: "成就达成！",
      titleUnlocked: "解锁称号！",
      welcomeSub: "请从左侧菜单选择模式！",
      tutStartSub: "先掌握基础操作吧！",
      trainSub: "按 J / K / E / F 攻击木人桩！",
      settingsTitle: "设置",
      setAudio: "音频",
      setBgmVol: "背景音乐音量",
      setSfxVol: "音效音量",
      setGraphics: "画面 / 特效",
      setCrt: "CRT 扫描线",
      setShake: "画面震动",
      setBoxes: "显示判定框 (练习, F7)",
      boxInfo: "前摇 {0} · 持续 {1} · 后摇 {2} · 命中 {3} · 被防 {4}",
      boxCancel: "可取消!",
      comboDmg: "伤害", comboScale: "修正",
      setDmg: "伤害数字显示",
      setFlash: "受击闪白",
      setVoice: "播报员语音",
      setGameplay: "游戏性",
      setAiDiff: "AI 难度",
      aiEasy: "简单",
      aiNormal: "普通",
      aiHard: "地狱",
      setLang: "语言 (Language)",
      setReset: "恢复默认",
      mmSearching: "正在寻找对手...",
      mmWaitingReal: "正在等待真实玩家连接...",
      mmNoPlayer: "暂时没有对手。要和AI对战吗？",
      mmAcceptAI: "是，马上和AI对战",
      mmDeclineWait: "不，继续等待",
      mmCancel: "取消",
      modeOnlineTag: "在线对战",
      otNextOnline: "寻找新对手", otNextWave: "从 WAVE 1 开始", otNextFoe: "新的对手", otAgainSame: "同一对手", otGone: "对手已离开", otWaiting: "等待中", otAsked: "对手想再战！", otDemo: "下一个测试场景",
      mmRoomJoin: "加入",
      mmRoomPh: "房间码",
      mmRoomOpening: "正在创建房间...",
      mmRoomReady: "请把房间码告诉好友。\n正在等待加入...",
      mmJoining: "正在加入房间...",
      mmNoRoom: "找不到房间或无法连接。\n请检查房间码。",
      mmBadCode: "请输入5位房间码。",
      mmOffline: "无法连接在线服务器。\n请检查网络连接。",
      netOppLeft: "对手已离开 · +50 C",
      netLost: "与对手的连接已断开",
      modeFriend: "和好友一起玩",
      modeFriendSub: "用房间码相聚，或一台电脑双人",
      mmTitle1: "寻找1v1对手",
      mmTitle2: "寻找2v2队伍",
      mmFriendTitle: "和好友一起玩",
      mmRoom1: "和好友1v1",
      mmRoom2: "和好友2v2",
      mmFriendHint: "创建房间，或输入好友的房间码。",
      mmGathering: "玩家正在集合，满四人即开始。",
      mmStart: "立即开始（空位由AI补上）",
      mmRoomCreate1: "创建1v1房间",
      mmRoomCreate2: "创建2v2房间",
      mmLocal: "同一台电脑双人对战",
      mmRoomClosed: "房间已关闭。",
      netSeatAI: "已离开，由AI接替",
      netHostLeft: "房主已离开，对战结束"
    }
  };

  function detectLang() {
    const nav = (navigator.language || "ko").toLowerCase();
    if (nav.startsWith("ja")) return "ja";
    if (nav.startsWith("zh")) return "zh";
    if (nav.startsWith("en")) return "en";
    return "ko";
  }

  let cur = detectLang();
  function setLang(code) {
    if (DICT[code]) cur = code;
    applyDOM();
    return cur;
  }
  function getLang() { return cur; }
  function nextLang() {
    const idx = ORDER.indexOf(cur);
    cur = ORDER[(idx + 1) % ORDER.length];
    applyDOM();
    return cur;
  }
  function t(key) {
    const s = (DICT[cur] && DICT[cur][key]) || (DICT.ko && DICT.ko[key]) || key;
    return window.CONTROLS ? window.CONTROLS.fill(s) : s; // {light} 같은 자리에 지금 키를 넣는다
  }

  // 화면 글꼴은 언어마다 다르다: CSS는 html의 lang을 보고, 캔버스는 cf()로 만든 글꼴 문자열을 쓴다
  const TAG = { ko: "ko", en: "en", ja: "ja", zh: "zh-Hans" };
  const TITLE = { ko: "TitleKO", en: "TitleKO", ja: "TitleKO, TitleJA", zh: "TitleKO, TitleZH" };
  const cf = size => `700 ${size}px ${TITLE[cur]}, serif`;
  const hud = size => `700 ${size}px HudPixel, ${TITLE[cur]}, serif`; // 전투 화면: 숫자와 영문만 도트 글꼴

  function applyDOM() {
    if (document.documentElement) document.documentElement.lang = TAG[cur];
    const setText = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(key);
    };
    const langBtn = document.getElementById("btn-lang");
    if (langBtn) langBtn.textContent = LABELS[cur] || "KO";

    setText("close-play", "toVillage");
    setText("close-shop", "toVillage");
    setText("btn-bgm", "mute");
    setText("btn-sfx", "mute");
    setText("lbl-play", "play");
    setText("lbl-shop", "shop");
    setText("lbl-inv", "inv");
    setText("lbl-dummy", "dummy");
    setText("lbl-dummy-sub", "dummySub");
    setText("lbl-sec-people", "secPeople");
    setText("lbl-sec-solo", "secSolo");
    setText("lbl-sec-diff", "setAiDiff");
    setText("diff-easy", "aiEasy");
    setText("diff-normal", "aiNormal");
    setText("diff-hard", "aiHard");
    setText("lbl-select-mode", "selectMode");
    setText("lbl-mode-1v1", "mode1v1");
    setText("lbl-mode-1v1-sub", "mode1v1Sub");
    setText("lbl-mode-2v2", "mode2v2");
    setText("lbl-mode-2v2-sub", "mode2v2Sub");
    setText("lbl-mode-ai", "modeAI");
    setText("lbl-mode-ai-sub", "modeAISub");
    setText("lbl-mode-wave", "modeWave");
    setText("lbl-mode-wave-sub", "modeWaveSub");
    setText("lbl-stage-hdr", "stageHeader");
    setText("btn-lobby", "lobbyBtn");
    setText("lbl-ult", "ultLabel");
    setText("lbl-dash", "dashLabel");
    setText("tut-skip", "skip");
    setText("cs-next-hint", "tutNext");
    setText("lbl-train-stats", "trainStats");
    setText("upd-title", "updTitle");
    setText("upd-download", "updBtn");
    setText("upd-later", "updLater");
    setText("lbl-mode-friend", "modeFriend");
    setText("lbl-mode-friend-sub", "modeFriendSub");
    setText("lbl-settings-title", "settingsTitle");
    setText("lbl-set-audio", "setAudio");
    setText("lbl-set-bgm", "setBgmVol");
    setText("lbl-set-sfx", "setSfxVol");
    setText("lbl-set-gfx", "setGraphics");
    setText("lbl-set-crt", "setCrt");
    setText("lbl-set-shake", "setShake");
    setText("lbl-set-boxes", "setBoxes");
    setText("lbl-set-dmg", "setDmg");
    setText("lbl-set-flash", "setFlash");
    setText("lbl-set-voice", "setVoice");
    setText("lbl-set-game", "setGameplay");
    setText("lbl-set-aidiff", "setAiDiff");
    setText("lbl-set-lang", "setLang");
    setText("set-reset", "setReset");
    setText("lbl-pause", "pauseTitle");
    setText("pause-resume", "pauseResume");
    setText("pause-settings", "pauseSettings");
    setText("pause-lobby", "pauseLobby");
    setText("mm-ask", "mmNoPlayer");
    setText("mm-start", "mmStart");
    setText("mm-room-1", "mmRoomCreate1");
    setText("mm-room-2", "mmRoomCreate2");
    setText("mm-local", "mmLocal");
    setText("mm-yes", "mmAcceptAI");
    setText("mm-no", "mmDeclineWait");
    setText("mm-cancel", "mmCancel");
    setText("mm-room-join", "mmRoomJoin");
    const roomInput = document.getElementById("mm-room-input");
    if (roomInput) roomInput.placeholder = t("mmRoomPh");

    const setBtn = (id, labelKey) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = `<i class="act-ic"></i><span class="act-lb">${t(labelKey)}</span><kbd></kbd>`;
    };
    setBtn("btn-left", "btnLeft");
    setBtn("btn-right", "btnRight");
    setBtn("btn-j", "btnLight");
    setBtn("btn-k", "btnHeavy");
    setBtn("btn-e", "btnUlt");
    setBtn("btn-f", "btnGuard");
    setBtn("btn-sh", "btnDash");
    setBtn("btn-sp", "btnJump");
    if (window.CONTROLS) window.CONTROLS.relabel();
  }

  return { ORDER, LABELS, DICT, detectLang, setLang, getLang, nextLang, t, applyDOM, cf, hud };
})();
