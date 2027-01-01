// 2D ARCADE FIGHT — Content translations (story, names, banners).
// Key = the Korean source text. Value = [en, ja, zh]. Text without an entry is shown in Korean.
(() => {
  const C = {
    // Fighters
    "기본 파이터": ["Rookie Fighter", "ルーキーファイター", "新人斗士"],
    "먹물 로닌": ["Ink Ronin", "墨の浪人", "墨影浪人"],
    "사이버 닌자": ["Cyber Ninja", "サイバーニンジャ", "赛博忍者"],
    "그림자 격투가": ["Shadow Brawler", "影の格闘家", "暗影斗士"],
    "서리 기사": ["Frost Knight", "霜の騎士", "冰霜骑士"],
    "크림슨 스트라이커": ["Crimson Striker", "クリムゾンストライカー", "绯红打击者"],
    "번개 승려": ["Thunder Monk", "雷の僧", "雷霆武僧"],
    "메카 복서": ["Mecha Boxer", "メカボクサー", "机甲拳手"],
    "골든 챔피언": ["Golden Champ", "ゴールデンチャンプ", "黄金冠军"],
    "일반": ["Common", "ノーマル", "普通"],
    "희귀": ["Rare", "レア", "稀有"],
    "영웅": ["Epic", "エピック", "史诗"],
    "전설": ["Legendary", "レジェンド", "传说"],
    "파동 충격파": ["Shockwave Beam", "波動衝撃波", "波动冲击波"],
    "돌진 참격": ["Rushing Slash", "突進斬り", "突进斩"],
    "균형 잡힌 정권 스트레이트 파이터": ["A balanced fighter with a straight right", "正拳突きが得意なバランス型ファイター", "擅长正拳直击的均衡型斗士"],
    "날카로운 발도술(이아이) 참격 검객": ["A swordsman who cuts on the draw", "鋭い居合で斬る剣客", "以凌厉居合斩敌的剑客"],
    "쌍 네온 단검을 휘두르는 고속 닌자": ["A high-speed ninja with twin neon daggers", "双つのネオン短剣を操る高速忍者", "挥舞双持霓虹短剑的高速忍者"],
    "보랏빛 그림자 클로로 적을 베어내는 암살자": ["An assassin with violet shadow claws", "紫の影の爪で敵を裂く暗殺者", "以紫色暗影之爪撕裂敌人的刺客"],
    "빙결 대검으로 전방을 가르는 기사": ["A knight who cleaves with a frozen greatsword", "氷結の大剣で前方を薙ぐ騎士", "以冰冻巨剑劈开前方的骑士"],
    "화염 승룡 어퍼컷을 구사하는 열혈 격투가": ["A hot-blooded brawler with a flaming uppercut", "炎のアッパーを放つ熱血格闘家", "使出烈焰上勾拳的热血格斗家"],
    "뇌격 장풍으로 적을 제압하는 무승": ["A warrior monk who strikes with thunder palms", "雷撃の掌で敵を制する武僧", "以雷击掌风制敌的武僧"],
    "로켓 부스터 파워 펀치를 날리는 강철 복서": ["A steel boxer with rocket-boosted punches", "ロケットパンチを放つ鋼鉄ボクサー", "打出火箭助推重拳的钢铁拳手"],
    "황금 글러브 파워 훅의 무패 챔피언": ["The undefeated champ with a golden hook", "黄金グローブの無敗王者", "黄金拳套重勾拳的不败冠军"],
    // Monsters & opponents
    "강철 골렘": ["Iron Golem", "鋼鉄ゴーレム", "钢铁魔像"],
    "고블린 돌진병": ["Goblin Rusher", "ゴブリン突撃兵", "哥布林突击兵"],
    "화염 오니 보스": ["Flame Oni Boss", "炎鬼ボス", "烈焰鬼王"],
    "목인 샌드백": ["Training Dummy", "木人", "木人桩"],
    "아군 로닌": ["Ally Ronin", "味方の浪人", "友军浪人"],
    "적 스트라이커": ["Enemy Striker", "敵ストライカー", "敌方打击者"],
    "적 챔피언": ["Enemy Champ", "敵チャンピオン", "敌方冠军"],
    "AI 도전자": ["AI Challenger", "AI挑戦者", "AI 挑战者"],
    "일식 마왕": ["Eclipse Overlord", "日蝕の魔王", "蚀日魔王"],
    "일식을 벤 자": ["Eclipse Slayer", "日蝕を斬りし者", "斩蚀之人"],
    "웨이브 15에 숨은 강적 격파": ["Beat the foe hidden in wave 15", "ウェーブ15に潜む強敵を撃破", "击败隐藏在第15波的强敌"],
    "{0} · 다음 WAVE {1}": ["{0} · Next WAVE {1}", "{0} · 次は WAVE {1}", "{0} · 下一波 WAVE {1}"],
    // Stages
    "황혼 마을": ["Twilight Village", "黄昏の村", "黄昏村"],
    "빗속 옥상": ["Rainy Rooftop", "雨の屋上", "雨中天台"],
    "일식 도장": ["Eclipse Dojo", "日食道場", "日食道场"],
    "네온 지하철": ["Neon Subway", "ネオン地下鉄", "霓虹地铁"],
    "용암 대장간": ["Volcano Forge", "溶岩鍛冶場", "熔岩锻炉"],
    "구름 신전": ["Sky Temple", "雲の神殿", "云端神殿"],
    // Titles
    "첫 승리": ["First Win", "初勝利", "首胜"],
    "패링 장인": ["Parry Master", "パリィ職人", "弹反大师"],
    "10웨이브 돌파": ["Wave 10", "10ウェーブ突破", "突破10波"],
    "20콤보 달성": ["20 Combo", "20コンボ達成", "达成20连击"],
    "아케이드 영웅": ["Arcade Hero", "アーケードの英雄", "街机英雄"],
    "대전 1회 승리": ["Win 1 match", "対戦で1勝", "赢得1场对战"],
    "패링 누적 5회 성공": ["Land 5 parries", "パリィを累計5回成功", "累计弹反成功5次"],
    "웨이브 10단계 클리어": ["Clear wave 10", "ウェーブ10をクリア", "通过第10波"],
    "연속 20 HIT 콤보 달성": ["Land a 20-hit combo", "20 HITコンボを達成", "打出20 HIT连击"],
    "스토리 모드 최종 보스 격파": ["Beat the final story boss", "ストーリーの最終ボスを撃破", "击败剧情模式最终首领"],
    // Banners & in-match text
    "업적 달성!": ["ACHIEVEMENT!", "実績達成!", "达成成就！"],
    "[{0}] 칭호 해금!": ["Title unlocked: [{0}]", "称号 [{0}] 解放!", "解锁称号 [{0}]！"],
    "콤보 데미지: {0} (최고 {1})": ["Combo damage: {0} (best {1})", "コンボダメージ: {0} (最高 {1})", "连击伤害: {0} (最高 {1})"],
    "현재 {0} HIT · 최대 {1} HIT": ["Now {0} HIT · Best {1} HIT", "現在 {0} HIT · 最大 {1} HIT", "当前 {0} HIT · 最高 {1} HIT"],
    "왼쪽의 스토리 모드에서 이야기를 이어 가세요!": ["Continue the tale in Story Mode on the left!", "左のストーリーモードで物語を続けよう!", "在左侧的剧情模式中继续故事吧！"],
    "다음 단계 ({0}/5)": ["Next step ({0}/5)", "次のステップ ({0}/5)", "下一步 ({0}/5)"],
    "{guard}+{light} 풀기!": ["{guard}+{light} Break free!", "{guard}+{light} 抜けろ!", "{guard}+{light} 挣脱！"],
    "{2guard}+{2light} 풀기!": ["{2guard}+{2light} Break free!", "{2guard}+{2light} 抜けろ!", "{2guard}+{2light} 挣脱！"],
    "잡기 풀기!": ["THROW BREAK!", "投げ抜け!", "挣脱成功！"],
    "기본 기술을 익혀 보세요!": ["Learn the basics!", "基本技を身につけよう!", "来学习基本招式吧！"],
    "몬스터 처치!": ["Defeat the monsters!", "モンスターを倒せ!", "消灭怪物！"],
    "2:2 팀전 시작!": ["2v2 team battle!", "2対2チーム戦開始!", "2对2团战开始！"],
    "2P: {2left} {2right} {2jump} · {2guard} 가드 · {2dash} 대시 · {2light} {2heavy} {2ult} 공격": ["2P: {2left} {2right} {2jump} · {2guard} guard · {2dash} dash · {2light} {2heavy} {2ult} attack", "2P: {2left} {2right} {2jump} · {2guard} ガード · {2dash} ダッシュ · {2light} {2heavy} {2ult} 攻撃", "2P: {2left} {2right} {2jump} · {2guard} 防御 · {2dash} 冲刺 · {2light} {2heavy} {2ult} 攻击"],
    "다음 라운드 준비!": ["Get ready for the next round!", "次のラウンドに備えよう!", "准备下一回合！"],
    "보상 +50 C": ["Reward +50 C", "報酬 +50 C", "奖励 +50 C"],
    "참가 보상 +15 C": ["Participation +15 C", "参加報酬 +15 C", "参与奖励 +15 C"],
    "도달 WAVE {0}": ["Reached WAVE {0}", "到達 WAVE {0}", "到达 WAVE {0}"],
    "+{0} C · 다음 WAVE {1}": ["+{0} C · Next WAVE {1}", "+{0} C · 次は WAVE {1}", "+{0} C · 下一波 WAVE {1}"],
    "+40% 필살": ["+40% SUPER", "+40% 必殺", "+40% 必杀"],
    "! 돌진": ["! CHARGE", "! 突進", "! 突进"],
    "! 강타": ["! SLAM", "! 強打", "! 重击"],
    "{light}/{heavy}/{ult}/{guard} 로 목인 샌드백을 타격하세요!": ["Hit the dummy with {light}/{heavy}/{ult}/{guard}!", "{light}/{heavy}/{ult}/{guard} で木人を攻撃しよう!", "用 {light}/{heavy}/{ult}/{guard} 攻击木人桩！"],
    "업데이트 필요! v{0} → v{1}": ["Update available! v{0} → v{1}", "アップデートがあります! v{0} → v{1}", "有可用更新！v{0} → v{1}"],
    // Tutorial & story
    "PROLOGUE · 황혼 마을의 위기": ["PROLOGUE · Twilight Village in Peril", "PROLOGUE · 黄昏の村の危機", "PROLOGUE · 黄昏村的危机"],
    "마을 장로": ["Village Elder", "村の長老", "村中长老"],
    "플레이어": ["Player", "プレイヤー", "玩家"],
    "어서 오시오, 젊은 격투가여! 일식 도장의 화염 오니 군단이 황혼 마을을 노리고 있소.": ["Welcome, young fighter! The Flame Oni horde of the Eclipse Dojo has set its eyes on Twilight Village.", "よくぞ参られた、若き格闘家よ! 日食道場の炎鬼軍団が黄昏の村を狙っておる。", "欢迎你，年轻的斗士！日食道场的烈焰鬼军团正觊觎黄昏村。"],
    "알겠습니다! 먼저 기본 조작과 기술을 몸에 익힌 뒤 녀석들을 막아내겠습니다!": ["Understood! I'll master the basics first, then I'll stop them!", "わかりました! まず基本の動きと技を身につけて、奴らを止めてみせます!", "明白了！我先练熟基本操作和招式，再去阻止他们！"],
    "좋소! 눈앞의 목인 샌드백을 상대로 이동 · 덤블링 점프 · 콤보 · 가드를 차례로 익혀 보시오!": ["Good! Use the dummy before you to practice moving, somersaults, combos and guarding!", "よろしい! 目の前の木人で、移動・宙返りジャンプ・コンボ・ガードを順に覚えるのじゃ!", "很好！就用眼前的木人桩，依次练习移动、空翻跳跃、连击和防御吧！"],
    "훌륭하오! 이제 어떤 강적이 와도 충분히 맞설 수 있겠소!": ["Splendid! Now you can stand up to any foe!", "見事じゃ! これならどんな強敵とも渡り合えよう!", "太出色了！现在无论什么强敌你都能应对！"],
    "★ 튜토리얼 완료! 보상 +100 C 지급 · 로비로 이동합니다! ★": ["★ Tutorial complete! You earned +100 C. Heading to the lobby! ★", "★ チュートリアル完了! 報酬 +100 C · ロビーへ移動します! ★", "★ 教程完成！获得 +100 C · 即将前往大厅！★"],
  };
  const COL = { en: 0, ja: 1, zh: 2 };
  window.I18N.CONTENT = C;
  window.I18N.tx = (ko, ...args) => {
    const row = C[ko], col = COL[window.I18N.getLang()];
    const text = row && col !== undefined ? row[col] : ko;
    const out = args.length ? text.replace(/\{(\d)\}/g, (_, i) => args[i]) : text;
    return window.CONTROLS ? window.CONTROLS.fill(out) : out; // {light} 같은 자리에 지금 키를 넣는다
  };
})();
