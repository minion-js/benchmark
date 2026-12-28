const { app, BrowserWindow } = require("electron");
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
let win;
app.whenReady().then(() => {
  win = new BrowserWindow({
    ...(process.env.BENCH_X ? { x: Number(process.env.BENCH_X), y: 166 } : {}),
    width: 960,
    height: 640,
    useContentSize: true,
    frame: false,
    webPreferences: {
      preload: require("path").join(__dirname, "preload.js"),
      backgroundThrottling: false,
    },
  });
  win.loadFile("index.html");
});
app.on("window-all-closed", () => app.quit());
require("electron").ipcMain.on("ticks", (_, p, v) => {
  if ([2, 4, 8].includes(p))
    require("fs").writeFileSync("times" + p + ".txt", JSON.stringify(v));
});
