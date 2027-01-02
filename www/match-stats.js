// 2D ARCADE FIGHT — 경기 기록과 결과 데이터 (화면과 무관)
// 경기 중에는 engine.js가 begin, tick, earn, hit, guard, parry, hurt를 부르고, 경기가 끝나면 result()로 결과 하나를 만든다.
// outro.js는 이 결과 객체만 보고 화면을 그린다. 그래서 가짜 데이터(demo)로도 똑같은 연출을 볼 수 있다.
//   결과: { mode, outcome: "win" | "lose" | "end", score: [내 승, 상대 승], wave, record, sec, stage, badge, rewards: [], mvp: 선수, others: [선수] }
//   선수: { name, me, ai, won, team, skin, monster, title, tier, stats: { dealt, taken, ko, combo, parry, crit } }
window.MATCH_STATS = (() => {
  const COMBO_GAP = 2.1; // engine.js의 콤보가 끊기는 시간과 같다
  let rows = new Map(), clock = 0, lastKo = null, titles = [], coins = 0;

  const blank = () => ({ dealt: 0, taken: 0, ko: 0, combo: 0, parry: 0, crit: 0, run: 0, at: -9 });
  function of(a) {
    let r = rows.get(a);
    if (!r) rows.set(a, r = blank());
    return r;
  }
  // 온라인 게스트가 호스트의 기록을 받는다. 콤보 시각(at)은 컴퓨터마다 다르므로 빼고, 숫자만 받는다
  function sync(a, row) {
    const r = of(a);
    for (const k of ["dealt", "taken", "ko", "combo", "parry", "crit"]) if (row && Number.isFinite(row[k])) r[k] = row[k];
  }
  function begin() { rows = new Map(); clock = 0; lastKo = null; titles = []; coins = 0; if (window.DAILY) window.DAILY.takeDone(); }
  function tick(dt) { clock += dt; }
  function earn(n) { coins += n; }
  function hurt(a, dmg) { of(a).taken += dmg; }
  function guard(atk, vic, dmg) { of(atk).dealt += dmg; hurt(vic, dmg); if (vic.hp <= 0) down(atk, vic, "guard"); }
  function parry(a) { of(a).parry += 1; }
  function hit(atk, vic, dmg, kind, crit) {
    const r = of(atk);
    r.run = clock - r.at <= COMBO_GAP ? r.run + 1 : 1; r.at = clock;
    r.combo = Math.max(r.combo, r.run);
    r.dealt += dmg;
    if (crit) r.crit += 1;
    hurt(vic, dmg);
    if (vic.hp <= 0) down(atk, vic, kind);
  }
  function down(atk, vic, kind) { of(atk).ko += 1; lastKo = { atk, kind }; }

  // 경기 중에 새로 얻은 칭호를 모아 둔다
  const store = window.SAVE_STORE;
  if (store) {
    const check = store.checkAchievements;
    store.checkAchievements = cb => check(t => { titles.push(t.name); if (cb) cb(t); });
  }

  const power = p => p.stats.dealt + p.stats.ko * 30 + p.stats.parry * 8 + p.stats.combo * 2; // 2:2에서 MVP를 고르는 점수
  function player(a, won, more) {
    const { dealt, taken, ko, combo, parry: p, crit } = of(a);
    return Object.assign({
      name: a.name, me: a.isPlayer, ai: !a.isPlayer && !a.isP2Local && !a.human, won, team: a.team, skin: a.skinId, monster: a.monsterKey, title: a.title, tier: null,
      stats: { dealt: Math.round(dealt), taken: Math.round(taken), ko, combo, parry: p, crit }
    }, more);
  }
  // 이번 경기를 어떻게 이겼는지에 따라 붙는 이름
  function badgeOf(m, actor, x) {
    if (x.mode === "Wave") return x.record ? "record" : "wave";
    const s = m.stats;
    if (s.taken === 0 && s.dealt > 0) return "perfect";
    if (!x.timeOver && actor.hp > 0 && actor.hp / actor.maxHp <= 0.2) return "clutch";
    if (s.parry >= 3) return "parry";
    if (s.combo >= 10) return "combo";
    if (lastKo && lastKo.atk === actor && lastKo.kind === "ult") return "ult";
    if (lastKo && lastKo.atk === actor && lastKo.kind === "throw") return "throw";
    if (x.timeOver) return "time";
    return "win";
  }

  // x: { mode, outcome, score, wave, record, timeOver, stage, fighters, tier }
  function result(x) {
    const wave = x.mode === "Wave", mine = x.fighters.find(f => f.isPlayer);
    const won = wave ? "A" : x.outcome === "win" ? "A" : "B";
    const make = f => player(f, f.team === won && !wave, { tier: f.isPlayer ? x.tier || null : null });
    const pool = wave ? [mine] : x.fighters.filter(f => f.team === won && !f.isDummy);
    const list = pool.map(f => ({ f, p: make(f) })).sort((a, b) => power(b.p) - power(a.p));
    const others = list.slice(1).map(o => o.p);
    // 팀전에서는 내가 진 경우에만 내 카드를 더하고, 1:1에서는 진 쪽의 카드를 나란히 둔다
    if (!wave) for (const f of x.fighters) if (f.team !== won && (f.isPlayer || x.fighters.length === 2)) others.push(make(f));
    const rewards = [];
    if (coins) rewards.push({ kind: "coin", n: coins });
    for (const m of window.DAILY ? window.DAILY.takeDone() : []) rewards.push({ kind: "mission", name: m });
    for (const n of titles) rewards.push({ kind: "title", name: n });
    return {
      mode: x.mode, outcome: wave ? "end" : x.outcome, score: x.score || null, wave: x.wave || 0, record: !!x.record, stage: x.stage, sec: Math.round(clock),
      badge: badgeOf(list[0].p, list[0].f, x), rewards, mvp: list[0].p, others
    };
  }

  // ---- 시험용 가짜 결과 -------------------------------------------------------
  const fake = (name, skin, won, s, more) => Object.assign({
    name, me: false, ai: false, won, team: won ? "A" : "B", skin, monster: null, title: "", tier: null,
    stats: { dealt: s[0], taken: s[1], ko: s[2], combo: s[3], parry: s[4], crit: s[5] }
  }, more);
  const DEMOS = {
    win: () => ({
      mode: "AI", outcome: "win", score: [2, 1], wave: 0, record: false, stage: "MidnightStreet", sec: 96, badge: "combo",
      rewards: [{ kind: "coin", n: 50 }, { kind: "mission", name: null }, { kind: "title", name: "첫 승리" }],
      mvp: fake("1P", "InkRonin", true, [263, 148, 2, 14, 2, 7], { me: true, title: "패링 장인", tier: { i: 2, rating: 1284 } }), others: [fake("AI 도전자", "FrostKnight", false, [148, 263, 1, 6, 1, 3], { ai: true })]
    }),
    team: () => ({
      mode: "2v2", outcome: "win", score: null, wave: 0, record: false, stage: "MoonlitHarbor", sec: 58, badge: "ult",
      rewards: [{ kind: "coin", n: 50 }, { kind: "mission", name: null }],
      mvp: fake("1P", "FrostKnight", true, [148, 72, 1, 9, 1, 5], { me: true }), others: [fake("아군 로닌", "InkRonin", true, [84, 61, 1, 5, 0, 2], { ai: true })]
    }),
    teamlose: () => ({
      mode: "2v2", outcome: "lose", score: null, wave: 0, record: false, stage: "NeonSubway", sec: 71, badge: "clutch", rewards: [{ kind: "coin", n: 15 }],
      mvp: fake("적 챔피언", "GoldenChamp", true, [131, 88, 1, 8, 2, 4], { ai: true }), others: [fake("적 스트라이커", "CrimsonStriker", true, [90, 95, 1, 6, 0, 3], { ai: true }), fake("1P", "CyberNinja", false, [112, 100, 0, 7, 1, 2], { me: true })]
    }),
    wave: () => ({
      mode: "Wave", outcome: "end", score: null, wave: 9, record: true, stage: "VolcanoForge", sec: 244, badge: "record", rewards: [{ kind: "coin", n: 900 }, { kind: "mission", name: null }],
      mvp: fake("1P", "MechaBoxer", false, [2140, 410, 37, 22, 6, 41], { me: true }), others: []
    })
  };
  const demo = name => (DEMOS[name] || DEMOS.win)();

  return { sync, begin, tick, earn, hit, guard, parry, hurt, result, demo, DEMOS: Object.keys(DEMOS), of };
})();
