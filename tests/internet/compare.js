// 두 컴퓨터의 결과를 맞대어 본다: 공인 IP가 다른지, 끝까지 했는지, 라운드마다 체력과 승패가 같은지.
const fs = require("fs");
const dir = process.argv[2];
let bad = 0;
const names = [...new Set(fs.readdirSync(dir).map(d => d.replace(/-(host|guest)$/, "")))];
for (const n of names) {
  const read = r => { try { return JSON.parse(fs.readFileSync(`${dir}/${n}-${r}/result-${r}.json`, "utf8")); } catch (_) { return null; } };
  const h = read("host"), g = read("guest");
  console.log(`\n== ${n}`);
  if (!h || !g) { console.log("결과 파일 없음"); bad++; continue; }
  const say = (t, ok, i = "") => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${t}  ${i}`); };
  const all = [...h.clients, ...g.clients];
  say("공인 IP가 서로 다름", h.ip !== g.ip, `${h.os} ${h.ip} / ${g.os} ${g.ip}`);
  say("끝까지 대전", all.every(c => c.finished), all.map(c => c.title || "못 만남").join(" / "));
  if (all.every(c => c.finished)) {
    const wins = all.filter(c => c.title.startsWith("VICTORY")).length;
    say("승패가 서로 맞음", wins === all.length / 2, `승 ${wins} 패 ${all.length - wins}`);
    const rounds = all.map(c => JSON.stringify(Object.entries(c.rounds).map(([k, r]) => [k, Object.keys(r.hp).sort().map(s => r.hp[s])])));
    say("라운드마다 끝난 체력이 같음", rounds.every(r => r === rounds[0]), [...new Set(rounds)].join(" | "));
    say("실행 오류 없음", all.every(c => !c.errors.length));
  }
  for (const c of all) console.log("  경로", JSON.stringify(c.path || c.ice), `지연 최대 ${c.maxRtt}ms, 최장 무응답 ${c.maxSilentMs}ms`, c.error || "");
}
process.exit(bad ? 1 : 0);
