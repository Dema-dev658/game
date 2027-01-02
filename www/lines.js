// 2D ARCADE FIGHT — Victory Poses, Win Quotes & Hidden Boss Script (KO / EN / JA / ZH)
window.BATTLE_LINES = (() => {
  // seq: [col, row, seconds] frames. After the last frame the pose loops from `loop`.
  // motion: how the body moves while posing (handled by victoryPose() in engine.js).
  const POSES = {
    Default:        { seq: [[1, 1, 0.14], [2, 1, 0.26], [1, 1, 0.14], [2, 1, 0.26], [0, 0, 0.5], [1, 0, 0.5]], loop: 4, motion: "hop",   fx: "spark" },
    InkRonin:       { seq: [[2, 1, 0.42], [1, 1, 0.62], [0, 0, 9]],                                          loop: 2, motion: "still", fx: "petal" },
    CyberNinja:     { seq: [[0, 1, 0.55], [1, 1, 9]],                                                        loop: 1, motion: "flip",  fx: "ghost" },
    CrimsonStriker: { seq: [[1, 1, 0.22], [2, 1, 0.62], [0, 0, 0.7]],                                        loop: 0, motion: "rise",  fx: "ember" },
    GoldenChamp:    { seq: [[1, 1, 0.55], [0, 0, 0.35], [1, 1, 0.55], [2, 1, 0.35]],                         loop: 0, motion: "flex",  fx: "confetti" },
    ShadowBrawler:  { seq: [[2, 1, 0.38], [0, 0, 9]],                                                        loop: 1, motion: "sway",  fx: "ghost" },
    FrostKnight:    { seq: [[2, 1, 0.45], [0, 0, 9]],                                                        loop: 1, motion: "still", fx: "snow" },
    ThunderMonk:    { seq: [[0, 0, 0.9], [2, 1, 0.22]],                                                      loop: 0, motion: "float", fx: "spark" },
    TideWrestler:   { seq: [[2, 1, 0.45], [1, 1, 0.5], [0, 0, 0.7]],                                         loop: 0, motion: "flex",  fx: "spark" },
    MechaBoxer:     { seq: [[2, 1, 0.40], [0, 0, 0.9]],                                                      loop: 0, motion: "hover", fx: "ember" },
    MONSTER:        { seq: [[0, 0, 0.45], [2, 1, 0.45]],                                                     loop: 0, motion: "hop",   fx: "spark" },
    HiddenBoss:     { seq: [[2, 1, 0.5], [0, 0, 9]],                                                         loop: 1, motion: "float", fx: "ghost" }
  };

  const NAMES = {
    Default:        { ko: "기본 파이터",       en: "Rookie Fighter",  ja: "ルーキーファイター",     zh: "新人斗士" },
    InkRonin:       { ko: "먹물 로닌",         en: "Ink Ronin",       ja: "墨の浪人",               zh: "墨影浪人" },
    CyberNinja:     { ko: "사이버 닌자",       en: "Cyber Ninja",     ja: "サイバーニンジャ",       zh: "赛博忍者" },
    ShadowBrawler:  { ko: "그림자 격투가",     en: "Shadow Brawler",  ja: "影の闘士",               zh: "暗影斗士" },
    FrostKnight:    { ko: "서리 기사",         en: "Frost Knight",    ja: "霜の騎士",               zh: "霜寒骑士" },
    CrimsonStriker: { ko: "크림슨 스트라이커", en: "Crimson Striker", ja: "クリムゾンストライカー", zh: "绯红斗士" },
    ThunderMonk:    { ko: "번개 승려",         en: "Thunder Monk",    ja: "雷の僧",                 zh: "雷霆武僧" },
    TideWrestler:   { ko: "해일 장사",         en: "Tide Wrestler",   ja: "津波の力士",             zh: "海啸力士" },
    MechaBoxer:     { ko: "메카 복서",         en: "Mecha Boxer",     ja: "メカボクサー",           zh: "机甲拳手" },
    GoldenChamp:    { ko: "골든 챔피언",       en: "Golden Champ",    ja: "ゴールデンチャンプ",     zh: "黄金冠军" },
    EnemyMelee:     { ko: "강철 골렘",         en: "Iron Golem",      ja: "鋼鉄ゴーレム",           zh: "钢铁魔像" },
    EnemyRusher:    { ko: "고블린 돌진병",     en: "Goblin Rusher",   ja: "ゴブリン突撃兵",         zh: "哥布林突击兵" },
    EnemyBoss:      { ko: "화염 오니 보스",    en: "Flame Oni Boss",  ja: "炎鬼ボス",               zh: "烈焰鬼王" },
    AbyssCaptain:   { ko: "심연의 선장",       en: "Abyss Captain",   ja: "深淵の船長",             zh: "深渊船长" },
    HiddenBoss:     { ko: "일식 마왕",         en: "Eclipse Overlord", ja: "日蝕の魔王",            zh: "蚀日魔王" }
  };

  const QUOTES = {
    Default: {
      ko: ["기본기야말로 최강의 필살기지!", "좋은 승부였어. 한 판 더 할까?"],
      en: ["Nothing beats solid fundamentals!", "Good fight. Up for another round?"],
      ja: ["基本こそ、最強の必殺技だ！", "いい勝負だった。もう一戦どうだ？"],
      zh: ["基本功才是最强的必杀技！", "打得漂亮，再来一局？"]
    },
    InkRonin: {
      ko: ["먹이 마르기도 전에 끝났군.", "칼을 거두지. 그대의 이름은 기억해 두겠소."],
      en: ["Over before the ink could dry.", "I sheathe my blade. Your name, I shall remember."],
      ja: ["墨が乾く前に終わったな。", "刀を納めよう。そなたの名、覚えておく。"],
      zh: ["墨迹未干，胜负已分。", "收刀了。你的名字，我记住了。"]
    },
    CyberNinja: {
      ko: ["전투 기록 저장 완료. 넌 0.3초 느렸어.", "잔상이라도 봤다면 칭찬해 줄게."],
      en: ["Combat log saved. You were 0.3 seconds late.", "If you even saw my afterimage, I'm impressed."],
      ja: ["戦闘ログ保存完了。0.3秒遅かったな。", "残像でも見えたなら、褒めてやる。"],
      zh: ["战斗记录已保存。你慢了0.3秒。", "能看到我的残影，就算你厉害。"]
    },
    ShadowBrawler: {
      ko: ["그림자를 때려 봐야 네 주먹만 아프지.", "불을 꺼라. 여긴 이제 내 구역이다."],
      en: ["Punch a shadow and only your fist will hurt.", "Kill the lights. This is my turf now."],
      ja: ["影を殴っても、痛むのは拳だけだ。", "灯りを消せ。ここはもう俺の縄張りだ。"],
      zh: ["打影子，疼的只有你的拳头。", "把灯关了，这里归我了。"]
    },
    FrostKnight: {
      ko: ["서리의 맹세는 결코 녹지 않는다.", "머리를 식히고 다시 오라. 언제든 상대해 주마."],
      en: ["A vow of frost never melts.", "Cool your head and return. I will be waiting."],
      ja: ["霜の誓いは決して溶けぬ。", "頭を冷やして出直せ。いつでも相手になろう。"],
      zh: ["霜之誓言，永不消融。", "冷静之后再来吧，我随时奉陪。"]
    },
    CrimsonStriker: {
      ko: ["봤냐! 이게 불타는 승룡이다!", "아직 몸도 안 풀렸는데, 벌써 끝이야?"],
      en: ["See that? That's a blazing uppercut!", "Done already? I was just warming up!"],
      ja: ["見たか！これが燃える昇り龍だ！", "もう終わりか？まだ体が温まってもないぞ！"],
      zh: ["看到没！这就是燃烧的升龙！", "这就完了？我还没热身呢！"]
    },
    ThunderMonk: {
      ko: ["천둥은 늘 번개보다 늦는 법. 깨달음도 그러하오.", "마음을 비우시오. 그러면 주먹이 보일 것이오."],
      en: ["Thunder always follows lightning. So does wisdom.", "Empty your mind, and you will see the fist."],
      ja: ["雷鳴は稲妻に遅れるもの。悟りもまた然り。", "心を空にせよ。さすれば拳が見えよう。"],
      zh: ["雷声总迟于闪电，顿悟亦是如此。", "放空内心，便能看清拳路。"]
    },
    TideWrestler: {
      ko: ["샅바 잡는 순간, 이미 끝난 승부였지!", "바다는 밀어내도 다시 와. 나도 그래!"],
      en: ["Once I had a grip, it was over!", "Push the sea away and it comes back. So do I!"],
      ja: ["帯をつかんだ時点で、勝負ありだ！", "海は押し返しても戻ってくる。俺もだ！"],
      zh: ["抓住腰带的那一刻，胜负已定！", "推开大海，它还会回来。我也一样！"]
    },
    MechaBoxer: {
      ko: ["목표 제압. 승률 계산, 처음부터 100%.", "로켓 펀치 냉각 중. 재도전을 권장함."],
      en: ["Target down. Win probability was always 100%.", "Rocket punch cooling. Rematch recommended."],
      ja: ["目標制圧。勝率は最初から100%。", "ロケットパンチ冷却中。再挑戦を推奨。"],
      zh: ["目标已压制。胜率从一开始就是100%。", "火箭拳冷却中，建议再次挑战。"]
    },
    GoldenChamp: {
      ko: ["챔피언 벨트는 오늘도 내 허리에 있다!", "사인은 줄 서서 받도록!"],
      en: ["The belt stays right where it belongs!", "Autographs? Form a line, please!"],
      ja: ["チャンピオンベルトは今日も俺の腰にある！", "サインが欲しけりゃ並んでくれ！"],
      zh: ["冠军腰带今天依然属于我！", "要签名的，请排队！"]
    },
    EnemyMelee: {
      ko: ["쿠구궁... 침입자... 제거... 완료."],
      en: ["GRRND... intruder... eliminated."],
      ja: ["ゴゴゴ…侵入者…排除…完了。"],
      zh: ["轰隆……入侵者……清除……完毕。"]
    },
    EnemyRusher: {
      ko: ["키히힛! 주머니에 든 코인은 내가 챙긴다!"],
      en: ["Kihihi! I'll be taking those coins!"],
      ja: ["キヒヒッ！ポケットのコインはいただきだ！"],
      zh: ["嘻嘻嘻！口袋里的金币归我啦！"]
    },
    EnemyBoss: {
      ko: ["크하하하! 그 정도 불씨로 나를 태우겠다고?"],
      en: ["Gwahaha! You thought that little spark could burn me?"],
      ja: ["グハハハ！その程度の火種で俺を燃やせるか！"],
      zh: ["哇哈哈哈！就凭这点火星也想烧我？"]
    },
    AbyssCaptain: {
      ko: ["내 배에는 아직 빈자리가 많다..."],
      en: ["There is still plenty of room aboard my ship..."],
      ja: ["我が船には、まだ空きがあるぞ…"],
      zh: ["我的船上，空位还多得很……"]
    },
    HiddenBoss: {
      ko: ["해는 졌다. 다시 뜰 일도 없을 것이다."],
      en: ["The sun has set. It will not rise again."],
      ja: ["日は沈んだ。二度と昇ることはない。"],
      zh: ["太阳已落，永不再升。"]
    }
  };

  const UI = {
    player:    { ko: "플레이어", en: "Player", ja: "プレイヤー", zh: "玩家" },
    winner:    { ko: "WINNER", en: "WINNER", ja: "WINNER", zh: "WINNER" },
    skip:      { ko: "[SPACE / 클릭] 넘기기 ▶", en: "[SPACE / Click] Skip ▶", ja: "[SPACE / クリック] スキップ ▶", zh: "[SPACE / 点击] 跳过 ▶" },
    hbWarn:    { ko: "하늘이 어두워진다...", en: "The sky is turning dark...", ja: "空が暗くなっていく…", zh: "天空渐渐暗了下来……" },
    hbChapter: { ko: "HIDDEN BOSS · 삼켜진 태양", en: "HIDDEN BOSS · The Swallowed Sun", ja: "HIDDEN BOSS · 呑まれた太陽", zh: "HIDDEN BOSS · 被吞噬的太阳" },
    hbEnding:  { ko: "ECLIPSE BROKEN · 일식이 걷히다", en: "ECLIPSE BROKEN · Light Returns", ja: "ECLIPSE BROKEN · 日蝕が明ける", zh: "ECLIPSE BROKEN · 日食散去" },
    hbRage:    { ko: "개기일식! 점프로 충격파를 피하세요!", en: "Total eclipse! Jump over the shockwave!", ja: "皆既日蝕！衝撃波はジャンプで避けろ！", zh: "日全食！跳起来躲避冲击波！" },
    hbReward:  { ko: "격파 보상", en: "Bounty", ja: "撃破報酬", zh: "击破奖励" },
    tgSlam:    { ko: "! 강타", en: "! SLAM", ja: "! 強打", zh: "! 重击" },
    tgCharge:  { ko: "! 돌진", en: "! CHARGE", ja: "! 突進", zh: "! 冲锋" },
    tgBlink:   { ko: "! 순간이동", en: "! BLINK", ja: "! 瞬間移動", zh: "! 瞬移" },
    tgNova:    { ko: "! 점프", en: "! JUMP", ja: "! ジャンプ", zh: "! 跳跃" },
    tgChain:   { ko: "! 닻 사슬", en: "! ANCHOR", ja: "! 錨", zh: "! 船锚" },
    tgWave:    { ko: "! 파도", en: "! WAVE", ja: "! 大波", zh: "! 海浪" },
    acRage:    { ko: "파도를 부른다! 점프로 넘으세요!", en: "The sea answers! Jump over the waves!", ja: "波を呼んだ！ジャンプで越えろ！", zh: "海浪来袭！跳起来躲开！" },
    tgLeap:    { ko: "! 덮치기", en: "! LEAP", ja: "! 飛びかかり", zh: "! 飞扑" },
    tgFlame:   { ko: "! 불기둥", en: "! FLAME", ja: "! 火柱", zh: "! 火柱" },
    tgCannon:  { ko: "! 포격", en: "! CANNON", ja: "! 砲撃", zh: "! 炮击" },
    onRage:    { ko: "불길이 거세진다! 불기둥 사이로 피하세요!", en: "The fire rages! Step between the flames!", ja: "炎が荒れ狂う！火柱の間へ逃げろ！", zh: "烈焰暴涨！躲到火柱之间！" },
    tgUlt:     { ko: "! 필살기", en: "! SUPER", ja: "! 必殺技", zh: "! 必杀技" }
  };

  const HB_INTRO = [
    { who: "???", ko: "열다섯 번의 파도를 넘다니... 오니가 어째서 졌는지 알겠군.", en: "Fifteen waves, and still standing... Now I see why the Oni fell.", ja: "十五の波を越えるとは…鬼が敗れた理由が分かった。", zh: "竟能闯过十五波……难怪那只鬼会输。" },
    { who: "PLAYER", ko: "너는 누구지? 하늘은 왜 이렇게 어두워진 거야!", en: "Who are you? What have you done to the sky?", ja: "お前は誰だ？空に何をした！", zh: "你是谁？你对天空做了什么！" },
    { who: "BOSS", ko: "나는 일식 마왕. 그 오니에게 불을 빌려준 자다. 이제 네 빛을 거두어 가마.", en: "I am the Eclipse Overlord, who lent the Oni his flame. Now I will collect your light.", ja: "我は日蝕の魔王。あの鬼に炎を貸した者だ。次はお前の光をもらう。", zh: "我乃蚀日魔王，那只鬼的火焰便是我所借。现在，轮到你的光了。" }
  ];
  const HB_OUTRO = [
    { who: "BOSS", ko: "빛이... 돌아오는가... 좋다. 다음 일식에 다시 보자...", en: "The light... returns... Very well. Until the next eclipse...", ja: "光が…戻るのか…よかろう。次の日蝕でまた会おう…", zh: "光……回来了吗……也罢，下次日食再会……" }
  ];

  const lang = () => (window.I18N ? window.I18N.getLang() : "ko");
  const pick = o => (o ? (o[lang()] || o.ko) : "");
  const ui = k => pick(UI[k]);
  const name = id => pick(NAMES[id]);
  function quote(id) {
    const list = pick(QUOTES[id] || QUOTES.Default);
    return list[Math.floor(Math.random() * list.length)];
  }
  // Turn the scripts above into the line format playCutscene() expects.
  function script(lines) {
    return lines.map(l => {
      if (l.who === "PLAYER") return { speaker: ui("player"), side: "left", skin: "PLAYER", text: pick(l) };
      return { speaker: l.who === "BOSS" ? name("HiddenBoss") : l.who, side: "right", monster: "HiddenBoss", text: pick(l) };
    });
  }
  function hiddenIntro() { return script(HB_INTRO); }
  function hiddenOutro(skinId) {
    return [...script(HB_OUTRO), { speaker: ui("player"), side: "left", skin: "PLAYER", text: quote(skinId) }];
  }
  return { POSES, NAMES, QUOTES, UI, ui, name, quote, hiddenIntro, hiddenOutro };
})();
