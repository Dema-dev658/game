// 랭킹 보안 규칙 테스트: 조작 시도가 막히는지 Firestore 에뮬레이터에서 확인한다.
// 실행: npx firebase-tools emulators:start --only firestore,auth --project arcade-fight-2d 를 켜 두고 node tests/ranking-rules.test.js
const fs = require("fs");
const path = require("path");
const HOST = process.env.FIRESTORE_HOST || "http://127.0.0.1:8080";
const PROJECT = "rank-rules-" + process.pid;
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info ? `  (${info})` : ""}`); };
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = uid => uid === "owner" ? "owner" : `${b64({ alg: "none" })}.${b64({ sub: uid, user_id: uid, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, iat: 1, exp: 9999999999 })}.`;
const enc = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === "number" ? { integerValue: String(v) } : typeof v === "boolean" ? { booleanValue: v } : { stringValue: v }]));
async function api(uid, url, body, method = "POST") {
  const headers = { "Content-Type": "application/json" };
  if (uid) headers.Authorization = `Bearer ${token(uid)}`;
  const r = await fetch(`${HOST}/v1/${ROOT}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const w = (rel, data, mask) => Object.assign({ update: { name: `${ROOT}/${rel}`, fields: enc(data) } }, mask ? { updateMask: { fieldPaths: Object.keys(data) } } : {});
const commit = (uid, ...writes) => api(uid, ":commit", { writes }).then(r => { if (![200, 403].includes(r.status)) console.log("  ?", r.status, JSON.stringify(r.body)); return r.status; });
const RANK = { name: "N", rating: 1000, wins: 0, losses: 0, voids: 0, cur: "" };
const rank = x => Object.assign({}, RANK, x);
const day = Math.floor(Date.now() / 86400000);
const ago = s => new Date(Date.now() - s * 1000);

(async () => {
  const rules = fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8");
  const put = await fetch(`${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content: rules }] } }) });
  check("규칙 문법", put.ok, put.ok ? "" : await put.text());
  const allow = async (name, p) => { const s = await p; check(name, s === 200, s); };
  const deny = async (name, p) => { const s = await p; check(`차단: ${name}`, s === 403, s); };
  const create = (id, d) => Object.assign(w(`rankMatches/${id}`, d), { updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } });
  const base = { a: "a1", b: "b1", ra: 1000, rb: 1000, n: 0, ok: false, sa: "", sb: "" };
  const id = `a1_b1_${day}_0`;

  // 점수 문서
  await deny("점수를 올려서 새로 만들기", commit("a1", w("ranks/a1", rank({ rating: 1700 }))));
  await deny("남의 점수 문서 만들기", commit("b1", w("ranks/a1", RANK)));
  await deny("로그인 없이 만들기", commit("", w("ranks/a1", RANK)));
  await allow("첫 점수 문서", commit("a1", w("ranks/a1", RANK)));
  await allow("첫 점수 문서 (상대)", commit("b1", w("ranks/b1", RANK)));
  await deny("점수 직접 고치기", commit("a1", w("ranks/a1", { rating: 1016 }, true)));
  await deny("승수 직접 고치기", commit("a1", w("ranks/a1", { wins: 5 }, true)));
  await deny("남의 점수 내리기", commit("a1", w("ranks/b1", { rating: 800 }, true)));
  await deny("너무 긴 이름", commit("a1", w("ranks/a1", { name: "x".repeat(25) }, true)));
  await allow("이름 바꾸기", commit("a1", w("ranks/a1", { name: "새이름" }, true)));

  // 대전 만들기
  const join = (uid, id) => w(`ranks/${uid}`, { cur: id }, true);
  await deny("내 상태를 바꾸지 않고 대전 만들기", commit("a1", create(id, base)));
  await deny("없는 대전에 들어가기", commit("a1", join("a1", id)));
  await deny("내 점수를 속인 대전", commit("a1", create(id, { ...base, ra: 900 }), join("a1", id)));
  await deny("번호가 다른 문서 이름", commit("a1", create(`a1_b1_${day}_1`, base), join("a1", `a1_b1_${day}_1`)));
  await deny("하루 6번째 판", commit("a1", create(`a1_b1_${day}_5`, { ...base, n: 5 }), join("a1", `a1_b1_${day}_5`)));
  await deny("다른 날짜의 판", commit("a1", create(`a1_b1_${day + 1}_0`, base), join("a1", `a1_b1_${day + 1}_0`)));
  await deny("이름 순서를 바꾼 판", commit("a1", create(`b1_a1_${day}_0`, base), join("a1", `b1_a1_${day}_0`)));
  await deny("혼자 하는 대전", commit("a1", create(`a1_a1_${day}_0`, { ...base, b: "a1" }), join("a1", `a1_a1_${day}_0`)));
  await deny("처음부터 확인된 대전", commit("a1", create(id, { ...base, ok: true }), join("a1", id)));
  await allow("대전 만들기", commit("a1", create(id, base), join("a1", id)));
  await deny("호스트가 대신 확인", commit("a1", w(`rankMatches/${id}`, { ok: true }, true)));
  await deny("확인 전에 승리 보고", commit("a1", w(`rankMatches/${id}`, { sa: "win" }, true)));
  await deny("제3자의 확인", commit("c1", w(`rankMatches/${id}`, { ok: true }, true)));
  await allow("게스트 확인", commit("b1", w(`rankMatches/${id}`, { ok: true }, true), join("b1", id)));
  await deny("정산 전에 다른 대전 시작", commit("a1", create(`a1_b1_${day}_1`, { ...base, n: 1 }), join("a1", `a1_b1_${day}_1`)));
  await deny("시작 직후 승리 보고", commit("a1", w(`rankMatches/${id}`, { sa: "win" }, true)));
  await deny("상대 칸에 패배 적기", commit("a1", w(`rankMatches/${id}`, { sb: "lose" }, true)));
  await deny("대전 문서 지우기", api("a1", `/rankMatches/${id}`, null, "DELETE").then(r => r.status));
  await deny("제3자가 대전 읽기", api("c1", `/rankMatches/${id}`, null, "GET").then(r => r.status));

  // 결과. seed: 관리자 권한으로 지난 대전을 만들어 둔다
  let k = 0;
  async function seed(secs, m, ra = 1000, rb = 1000) {
    const a = `p${++k}`, b = `q${k}`, mid = `${a}_${b}_${day}_0`;
    await commit("owner", w(`ranks/${a}`, rank({ rating: ra, cur: mid })), w(`ranks/${b}`, rank({ rating: rb, cur: mid })), w(`rankMatches/${mid}`, { ...base, a, b, ra, rb, ok: true, at: ago(secs), ...m }));
    return { a, b, mid, say: (uid, v) => w(`rankMatches/${mid}`, { [uid === a ? "sa" : "sb"]: v }, true), end: (uid, x) => w(`ranks/${uid}`, { cur: "", ...x }, true) };
  }
  let s = await seed(60, {});
  await deny("패배를 숨기고 점수 유지", commit(s.b, s.say(s.b, "lose"), s.end(s.b, { rating: 1000, losses: 1 })));
  await deny("상대 보고 전에 승점 받기", commit(s.a, s.say(s.a, "win"), s.end(s.a, { rating: 1016, wins: 1 })));
  await deny("보고 없이 대전 비우기", commit(s.a, s.end(s.a, {})));
  await allow("패배 보고와 점수 반영", commit(s.b, s.say(s.b, "lose"), s.end(s.b, { rating: 992, losses: 1 })));
  await deny("보고 바꾸기", commit(s.b, s.say(s.b, "win")));
  await deny("승점 부풀리기", commit(s.a, s.say(s.a, "win"), s.end(s.a, { rating: 1031, wins: 1 })));
  await allow("승리 보고와 점수 반영", commit(s.a, s.say(s.a, "win"), s.end(s.a, { rating: 1016, wins: 1 })));
  await deny("같은 대전으로 다시 받기", commit(s.a, s.end(s.a, { rating: 1032, wins: 2 })));
  await deny("끝난 대전에 다시 들어가기", commit(s.a, join(s.a, s.mid)));

  s = await seed(60, { sb: "win" });
  await allow("둘 다 이겼다고 하면 무효", commit(s.a, s.say(s.a, "win"), s.end(s.a, { voids: 1 })));
  await deny("무효인데 승점 받기", commit(s.b, s.end(s.b, { rating: 1016, wins: 1 })));
  s = await seed(500, { sb: "win" });
  await deny("7분 넘게 숨었다가 승리 주장", commit(s.a, s.say(s.a, "win")));
  await deny("7분 넘게 숨었다가 무효 주장", commit(s.a, s.say(s.a, "void")));
  await allow("상대가 7분 동안 말이 없으면 승점", commit(s.b, s.end(s.b, { rating: 1016, wins: 1 })));
  await allow("늦은 패배 인정", commit(s.a, s.say(s.a, "lose"), s.end(s.a, { rating: 992, losses: 1 })));

  // 점수식이 클라이언트와 같은지 여러 점수에서 확인
  global.window = {}; 
  const calc = new Function("window", fs.readFileSync(path.join(__dirname, "..", "www", "ranking.js"), "utf8") + "; return window.RANKING;")({});
  const pairs = [[1000, 1000], [1099, 1100], [1100, 1099], [800, 1700], [1700, 800], [805, 800], [1234, 1251], [1251, 1234], [1500, 1130], [1130, 1507]];
  const res = await Promise.all(pairs.map(async ([x, y]) => {
    const s = await seed(60, {}, x, y);
    const l = await commit(s.b, s.say(s.b, "lose"), s.end(s.b, { rating: calc.afterLoss(y, x), losses: 1 }));
    const v = await commit(s.a, s.say(s.a, "win"), s.end(s.a, { rating: calc.afterWin(x, y), wins: 1 }));
    return l === 200 && v === 200;
  }));
  check("점수식이 게임과 서버에서 같음", res.every(Boolean), res.join());

  // 순위표
  const q = { structuredQuery: { from: [{ collectionId: "ranks" }], orderBy: [{ field: { fieldPath: "rating" }, direction: "DESCENDING" }], limit: 50 } };
  check("순위표 읽기", (await api("c1", ":runQuery", q)).status === 200);
  check("차단: 로그인 없이 순위표 읽기", (await api("", ":runQuery", q)).status === 403);
  await allow("내 점수 문서 삭제", api("a1", "/ranks/a1", null, "DELETE").then(r => r.status));
  await deny("남의 점수 문서 삭제", api("a1", "/ranks/b1", null, "DELETE").then(r => r.status));
  // 기존 저장 규칙이 그대로인지
  await allow("본인 저장", commit("a1", w("users/a1", { save: "{}" })));
  await deny("남의 저장 덮어쓰기", commit("b1", w("users/a1", { save: "{}" })));
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
