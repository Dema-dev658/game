// 2D ARCADE FIGHT — Data, Story Cutscenes & Persistent Save
window.GAME_DATA = {
  APP_VERSION: "3.0.0",
  GITHUB_REPO: "Dema-dev658/game",
  RELEASES_URL: "https://github.com/Dema-dev658/game/releases/latest",
  FIGHTERS: [
    { id: "Default", name: "기본 파이터", rarity: "일반", price: 0, ultStyle: "파동 충격파", vfx: "#F4EFE6", desc: "균형 잡힌 정권 스트레이트 파이터", sheet: "assets/fighters/sheet_default.png", type: "8frame", ext: "assets/fighters/ext_default.png" },
    { id: "InkRonin", name: "먹물 로닌", rarity: "희귀", price: 300, ultStyle: "돌진 참격", vfx: "#D4DCF0", desc: "날카로운 발도술(이아이) 참격 검객", sheet: "assets/fighters/sheet_inkronin.png", type: "8frame", ext: "assets/fighters/ext_inkronin.png" },
    { id: "CyberNinja", name: "사이버 닌자", rarity: "희귀", price: 500, ultStyle: "돌진 참격", vfx: "#FF56B4", desc: "쌍 네온 단검을 휘두르는 고속 닌자", sheet: "assets/fighters/sheet_cyberninja.png", type: "8frame", ext: "assets/fighters/ext_cyberninja.png" },
    { id: "ShadowBrawler", name: "그림자 격투가", rarity: "희귀", price: 600, ultStyle: "돌진 참격", vfx: "#B67CFF", desc: "보랏빛 그림자 클로로 적을 베어내는 암살자", sheet: "assets/fighters/sheet_shadowbrawler.png", type: "8frame", ext: "assets/fighters/ext_shadowbrawler.png" },
    { id: "FrostKnight", name: "서리 기사", rarity: "영웅", price: 800, ultStyle: "파동 충격파", vfx: "#78E4FF", desc: "빙결 대검으로 전방을 가르는 기사", sheet: "assets/fighters/sheet_frostknight.png", type: "8frame", ext: "assets/fighters/ext_frostknight.png" },
    { id: "CrimsonStriker", name: "크림슨 스트라이커", rarity: "영웅", price: 900, ultStyle: "파동 충격파", vfx: "#FF5844", desc: "화염 승룡 어퍼컷을 구사하는 열혈 격투가", sheet: "assets/fighters/sheet_crimsonstriker.png", type: "8frame", ext: "assets/fighters/ext_crimsonstriker.png" },
    { id: "ThunderMonk", name: "번개 승려", rarity: "영웅", price: 1100, ultStyle: "돌진 참격", vfx: "#FFE05C", desc: "뇌격 장풍으로 적을 제압하는 무승", sheet: "assets/fighters/sheet_thundermonk.png", type: "8frame", ext: "assets/fighters/ext_thundermonk.png" },
    { id: "MechaBoxer", name: "메카 복서", rarity: "전설", price: 1400, ultStyle: "파동 충격파", vfx: "#FF9240", desc: "로켓 부스터 파워 펀치를 날리는 강철 복서", sheet: "assets/fighters/sheet_mechaboxer.png", type: "8frame", ext: "assets/fighters/ext_mechaboxer.png" },
    { id: "GoldenChamp", name: "골든 챔피언", rarity: "전설", price: 1500, ultStyle: "파동 충격파", vfx: "#F5C463", desc: "황금 글러브 파워 훅의 무패 챔피언", sheet: "assets/fighters/sheet_goldenchamp.png", type: "8frame", ext: "assets/fighters/ext_goldenchamp.png" }
  ],
  MONSTERS: {
    EnemyMelee:   { id: "EnemyMelee",   name: "강철 골렘",    sheet: "assets/fighters/sheet_golem.png", type: "8frame", col: 0, vfx: "#E8A856" },
    EnemyRusher:  { id: "EnemyRusher",  name: "고블린 돌진병", sheet: "assets/fighters/sheet_goblin.png", type: "8frame", col: 0, vfx: "#70A87A" },
    EnemyBoss:    { id: "EnemyBoss",    name: "화염 오니 보스", sheet: "assets/fighters/sheet_oni.png", type: "8frame", col: 0, vfx: "#FF4E42" },
    TrainingDummy:{ id: "TrainingDummy",name: "목인 샌드백",   sheet: "assets/fighters/sheet_monsters_boss.png", col: 3, vfx: "#E4F0DC", row2Hurt: true },
    HiddenBoss:   { id: "HiddenBoss",   name: "일식 마왕",     sheet: "assets/fighters/sheet_hidden_boss.png", type: "8frame", col: 0, vfx: "#B67CFF" }
  },
  STAGES: [
    { id: "MidnightStreet", name: "황혼 마을", sky: ["#1E1228", "#4A203A", "#A84A42", "#E89852"], sun: "#FFD978", far: "#28182E", mid: "#3A2232", floor: "#784C30", plank: "#54321E", accent: "#EEB25C", weather: "dust" },
    { id: "RooftopRain",    name: "빗속 옥상", sky: ["#0D1424", "#1A2842", "#2C4262", "#4E6884"], sun: "#C8E4F8", far: "#121D30", mid: "#1C2A40", floor: "#384252", plank: "#262E3A", accent: "#78D8FF", weather: "rain" },
    { id: "EclipseDojo",    name: "일식 도장", sky: ["#140A12", "#3A121C", "#7C2026", "#C84232"], sun: "#180C12", sunRim: "#FF6644", far: "#240E16", mid: "#38161E", floor: "#5E3828", plank: "#3E2218", accent: "#FF6644", weather: "ember" },
    { id: "NeonSubway",     name: "네온 지하철", sky: ["#100E1E", "#1E1838", "#322452", "#52386E"], sun: "#EEB25C", far: "#161228", mid: "#241D3C", floor: "#3C3648", plank: "#282234", accent: "#EEB25C", weather: "dust" },
    { id: "VolcanoForge",   name: "용암 대장간", sky: ["#180A08", "#44140C", "#8E2812", "#D8561C"], sun: "#FFAE42", far: "#280E0A", mid: "#3E1810", floor: "#482820", plank: "#2E1612", accent: "#FF8A38", weather: "ember" },
    { id: "SkyTemple",      name: "구름 신전", sky: ["#1C1834", "#3C2E5E", "#7C5682", "#D69896"], sun: "#FFF0C8", far: "#2D2448", mid: "#463864", floor: "#8A7E74", plank: "#665A52", accent: "#F5D892", weather: "dust" }
  ],
  TITLES: [
    { id: "FirstWin",    name: "첫 승리",       cond: "대전 1회 승리",          stat: "wins",        target: 1,  color: "#E4F0DC" },
    { id: "ParryMaster", name: "패링 장인",     cond: "패링 누적 5회 성공",     stat: "parries",     target: 5,  color: "#70A87A" },
    { id: "Wave10",      name: "10웨이브 돌파",  cond: "웨이브 10단계 클리어",   stat: "bestWave",    target: 10, color: "#E888A4" },
    { id: "Combo20",     name: "20콤보 달성",   cond: "연속 20 HIT 콤보 달성",  stat: "maxCombo",    target: 20, color: "#EEB25C" },
    { id: "StoryHero",   name: "아케이드 영웅", cond: "스토리 모드 최종 보스 격파", stat: "storyClears", target: 1,  color: "#FF8A38" },
    { id: "EclipseSlayer", name: "일식을 벤 자", cond: "웨이브 15에 숨은 강적 격파", stat: "hiddenBossClears", target: 1, color: "#B67CFF" }
  ],
  TUTORIAL_INTRO: [
    { speaker: "마을 장로", side: "right", skin: "InkRonin", text: "어서 오시오, 젊은 격투가여! 일식 도장의 화염 오니 군단이 황혼 마을을 노리고 있소." },
    { speaker: "플레이어", side: "left", skin: "PLAYER", text: "알겠습니다! 먼저 기본 조작과 기술을 몸에 익힌 뒤 녀석들을 막아내겠습니다!" },
    { speaker: "마을 장로", side: "right", skin: "InkRonin", text: "좋소! 눈앞의 목인 샌드백을 상대로 이동 · 덤블링 점프 · 콤보 · 가드를 차례로 익혀 보시오!" }
  ],
  TUTORIAL_OUTRO: [
    { speaker: "마을 장로", side: "right", skin: "InkRonin", text: "훌륭하오! 이제 어떤 강적이 와도 충분히 맞설 수 있겠소!" },
    { speaker: "SYSTEM", side: "left", skin: "PLAYER", text: "★ 튜토리얼 완료! 보상 +100 C 지급 · 로비로 이동합니다! ★" }
  ],
  STORY_CHAPTERS: [
    {
      chapter: 1, title: "CHAPTER 1 · 황혼 마을의 습격", stage: "MidnightStreet",
      intro: [
        { speaker: "마을 장로", side: "right", skin: "InkRonin", text: "큰일이오! 일식 도장의 화염 오니 군단이 황혼 마을까지 쳐들어왔소!" },
        { speaker: "플레이어", side: "left", skin: "PLAYER", text: "걱정 마세요. 마을을 어지럽히는 녀석들은 제 주먹으로 전부 정리하겠습니다!" },
        { speaker: "고블린 돌진병", side: "right", monster: "EnemyRusher", text: "키히힛! 네가 여기 수호자냐? 강철 골렘 형님과 함께 박살 내주마!" }
      ],
      enemies: [
        { name: "고블린 돌진병", monsterKey: "EnemyRusher", x: 240, maxHp: 65 },
        { name: "강철 골렘", monsterKey: "EnemyMelee", x: 350, maxHp: 90 }
      ],
      reward: 80
    },
    {
      chapter: 2, title: "CHAPTER 2 · 빗속 옥상의 라이벌", stage: "RooftopRain",
      intro: [
        { speaker: "사이버 닌자", side: "right", skin: "CyberNinja", text: "거기 멈춰. 오니 보스에게 가려면 먼저 나를 넘어서야 할 거다." },
        { speaker: "플레이어", side: "left", skin: "PLAYER", text: "오니의 편에 선 건가? 그렇다면 봐주지 않겠다!" },
        { speaker: "사이버 닌자", side: "right", skin: "CyberNinja", text: "후후, 패링({guard})과 대시({dash})가 통할지 시험해 보지. 덤벼라!" }
      ],
      enemies: [
        { name: "사이버 닌자", skinId: "CyberNinja", x: 230, maxHp: 120 },
        { name: "먹물 로닌", skinId: "InkRonin", x: 340, maxHp: 110 }
      ],
      reward: 120
    },
    {
      chapter: 3, title: "FINAL CHAPTER · 일식 도장의 패왕", stage: "EclipseDojo",
      intro: [
        { speaker: "화염 오니 보스", side: "right", monster: "EnemyBoss", text: "크하하하! 내 부하들을 뚫고 여기까지 오다니, 제법 배짱이 두둑하구나!" },
        { speaker: "플레이어", side: "left", skin: "PLAYER", text: "여기서 끝이다, 화염 오니! 네 폭주를 완전히 멈춰주마!" },
        { speaker: "화염 오니 보스", side: "right", monster: "EnemyBoss", text: "바닥의 붉은 경고선(!)이 뜨면 각오해라! 내 화염 금쇄봉으로 날려버리겠다!" }
      ],
      enemies: [
        { name: "화염 오니 보스", monsterKey: "EnemyBoss", isBoss: true, x: 290, maxHp: 260 }
      ],
      outro: [
        { speaker: "화염 오니 보스", side: "right", monster: "EnemyBoss", text: "크윽... 이런 패기와 타격감이라니... 내가 완벽히 패배했다..." },
        { speaker: "플레이어", side: "left", skin: "PLAYER", text: "드디어 끝났어! 황혼 마을에 다시 평화가 찾아왔다!" },
        { speaker: "SYSTEM", side: "left", skin: "PLAYER", text: "★ STORY COMPLETE! 보상 +300 C & [아케이드 영웅] 칭호 해금! ★" }
      ],
      reward: 300
    }
  ]
};

window.SAVE_STORE = (() => {
  const KEY = "ArcadeFight2D_Standalone_v1";
  const defaults = {
    coins: 250,
    equippedSkin: "Default",
    ownedSkins: { Default: true },
    equippedTitle: "",
    ownedTitles: {},
    selectedStage: "MidnightStreet",
    daily: {},
    stats: { wins: 0, bestWave: 0, parries: 0, maxCombo: 0, streak: 0, storyClears: 0, hiddenBossClears: 0 },
    combo: {}, // 콤보 도전에서 깬 과제 { 파이터 id: { 과제 번호: true } }
    crtEnabled: true,
    bgmMuted: false,
    sfxMuted: false,
    bgmVol: 14,
    sfxVol: 100,
    announcer: true,
    screenShake: true,
    showDamage: true,
    hitFlash: true,
    aiDifficulty: "normal",
    tutorialDone: false,
    introSeen: false,
    endings: {}, // 본 파이터 엔딩
    controls: {}, // 바꾼 조작 키 (controls.js)
    restoredAt: 0, // 마지막으로 백업을 되돌린 시각 (backup.js)
    lang: ""
  };
  let data = JSON.parse(JSON.stringify(defaults));
  let broken = false, raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = Object.assign({}, defaults, parsed);
      data.ownedSkins = Object.assign({ Default: true }, parsed.ownedSkins || {});
      data.ownedTitles = Object.assign({}, parsed.ownedTitles || {});
      data.stats = Object.assign({}, defaults.stats, parsed.stats || {});
      data.daily = Object.assign({}, parsed.daily || {});
    }
  } catch (_) { broken = !!raw; } // 저장 파일이 깨졌으면 backup.js 가 마지막 백업에서 살린다

  const saveHooks = [];
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
    for (const cb of saveHooks) cb();
  }
  function checkAchievements(onUnlock) {
    for (const t of window.GAME_DATA.TITLES) {
      if (!data.ownedTitles[t.id] && (data.stats[t.stat] || 0) >= t.target) {
        data.ownedTitles[t.id] = true;
        save();
        if (onUnlock) onUnlock(t);
      }
    }
  }
  return {
    get: () => data, save, checkAchievements,
    defaults: () => JSON.parse(JSON.stringify(defaults)),
    broken,
    onSave: cb => { saveHooks.push(cb); }
  };
})();
