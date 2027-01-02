const { app, BrowserWindow, Menu, ipcMain, shell } = require("electron");
const path = require("path");
const { setupUserData } = require("./user-data");

setupUserData(app);

let quitting = false;

function createWindow() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 960,
    minHeight: 580,
    show: false,
    backgroundColor: "#120D18",
    title: "2D ARCADE FIGHT — 16-Bit Retro Fighter",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  // 그릴 준비가 된 뒤 맨 앞에 띄운다. Windows는 늦게 뜬 창을 다른 창 뒤에 두기도 해서 잠깐 맨 위로 올렸다가 푼다
  const reveal = () => {
    if (win.isDestroyed() || win.isVisible()) return;
    win.setAlwaysOnTop(true); win.show(); win.focus(); win.setAlwaysOnTop(false);
  };
  win.once("ready-to-show", reveal);
  setTimeout(reveal, 6000); // 준비 신호가 오지 않아도 창은 뜬다

  win.loadFile(path.join(__dirname, "www", "index.html"), {
    // Microsoft Store(MSIX) 판은 스토어가 업데이트를 맡으므로 화면 쪽에 알려 준다
    query: process.windowsStore ? { channel: "store" } : {}
  });

  // 창을 닫기 전에 게임 화면이 "종료하시겠습니까?"를 묻는다. 화면이 멈췄거나 아직 안 떴으면 바로 닫는다
  let canAsk = false;
  const ready = e => { if (e.sender === win.webContents) canAsk = true; };
  ipcMain.on("quit-ready", ready);
  win.on("closed", () => ipcMain.removeListener("quit-ready", ready));
  win.webContents.on("did-start-loading", () => { canAsk = false; });
  win.webContents.on("render-process-gone", () => { canAsk = false; });
  win.on("unresponsive", () => { canAsk = false; });
  win.on("responsive", () => { canAsk = true; });
  win.on("query-session-end", () => { quitting = true; }); // Windows를 끌 때는 막지 않는다
  win.on("session-end", () => { quitting = true; });
  win.on("close", event => {
    if (quitting || !canAsk) return;
    event.preventDefault();
    win.webContents.send("ask-quit");
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });
}

ipcMain.on("quit", () => { quitting = true; app.quit(); });

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
