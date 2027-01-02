// 2D ARCADE FIGHT — 스토리 모드 (KO / EN / JA / ZH)
// 오프닝에서 황혼 마을에 떨어진 기본 파이터가, 마을 사람들이 맡기는 임무를 따라가며 화염 오니에게 다가간다.
// 마을(걸어다니며 대화) → 임무 전투 → 마을을 되풀이하고, 전투 판정은 engine.js가 그대로 맡는다.
// 저장: save.story = { q: 끝낸 임무 수(커지기만 함), ends: { 결말 보상을 받은 파이터: true } }
window.STORY = (() => {
  const store = window.SAVE_STORE, save = store.get(), AUDIO = window.AUDIO, I18N = window.I18N, LINES = window.BATTLE_LINES;
  const T = (ko, en, ja, zh) => ({ ko, en, ja, zh });
  const lang = () => (I18N ? I18N.getLang() : "ko");
  const pick = (o, ...a) => (o[lang()] || o.ko).replace(/\{(\d)\}/g, (_, i) => a[i]);
  // 백업을 되돌리면 객체가 통째로 바뀌므로 쓸 때마다 다시 읽는다
  const prog = () => {
    if (!save.story || typeof save.story !== "object") save.story = { q: 0, ends: {} };
    if (!save.story.ends) save.story.ends = {};
    return save.story;
  };
  const HERO = "Default";

  window.GAME_DATA.MONSTERS.VillageKid = { id: "VillageKid", name: "마을 아이", sheet: "assets/story/sheet_kid.png", col: 0, vfx: "#6FC8E8" };

  const UI = {
    mode: T("스토리", "Story", "ストーリー", "剧情"),
    first: T("장로가 기다리고 있어요", "The Elder is waiting", "長老が待っています", "长老正在等你"),
    cleared: T("완료 · 동료들의 결말", "Cleared · Friends' endings", "クリア · 仲間の結末", "已通关 · 同伴的结局"),
    chapter: T("제{0}장 · {1}", "Chapter {0} · {1}", "第{0}章 · {1}", "第{0}章 · {1}"),
    village: T("황혼 마을", "Twilight Village", "黄昏の村", "黄昏村"),
    talkTo: T("{0}에게 말을 걸어 보세요", "Talk to {0}", "{0}に話しかけよう", "去和{0}说话"),
    talk: T("대화", "Talk", "話す", "对话"),
    journal: T("모험 일지", "Journal", "冒険日誌", "冒险日志"),
    journalSub: T("끝낸 임무를 누르면 다시 할 수 있어요. 보상은 처음 한 번만 받아요.", "Tap a finished mission to replay it. Rewards are given once.", "完了した任務は押すともう一度遊べます。報酬は初回のみ。", "点击已完成的任务可重玩，奖励仅限首次。"),
    prologue: T("프롤로그 · 어느 평범한 하루", "Prologue · An Ordinary Day", "プロローグ · いつもの一日", "序章 · 平凡的一天"),
    watch: T("다시 보기", "Watch again", "もう一度見る", "重看"),
    done: T("완료", "Done", "完了", "完成"),
    now: T("진행 중", "In progress", "進行中", "进行中"),
    locked: T("???", "???", "???", "???"),
    clear: T("임무 완료!", "MISSION CLEAR!", "任務完了!", "任务完成！"),
    friend: T("동료 합류! 최대 체력 +{0}", "A friend joins! Max HP +{0}", "仲間が加わった! 最大HP +{0}", "同伴加入！最大体力 +{0}"),
    noReward: T("마을로 돌아갑니다", "Back to the village", "村へ戻ります", "返回村庄"),
    fail: T("쓰러졌다…", "You fell...", "倒れてしまった…", "倒下了……"),
    retry: T("다시 도전", "Try again", "もう一度挑む", "再次挑战"),
    easier: T("난이도를 '{0}'(으)로 낮춰 도전", "Try again on '{0}'", "難易度「{0}」で挑む", "以“{0}”难度再战"),
    back: T("마을로 돌아가기", "Return to the village", "村へ戻る", "返回村庄"),
    close: T("그만두기", "Never mind", "やめる", "算了"),
    beat: T("적을 모두 쓰러뜨리기", "Defeat every enemy", "敵を全員倒す", "击败所有敌人"),
    collect: T("등불 조각 모으기 {0} / {1}", "Collect lantern shards {0} / {1}", "灯籠のかけら {0} / {1}", "收集灯笼碎片 {0} / {1}"),
    survive: T("막차가 올 때까지 버티기 {0}초", "Hold out until the train: {0}s", "終電まで持ちこたえる {0}秒", "坚持到末班车到来 {0}秒"),
    parry: T("공격이 닿기 직전 가드로 패링 {0} / {1}, 또는 쓰러뜨리기", "Parry (guard just before a hit) {0} / {1}, or win the fight", "直前ガードでパリィ {0} / {1}、または倒す", "命中前一刻防御弹反 {0} / {1}，或将其击败"),
    harbor: T("등대에 불이 켜질 때까지 버티기 {0}초", "Hold the harbor until the light returns: {0}s", "灯台がともるまで持ちこたえる {0}秒", "坚守到灯塔重新点亮 {0}秒"),
    valve: T("밸브 앞에 서서 잠그기 {0} / {1}", "Stand at the valves to shut them {0} / {1}", "バルブの前に立って閉める {0} / {1}", "站在阀门前将其关闭 {0} / {1}"),
    lantern: T("석등 앞에 서서 불 밝히기 {0} / {1}", "Stand at the stone lanterns to light them {0} / {1}", "石灯籠の前に立って灯す {0} / {1}", "站在石灯笼前点亮 {0} / {1}"),
    cheer: T("콤보와 패링으로 관중을 열광시키기 {0}%, 또는 이기기", "Thrill the crowd with combos and parries {0}%, or win", "コンボとパリィで観客を沸かせる {0}%、または勝つ", "用连击和弹反点燃观众 {0}%，或获胜"),
    protect: T("마을 아이의 등불 지키기 · 남은 불빛 {0}%", "Protect the kid's lantern · Light left {0}%", "村の子の灯籠を守る · 残りの灯 {0}%", "守护孩子的灯笼 · 剩余灯光 {0}%"),
    duel: T("또 다른 나와 마주하기", "Face the other you", "もう一人の自分と向き合う", "面对另一个自己"),
    eclipse: T("일식 마왕 쓰러뜨리고 아침 되찾기", "Defeat the Eclipse Overlord and bring back the morning", "日蝕の魔王を倒し、朝を取り戻す", "击败蚀日魔王，夺回清晨"),
    lanternOut: T("등불이 꺼졌다…", "The lantern went out...", "灯籠が消えた…", "灯笼熄灭了……"),
    joinIn: T("{0} 합류!", "{0} joins in!", "{0} 参戦!", "{0} 加入战斗！"),
    captain: T("심연의 선장 쓰러뜨리기", "Defeat the Abyss Captain", "深淵の船長を倒す", "击败深渊船长"),
    boss: T("화염 오니 쓰러뜨리기", "Defeat the Flame Oni", "炎鬼を倒す", "击败烈焰鬼王"),
    wave: T("다음 무리가 온다!", "Here comes the next group!", "次の群れが来る!", "下一批敌人来了！"),
    endHint: T("동료에게 말을 걸어 결말을 보세요 {0} / {1}", "Talk to friends to see their endings {0} / {1}", "仲間に話しかけて結末を見よう {0} / {1}", "与同伴对话，观看各自的结局 {0} / {1}"),
    endAsk: T("{0}의 이야기", "{0}'s story", "{0}の物語", "{0}的故事"),
    endPlay: T("{0}(으)로 오니와 싸우고 결말 보기", "Fight the Oni as {0} and see the ending", "{0}で炎鬼と戦い、結末を見る", "使用{0}迎战鬼王并观看结局"),
    whatIf: T("만약에 · {0}", "What if · {0}", "もしも · {0}", "如果 · {0}")
  };
  const levelName = v => (I18N ? I18N.t({ easy: "aiEasy", normal: "aiNormal", hard: "aiHard" }[v]) : v);
  const NAMES = {
    me: T("나", "Me", "ぼく", "我"),
    elder: T("마을 장로", "Village Elder", "村の長老", "村中长老"),
    kid: T("마을 아이", "Village Kid", "村の子", "村里的孩子"),
    EnemyBoss: T("화염 오니", "Flame Oni", "炎鬼", "烈焰鬼王"),
    ShadowSelf: T("또 다른 나", "The Other Me", "もう一人のぼく", "另一个我")
  };
  const nameOf = id => (NAMES[id] ? pick(NAMES[id]) : LINES.name(id));

  const CHAPTERS = [
    ["MidnightStreet", T("하늘에서 떨어진 사람", "The One Who Fell", "空から落ちてきた者", "从天而降的人")],
    ["RooftopRain", T("빗속의 배달꾼", "Courier in the Rain", "雨の配達人", "雨中的信使")],
    ["NeonSubway", T("노선도에 없는 막차", "The Last Train", "路線図にない終電", "线路图上没有的末班车")],
    ["SkyTemple", T("천둥 뒤의 고요", "The Calm After Thunder", "雷のあとの静けさ", "雷鸣后的宁静")],
    ["VolcanoForge", T("마지막 동료들", "The Last Allies", "最後の仲間たち", "最后的同伴")],
    ["EclipseDojo", T("일식이 차오르는 밤", "Night of the Eclipse", "日食の満ちる夜", "日食将满之夜")],
    ["MoonlitHarbor", T("불 꺼진 등대", "The Dark Lighthouse", "灯の消えた灯台", "熄灭的灯塔")],
    ["MidnightStreet", T("처음 맞는 아침", "The First Morning", "初めての朝", "第一个清晨")]
  ];
  const mon = (monsterKey, maxHp) => ({ monsterKey, maxHp }), foe = (skinId, maxHp) => ({ skinId, maxHp });
  const LATE = window.STORY_LATE(T, mon, foe);

  // giver: 임무를 주는 사람, intro: 마을에서 나누는 말, field: 싸움터에서 나누는 말, outro: 돌아와서 나누는 말
  // goal 이 없으면 waves 의 적을 모두 쓰러뜨리면 된다. 제6장까지는 임무 두 개가 한 장이다. 나머지 항목은 story-late.js 의 설명을 본다
  const QUESTS = [
    {
      giver: "elder", title: T("마을 어귀의 고블린", "Goblins at the Gate", "村の入口のゴブリン", "村口的哥布林"), coins: 30,
      intro: [
        ["elder", T("몸은 좀 풀렸소? 마침 잘 왔구려. 오니의 고블린들이 마을 어귀까지 내려왔소.", "All warmed up? Good timing. The Oni's goblins have come right up to our gate.", "体はほぐれたか? ちょうどよい。鬼のゴブリンどもが村の入口まで来ておる。", "活动开了吗？来得正好。鬼王的哥布林已经到村口了。")],
        ["elder", T("그대가 하늘에서 떨어진 날부터 부쩍 사나워졌다오.", "They've grown fierce ever since the day you fell from the sky.", "お主が空から落ちてきた日から、急に荒くなってのう。", "自从你从天而降的那天起，它们就越发凶猛了。")],
        ["me", T("배운 걸 써먹을 때네요. 맡겨 주세요!", "Time to use what I learned. Leave it to me!", "習ったことの出番ですね。任せてください!", "正好试试刚学的本事。交给我吧！")]
      ],
      field: [["EnemyRusher", T("키히힛! 하늘에서 떨어졌다는 녀석이 너냐?", "Kee-hee! So you're the one who fell from the sky?", "キヒヒッ! 空から落ちてきたってのはお前か?", "嘻嘻！从天上掉下来的家伙就是你吧？")]],
      waves: [[mon("EnemyRusher", 50)], [mon("EnemyRusher", 50), mon("EnemyRusher", 50)]],
      outro: [
        ["elder", T("허허, 처음치고는 제법이오.", "Ho ho, not bad for a first fight.", "ほっほ、初めてにしては上出来じゃ。", "呵呵，第一次就有这身手，不错。")],
        ["me", T("그런데 저 말고도 여기 떨어진 사람이 있나요?", "By the way... has anyone else fallen here, like me?", "あの、ぼくの他にもここに落ちてきた人はいるんですか?", "对了，除了我，还有别人掉到这里吗？")],
        ["elder", T("있고말고. 다들 뿔뿔이 흩어져 있소. 그들을 모아야 오니에게 맞설 수 있소.", "Oh yes. They are scattered all over. Only together can you face the Oni.", "おるとも。皆ちりぢりじゃ。その者らを集めねば、鬼には立ち向かえぬ。", "当然有，只是四散各处。把他们聚到一起，才能对抗鬼王。")]
      ]
    },
    {
      giver: "kid", title: T("깨진 등불", "The Broken Lantern", "割れた灯籠", "破碎的灯笼"), coins: 30, goal: "collect", need: 3,
      intro: [
        ["kid", T("저기요! 고블린이 마을 등불을 깨뜨렸어요. 조각이 세 개나 흩어졌는데 무서워서 못 줍겠어요….", "Excuse me! Goblins smashed our lantern. There are three shards out there, but I'm too scared to get them...", "ねえ! ゴブリンが村の灯籠を割っちゃったの。かけらが三つ散らばったけど、怖くて拾えないよ…。", "那个！哥布林把村里的灯笼打碎了。碎片散落了三块，可我不敢去捡……")],
        ["me", T("내가 찾아올게. 여기서 기다려!", "I'll get them. Wait right here!", "取ってくるよ。ここで待ってて!", "我去找回来，你在这里等着！")]
      ],
      waves: [[mon("EnemyRusher", 60), mon("EnemyMelee", 70)]],
      outro: [
        ["kid", T("와, 등불이 다시 켜졌어요! 이 불빛은 다른 세상에서도 보인대요.", "Wow, the lantern is glowing again! They say its light can be seen from other worlds.", "わあ、灯籠がまたついた! この光は別の世界からも見えるんだって。", "哇，灯笼又亮了！听说这光在别的世界也能看见。")],
        ["me", T("그럼 우리 집에서도 보였으면 좋겠다.", "Then I hope they can see it from my home.", "じゃあ、ぼくの家からも見えるといいな。", "那希望从我家也能看见。")],
        ["elder", T("등불을 보고 소식이 왔소. 빗속 옥상에 발 빠른 배달꾼이 있다 하오. 준비되면 내게 오시오.", "Someone saw the light and sent word. There's a swift courier up on the rainy rooftops. Come to me when you're ready.", "灯を見て便りが届いた。雨の屋上に足の速い配達人がおるそうじゃ。支度ができたら来るがよい。", "有人看到灯光捎来了消息。雨夜屋顶上有个脚程极快的信使。准备好了就来找我。")]
      ]
    },
    {
      giver: "elder", title: T("0.3초의 승부", "Three-Tenths of a Second", "0.3秒の勝負", "0.3秒的胜负"), coins: 40, joins: "CyberNinja",
      intro: [
        ["elder", T("사이버 닌자라 하오. 도장으로 가는 길을 아는 유일한 사람이지.", "They call that one the Cyber Ninja. The only person who knows the road to the dojo.", "サイバーニンジャという。道場への道を知る、ただ一人の者じゃ。", "人称赛博忍者，是唯一知道去道场之路的人。")],
        ["elder", T("다만… 말보다 주먹이 빠르오. 조심하시오.", "Only... quicker with fists than with words. Take care.", "ただし… 口より拳が早い。気をつけられよ。", "只是……出拳比开口还快，当心。")]
      ],
      field: [
        ["CyberNinja", T("거기 멈춰. 배달할 물건도 없이 여긴 왜 왔지?", "Stop right there. No parcel, no business here.", "そこで止まれ。荷物もないのに何の用だ?", "站住。没有要送的东西，来这里做什么？")],
        ["me", T("오니에게 가는 길을 알려 줘!", "Show me the way to the Oni!", "鬼のところへ行く道を教えて!", "告诉我去找鬼王的路！")],
        ["CyberNinja", T("길 안내는 비싸. 나보다 빠르면 공짜로 해 주지.", "I don't come cheap. Be faster than me, and it's free.", "案内料は高いぞ。私より速ければ、ただにしてやる。", "带路可不便宜。要是你比我快，就免费。")]
      ],
      waves: [[foe("CyberNinja", 85)]],
      outro: [
        ["CyberNinja", T("0.3초… 네가 빨랐어. 인정하지.", "0.3 seconds... you were faster. I'll admit it.", "0.3秒… お前の方が速かった。認めよう。", "0.3秒……你更快。我认了。")],
        ["CyberNinja", T("나도 어느 날 여기로 떨어졌어. 전하지 못한 편지를 잔뜩 안고서.", "I fell here one day too, arms full of letters I never got to deliver.", "私もある日ここに落ちた。届けられなかった手紙を山ほど抱えて。", "我也是某天掉到这里的，怀里抱着一大堆没送出去的信。")],
        ["me", T("그럼 같이 돌아갈 길을 찾아요.", "Then let's find the way home together.", "じゃあ、一緒に帰る道を探そう。", "那就一起去找回去的路吧。")]
      ]
    },
    {
      giver: "CyberNinja", title: T("지도를 훔친 그림자", "The Shadow Who Stole the Map", "地図を盗んだ影", "偷走地图的影子"), coins: 40, joins: "ShadowBrawler", allies: ["CyberNinja"],
      intro: [
        ["CyberNinja", T("문제가 있어. 도장 지도를 도둑맞았다. 범인은 옥상의 그림자.", "Problem. The map to the dojo was stolen. By a shadow on the rooftops.", "問題がある。道場の地図を盗まれた。犯人は屋上の影だ。", "有个麻烦。道场的地图被偷了，是屋顶上的一道影子干的。")],
        ["CyberNinja", T("이번엔 나도 간다. 뒤처지지 마.", "I'm coming this time. Keep up.", "今度は私も行く。遅れるなよ。", "这次我也去。别掉队。")]
      ],
      field: [["ShadowBrawler", T("내 구역에 둘이나 들어오다니. 겁이 없군.", "Two of you, walking onto my turf. Bold.", "俺の縄張りに二人も入ってくるとは。度胸があるな。", "竟敢两个人闯进我的地盘，胆子不小。")]],
      waves: [[mon("EnemyMelee", 70), mon("EnemyRusher", 60)], [foe("ShadowBrawler", 100)]],
      outro: [
        ["ShadowBrawler", T("지도는 돌려주지. 어차피 나도 오니를 쫓던 중이다.", "Take your map back. I'm hunting the Oni as well.", "地図は返す。どうせ俺も鬼を追っていたところだ。", "地图还你。反正我也在追踪鬼王。")],
        ["me", T("그럼 같은 편이네요!", "Then we're on the same side!", "じゃあ、味方ですね!", "那我们就是同伴了！")],
        ["ShadowBrawler", T("…혼자가 편한데. 뭐, 나쁘지 않군.", "...I work better alone. Well, this isn't so bad.", "…一人の方が楽なんだが。まあ、悪くない。", "……我习惯独来独往。不过，也不坏。")]
      ]
    },
    {
      giver: "ShadowBrawler", title: T("막차를 기다리며", "Waiting for the Last Train", "終電を待ちながら", "等待末班车"), coins: 50, goal: "survive", need: 30,
      intro: [
        ["ShadowBrawler", T("도장으로 가려면 노선도에 없는 막차를 타야 한다.", "To reach the dojo, you ride a last train that's on no map.", "道場へ行くには、路線図にない終電に乗る必要がある。", "要去道场，得坐一班线路图上没有的末班车。")],
        ["ShadowBrawler", T("열차가 들어올 때까지 30초. 승강장을 지켜라. 놈들은 끝없이 몰려온다.", "Thirty seconds until it pulls in. Hold the platform. They'll keep coming.", "列車が来るまで30秒。ホームを守れ。奴らは際限なく湧いてくる。", "距列车进站还有30秒。守住站台，那些家伙会源源不断地涌来。")],
        ["me", T("30초만 버티면 되는 거죠? 해 볼게요!", "Just thirty seconds, right? I can do that!", "30秒耐えればいいんですね? やってみます!", "只要撑过30秒对吧？我来试试！")]
      ],
      waves: [[mon("EnemyRusher", 40), mon("EnemyRusher", 40)]],
      outro: [
        ["ShadowBrawler", T("막차는 잡았다. 그런데 기관실에서 이상한 소리가 난다더군.", "We've got the train. But there's a strange noise coming from the engine room.", "終電は押さえた。だが、機関室から妙な音がするらしい。", "末班车拿下了。不过听说机房里有怪声。")],
        ["CyberNinja", T("내가 살펴보고 왔어. 할 이야기가 있으니 이리 와.", "I took a look. Come here, we need to talk.", "見てきた。話がある、こっちへ来い。", "我去看过了。过来，有话跟你说。")]
      ]
    },
    {
      giver: "CyberNinja", title: T("승리 확률 3%", "A 3% Chance", "勝率3%", "胜率3%"), coins: 50, joins: "MechaBoxer",
      intro: [
        ["CyberNinja", T("기관실의 로봇이 폭주 중이야. 오니의 불씨가 회로에 박혔어.", "The robot in the engine room has gone berserk. One of the Oni's embers is lodged in its circuits.", "機関室のロボットが暴走している。鬼の火種が回路に刺さったらしい。", "机房里的机器人暴走了。鬼王的火种嵌进了它的电路。")],
        ["me", T("부수지 말고 멈추게만 하면 되죠?", "So I stop it without breaking it?", "壊さずに、止めればいいんですね?", "只要让它停下，不弄坏它就行吧？")]
      ],
      field: [
        ["MechaBoxer", T("경고. 제어 불능. 피하십… 시오….", "Warning. Control lost. Please... get... away...", "警告。制御不能。逃げて… ください…。", "警告。失去控制。请……快躲……开……")],
        ["me", T("조금만 참아요, 꺼내 줄게요!", "Hang on, I'll get that thing out of you!", "少しだけ我慢して。今、取ってあげる!", "再忍一下，我帮你取出来！")]
      ],
      waves: [[foe("MechaBoxer", 105)]],
      outro: [
        ["MechaBoxer", T("불씨 제거 확인. 감사합니다. 당신의 승리 확률은 3%였습니다.", "Ember removal confirmed. Thank you. Your chance of winning was 3%.", "火種の除去を確認。感謝します。あなたの勝率は3%でした。", "确认火种已清除。感谢。你的胜率原本只有3%。")],
        ["me", T("3%면 충분하죠!", "3% is plenty!", "3%もあれば十分だよ!", "有3%就足够了！")],
        ["MechaBoxer", T("…새로운 계산식입니다. 저장하겠습니다.", "...A new formula. Saving it.", "…新しい計算式です。保存します。", "……新的算式。已保存。")]
      ]
    },
    {
      giver: "elder", title: T("천둥을 흘리는 법", "How to Turn Aside Thunder", "雷を受け流す法", "卸去雷霆之法"), coins: 50, goal: "parry", need: 3, joins: "ThunderMonk",
      intro: [
        ["elder", T("구름 신전의 승려는 오니의 불을 끄는 법을 안다 하오.", "They say the monk of the Sky Temple knows how to put out the Oni's flames.", "雲の神殿の僧は、鬼の火を消す術を知っておるそうじゃ。", "据说云之神殿的僧人懂得熄灭鬼王之火的方法。")],
        ["elder", T("상대의 주먹이 닿기 직전에 막아 보시오. 그것이 패링이오.", "Guard at the very moment before the fist lands. That is a parry.", "相手の拳が届く寸前に防ぐのじゃ。それがパリィよ。", "在对方拳头即将命中的一瞬防御，那就是弹反。")]
      ],
      field: [
        ["ThunderMonk", T("힘으로는 불을 끌 수 없소. 내 번개를 세 번 흘려 보시오.", "Force cannot put out fire. Turn aside my lightning three times.", "力では火は消せませぬ。拙僧の雷を三度、受け流してみなされ。", "蛮力灭不了火。请把贫僧的雷电卸去三次。")],
        ["me", T("막는 게 아니라 흘린다…. 해 볼게요!", "Not block it, but turn it aside... I'll try!", "止めるんじゃなく、受け流す…。やってみます!", "不是硬挡，而是卸去……我试试！")]
      ],
      waves: [[foe("ThunderMonk", 115)]],
      outro: [
        ["ThunderMonk", T("들렸소? 천둥 뒤에는 늘 고요가 오는 법이오. 오니의 불도 그렇게 꺼질 것이오.", "Did you hear it? After thunder, there is always calm. The Oni's fire will end the same way.", "聞こえましたかな? 雷のあとには必ず静けさが来る。鬼の火もそうして消えましょう。", "听见了吗？雷鸣过后必有宁静。鬼王之火也会这样熄灭。")],
        ["ThunderMonk", T("신전 위에 얼어붙은 문이 있소. 그대가 꼭 보아야 할 것이오. 채비가 되면 말하시오.", "There is a frozen gate above the temple. You need to see it. Tell me when you are ready.", "神殿の上に凍てついた門がある。そなたが見るべきものです。支度ができたら声をかけなされ。", "神殿之上有一扇冰封之门，你必须亲眼看看。准备好了就告诉贫僧。")]
      ]
    },
    {
      giver: "ThunderMonk", title: T("얼어붙은 문", "The Frozen Gate", "凍てついた門", "冰封之门"), coins: 60, joins: "FrostKnight",
      intro: [["ThunderMonk", T("서리 기사가 그 문을 지키고 있소. 마음을 단단히 하고 가시오.", "The Frost Knight guards it. Steel your heart before you go.", "霜の騎士がその門を守っておる。心を強く持って行きなされ。", "霜寒骑士守着那扇门。请坚定心志再去。")]],
      field: [
        ["FrostKnight", T("이 문 너머가 그대의 고향이다. 그러나 지금 열면 오니의 불씨가 넘어간다.", "Beyond this gate lies your home. But open it now, and the Oni's embers will cross.", "この門の向こうがそなたの故郷だ。だが今開ければ、鬼の火種が越えていく。", "这扇门后就是你的故乡。但现在打开，鬼王的火种就会越界。")],
        ["me", T("불씨…? 그럼 우리 동네에 난 전쟁도….", "Embers...? Then the war back home...", "火種…? じゃあ、ぼくの街の戦争も…。", "火种……？那我家乡的战争也是……")],
        ["FrostKnight", T("이미 하나가 넘어갔다. 그대에게 그 불을 끌 힘이 있는지, 증명해라.", "One has already crossed. Prove you have the strength to put it out.", "すでに一つ越えてしまった。その火を消す力があるか、証明せよ。", "已经有一颗越过去了。证明你有熄灭它的力量吧。")]
      ],
      waves: [[foe("FrostKnight", 115)]],
      outro: [
        ["FrostKnight", T("검을 거두겠다. 오니의 불이 꺼지면, 저쪽 세상의 전쟁도 멎을 것이다.", "I sheathe my sword. When the Oni's fire dies, the war in your world will end as well.", "剣を納めよう。鬼の火が消えれば、向こうの世界の戦も止むはずだ。", "我收剑了。鬼王之火一灭，那边世界的战争也会停止。")],
        ["me", T("집에 가는 것만이 아니었네요. 꼭 이겨야겠어요.", "So it was never only about getting home. I have to win.", "帰るためだけじゃなかったんだ。絶対に勝たなきゃ。", "原来不只是为了回家。我一定要赢。")]
      ]
    },
    ...LATE.QUESTS // 제5장부터는 story-late.js
  ];
  const ONI = 11;             // 화염 오니 임무. 결말과 '만약에'는 이 임무를 쓴다
  const LAST = QUESTS.length; // 8장까지 모두 끝낸 수

  const AFTER = [
    ["elder", T("돌아왔구려! 이번에는 떨어진 것이 아니라 제 발로 왔소.", "You're back! And this time you walked in instead of falling.", "戻ったか! 今度は落ちてきたのではなく、自分の足で来たのう。", "你回来了！这次不是掉下来，而是自己走来的。")],
    ["me", T("이번엔 놀러 왔어요. 다들 잘 지냈죠?", "I'm just visiting this time. Is everyone well?", "今度は遊びに来ました。みんな元気でした?", "这次是来玩的。大家都还好吗？")],
    ["elder", T("다들 '만약 내가 오니와 싸웠다면' 하는 이야기로 떠들썩하오. 말을 걸어 보시오.", "They can't stop saying 'what if I had fought the Oni?' Go and talk to them.", "皆「もし自分が鬼と戦っていたら」という話で持ちきりじゃ。声をかけてみるとよい。", "大家都在热议“如果是我去打鬼王”。去和他们聊聊吧。")]
  ];
  AFTER.splice(2, 0,
    ["elder", T("혁이 쓰러진 자리에 작은 불씨 하나가 남았소. 마을 등불에 옮겨 두었지. 이제야 집에 온 게요.", "One small ember was left where Hyuk fell. I moved it into a village lantern. At long last, he is home.", "ヒョクが倒れた場所に、小さな火種が一つ残っておった。村の灯籠に移したよ。ようやく帰ってきたのじゃ。", "赫倒下的地方留下了一颗小小的火种。我把它移进了村里的灯笼。他总算回家了。")],
    ["me", T("다행이에요. …그런데 해는 아직도 안 떴네요?", "I'm glad. ...But the sun still hasn't come up?", "よかった。…でも、お日さまはまだ昇らないんですね?", "太好了。……可是，太阳还是没有升起来？")]);

  // 임무가 없을 때 하는 말과, 스토리를 깬 뒤 자기 결말을 꺼내는 말
  const CHAT = {
    elder: [T("서두를 것 없소. 여기는 해가 지지 않는 마을이라오.", "No need to rush. The sun never quite sets on this village.", "急ぐことはない。ここは日の沈まぬ村じゃ。", "不必着急，这里是太阳不落的村子。"),
      T("내가 젊은 로닌이던 시절의 이야기가 궁금하오?", "Would you like to hear of the days when I was a young ronin?", "わしが若き浪人だった頃の話が聞きたいか?", "想听听我还是年轻浪人时的故事吗？")],
    kid: [T("저도 크면 저렇게 싸울 거예요! 하나, 둘!", "When I grow up I'm going to fight like that! One, two!", "ぼくも大きくなったらあんなふうに戦うんだ! いち、に!", "我长大了也要那样战斗！一、二！"),
      T("등불, 아직도 켜져 있어요! 거기서도 보였어요?", "The lantern is still lit! Could you see it from there?", "灯籠、まだついてるよ! 向こうからも見えた?", "灯笼还亮着呢！在那边也看得见吗？")],
    CyberNinja: [T("새 배달은 없어. 있으면 0.3초 안에 알려 주지.", "No new deliveries. If there were, you'd know in 0.3 seconds.", "新しい配達はない。あれば0.3秒で知らせる。", "没有新的配送。有的话0.3秒内通知你。"),
      T("내가 문 앞에 섰다면 말이지… 선택지가 틀렸다고 했을 거야.", "If I'd stood at that gate... I'd have said the question was wrong.", "私があの門の前に立っていたら… 選択肢が間違っていると言っただろうな。", "如果站在那扇门前的是我……我会说选项错了。")],
    ShadowBrawler: [T("말 걸지 마라. …농담이다.", "Don't talk to me. ...Kidding.", "話しかけるな。…冗談だ。", "别跟我说话。……开玩笑的。"),
      T("나라면 어떻게 했을지, 보고 싶나.", "Want to see what I would have done?", "俺ならどうしたか、見たいか。", "想看看换成我会怎么做吗。")],
    MechaBoxer: [T("대기 중. 마을의 평화 확률 97%. 나머지 3%는 당신이 맡아 주십시오.", "On standby. Chance of peace: 97%. Please handle the remaining 3%.", "待機中。村の平和確率97%。残り3%はあなたにお願いします。", "待机中。村庄和平概率97%。剩下的3%就拜托你了。"),
      T("가상 전투 기록이 하나 있습니다. 재생하시겠습니까?", "I have one simulated battle on record. Play it?", "仮想戦闘の記録が一件あります。再生しますか?", "有一份模拟战斗记录。要播放吗？")],
    ThunderMonk: [T("차 한잔하시겠소? 천둥은 잠시 재워 두었소.", "Some tea? I have put the thunder to sleep for a while.", "お茶でもいかがかな? 雷はしばし寝かせてあります。", "喝杯茶吗？雷霆暂且让它睡着了。"),
      T("이곳에 남은 나의 이야기를 들려주리까.", "Shall I tell you of the me who stayed here?", "此処に残った拙僧の話をいたしましょうか。", "要听听留在此处的贫僧的故事吗。")],
    FrostKnight: [T("이 마을의 노을은 따뜻하군. 녹지는 않으니 걱정 마라.", "The sunset here is warm. Do not worry, I won't melt.", "この村の夕焼けは暖かいな。溶けはせぬから案ずるな。", "这村子的夕阳真暖。放心，我不会融化。"),
      T("그 문을 내 손으로 얼렸다면…. 지켜보겠나.", "Had I frozen that gate with my own hands... Will you watch?", "あの門をこの手で凍らせていたら…。見届けるか。", "倘若是我亲手冰封那扇门……你愿意见证吗。")],
    CrimsonStriker: [T("몸이 근질근질해! 누구든 덤비라고 해!", "I'm itching for a fight! Anyone, come at me!", "体がうずうずする! 誰でもかかってこい!", "浑身都痒痒！谁来都行！"),
      T("내가 오니를 때려눕혔으면 끝내줬을 텐데! 볼래?", "If I'd been the one to flatten that Oni, it would've been awesome! Wanna see?", "俺が鬼をぶっ倒してたら最高だったのにな! 見るか?", "要是我去打趴鬼王，肯定帅爆了！想看吗？")],
    TideWrestler: [T("바다 냄새가 나지? 등대 불은 내가 매일 닦고 있어!", "Smell the sea? I polish that lighthouse lamp every day!", "潮の匂いがするだろ? 灯台の灯は俺が毎日磨いてるんだ!", "闻到海的味道了吗？灯塔的灯我每天都擦！"),
      T("내가 오니랑 붙었으면? 당연히 한판승이지! 들어 볼래?", "Me against the Oni? One throw and done! Want to hear it?", "俺が鬼と組んでたら? もちろん一本勝ちだ! 聞くか?", "我要是和鬼王交手？当然一招制胜！想听听吗？")],
    GoldenChamp: [T("관중이 늘었군! 사인은 한 사람에 하나씩이야!", "The crowd's growing! One autograph each!", "観客が増えたな! サインは一人一枚だぞ!", "观众变多了！签名每人限一张！"),
      T("챔피언 버전의 결승전, 궁금하지 않아?", "Curious about the champ's version of the final?", "チャンピオン版の決勝戦、気にならないか?", "不想看看冠军版的决赛吗？")]
  };
  const ONI_AGAIN = [["EnemyBoss", T("또 불나방 하나가 날아들었구나! 재가 될 때까지 태워 주마!", "Another moth to the flame! I'll burn you to cinders!", "また一匹、火に飛び込んできたか! 灰になるまで燃やしてやる!", "又有一只飞蛾扑火！我要把你烧成灰！")]];

  // 마을에서 서 있는 자리. 동료는 그 임무를 끝낸 뒤부터 나타난다
  const SPOTS = { elder: 110, kid: 205, CyberNinja: -190, ShadowBrawler: -305, MechaBoxer: 300, ThunderMonk: 402, FrostKnight: -415, CrimsonStriker: 515, GoldenChamp: -510, TideWrestler: -90 };
  const HP_PER_FRIEND = 12; // 동료가 늘 때마다 주인공의 최대 체력이 오른다
  const friends = () => QUESTS.filter((x, i) => x.joins && prog().q > i).length;
  const heroHp = () => Math.round((100 + friends() * HP_PER_FRIEND) * (save.aiDifficulty === "easy" ? 1.3 : 1)); // 쉬움에서는 더 오래 버틴다
  const joined = id => { const i = QUESTS.findIndex(x => x.joins === id); return i < 0 || prog().q > i; };
  const skinOf = id => (id === "elder" ? "InkRonin" : id);
  const isEnding = id => id !== "kid"; // 결말이 있는 사람

  // ---- 상태 ----------------------------------------------------------------
  let api = null, state = "off"; // off | hub | fight
  let quest = null, idx = -1, solo = null; // solo: 결말을 보려고 고른 파이터
  let path = null, kid = null, posts = [], cheer = 0, comboSeen = 0, hpSeen = 0, fired = new Set(), barkQ = [], barkT = 0;
  let wave = 0, got = 0, left = 0, parry0 = 0, shards = [], spawnT = 0, near = null, clock = 0;

  const cleared = () => prog().q >= LAST;
  const afterOni = () => prog().q > ONI; // 오니를 쓰러뜨려 동료들의 결말이 열린 상태
  const stageName = id => { const s = window.GAME_DATA.STAGES.find(x => x.id === id); return I18N ? I18N.tx(s.name) : s.name; };
  const chapterOf = i => (i >= 15 ? 7 : Math.min(6, Math.floor(i / 2))); // 7장은 임무가 3개, 8장은 4개
  const chapterText = i => pick(UI.chapter, chapterOf(i) + 1, pick(CHAPTERS[chapterOf(i)][1]));
  const progressText = () => (cleared() ? pick(UI.cleared) : chapterText(prog().q));
  const me = () => api.fighters().find(f => f.isPlayer);
  const foes = () => api.fighters().filter(f => f.team === "B" && f.hp > 0);

  const isMon = id => id.startsWith("Enemy") || id === "AbyssCaptain" || id === "HiddenBoss";
  function lines(list) {
    return list.map(([who, text]) => ({
      speaker: nameOf(who), text: pick(text), side: who === "me" ? "left" : "right",
      skin: who === "me" ? HERO : (who === "kid" || isMon(who) ? undefined : skinOf(who)),
      monster: who === "kid" ? "VillageKid" : who === "elder" ? "VillageElder" : (isMon(who) ? who : undefined)
    }));
  }
  function talk(title, list, then) {
    if (!list || !list.length) { then(); return; }
    api.cutscene(title, lines(list), then);
  }

  // ---- 마을 ----------------------------------------------------------------
  // 스토리 모드에 들어오면 늘 마을에서 시작한다
  function enter() { hub(); if (afterOni() && !prog().back) welcomeBack(); }
  function welcomeBack() { prog().back = true; store.save(); talk(pick(UI.village), AFTER, live); }
  function live() { api.phase("Active"); }
  function hub(at) {
    state = "hub"; quest = null; solo = null; idx = -1; near = null; shards = []; posts = []; kid = null; hushBarks();
    api.clear(); api.stage("MidnightStreet"); api.versus(false);
    const x = at !== undefined ? SPOTS[at] - 105 : 20;
    api.fighters().push(api.make({ name: "1P", isPlayer: true, team: "A", skinId: HERO, x, facing: 1, title: api.title() }));
    for (const [id, sx] of Object.entries(SPOTS)) {
      if (!joined(id)) continue;
      const kid = id === "kid";
      const a = api.make({ id: `npc_${id}`, name: nameOf(id), npc: id, team: "A", skinId: skinOf(id), monsterKey: kid ? "VillageKid" : id === "elder" ? "VillageElder" : null, x: sx, facing: sx > x ? -1 : 1, scale: kid ? 0.66 : 1 });
      api.fighters().push(a);
    }
    api.snap(); api.hud(); live(); renderPanel();
  }

  // 평타를 누르면 가까운 사람에게 말을 건다. 말을 걸었으면 true
  function press(kind) {
    if (state !== "hub" || kind !== "light" || !near) return false;
    speak(near);
    return true;
  }
  function speak(id) {
    AUDIO.sfx("Click");
    const q = prog().q;
    if (!cleared() && QUESTS[q].giver === id) { talk(chapterText(q), QUESTS[q].intro, () => depart(q)); return; }
    const wants = afterOni() && isEnding(id) && !(save.endings && save.endings[skinOf(id)]); // 아직 못 본 결말이 있으면 그 이야기부터 꺼낸다
    const tale = (LATE.TALES[id] || []).filter(x => q >= x[0]).pop();
    talk(pick(UI.village), [[id, tale && !wants ? tale[1] : CHAT[id][afterOni() ? 1 : 0]]], () => {
      live();
      if (!afterOni() || !isEnding(id)) return;
      const skin = skinOf(id), name = LINES.name(skin);
      choose(pick(UI.endAsk, name), [[pick(UI.endPlay, name), () => startSolo(skin)], [pick(UI.close), live]]);
    });
  }

  // ---- 임무 ----------------------------------------------------------------
  // 길이나 동료를 고르는 임무는 고른 뒤에 떠난다
  function depart(i) {
    const p = QUESTS[i].paths;
    path = null;
    if (!p) { startQuest(i); return; }
    choose(pick(p.ask), [...p.list.map(x => [pick(x.label), () => { path = x; startQuest(i); }]), [pick(UI.close), () => hub(QUESTS[i].giver)]]);
  }
  const ally = (id, x, facing) => api.fighters().push(api.make({ maxHp: id === "ShadowSelf" ? 200 : 100, name: nameOf(id), team: "A", skinId: skinOf(id), monsterKey: id === "elder" ? "VillageElder" : null, x, facing }));
  function arena(stage, skin, allies) {
    state = "fight"; near = null;
    api.clear(); api.stage(stage); api.versus(true);
    const list = api.fighters();
    list.push(api.make({ name: "1P", isPlayer: true, team: "A", skinId: skin, x: -220, facing: 1, title: api.title(), maxHp: heroHp() }));
    (allies || []).forEach((id, i) => ally(id, -310 - i * 90, 1));
    wave = 0; got = 0; spawnT = 0; shards = []; posts = []; kid = null;
    cheer = 0; comboSeen = 0; hpSeen = heroHp(); fired = new Set(); hushBarks();
    if (quest.goal === "light") posts = [-400, 20, 400].slice(0, quest.need).map(x => ({ x, t: 0, on: false }));
    if (quest.goal === "protect") { kid = api.make({ name: nameOf("kid"), npc: "kid", team: "A", monsterKey: "VillageKid", x: -60, facing: 1, scale: 0.66, maxHp: KID_HP }); list.push(kid); }
    parry0 = save.stats.parries;
    left = quest.goal === "survive" ? quest.need : 0;
    if (quest.goal === "collect") shards = [-430, 60, 440].slice(0, quest.need).map(x => ({ x, y: x === 60 ? 130 : 34 }));
    spawn(quest.waves[0]);
    api.snap(); api.hud(); renderPanel();
  }
  function spawn(list) {
    list.forEach((e, i) => api.fighters().push(api.make({ name: nameOf(e.monsterKey || e.skinId), team: "B", facing: -1, x: 230 + i * 110, ...e })));
  }
  function begin(title, field) {
    talk(title, field, () => {
      live(); AUDIO.sfx("Fight"); AUDIO.say(isBossGoal() ? "Boss" : "Fight");
      api.banner(title, goalText(), 1.8);
    });
  }
  function startQuest(i) {
    quest = path ? { ...QUESTS[i], ...path, barks: [...(path.barks || []), ...(QUESTS[i].barks || [])] } : QUESTS[i]; idx = i; solo = null;
    arena(quest.stage || CHAPTERS[chapterOf(i)][0], HERO, quest.allies);
    begin(pick(quest.title), quest.field);
  }
  function startSolo(skin) {
    quest = QUESTS[ONI]; idx = ONI; solo = skin;
    arena("EclipseDojo", skin);
    begin(pick(UI.whatIf, LINES.name(skin)), ONI_AGAIN);
  }
  const isBossGoal = () => !!quest && ["boss", "captain", "eclipse"].includes(quest.goal);
  const again = () => (solo ? startSolo(solo) : startQuest(idx));

  function goalText() {
    if (quest.goal === "collect") return pick(UI.collect, got, quest.need);
    if (quest.goal === "survive") return pick(UI[quest.text || "survive"], Math.ceil(left));
    if (quest.goal === "parry") return pick(UI.parry, Math.min(quest.need, save.stats.parries - parry0), quest.need);
    if (quest.goal === "light") { // 화면 밖에 있는 것은 방향을 알려 준다
      const p = me(), next = posts.filter(s => !s.on).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], dx = next ? next.x - p.x : 0;
      return `${dx < -62 ? "◀ " : ""}${pick(UI[quest.text], got, quest.need)}${dx > 62 ? " ▶" : ""}`;
    }
    if (quest.goal === "cheer") return pick(UI.cheer, Math.min(100, Math.round(cheer)));
    if (quest.goal === "protect") return pick(UI.protect, kid ? Math.ceil(Math.max(0, kid.hp) / kid.maxHp * 100) : 100);
    if (quest.duel) return pick(UI.duel);
    return pick(UI[quest.goal] || UI.beat);
  }

  // 매 틱 (engine.js의 step에서 부른다)
  function tick(dt) {
    if (state === "off") return;
    clock += dt;
    const p = me();
    if (!p || api.getPhase() !== "Active") { near = null; return; }
    if (state === "hub") {
      near = null;
      const giver = QUESTS[prog().q] && QUESTS[prog().q].giver;
      let best = 82;
      for (const f of api.fighters()) {
        if (!f.npc) continue;
        const d = Math.abs(f.x - p.x);
        f.facing = p.x >= f.x ? 1 : -1;
        const rank = f.npc === giver ? d - 30 : d; // 두 사람 사이에 서면 임무를 줄 사람이 먼저다
        if (d < 82 && rank < best) { best = rank; near = f.npc; }
      }
    } else if (quest.goal === "collect") {
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        if (Math.abs(p.x - s.x) > 58 || Math.abs(p.y + 60 - s.y) > 92) continue;
        shards.splice(i, 1); got += 1;
        AUDIO.sfx("PowerUp"); api.spark(s.x, s.y, "#FFD978");
      }
    } else if (quest.goal === "survive") {
      left = Math.max(0, left - dt);
      if (left > 3) reinforce(p, dt);
    } else if (quest.goal === "light") {
      for (const s of posts) {
        if (s.on) continue;
        const here = Math.abs(p.x - s.x) < 62 && p.y < 30 && p.stun <= 0 && p.hp > 0;
        s.t = Math.max(0, Math.min(LIGHT_SEC, s.t + (here ? dt : -dt * 0.5)));
        if (s.t < LIGHT_SEC) continue;
        s.on = true; got += 1;
        AUDIO.sfx("PowerUp"); api.spark(s.x, 70, quest.look === "valve" ? "#A8F4FF" : "#FFD978");
      }
      if (got < quest.need) reinforce(p, dt);
    } else if (quest.goal === "cheer") {
      const c = api.combo();
      if (c > comboSeen) cheer += (c - comboSeen) * (4 + Math.min(5, c));
      comboSeen = c;
      if (p.hp < hpSeen) cheer = Math.max(0, cheer - (hpSeen - p.hp) * 0.35);
      hpSeen = p.hp;
      const n = save.stats.parries - parry0;
      if (n > got) { cheer += (n - got) * 16; got = n; }
    } else if (kid && kid.hp > 0 && kid.stun <= 0 && Math.abs(kid.x - kid.homeX) > 8) kid.x += Math.sign(kid.homeX - kid.x) * 90 * dt; // 밀려나면 제자리로 돌아온다
    if (state === "fight") { checkBarks(p); stepBark(dt); }
    renderPanel();
  }
  const LIGHT_SEC = 3.2, KID_HP = 130;

  // 버티는 임무에서 이어서 몰려오는 적
  function reinforce(p, dt) {
    spawnT -= dt;
    if (foes().length >= (quest.goal === "light" ? 3 : 2) || spawnT > 0) return;
    spawnT = 2.6; p.hp = Math.min(p.maxHp, p.hp + 18);
    const list = api.fighters();
    for (let i = list.length - 1; i >= 0; i--) if (list[i].team === "B" && list[i].downT > 1) list.splice(i, 1);
    const side = p.x > 0 ? -1 : 1, golem = Math.random() < 0.25;
    list.push(api.make({ name: nameOf(golem ? "EnemyMelee" : "EnemyRusher"), team: "B", monsterKey: golem ? "EnemyMelee" : "EnemyRusher", maxHp: golem ? 55 : 40, x: side * 480, facing: -side }));
  }

  // ---- 싸움 중의 한마디와 도움 ------------------------------------------------
  function checkBarks(p) {
    if (solo || !quest.barks) return;
    const b = api.fighters().find(f => f.team === "B" && f.hp > 0);
    const now = { foe: v => !!b && b.hp <= b.maxHp * v, got: v => got >= v, left: v => left <= v, wave: v => wave >= v, cheer: v => cheer >= v, ward: v => !!kid && kid.hp <= kid.maxHp * v };
    quest.barks.forEach(([on, v, list, fx], i) => {
      if (fired.has(i) || !now[on](v)) return;
      fired.add(i);
      barkQ.push(...list);
      if (!fx) return;
      if (fx.heal) { p.hp = Math.min(p.maxHp, p.hp + fx.heal); AUDIO.sfx("Heal"); api.popup(p.x, p.y + 70, `+${fx.heal}`, "#70A87A"); }
      if (fx.ult) p.ult = Math.min(100, p.ult + fx.ult);
      for (const id of fx.join || []) {
        const x = Math.max(-480, Math.min(480, p.x - p.facing * 130));
        ally(id, x, p.facing); api.spark(x, 70, "#FFD978"); AUDIO.sfx("WaveClear");
        api.banner(pick(UI.joinIn, nameOf(id)), "", 1.1);
      }
    });
  }
  function stepBark(dt) {
    barkT -= dt;
    if (barkT > 0) return;
    const next = barkQ.shift();
    bark.classList.toggle("open", !!next);
    if (!next) { barkT = 0; return; }
    const [who, text] = next, s = pick(text), mon = who === "kid" ? "VillageKid" : who === "elder" ? "VillageElder" : isMon(who) ? who : undefined;
    bWho.textContent = nameOf(who); bText.textContent = s; bark.classList.toggle("foe", isMon(who));
    api.portrait(bFace, who === "me" ? HERO : skinOf(who), mon, false);
    bark.style.top = `${panel.offsetTop + panel.offsetHeight + 8}px`;
    barkT = 1.9 + s.length * (["ja", "zh"].includes(lang()) ? 0.07 : 0.045);
  }
  function hushBarks() { barkQ = []; barkT = 0; bark.classList.remove("open"); }

  // 이겼는지 졌는지 (engine.js의 승패 판정 자리에서 부른다)
  function judge() {
    if (state !== "fight") return;
    if (me().hp <= 0 || (kid && kid.hp <= 0)) { lose(); return; }
    const none = foes().length === 0;
    const won = quest.goal === "collect" ? got >= quest.need
      : quest.goal === "survive" ? left <= 0
      : quest.goal === "light" ? got >= quest.need
      : quest.goal === "cheer" ? none || cheer >= quest.need
      : quest.goal === "parry" ? none || save.stats.parries - parry0 >= quest.need
      : none && wave >= quest.waves.length - 1;
    if (won) { win(); return; }
    if (none && (!quest.goal || quest.goal === "protect") && wave < quest.waves.length - 1) {
      wave += 1;
      const p = me();
      p.hp = Math.min(p.maxHp, p.hp + 30);
      for (const f of api.fighters()) if (f.team === "A" && !f.isPlayer && f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + 20);
      AUDIO.sfx("WaveClear"); AUDIO.say("WaveClear");
      api.banner(`${wave + 1} / ${quest.waves.length}`, pick(UI.wave), 1.2);
      const list = api.fighters();
      for (let i = list.length - 1; i >= 0; i--) if (list[i].team === "B") list.splice(i, 1);
      spawn(quest.waves[wave]);
      const words = quest.between && quest.between[wave];
      if (words) { api.hold(); talk(pick(quest.title), words, live); }
    }
  }

  function lose() {
    hushBarks();
    const why = pick(me().hp > 0 ? UI.lanternOut : UI.fail);
    api.phase("Over"); AUDIO.sfx("Defeat"); AUDIO.say("KO"); AUDIO.say("YouLose");
    api.banner("DEFEAT", why, 2.0);
    api.pose("B", false);
    api.later(() => {
      const opts = [[pick(UI.retry), again]], lower = { hard: "normal", normal: "easy" }[save.aiDifficulty];
      if (lower) opts.push([pick(UI.easier, levelName(lower)), () => { save.aiDifficulty = lower; store.save(); again(); }]);
      opts.push([pick(UI.back), () => hub()]);
      choose(why, opts);
    }, 1900);
  }

  function win() {
    hushBarks();
    api.phase("Over"); AUDIO.sfx("Victory"); if (!foes().length) AUDIO.say("KO"); AUDIO.say("YouWin"); api.won();
    for (const f of foes()) if (!["parry", "cheer"].includes(quest.goal)) { f.hp = 0; f.vy = 260; }
    const first = !solo && idx === prog().q, final = idx === ONI;
    let coins = first ? quest.coins : 0;
    if (solo && !prog().ends[solo]) { prog().ends[solo] = true; coins = 100; }
    if (first) prog().q = idx + 1;
    if (final) save.stats.storyClears = (save.stats.storyClears || 0) + 1;
    store.save();
    if (coins) api.coins(coins);
    api.banner(pick(UI.clear), [coins ? `+${coins} C` : pick(UI.noReward), first && quest.joins ? pick(UI.friend, HP_PER_FRIEND) : ""].filter(Boolean).join(" · "), 2.6);
    if (final) api.achieve();
    if (first && (idx === LAST - 1 || chapterOf(idx + 1) > chapterOf(idx)) && window.BACKUP) window.BACKUP.auto(true); // 한 장을 끝낸 시점의 자동 백업

    if (final) {
      const skin = solo || HERO;
      api.pose("A", false);
      api.later(() => talk(pick(quest.title), solo ? null : quest.last, () => window.ENDINGS.play(skin, () => { hub(solo && solo !== "InkRonin" ? solo : "elder"); if (!prog().back) welcomeBack(); })), 2600);
      return;
    }
    const q = quest, i = idx;
    if (q.goal === "eclipse") { // 진짜 결말: 마을에 처음 아침이 온다
      api.pose("A", false);
      api.later(() => talk(pick(q.title), q.last, () => window.ENDINGS.playDawn(() => { hub("elder"); if (first) talk(pick(UI.village), LATE.MORNING, live); })), 2600);
      return;
    }
    const home = () => { hub(q.outro[0][0]); if (first) talk(chapterText(i), q.outro, live); };
    if (q.last) { api.pose("A", false); api.later(() => talk(pick(q.title), q.last, home), 2200); return; }
    api.pose("A", true);
    api.finish(home, 4200);
  }

  // ---- 화면 ----------------------------------------------------------------
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const wrap = document.getElementById("game-wrap");
  const panel = make("div", "px-win", wrap); panel.id = "story-panel";
  const pTitle = make("div", "st-title", panel), pGoal = make("div", "st-goal", panel), pBtn = make("button", "px-btn", panel);
  pBtn.type = "button";
  pBtn.onclick = () => { pBtn.blur(); if (state === "hub" && api.getPhase() === "Active") openJournal(); };

  const bark = make("div", "", wrap); bark.id = "story-bark"; // 싸움 중에 들리는 목소리
  const bFace = make("canvas", "", bark), bBody = make("div", "", bark), bWho = make("b", "", bBody), bText = make("span", "", bBody);
  bFace.width = bFace.height = 96;

  function renderPanel() {
    panel.classList.toggle("open", state !== "off");
    panel.classList.toggle("hub", state === "hub");
    if (state === "off") return;
    let title, goal;
    if (state === "hub") {
      title = cleared() ? pick(UI.village) : chapterText(prog().q);
      if (cleared()) { const ids = window.ENDINGS.ORDER; goal = pick(UI.endHint, ids.filter(id => save.endings && save.endings[id]).length, ids.length); }
      else {
        const g = QUESTS[prog().q].giver, dx = SPOTS[g] - me().x;
        goal = `${dx < -82 ? "◀ " : ""}${pick(UI.talkTo, nameOf(g))}${dx > 82 ? " ▶" : ""}`;
      }
    } else { title = solo ? pick(UI.whatIf, LINES.name(solo)) : pick(quest.title); goal = goalText(); if (quest.waves.length > 1) goal += ` (${wave + 1} / ${quest.waves.length})`; }
    if (pTitle.textContent !== title) pTitle.textContent = title;
    if (pGoal.textContent !== goal) pGoal.textContent = goal;
    pBtn.style.display = state === "hub" ? "" : "none";
    const label = pick(UI.journal);
    if (pBtn.textContent !== label) pBtn.textContent = label;
  }

  const talkKey = () => { // 휴대폰에는 키 표시가 없으므로 버튼 이름을 쓴다
    const b = document.getElementById("btn-j"), k = b && b.querySelector("kbd"), l = b && b.querySelector(".act-lb");
    return k && k.offsetParent ? k.textContent : (l ? l.textContent : "J");
  };
  // 사람들 뒤에 서는 석등과 밸브
  function drawBack(ctx, camX) { if (state === "fight") for (const s of posts) drawPost(ctx, s, s.x - camX); }
  // 이름표, 임무 표시, 등불 조각 (engine.js의 render에서 부른다. 원점은 바닥)
  function draw(ctx, camX) {
    if (state === "off") return;
    const label = (s, x, y, size, color) => {
      ctx.font = I18N.cf(size); ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = "#120D18";
      ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
    };
    if (state === "hub") {
      const giver = cleared() ? null : QUESTS[prog().q].giver;
      for (const f of api.fighters()) {
        if (!f.npc) continue;
        const x = f.x - camX, top = -178 * f.scale;
        label(nameOf(f.npc), x, top, 14, f.npc === giver ? "#FFC23D" : "#ECF4E4");
        const todo = f.npc === giver || (afterOni() && isEnding(f.npc) && !(save.endings && save.endings[skinOf(f.npc)]));
        if (near === f.npc) {
          const s = `${talkKey()} · ${pick(UI.talk)}`;
          ctx.font = I18N.cf(14);
          const w = ctx.measureText(s).width + 20, y = window.innerHeight < 480 ? 6 : top - 44; // 낮은 화면에서는 위쪽 안내 창에 가리지 않게 발밑에 둔다
          ctx.fillStyle = "#120D18"; ctx.fillRect(x - w / 2 - 3, y - 3, w + 6, 30);
          ctx.fillStyle = "#FFC23D"; ctx.fillRect(x - w / 2, y, w, 24);
          ctx.fillStyle = "#3A1705"; ctx.textAlign = "center"; ctx.fillText(s, x, y + 17);
        } else if (todo) { const main = f.npc === giver || !giver; label("!", x, top - 22 + Math.sin(clock * 5) * (main ? 5 : 2), main ? 34 : 20, main ? "#FFC23D" : "#C9B79A"); } // 이야기를 이어 갈 사람이 가장 눈에 띄게 한다
      }
      return;
    }
    if (kid && kid.hp > 0) { // 아이가 안고 있는 등불
      const x = kid.x - camX + kid.facing * 20, y = -58 - kid.y, k = 0.35 + 0.65 * kid.hp / kid.maxHp, r = (54 + Math.sin(clock * 9) * 5) * k;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(255,200,96,${0.75 * k})`); g.addColorStop(1, "rgba(255,160,60,0)");
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = "#3A1A12"; ctx.fillRect(x - 9, y - 13, 18, 3); ctx.fillRect(x - 9, y + 10, 18, 3);
      ctx.fillStyle = "#E8503A"; ctx.fillRect(x - 11, y - 10, 22, 20); ctx.fillStyle = "#FFD978"; ctx.fillRect(x - 6, y - 7, 12, 14);
    }
    for (const s of shards) {
      const x = s.x - camX, y = -s.y - Math.sin(clock * 4 + s.x) * 6, r = 13;
      ctx.fillStyle = "rgba(255,217,120,0.25)"; ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(clock * 6) * 4, 0, 7); ctx.fill();
      for (const [k, c] of [[1, "#8A4B12"], [0.78, "#FFC23D"], [0.4, "#FFF7D8"]]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - r * 1.5 * k); ctx.lineTo(x + r * k, y); ctx.lineTo(x, y + r * 1.5 * k); ctx.lineTo(x - r * k, y); ctx.fill();
      }
    }
  }

  // 불을 밝힐 석등이나 잠글 밸브. 앞에 서 있는 동안 둥근 눈금이 찬다
  function drawPost(ctx, s, x) {
    const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), b, w, h); }, k = s.t / LIGHT_SEC;
    if (quest.look === "valve") {
      R(-11, -84, 22, 84, "#4A4148"); R(-11, -84, 6, 84, "#6E626A"); R(-17, -12, 34, 12, "#39313A"); R(-15, -52, 30, 8, "#39313A");
      ctx.save(); ctx.translate(x, -92); ctx.rotate(k * 6.28);
      ctx.lineWidth = 7; ctx.strokeStyle = s.on ? "#5FB8C8" : "#D8433F"; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(-20, -3, 40, 6); ctx.fillRect(-3, -20, 6, 40); ctx.restore();
      if (!s.on) for (let i = 0; i < 3; i++) { const t = (clock * 0.9 + i / 3) % 1; ctx.fillStyle = `rgba(255,150,70,${0.5 * (1 - t)})`; ctx.fillRect(x + 12 + t * 26, -62 - t * 44 - i * 4, 8 + t * 8, 8 + t * 8); }
    } else {
      if (s.on) { const g = ctx.createRadialGradient(x, -76, 4, x, -76, 120); g.addColorStop(0, "rgba(255,206,110,0.6)"); g.addColorStop(1, "rgba(255,170,70,0)"); ctx.fillStyle = g; ctx.fillRect(x - 120, -196, 240, 240); R(-4, -900, 8, 800, "rgba(255,226,150,0.28)"); }
      R(-22, -10, 44, 10, "#5A5560"); R(-9, -54, 18, 44, "#77717E"); R(-9, -54, 5, 44, "#928B98"); R(-20, -62, 40, 8, "#5A5560");
      R(-17, -90, 34, 28, "#6A6470"); R(-11, -86, 22, 20, s.on ? "#FFE49A" : "#1E1824"); if (s.on) R(-5, -82 + Math.round(Math.sin(clock * 10)), 10, 14, "#FFFFFF");
      R(-28, -98, 56, 8, "#4A4550"); R(-19, -105, 38, 7, "#5A5560"); R(-6, -113, 12, 8, "#77717E");
    }
    if (s.on) return;
    const y = -146 + Math.sin(clock * 5) * 3;
    ctx.lineWidth = 9; ctx.strokeStyle = "#120D18"; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(236,244,228,0.35)"; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke();
    if (k > 0) { ctx.strokeStyle = "#FFC23D"; ctx.beginPath(); ctx.arc(x, y, 15, -1.57, -1.57 + k * 6.283); ctx.stroke(); }
    ctx.fillStyle = "#FFC23D"; ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x, y + 6); ctx.fill();
  }

  // 선택 창: 방향키와 Enter, 패드, 터치로 고른다
  const pop = make("div", "", wrap); pop.id = "story-choice";
  const popBox = make("div", "px-win", pop), popTitle = make("div", "px-titlebar", popBox), popList = make("div", "st-list", popBox);
  let options = [], cur = 0, padPrev = [], openedAt = 0;
  const isOpen = () => pop.classList.contains("open");
  function choose(title, list) {
    options = list; cur = 0; openedAt = performance.now();
    popTitle.textContent = title; popList.replaceChildren(); popBox.classList.remove("wide");
    list.forEach(([text], i) => { const b = make("button", "px-btn", popList, text); b.type = "button"; b.onclick = () => take(i); });
    show();
  }
  function show() {
    pop.classList.add("open"); focus(0);
    window.addEventListener("keydown", onKey, true);
    padPrev = pads(); requestAnimationFrame(pollPad);
  }
  function focus(i) {
    cur = (i + options.length) % options.length;
    [...popList.querySelectorAll("button")].forEach((b, k) => { b.classList.toggle("active", k === cur); if (k === cur) b.scrollIntoView({ block: "nearest" }); });
  }
  function hide() {
    pop.classList.remove("open");
    window.removeEventListener("keydown", onKey, true);
  }
  function take(i) {
    if (!isOpen() || !options[i] || performance.now() - openedAt < 250) return; // 대화를 넘기던 연타로 골라지지 않게 한다
    AUDIO.sfx("Click"); hide();
    options[i][1]();
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const d = { ArrowUp: -1, KeyW: -1, ArrowLeft: -1, KeyA: -1, ArrowDown: 1, KeyS: 1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (d) { e.preventDefault(); AUDIO.sfx("Click"); focus(cur + d); }
    else if (e.code === "Space") e.preventDefault(); // 점프 키로는 대화하지 않는다
    else if (["Enter", "KeyJ"].includes(e.code)) { e.preventDefault(); take(cur); }
    else if (e.code === "Escape") take(options.length - 1); // 마지막은 늘 그만두기
  }
  const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []).map(p => [0, 12, 13, 1].map(b => !!(p.buttons[b] && p.buttons[b].pressed)));
  function pollPad() {
    if (!isOpen()) return;
    const now = pads(), tap = b => now.some((v, i) => v[b] && !(padPrev[i] && padPrev[i][b]));
    const [a, up, down, back] = [0, 1, 2, 3].map(tap);
    padPrev = now;
    if (up) focus(cur - 1); else if (down) focus(cur + 1); else if (a) take(cur); else if (back) take(options.length - 1);
    requestAnimationFrame(pollPad);
  }

  function openJournal() {
    AUDIO.sfx("Open");
    api.phase("Countdown");
    options = []; cur = 0; openedAt = performance.now();
    popTitle.textContent = pick(UI.journal); popList.replaceChildren(); popBox.classList.add("wide");
    make("div", "st-sub", popList, pick(UI.journalSub));
    const row = (name, tag, fn, cls) => {
      const b = make("button", `px-btn st-row ${cls || ""}`, popList); b.type = "button";
      make("span", "", b, name); make("em", "", b, tag);
      const i = options.push([name, fn]) - 1;
      b.onclick = () => take(i);
    };
    row(pick(UI.prologue), pick(UI.watch), () => window.OPENING.play(() => hub()));
    const q = prog().q;
    QUESTS.forEach((x, i) => {
      if (i === 0 || chapterOf(i) > chapterOf(i - 1)) make("div", "st-chap", popList, i <= q ? chapterText(i) + ` · ${stageName(CHAPTERS[chapterOf(i)][0])}` : pick(UI.locked));
      if (i < q) row(pick(x.title), pick(UI.done), () => depart(i), "done");
      else make("div", `st-row st-off${i === q ? " now" : ""}`, popList, i === q ? `${pick(x.title)} · ${pick(UI.now)}` : pick(UI.locked));
    });
    row(pick(UI.close), "", live);
    show();
    popList.scrollTop = 0;
  }

  // ---- 로비 버튼 -----------------------------------------------------------
  function renderLobby() {
    const title = document.getElementById("lbl-story"), sub = document.getElementById("lbl-story-sub");
    title.textContent = pick(UI.mode);
    sub.textContent = prog().q === 0 ? pick(UI.first) : progressText();
    document.getElementById("m-story").classList.toggle("call", prog().q === 0);
    document.getElementById("m-story").classList.toggle("ja", lang() === "ja");
  }
  function relabel() { renderLobby(); if (state !== "off") renderPanel(); }
  if (I18N) for (const k of ["setLang", "nextLang"]) {
    const orig = I18N[k];
    I18N[k] = (...a) => { const r = orig(...a); relabel(); return r; };
  }

  function leave() { state = "off"; quest = null; near = null; shards = []; posts = []; kid = null; hushBarks(); hide(); renderPanel(); renderLobby(); }
  const darkHarbor = () => !!quest && !!quest.dark && !(quest.goal === "survive" && left <= 0); // 다 버티면 등대가 켜진다
  // 이야기에 따라 달라지는 배경 그림. 8장에는 검은 해가 뜨고, 모두 끝내면 아침이 온다
  function artOf(id) {
    if (id === "MoonlitHarbor" && darkHarbor()) return "MoonlitHarborDark";
    if (id !== "MidnightStreet") return id;
    if (state === "fight") return idx >= 15 ? "MidnightStreetDark" : id;
    return cleared() ? "MidnightStreetDawn" : prog().q >= 15 ? "MidnightStreetDark" : id;
  }
  const inHub = () => state === "hub";
  function track() {
    if (inHub()) return "lobby";
    return isBossGoal() ? "boss" : "fight";
  }
  return {
    untouched: () => prog().q === 0, done: cleared, questName: () => (cleared() ? "" : pick(QUESTS[prog().q].title)),
    init(a) { api = a; }, enter, leave, tick, judge, press, draw, drawBack, track, inHub, artOf, progressText,
    heroSkin: () => solo || HERO, tag: () => (inHub() ? pick(UI.village) : chapterText(idx).split(" · ")[0]),
    QUESTS, CHAPTERS, UI, NAMES, CHAT, AFTER, LAST, MORNING: LATE.MORNING, TALES: LATE.TALES
  };
})();
