/**
 * Smoke-test screen capture the same way Dooura TimeDesk main process does.
 * Run: node_modules\.bin\electron.cmd scripts/smoke-screenshot.cjs
 */
const { app, desktopCapturer } = require("electron");
const { writeFileSync, mkdirSync, existsSync, statSync } = require("fs");
const { join } = require("path");

app.whenReady().then(async () => {
  try {
    console.log("[smoke] Electron ready, requesting screen sources…");
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width: 1920, height: 1080 },
    });

    console.log("[smoke] sources:", sources.length);
    if (!sources.length) {
      throw new Error("No screen sources available");
    }

    const source = sources[0];
    console.log("[smoke] using:", source.name, source.id);

    const screenshot = source.thumbnail;
    if (!screenshot || screenshot.isEmpty()) {
      throw new Error(
        "Empty screenshot — grant screen capture permission if prompted"
      );
    }

    const size = screenshot.getSize();
    console.log("[smoke] size:", size.width, "x", size.height);

    const dir = join(app.getPath("userData"), "screenshots-smoke");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const filePath = join(dir, `smoke_${Date.now()}.jpg`);
    const jpeg = screenshot.toJPEG(80);
    writeFileSync(filePath, jpeg);

    const bytes = statSync(filePath).size;
    if (bytes < 1000) {
      throw new Error(`Screenshot file too small (${bytes} bytes)`);
    }

    console.log("SMOKE_OK", filePath, `${bytes} bytes`);
    app.exit(0);
  } catch (err) {
    console.error("SMOKE_FAIL", err instanceof Error ? err.message : err);
    app.exit(1);
  }
});

app.on("window-all-closed", (e) => {
  e.preventDefault();
});
