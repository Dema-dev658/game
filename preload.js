// 게임 화면에서 창을 닫을 수 있게 이어 준다 (PC판에만 있다)
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("DESKTOP", {
  quit: () => ipcRenderer.send("quit"),
  // 창을 닫으려 할 때(Alt+F4, X) 부를 함수를 맡긴다. 맡긴 뒤부터는 물어보고 닫는다
  onAskQuit: fn => { ipcRenderer.on("ask-quit", () => fn()); ipcRenderer.send("quit-ready"); }
});
