const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("timing", {
  record: (p, v) => ipcRenderer.send("ticks", p, v),
});
