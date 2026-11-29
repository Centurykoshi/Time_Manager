const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aurelionDesktop", {
  minimize: () => ipcRenderer.send("window:minimize"),
  close: () => ipcRenderer.send("window:close"),
  setAlwaysOnTop: (value) => ipcRenderer.send("window:always-on-top", value),
  openAlarm: () => ipcRenderer.send("alarm:open"),
  minimizeAlarm: () => ipcRenderer.send("alarm:minimize"),
  closeAlarm: () => ipcRenderer.send("alarm:close"),
  compactAlarm: () => ipcRenderer.send("alarm:compact"),
  expandAlarm: () => ipcRenderer.send("alarm:expand"),
  openMainForSignIn: () => ipcRenderer.send("window:sign-in"),
  openMain: () => ipcRenderer.send("window:show-main"),
  openExternal: (url) => ipcRenderer.invoke("auth:open-external", url),
});
