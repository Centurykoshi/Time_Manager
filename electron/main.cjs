const { app, BrowserWindow, ipcMain, Menu, shell } = require("electron");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const http = require("http");

let nextProcess;
let mainWindow;
let alarmWindow;
let pendingAuthUrl;
const appUrl = (process.env.AURELION_APP_URL || "https://focusflow-blue-nine.vercel.app").replace(/\/$/, "");
const isRemoteApp = /^https:\/\//i.test(appUrl);

function isAllowedAuthUrl(target) {
  if (target.protocol === "https:") {
    return target.hostname === "accounts.google.com" || target.origin === appUrl;
  }
  return !app.isPackaged
    && target.protocol === "http:"
    && target.origin === appUrl
    && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
}

Menu.setApplicationMenu(null);
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) app.quit();

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.maximize();
  mainWindow.show();
  mainWindow.focus();
}

function closeAlarmWindow() {
  if (!alarmWindow || alarmWindow.isDestroyed()) return;
  alarmWindow.close();
}

function handleAuthLink(rawUrl) {
  if (!rawUrl || !rawUrl.startsWith("focusflow://auth")) return;
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return; }
  const token = parsed.searchParams.get("token");
  if (!token) return;
  const returnTo = parsed.searchParams.get("returnTo") || "/";
  const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
  pendingAuthUrl = `${appUrl}/desktop-auth?token=${encodeURIComponent(token)}&returnTo=${encodeURIComponent(safeReturnTo)}`;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(pendingAuthUrl);
    focusMainWindow();
    pendingAuthUrl = undefined;
  }
}

app.on("second-instance", (_event, argv) => {
  const authUrl = argv.find((arg) => arg.startsWith("focusflow://auth"));
  if (authUrl) handleAuthLink(authUrl);
  focusMainWindow();
});
app.on("open-url", (event, url) => {
  event.preventDefault();
  handleAuthLink(url);
});

function waitForNext(url, callback) {
  const request = http.get(url, () => callback());
  request.on("error", () => setTimeout(() => waitForNext(url, callback), 500));
}

function registerWindowsProtocol() {
  if (process.platform !== "win32") return;
  const protocolKey = "HKCU\\Software\\Classes\\focusflow";
  const executable = process.execPath;
  const command = process.defaultApp
    ? `"${executable}" "${path.resolve(__dirname, "main.cjs")}" "%1"`
    : `"${executable}" "%1"`;
  const values = [
    [protocolKey, "/ve", "/d", "URL:FocusFlow Authentication"],
    [protocolKey, "/v", "URL Protocol", "/d", ""],
    [`${protocolKey}\\DefaultIcon`, "/ve", "/d", `"${executable}",0`],
    [`${protocolKey}\\shell\\open\\command`, "/ve", "/d", command],
  ];

  try {
    for (const [key, ...args] of values) {
      execFileSync("reg.exe", ["add", key, ...args, "/f"], { stdio: "ignore" });
    }
    console.info("Registered focusflow:// URL handler for this Windows user.");
  } catch (error) {
    console.error("Unable to register focusflow:// URL handler:", error);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    icon: path.join(__dirname, "icon.ico"),
    minWidth: 900,
    minHeight: 640,
    show: false,
    frame: true,
    resizable: true,
    backgroundColor: "#202020",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true },
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      if (isAllowedAuthUrl(target)) {
        shell.openExternal(url).catch((error) => console.error("Unable to open sign-in in the system browser:", error));
      }
    } catch (error) {
      console.error("Invalid sign-in URL:", error);
    }
    return { action: "deny" };
  });
  mainWindow.maximize();
  mainWindow.once("ready-to-show", focusMainWindow);
  mainWindow.loadURL(pendingAuthUrl || `${appUrl}/?desktop=1`);
  pendingAuthUrl = undefined;
  mainWindow.on("close", closeAlarmWindow);
  mainWindow.on("closed", () => { mainWindow = null; });
}

function createAlarmWindow() {
  if (alarmWindow && !alarmWindow.isDestroyed()) { alarmWindow.show(); alarmWindow.focus(); return; }
  alarmWindow = new BrowserWindow({
    width: 320,
    height: 220,
    icon: path.join(__dirname, "icon.ico"),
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
  registerWindowsProtocol();
  if (!hasInstanceLock) return;
  if (process.defaultApp) {
    const registered = app.setAsDefaultProtocolClient("focusflow", process.execPath, [path.resolve(__dirname, "main.cjs")]);
    console.info("Registered focusflow:// development handler:", registered);
  } else {
    const registered = app.setAsDefaultProtocolClient("focusflow");
    console.info("Registered focusflow:// handler:", registered);
  }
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
  const startupAuthUrl = process.argv.find((arg) => arg.startsWith("focusflow://auth"));
  if (startupAuthUrl) handleAuthLink(startupAuthUrl);
  ipcMain.handle("auth:open-external", async (_event, rawUrl) => {
    try {
      const target = new URL(rawUrl);
      if (!isAllowedAuthUrl(target)) return false;
      await shell.openExternal(target.toString());
      return true;
    } catch {
      return false;
    }
  });
  ipcMain.on("window:minimize", () => mainWindow?.minimize());
  ipcMain.on("window:show-main", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
      return;
    }
    focusMainWindow();
  });
  ipcMain.on("window:close", () => {
    mainWindow?.hide();
    closeAlarmWindow();
  });
  ipcMain.on("window:always-on-top", (_, value) => mainWindow?.setAlwaysOnTop(Boolean(value), "floating"));
  ipcMain.on("window:sign-in", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.loadURL(`${appUrl}/login`);
    focusMainWindow();
    mainWindow.once("closed", () => { mainWindow = null; });
  });
  ipcMain.on("alarm:open", () => { mainWindow?.minimize(); createAlarmWindow(); });
  ipcMain.on("alarm:minimize", () => alarmWindow?.minimize());
  ipcMain.on("alarm:close", () => alarmWindow?.hide());
  ipcMain.on("alarm:compact", () => {
    if (!alarmWindow || alarmWindow.isDestroyed()) return;
    alarmWindow.setResizable(false);
    alarmWindow.setMinimumSize(1, 1);
    alarmWindow.setSize(86, 72);
  });
  ipcMain.on("alarm:expand", () => {
    if (!alarmWindow || alarmWindow.isDestroyed()) return;
    alarmWindow.setResizable(false);
    alarmWindow.setMinimumSize(300, 200);
    alarmWindow.setSize(320, 220);
  });
});

app.on("before-quit", () => { app.isQuitting = true; if (nextProcess) nextProcess.kill(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
