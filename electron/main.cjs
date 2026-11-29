const { app, BrowserWindow, ipcMain, screen, Menu } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const http = require("http");

let nextProcess;
let mainWindow;
let alarmWindow;
const appUrl = (process.env.AURELION_APP_URL || "https://focusflow-blue-nine.vercel.app").replace(/\/$/, "");
const isRemoteApp = /^https:\/\//i.test(appUrl);

Menu.setApplicationMenu(null);

function waitForNext(url, callback) {
  const request = http.get(url, () => callback());
  request.on("error", () => setTimeout(() => waitForNext(url, callback), 500));
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    frame: true,
    resizable: true,
    backgroundColor: "#2d241b",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true },
    x: display.workArea.x + display.workArea.width - 420,
    y: display.workArea.y + 32,
  });
  mainWindow.loadURL(`${appUrl}/?desktop=1`);
  mainWindow.on("closed", () => { mainWindow = null; });
}

function createAlarmWindow() {
  if (alarmWindow && !alarmWindow.isDestroyed()) { alarmWindow.show(); alarmWindow.focus(); return; }
  alarmWindow = new BrowserWindow({
    width: 250,
    height: 140,
    minWidth: 1,
    minHeight: 1,
    frame: false,
    resizable: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: "#00000000",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true },
  });
  alarmWindow.loadURL(`${appUrl}/?alarm=1`);
  alarmWindow.setAlwaysOnTop(true, "floating");
  alarmWindow.on("closed", () => { alarmWindow = null; });
}

app.whenReady().then(() => {
  if (!isRemoteApp && !app.isPackaged) {
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
    nextProcess = spawn(npmCommand, ["run", "dev"], {
      cwd: path.resolve(__dirname, ".."),
      stdio: "inherit",
      shell: true,
      windowsHide: true,
    });
    nextProcess.on("error", (error) => console.error("Unable to start Next.js:", error));
  }
  if (isRemoteApp || app.isPackaged) createWindow();
  else waitForNext(`${appUrl}`, createWindow);
  ipcMain.on("window:minimize", () => mainWindow?.minimize());
  ipcMain.on("window:show-main", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
      mainWindow.once("ready-to-show", () => {
        mainWindow?.show();
        mainWindow?.focus();
      });
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  ipcMain.on("window:close", () => mainWindow?.hide());
  ipcMain.on("window:always-on-top", (_, value) => mainWindow?.setAlwaysOnTop(Boolean(value), "floating"));
  ipcMain.on("window:sign-in", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.loadURL(`${appUrl}/login`);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.once("closed", () => { mainWindow = null; });
  });
  ipcMain.on("alarm:open", () => { mainWindow?.minimize(); createAlarmWindow(); });
  ipcMain.on("alarm:minimize", () => alarmWindow?.minimize());
  ipcMain.on("alarm:close", () => alarmWindow?.hide());
  ipcMain.on("alarm:compact", () => {
    if (!alarmWindow || alarmWindow.isDestroyed()) return;
    alarmWindow.setResizable(false);
    alarmWindow.setMinimumSize(1, 1);
    alarmWindow.setSize(66, 66);
  });
  ipcMain.on("alarm:expand", () => {
    if (!alarmWindow || alarmWindow.isDestroyed()) return;
    alarmWindow.setResizable(false);
    alarmWindow.setMinimumSize(210, 120);
    alarmWindow.setSize(250, 140);
  });
});

app.on("before-quit", () => { app.isQuitting = true; if (nextProcess) nextProcess.kill(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
