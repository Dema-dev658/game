// 저장 폴더 결정. 설치 폴더(Program Files\WindowsApps 등)에는 아무것도 쓰지 않는다.
//
//  - zip/GitHub/itch.io 판: %APPDATA%\2D Arcade Fight (Electron 기본값. 기존 사용자의 저장이 여기 있으므로 옮기지 않는다)
//  - Microsoft Store 판:    %LOCALAPPDATA%\2D Arcade Fight
//
// MSIX 는 AppData 에 새로 쓴 파일만 앱 전용 공간으로 돌린다. 두 판이 같은 폴더를 쓰면 한 데이터베이스의
// 파일이 두 곳으로 갈라져 깨질 수 있어서 폴더를 나눈다. 다른 판의 저장은 복사하지 않는다. 진행은 로그인하면 서버에서 온다.
const fs = require("fs");
const os = require("os");
const path = require("path");

const FOLDER = "2D Arcade Fight";

function usable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return true;
  } catch (_) { return false; }
}

function resolveUserData({ roaming, local, store, tmp = os.tmpdir() }) {
  const zipDir = path.join(roaming, FOLDER), localDir = path.join(local, FOLDER);
  const list = store ? [localDir] : [zipDir, localDir];
  // 어디에도 쓸 수 없으면 임시 폴더로라도 게임은 켜지게 한다
  return [...list, path.join(tmp, FOLDER)].find(usable) || list[0];
}

// app.whenReady() 보다 먼저 불러야 한다
function setupUserData(app) {
  if (process.platform !== "win32" || app.commandLine.hasSwitch("user-data-dir")) return;
  const roaming = app.getPath("appData");
  const local = process.env.LOCALAPPDATA || path.join(app.getPath("home"), "AppData", "Local");
  app.setPath("userData", resolveUserData({ roaming, local, store: !!process.windowsStore }));
}

module.exports = { setupUserData, resolveUserData, FOLDER };
