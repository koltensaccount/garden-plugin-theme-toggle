const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function findInPlaywrightCache(cacheDir) {
  if (!fs.existsSync(cacheDir)) return null;
  let entries;
  try {
    entries = fs.readdirSync(cacheDir).filter(name => name.startsWith("chromium-")).sort().reverse();
  } catch (_) {
    return null;
  }
  const suffixes = [
    "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    "chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    "chrome-linux/chrome"
  ];
  for (const entry of entries) {
    for (const suffix of suffixes) {
      const candidate = path.join(cacheDir, entry, suffix);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [];
  for (const modName of ["playwright-core", "playwright"]) {
    try {
      const mod = require(modName);
      if (mod?.chromium?.executablePath) {
        const execPath = mod.chromium.executablePath();
        if (execPath && fs.existsSync(execPath)) candidates.push(execPath);
      }
    } catch (_) {}
  }
  const home = os.homedir();
  const cachedMac = findInPlaywrightCache(path.join(home, "Library/Caches/ms-playwright"));
  if (cachedMac) candidates.push(cachedMac);
  const cachedLinux = findInPlaywrightCache(path.join(home, ".cache/ms-playwright"));
  if (cachedLinux) candidates.push(cachedLinux);

  candidates.push(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  );
  return candidates.find(file => file && fs.existsSync(file)) || null;
}

module.exports = { findChrome };
