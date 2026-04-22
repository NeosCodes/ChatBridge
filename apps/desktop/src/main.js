const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("path");
const { HostServer } = require("./server");

const DEV_URL = "http://localhost:3000";
const isDev = !app.isPackaged;

const hostServer = new HostServer();

function createWindow() {
    const win = new BrowserWindow({
        width: 1100,
        height: 720,
        minWidth: 700,
        minHeight: 500,
        title: "BridgeChat",
        backgroundColor: "#121212",
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, "preload.js"),
        },
    });

    if (isDev) {
        win.loadURL(DEV_URL);
    } else {
        win.loadFile(path.join(process.resourcesPath, "web/index.html"));
    }
    win.webContents.openDevTools();

    win.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: "deny" };
    });

    win.setMenu(null);
}

ipcMain.handle("server:start", async (_event, port = 0) => {
    try {
        const info = await hostServer.start(port);
        return { ok: true, ...info };
    } catch (err) {
        return { ok: false, error: err.message };
    }
});

ipcMain.handle("server:stop", () => {
    hostServer.stop();
    return { ok: true };
});

app.whenReady().then(() => {
    createWindow();
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on("window-all-closed", () => {
    hostServer.stop();
    if (process.platform !== "darwin") app.quit();
});
