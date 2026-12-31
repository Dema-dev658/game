// 저장 폴더 테스트: zip 판은 기존 폴더 유지, 스토어 판은 첫 실행 때만 저장을 가져오는지 확인한다.
// 실행: node tests/user-data.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const { resolveUserData, FOLDER } = require("../user-data");

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };
const root = fs.mkdtempSync(path.join(os.tmpdir(), "저장 test-"));
const box = name => {
  const o = { roaming: path.join(root, name, "Roaming"), local: path.join(root, name, "Local"), tmp: path.join(root, name, "Temp") };
  return Object.assign(o, { zip: path.join(o.roaming, FOLDER), store: path.join(o.local, FOLDER) });
};
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const read = f => { try { return fs.readFileSync(f, "utf8"); } catch (_) { return null; } };
const LS = path.join("Local Storage", "leveldb", "000003.log"), DB = path.join("IndexedDB", "file__0.indexeddb.leveldb", "000003.log");

try {
  let b = box("fresh");
  check("zip 판: 폴더가 없으면 %APPDATA% 에 만든다", resolveUserData({ ...b, store: false }) === b.zip && fs.existsSync(b.zip));
  check("스토어 판: 폴더가 없으면 %LOCALAPPDATA% 에 만든다", resolveUserData({ ...b, store: true }) === b.store && fs.existsSync(b.store));

  b = box("import");
  put(path.join(b.zip, LS), "save"); put(path.join(b.zip, DB), "replay"); put(path.join(b.zip, "Local Storage", "leveldb", "LOCK"), ""); put(path.join(b.zip, "Cache", "x"), "x");
  resolveUserData({ ...b, store: true });
  check("스토어 첫 실행: 저장과 리플레이를 가져온다", read(path.join(b.store, LS)) === "save" && read(path.join(b.store, DB)) === "replay");
  check("원래 저장은 그대로 남는다", read(path.join(b.zip, LS)) === "save");
  check("잠금 파일, 캐시, 임시 폴더는 남기지 않는다", !fs.existsSync(path.join(b.store, "Local Storage", "leveldb", "LOCK")) && !fs.existsSync(path.join(b.store, "Cache")) && !fs.existsSync(path.join(b.store, ".import")));
  put(path.join(b.store, LS), "newer");
  resolveUserData({ ...b, store: true });
  check("두 번째 실행: 스토어 판 저장을 덮어쓰지 않는다", read(path.join(b.store, LS)) === "newer");

  b = box("blocked");
  put(b.roaming, "파일이 폴더 자리를 막음");
  check("%APPDATA% 를 못 쓰면 %LOCALAPPDATA% 로 간다", resolveUserData({ ...b, store: false }) === b.store);
  put(b.local + "2", ""); b.local += "2";
  check("둘 다 못 쓰면 임시 폴더로라도 켜진다", resolveUserData({ ...b, store: false }) === path.join(b.tmp, FOLDER));
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exitCode = failed ? 1 : 0;
