// 저장 폴더 결정. 설치 폴더(Program Files\WindowsApps 등)에는 아무것도 쓰지 않는다.
//
//  - zip/GitHub/itch.io 판: %APPDATA%\2D Arcade Fight (Electron 기본값. 기존 사용자의 저장이 여기 있으므로 옮기지 않는다)
//  - Microsoft Store 판:    %LOCALAPPDATA%\2D Arcade Fight
//
// MSIX 는 AppData 에 새로 쓴 파일만 앱 전용 공간으로 돌린다. 두 판이 같은 폴더를 쓰면 한 데이터베이스의
// 파일이 두 곳으로 갈라져 깨질 수 있어서 폴더를 나누고, 스토어 판 첫 실행 때 zip 판의 저장을 복사해 온다.
const fs = require("fs");
const os = require("os");
const path = require("path");

const FOLDER = "2D Arcade Fight";
const SAVE_DIRS = ["Local Storage", "IndexedDB"]; // 게임 저장, 리플레이

function usable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return true;
  } catch (_) { return false; }
}

// 임시 폴더에 다 복사한 다음 이름을 바꾼다. 중간에 실패해도 반쪽짜리 저장이 남지 않는다.
function importSaves(from, to) {
  if (SAVE_DIRS.some(d => fs.existsSync(path.join(to, d)))) return false; // 이미 저장이 있으면 건드리지 않는다
  if (!fs.existsSync(path.join(from, "Local Storage"))) return false;
  const tmp = path.join(to, ".import");
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const d of SAVE_DIRS) {
      const src = path.join(from, d);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(tmp, d), { recursive: true, filter: f => path.basename(f) !== "LOCK" });
    }
    // Local Storage 를 마지막에 옮긴다. 이것이 있어야 가져오기가 끝난 것이다
    for (const d of [...SAVE_DIRS].reverse()) {
      if (fs.existsSync(path.join(tmp, d))) fs.renameSync(path.join(tmp, d), path.join(to, d));
    }
    return true;
  } catch (e) {
    console.error("save import failed:", e.message);
    return false;
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
  }
}

function resolveUserData({ roaming, local, store, tmp = os.tmpdir() }) {
  const zipDir = path.join(roaming, FOLDER), localDir = path.join(local, FOLDER);
  const list = store ? [localDir] : [zipDir, localDir];
  // 어디에도 쓸 수 없으면 임시 폴더로라도 게임은 켜지게 한다
  const dir = [...list, path.join(tmp, FOLDER)].find(usable) || list[0];
  if (store && dir === localDir) importSaves(zipDir, dir);
  return dir;
}

// app.whenReady() 보다 먼저 불러야 한다
function setupUserData(app) {
  if (process.platform !== "win32" || app.commandLine.hasSwitch("user-data-dir")) return;
  const roaming = app.getPath("appData");
  const local = process.env.LOCALAPPDATA || path.join(app.getPath("home"), "AppData", "Local");
  app.setPath("userData", resolveUserData({ roaming, local, store: !!process.windowsStore }));
}

module.exports = { setupUserData, resolveUserData, importSaves, FOLDER };
