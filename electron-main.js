const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");
const { setupUserData } = require("./user-data");

setupUserData(app);

function createWindow() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 960,
    minHeight: 580,
    backgroundColor: "#120D18",
    title: "2D ARCADE FIGHT — 16-Bit Retro Fighter",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  win.loadFile(path.join(__dirname, "www", "index.html"), {
    // Microsoft Store(MSIX) 판은 스토어가 업데이트를 맡으므로 화면 쪽에 알려 준다
    query: process.windowsStore ? { channel: "store" } : {}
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

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
