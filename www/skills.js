// 2D ARCADE FIGHT — 파이터별 데미지 배율과 고유 스킬 (KO / EN / JA / ZH)
// 등급이 오를수록 고유 스킬이 늘어난다: 일반 = 기본 기술, 희귀 = 필살기(E),
// 영웅 = 필살기 + 강공격(K), 전설 = 필살기 + 강공격 + 패시브. 데미지 배율(power)은 가격 순서를 따른다.
//
// hits: 순서대로 나가는 타격 목록. 실행은 engine.js의 startSkill()이 맡는다.
//   at 발동 뒤 시간(초), dmg 배율 적용 전 데미지, range/back 앞/뒤 사거리, kbX/kbY 넉백, fx 연출
//   at은 선딜(combat-data.js의 startup)이 끝난 뒤부터 센다. 기술에 startup을 적으면 그 값을 쓴다
//   seek: 앞뒤와 높이에 상관없이 range 안의 가장 가까운 적을 노린다
//   freeze/slow/burn 상태 이상 지속 시간(초), drain 준 데미지 중 회복하는 비율
// move: lunge 돌진, blink 가장 가까운 적의 등 뒤로 이동, rise 솟구침, recoil 반동
window.FIGHTER_SKILLS = (() => {
  const L = (ko, en, ja, zh) => ({ ko, en, ja, zh });

  const TABLE = {
    Default: {
      power: 1.00,
      ult: {
        name: L("파동 충격파", "Shockwave", "波動衝撃波", "波动冲击波"),
        desc: L("전방으로 충격파를 쏩니다.", "Fires a shockwave forward.", "前方へ衝撃波を放つ。", "向前方释放冲击波。"),
        move: { type: "recoil" },
        hits: [{ at: 0, dmg: 38, range: 270, kbX: 580, kbY: 340, fx: "beam" }]
      }
    },
    InkRonin: {
      power: 1.05,
      ult: {
        name: L("일섬 발도", "Flash Draw", "一閃抜刀", "一闪拔刀"),
        desc: L("돌진하며 베고, 늦게 터지는 두 번째 참격을 남깁니다.", "Dashes through with a slash, then a second cut lands late.", "突進して斬り、遅れて二の太刀が炸裂する。", "突进斩击，随后第二道斩击延迟爆发。"),
        move: { type: "lunge", spd: 1000, time: 0.18 },
        hits: [
          { at: 0.06, dmg: 26, range: 230, back: 120, kbX: 60, kbY: 120, fx: "slash" },
          { at: 0.42, dmg: 14, range: 280, back: 280, kbX: 560, kbY: 320, fx: "cross" }
        ]
      }
    },
    CyberNinja: {
      power: 1.08,
      ult: {
        name: L("네온 난무", "Neon Flurry", "ネオン乱舞", "霓虹乱舞"),
        desc: L("쌍단검으로 빠르게 5번 벱니다.", "Five rapid cuts with twin daggers.", "双短剣で素早く5回斬る。", "双匕首快速斩击5次。"),
        move: { type: "lunge", spd: 620, time: 0.14 },
        hits: [
          { at: 0.02, dmg: 7, range: 220, back: 70, kbX: 50, kbY: 60, fx: "slash" },
          { at: 0.10, dmg: 7, range: 220, back: 70, kbX: 50, kbY: 60, fx: "slash" },
          { at: 0.18, dmg: 7, range: 220, back: 70, kbX: 50, kbY: 60, fx: "slash" },
          { at: 0.26, dmg: 7, range: 220, back: 70, kbX: 50, kbY: 60, fx: "slash" },
          { at: 0.36, dmg: 12, range: 240, back: 70, kbX: 560, kbY: 320, fx: "cross" }
        ]
      }
    },
    ShadowBrawler: {
      power: 1.10,
      ult: {
        name: L("그림자 습격", "Shadow Raid", "影襲", "暗影突袭"),
        desc: L("적의 등 뒤로 순간이동해 2번 할퀴고, 준 데미지의 30%를 회복합니다.", "Warps behind the foe, claws twice and heals 30% of damage dealt.", "敵の背後へ瞬間移動して2回裂き、与えたダメージの30%を回復。", "瞬移到敌人背后连抓2次，并回复所造成伤害的30%。"),
        move: { type: "blink", reach: 460 },
        hits: [
          { at: 0.04, dmg: 18, range: 170, back: 60, kbX: 50, kbY: 90, fx: "slash", drain: 0.3 },
          { at: 0.24, dmg: 24, range: 190, back: 60, kbX: 560, kbY: 320, fx: "cross", drain: 0.3 }
        ]
      }
    },
    FrostKnight: {
      power: 1.14,
      heavy: {
        name: L("빙결 베기", "Frost Cleave", "氷結斬り", "冰结斩"),
        desc: L("맞은 적이 1.5초 동안 느려집니다.", "Slows the target for 1.5s.", "当たった敵を1.5秒間鈍足にする。", "命中的敌人减速1.5秒。"),
        hits: [{ at: 0, dmg: 20, range: 128, kbX: 260, kbY: 380, fx: "slash", slow: 1.5 }]
      },
      ult: {
        name: L("절대영도", "Absolute Zero", "絶対零度", "绝对零度"),
        desc: L("전방을 얼려 적을 1.1초 동안 멈춥니다.", "Freezes foes ahead for 1.1s.", "前方を凍らせ、敵を1.1秒間止める。", "冻结前方，使敌人停止1.1秒。"),
        move: { type: "recoil" },
        hits: [{ at: 0, dmg: 42, range: 280, kbX: 60, kbY: 0, fx: "ice", freeze: 1.1 }]
      }
    },
    CrimsonStriker: {
      power: 1.17,
      heavy: {
        name: L("화염 어퍼", "Flame Upper", "火炎アッパー", "火焰上勾拳"),
        desc: L("적을 띄우고 2초 동안 불태웁니다.", "Launches the foe and burns for 2s.", "敵を打ち上げ、2秒間燃やす。", "击飞敌人并灼烧2秒。"),
        hits: [{ at: 0, dmg: 20, range: 118, kbX: 220, kbY: 560, fx: "slash", burn: 2 }]
      },
      ult: {
        name: L("화룡 승천권", "Rising Dragon", "火竜昇天拳", "火龙升天拳"),
        desc: L("솟구치며 3번 올려치고 3초 동안 불태웁니다.", "Three rising uppercuts, then a 3s burn.", "上昇しながら3連撃、3秒間燃やす。", "腾空连击3次并灼烧3秒。"),
        move: { type: "rise", vy: 640 },
        hits: [
          { at: 0.02, dmg: 11, range: 180, back: 40, kbX: 40, kbY: 520, fx: "pillar" },
          { at: 0.14, dmg: 11, range: 190, back: 60, kbX: 40, kbY: 420, fx: "slash" },
          { at: 0.28, dmg: 20, range: 210, back: 60, kbX: 480, kbY: 420, fx: "cross", burn: 3 }
        ]
      }
    },
    ThunderMonk: {
      power: 1.20,
      heavy: {
        name: L("뇌격 장풍", "Thunder Palm", "雷撃掌", "雷击掌"),
        desc: L("멀리까지 닿는 번개 장풍을 쏩니다.", "A lightning palm with long reach.", "遠くまで届く雷の掌底。", "射程很远的雷电掌风。"),
        hits: [{ at: 0, dmg: 20, range: 240, kbX: 260, kbY: 300, fx: "beam" }]
      },
      ult: {
        name: L("천뢰 강림", "Heaven's Thunder", "天雷降臨", "天雷降临"),
        desc: L("가장 가까운 적에게 번개가 3번 떨어집니다.", "Three bolts strike the nearest foe.", "最も近い敵に雷が3回落ちる。", "3道雷电劈向最近的敌人。"),
        hits: [
          { at: 0.04, dmg: 13, range: 420, seek: true, kbX: 30, kbY: 60, fx: "bolt" },
          { at: 0.24, dmg: 13, range: 460, seek: true, kbX: 30, kbY: 60, fx: "bolt" },
          { at: 0.44, dmg: 18, range: 500, seek: true, kbX: 420, kbY: 380, fx: "bolt" }
        ]
      }
    },
    TideWrestler: {
      power: 1.23,
      heavy: {
        name: L("들배지기", "Hip Lift", "トゥルベジギ", "举腰摔"),
        desc: L("가드와 패링을 뚫고 상대를 들어 넘깁니다.", "Lifts and throws the foe, even through guard and parry.", "ガードもパリィも破り、相手を持ち上げて投げる。", "无视防御与弹反，将对手举起摔出。"),
        hits: [{ at: 0, dmg: 21, range: 112, kbX: 200, kbY: 600, fx: "slash", unblock: true }]
      },
      ult: {
        name: L("해일 메치기", "Tidal Slam", "津波投げ", "海啸摔"),
        desc: L("파도로 상대를 끌어당긴 뒤 바닥에 메칩니다.", "A wave drags the foe in, then slams them down.", "波で相手を引き寄せ、地面に叩きつける。", "用海浪将对手拉近，再狠狠摔下。"),
        hits: [
          { at: 0.05, dmg: 8, range: 360, pull: true, kbX: 0, kbY: 120, fx: "wave" },
          { at: 0.36, dmg: 34, range: 170, back: 60, kbX: 520, kbY: 460, fx: "splash" }
        ]
      }
    },
    MechaBoxer: {
      power: 1.26,
      heavy: {
        name: L("부스터 펀치", "Booster Punch", "ブースターパンチ", "推进重拳"),
        desc: L("로켓으로 돌진하며 강하게 칩니다.", "Rockets forward into a heavy blow.", "ロケットで突進して強打する。", "火箭突进并重击。"),
        startup: 3, // 돌진하는 동안이 선딜을 대신한다
        move: { type: "lunge", spd: 760, time: 0.12 },
        hits: [{ at: 0.08, dmg: 22, range: 135, back: 40, kbX: 440, kbY: 420, fx: "slash" }]
      },
      ult: {
        name: L("로켓 메가 펀치", "Rocket Mega Punch", "ロケットメガパンチ", "火箭超级拳"),
        desc: L("전력으로 돌진해 적을 화면 끝까지 날립니다.", "A full-power charge that blasts foes across the stage.", "全力で突進し、敵を画面端まで吹き飛ばす。", "全力突进，将敌人轰到场地边缘。"),
        move: { type: "lunge", spd: 1150, time: 0.22 },
        hits: [{ at: 0.12, dmg: 44, range: 240, back: 170, kbX: 950, kbY: 300, fx: "beam" }]
      },
      passive: {
        name: L("강철 장갑", "Steel Armor", "鋼鉄装甲", "钢铁装甲"),
        desc: L("받는 데미지 12% 감소.", "Takes 12% less damage.", "受けるダメージ12%減。", "受到的伤害减少12%。"),
        guard: 0.88
      }
    },
    GoldenChamp: {
      power: 1.30,
      heavy: {
        name: L("황금 훅", "Golden Hook", "黄金フック", "黄金勾拳"),
        desc: L("가장 강한 단발 강공격.", "The strongest single heavy blow.", "最強の単発強攻撃。", "最强的单发重击。"),
        hits: [{ at: 0, dmg: 24, range: 130, kbX: 420, kbY: 480, fx: "slash" }]
      },
      ult: {
        name: L("챔피언 러시", "Champion Rush", "チャンピオンラッシュ", "冠军连打"),
        desc: L("황금 펀치 5연타로 마무리합니다.", "A five-punch golden finisher.", "黄金パンチ5連打で決める。", "黄金重拳5连击。"),
        move: { type: "lunge", spd: 560, time: 0.16 },
        hits: [
          { at: 0.02, dmg: 7, range: 220, back: 60, kbX: 50, kbY: 40, fx: "slash" },
          { at: 0.11, dmg: 7, range: 220, back: 60, kbX: 50, kbY: 40, fx: "slash" },
          { at: 0.20, dmg: 7, range: 220, back: 60, kbX: 50, kbY: 40, fx: "slash" },
          { at: 0.29, dmg: 7, range: 220, back: 60, kbX: 50, kbY: 40, fx: "slash" },
          { at: 0.42, dmg: 17, range: 260, back: 60, kbX: 700, kbY: 380, fx: "beam" }
        ]
      },
      passive: {
        name: L("챔피언의 기백", "Champion's Spirit", "王者の気迫", "冠军气魄"),
        desc: L("치명타 확률 28%, 필살기 게이지 30% 더 충전.", "28% crit chance, super gauge fills 30% faster.", "クリティカル率28%、必殺ゲージ30%増。", "暴击率28%，必杀槽充能加快30%。"),
        crit: 0.28, gauge: 1.3
      }
    }
  };

  const UI = {
    dmg:     L("데미지", "Damage", "ダメージ", "伤害"),
    heavy:   L("강공격", "Heavy", "強攻撃", "重击"),
    ult:     L("필살기", "Super", "必殺技", "必杀技"),
    passive: L("패시브", "Passive", "パッシブ", "被动")
  };

  function lang() { return window.I18N ? window.I18N.getLang() : "ko"; }
  const text = o => (o ? o[lang()] || o.ko : "");

  return { TABLE, UI, text, get: id => TABLE[id] || TABLE.Default };
})();
