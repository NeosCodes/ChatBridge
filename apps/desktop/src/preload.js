const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronBridge", {
    startServer: (port) => ipcRenderer.invoke("server:start", port),
    stopServer: () => ipcRenderer.invoke("server:stop"),
    isElectron: true,
});
