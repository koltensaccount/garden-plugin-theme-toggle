const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright-core");
const { findChrome } = require("./find-chrome.cjs");
const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "garden-plugin.json")));
const chrome = findChrome();
const configNames = {
  "resizable-panes": "DG_RESIZABLE_PANES",
  "toc-settings": "DG_TOC_SETTINGS",
  "reading-progress": "DG_READING_PROGRESS",
  "theme-toggle": "DG_THEME_TOGGLE",
  "clean-print": "DG_CLEAN_PRINT"
};

function renderSafeConfig(defaults) {
  const escaped = JSON.stringify(defaults)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script type="application/json" id="dg-theme-toggle-config">${escaped}</script>`;
}

function fixture(url) {
  const query = new URL(url, "http://localhost").searchParams;
  const defaults = Object.fromEntries((manifest.settings || []).map(setting => [setting.key, setting.default]));
  if (manifest.id === "theme-toggle" && query.has("remember")) defaults.rememberMode = query.get("remember") !== "false";
  const config = manifest.id === "theme-toggle"
    ? renderSafeConfig(defaults)
    : configNames[manifest.id]
      ? `<script>window.${configNames[manifest.id]}=${JSON.stringify(defaults)};</script>`
      : "";
  const body = query.has("canvas") ? "canvas-page" : "";
  const nav = query.has("noNav") ? "" : '<div><div class="filetree-wrapper"><nav class="filetree-sidebar"><h2>Compatibility Garden</h2><a href="/second/">Another note</a></nav></div></div>';
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Fixture note</title><link rel="stylesheet" href="/styles/_theme.test.css"><style>
  body{margin:0;background:var(--background-primary);color:var(--text-normal);font-family:Arial;--dg-content-font-size:18px;--dg-content-line-height:1.5;--dg-toc-font-size:16px;--dg-toc-max-height:70vh;--dg-toc-item-padding:4px 0;--dg-toc-indent:14px;--background-modifier-border:#777;--text-muted:#888}
  .filetree-wrapper{position:fixed;left:0;top:0;width:260px;height:100vh;display:flex;background:var(--background-secondary);z-index:10}.filetree-sidebar{width:100%;height:100%;box-sizing:border-box;padding:20px;display:flex;flex-direction:column}.sidebar{position:fixed;right:0;top:0;width:300px;height:100vh;display:flex;flex-direction:row}.sidebar-container{width:100%;padding:20px;box-sizing:border-box}.toc-container{max-height:var(--dg-toc-max-height);overflow:auto;font-size:var(--dg-toc-font-size)}.toc-container li{padding:var(--dg-toc-item-padding)}main.content{margin:0 324px 0 284px;max-width:700px;font-size:var(--dg-content-font-size);line-height:var(--dg-content-line-height);padding-top:30px}button,input,select{font:inherit}button{cursor:pointer}
  @media(max-width:1400px){.sidebar{flex-direction:column;width:100%;bottom:0;top:auto;max-height:80vh;visibility:hidden;transform:translateY(100%)}.sidebar.is-open{visibility:visible;transform:none}.toc-container{max-height:none}main.content{margin-right:20px}.filetree-wrapper{width:250px}}
  @media(max-width:999px){.filetree-wrapper{display:none}main.content{margin:20px}}
  </style>${(manifest.styles || []).map(file => `<link rel="stylesheet" href="/${file}">`).join("")}${config}${(manifest.scripts || []).map(file => `<script defer src="/${file}"></script>`).join("")}</head><body class="theme-dark">${nav}<main class="content ${body}"><header><h1>Fixture note</h1></header><h1 id="chapter">Chapter</h1><p>Introductory text <a href="https://example.com/reference">Reference</a>.</p><h2 id="first">First section</h2><p id="first-body">${"Readable paragraphs fill this section and make progress measurable. ".repeat(100)}</p><h3 id="nested">Nested heading</h3><p id="nested-body">Nested section text.</p><h2 id="second">Second section</h2><p>${"Second section content and conclusions. ".repeat(90)}</p><details><summary>Details</summary><p>Extra information</p></details><img loading="lazy" alt="Fixture" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBqkAAAAASUVORK5CYII="></main><aside><div class="sidebar" id="page-panel"><div class="sidebar-container"><div class="toc-title-container">Contents</div><div class="toc-container"><nav class="toc"><ol><li><a href="#chapter">Chapter</a><ol><li><a href="#first">First section</a><ol><li><a href="#nested">Nested heading</a></li></ol></li><li><a href="#second">Second section</a></li></ol></li></ol></nav></div></div></div></aside><script>
  function coreActive(){const links=[...document.querySelectorAll('.toc-container a')];let current=links[0];for(const link of links){const target=document.getElementById(link.hash.slice(1));if(target&&target.getBoundingClientRect().top<=100)current=link;}links.forEach(link=>link.classList.toggle('toc-active',link===current));}window.addEventListener('scroll',coreActive,{passive:true});coreActive();window.print=()=>{window.printInvocations=(window.printInvocations||0)+1;};</script></body></html>`;
}

test("templates escape script breakout sequences safely", () => {
  for (const tpl of ["templates/config.njk", "templates/head.njk"]) {
    const content = fs.readFileSync(path.join(root, tpl), "utf8");
    assert(content.includes('type="application/json"'), `${tpl} should emit JSON in application/json script tag`);
    assert(content.includes('replace("<", "\\\\u003c")'), `${tpl} must escape < to prevent </script> breakout`);
    assert(content.includes("(pluginSettings or {})"), `${tpl} must default missing pluginSettings to {}`);
  }
});

test("browser feature, keyboard, repeat initialization, touch targets and regression checks", { timeout: 60000 }, async () => {
  assert(chrome, "Install Chrome/Edge/Playwright Chromium or set CHROME_PATH");
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/styles/_theme.")) {
      res.setHeader("Content-Type", "text/css");
      const single = url.searchParams.get("single");
      const dark = '.theme-dark{--background-primary:#151719;--background-secondary:#202428;--text-normal:#f4f4f4;--interactive-accent:#8fbbaa;--text-accent:#8fbbaa;--text-on-accent:#111}.callout.is-collapsed > .callout-content{display:none}';
      const light = '.theme-light{--background-primary:#fafafa;--background-secondary:#eeeeee;--text-normal:#171717;--interactive-accent:#367662;--text-accent:#367662;--text-on-accent:#fff}';
      const regression = url.searchParams.get('regression');
      const orange = regression ? '.theme-dark,.theme-light{--interactive-accent:#ffffff;--text-accent:#ef8a32;--link-color:var(--text-accent)}span{color:white!important}button{background-color:white!important}a{color:var(--link-color)}' : '';
      const linkOverride = regression === 'link' ? 'a.internal-link{--link-color:#d66b12}' : '';
      const calloutTitleNeutral = regression === 'callout-link' ? '.callout-title-inner a.internal-link{color:rgb(223,226,231)!important}p a.internal-link{color:rgb(214,107,18)!important}' : '';
      res.end((single === 'light' ? light : single === 'dark' ? dark : dark + light) + orange + linkOverride + calloutTitleNeutral);
    } else if (/^\/(assets|styles)\//.test(url.pathname)) {
      const file = path.join(root, url.pathname);
      res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(fs.readFileSync(file));
    } else {
      res.setHeader("Content-Type", "text/html");
      let html = fixture(req.url).replace('/styles/_theme.test.css', '/styles/_theme.test.css?single=' + (url.searchParams.get('single') || '') + '&regression=' + (url.searchParams.get('regression') || ''));
      if (url.searchParams.get('regression') === 'link') {
        html = html.replace('href="https://example.com/reference"', 'class="internal-link" href="https://example.com/reference"');
      }
      if (url.searchParams.get('regression') === 'callout-link') {
        html = html.replace(
          '<h1 id="chapter">Chapter</h1>',
          '<div class="callout" data-callout="definition"><div class="callout-title"><div class="callout-title-inner"><a class="internal-link" href="/other">Callout link</a></div></div></div><h1 id="chapter">Chapter</h1>'
        );
        html = html.replace('href="https://example.com/reference"', 'class="internal-link" href="https://example.com/reference"');
      }
      res.end(html);
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);

    // Core theme-toggle interactions
    await page.locator("#dg-appearance-control").click();
    await page.locator('[role="switch"]').uncheck();
    assert.equal(await page.locator("body").evaluate(body => body.classList.contains("theme-light")), true);
    assert(await page.locator(".dg-appearance-swatch").count() > 3);
    await page.locator(".dg-appearance-swatch").nth(1).click();
    const contrast = await page.evaluate(() =>
      window.DGAppearanceColors.contrast(
        getComputedStyle(document.body).getPropertyValue("--text-accent"),
        getComputedStyle(document.body).getPropertyValue("--background-primary")
      )
    );
    assert(contrast >= 4.5, "Accent contrast " + contrast);

    // Hover accent differs from base accent
    const hoverCheck = await page.evaluate(() => ({
      base: document.body.style.getPropertyValue("--text-accent"),
      hover: document.body.style.getPropertyValue("--text-accent-hover")
    }));
    assert.notEqual(hoverCheck.base, hoverCheck.hover, "Hover accent should shift from base accent");

    // Alpha handling in color-options.js
    const alphaChecks = await page.evaluate(() => ({
      transparentOnWhite: window.DGAppearanceColors.contrast("transparent", "white"),
      translucentOnBlack: window.DGAppearanceColors.contrast("rgba(255, 255, 255, 0.2)", "#000000"),
      solidWhiteOnBlack: window.DGAppearanceColors.contrast("rgb(255, 255, 255)", "#000000")
    }));
    assert.equal(alphaChecks.transparentOnWhite, 1, "Transparent on white has 1:1 contrast");
    assert(alphaChecks.translucentOnBlack < 3 && alphaChecks.translucentOnBlack > 1, "Translucent white on black is composited");
    assert(alphaChecks.solidWhiteOnBlack > 20);

    await page.locator('[name="size"]').fill("22");
    assert.equal(await page.locator("main.content").evaluate(el => getComputedStyle(el).fontSize), "22px");

    // Re-injecting all scripts must be idempotent
    for (const file of manifest.scripts || []) await page.addScriptTag({ url: base + "/" + file });
    assert(await page.locator(".dg-nav-tools-footer").count() <= 1);

    // Responsive overflow & touch targets at 1100, 390, and 320
    for (const width of [1100, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(80);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, "Horizontal overflow at " + width);
    }

    // Verify >= 36px touch targets at 320px
    const touchSizes = await page.evaluate(() => {
      const dialog = document.querySelector(".dg-appearance-dialog");
      if (dialog && !dialog.open) dialog.showModal();
      const measure = sel => {
        const el = document.querySelector(sel);
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      };
      return {
        trigger: measure("#dg-appearance-control"),
        swatch: measure(".dg-appearance-swatch"),
        custom: measure(".dg-appearance-custom"),
        select: measure('.dg-appearance-dialog select'),
        reset: measure('.dg-appearance-reset'),
        done: measure('.dg-appearance-done')
      };
    });
    assert(touchSizes.trigger.w >= 36 && touchSizes.trigger.h >= 36, "Trigger >= 36px: " + JSON.stringify(touchSizes.trigger));
    assert(touchSizes.swatch.w >= 36 && touchSizes.swatch.h >= 36, "Swatch >= 36px: " + JSON.stringify(touchSizes.swatch));
    assert(touchSizes.custom.w >= 36 && touchSizes.custom.h >= 36, "Custom >= 36px: " + JSON.stringify(touchSizes.custom));
    assert(touchSizes.select.h >= 36, "Select >= 36px: " + JSON.stringify(touchSizes.select));
    assert(touchSizes.reset.h >= 36 && touchSizes.done.h >= 36, "Dialog buttons >= 36px: " + JSON.stringify(touchSizes));

    assert.deepEqual(errors, []);

    // No nav fallback & canvas page reading controls hidden
    await page.goto(base + "/?noNav");
    assert.equal(await page.locator(".dg-nav-tools-fallback").count(), 1);
    await page.goto(base + "/?canvas");
    await page.locator("#dg-appearance-control").click();
    assert.equal(await page.locator(".dg-appearance-reading").first().isVisible(), false, "Reading controls hidden on canvas pages");

    // Single-mode themes
    await page.setViewportSize({ width: 1600, height: 900 });
    for (const mode of ["light", "dark"]) {
      await page.goto(base + "/?single=" + mode);
      await page.locator("#dg-appearance-control").click();
      assert.equal(await page.locator(".dg-appearance-mode").isVisible(), false);
      assert(await page.locator("body").evaluate((body, m) => body.classList.contains("theme-" + m), mode));
    }

    // Corrupt storage & remember=false
    await page.evaluate(() => {
      localStorage.setItem("dgAppearanceReading.preferences", "{bad");
      localStorage.setItem("dgThemeToggle.mode", "light");
    });
    await page.goto(base + "/?remember=false");
    assert(await page.locator("body").evaluate(body => body.classList.contains("theme-dark")));
    await page.locator("#dg-appearance-control").click();
    await page.locator('[name="size"]').fill("24");
    await page.locator(".dg-appearance-reset").click();
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--dg-content-font-size")), "");

    // Regression: orange link accent + hostile theme overrides + custom color picker
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/?regression=1");
    await page.locator("#dg-appearance-control").click();
    assert.equal(await page.locator(".dg-appearance-swatch").first().evaluate(el => getComputedStyle(el).backgroundColor), "rgb(239, 138, 50)");
    assert.equal(await page.locator(".dg-appearance-swatches").evaluate(el => el.lastElementChild.classList.contains("dg-appearance-custom")), true);
    assert.equal(await page.locator(".dg-appearance-swatches > *").count(), 7);
    assert.equal(await page.locator(".dg-appearance-custom").evaluate(el => el.classList.contains("dg-appearance-custom-unpicked")), true, "Unpicked custom swatch is visually distinct");

    // Clicking unpicked custom input without picking must NOT mutate accent
    const custom = page.locator(".dg-appearance-custom input");
    await custom.evaluate(input => {
      input.addEventListener("click", event => event.preventDefault(), { once: true });
      input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--text-accent")), "", "Cancelling custom picker click does not mutate accent");

    // Input/change commits custom color and preserves live input element
    await custom.evaluate(input => {
      window.customColorInput = input;
      input.value = "#c95720";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert(await custom.evaluate(input => input === window.customColorInput && input.isConnected), "Live picker input must not be recreated");
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--text-accent")), "#c95720");
    assert.equal(await page.locator('.dg-appearance-swatch[aria-pressed="true"]').count(), 0);
    assert(await page.locator(".dg-appearance-custom-selected").isVisible());
    await page.reload();
    await page.locator("#dg-appearance-control").click();
    assert.equal(await custom.inputValue(), "#c95720");
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--text-accent")), "#c95720");
    await page.locator('[role="switch"]').uncheck();
    assert.equal(await custom.inputValue(), "#c95720");
    await page.locator(".dg-appearance-reset").click();
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--text-accent")), "");
    assert.equal(await custom.inputValue(), "#c95720", "Reset preserves the saved custom color for reuse");
    await custom.evaluate(input => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.equal(await page.locator("body").evaluate(el => el.style.getPropertyValue("--text-accent")), "#c95720");

    // Regression: themeAccent() ignores neutral callout-title-inner links
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/?regression=callout-link");
    await page.locator("#dg-appearance-control").click();
    assert.equal(
      await page.locator(".dg-appearance-swatch").first().evaluate(el => getComputedStyle(el).backgroundColor),
      "rgb(214, 107, 18)",
      "Theme swatch ignores neutral callout-title links and samples prose internal link"
    );

    // Regression: styles/tikz-graphs.css preserves HTML width attribute on wide containers
    const tikzWidth = await page.evaluate(() => {
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      const box = document.createElement("div");
      box.style.width = "1200px";
      box.innerHTML = '<figure class="dg-tikz-graph"><img class="dg-tikz-dark" width="760" height="400" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%273040%27 height=%271600%27/%3E"></figure>';
      document.body.appendChild(box);
      const w = box.querySelector("img").getBoundingClientRect().width;
      box.remove();
      return Math.round(w);
    });
    assert.equal(tikzWidth, 760, "TikZ graph respects logical HTML width instead of upscaling to 1200px");

    // Callout references, nested collapsed callouts, video target sync, and synced embeds
    await page.evaluate(() => {
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      const container = document.querySelector("main.content");
      container.innerHTML = `
        <div class="callout" data-callout="definition" id="def-ring">
          <div class="callout-title"><div class="callout-title-inner">Definition</div></div>
          <div class="callout-content"><p>A ring is a set...</p></div>
        </div>
        <div class="callout is-collapsible is-collapsed" data-callout="theorem" id="thm-outer">
          <div class="callout-title"><div class="callout-title-inner">Outer Theorem</div></div>
          <div class="callout-content">
            <div class="callout is-collapsible is-collapsed" data-callout="lemma" id="thm-euler">
              <div class="callout-title"><div class="callout-title-inner">Nested Lemma</div></div>
              <div class="callout-content"><p>e^{i pi} + 1 = 0</p></div>
            </div>
          </div>
        </div>
        <div class="callout" data-callout="video" id="vid-target">
          <div class="callout-title"><div class="callout-title-inner"><a href="https://youtu.be/SfIQ6fLk6co">Targeted video</a></div></div>
        </div>
        <div class="transclusion internal-embed is-loaded" id="embed-callout">
          <a class="markdown-embed-link" href="/notes/algebra#def-ring">source</a>
          <div class="markdown-embed">
            <div class="callout" data-callout="definition">
              <div class="callout-title"><div class="callout-title-inner">Definition</div></div>
              <div class="callout-content"><p>A ring is a set...</p></div>
            </div>
          </div>
        </div>
        <div class="transclusion internal-embed is-loaded" id="embed-note">
          <a class="markdown-embed-link" href="/notes/other">source</a>
          <div class="markdown-embed">
            <div class="markdown-embed-title">Note title</div>
            <p>Regular note paragraph</p>
            <div class="callout" data-callout="remark">
              <div class="callout-title"><div class="callout-title-inner">Remark</div></div>
            </div>
          </div>
        </div>
      `;
      document.querySelectorAll(".callout.is-collapsible").forEach(elem => {
        elem.querySelector(":scope > .callout-title")?.addEventListener("click", () => {
          elem.classList.toggle("is-collapsed");
        });
      });
      location.hash = "#thm-euler";
    });
    await page.waitForTimeout(80);
    const calloutScrollMargin = await page.locator("#def-ring").evaluate(el => getComputedStyle(el).scrollMarginTop);
    assert.match(calloutScrollMargin, /px/);
    assert(parseFloat(calloutScrollMargin) >= 90, "scroll-margin-top applies to mathematical callout with id");

    // Both outer and nested collapsed callouts expanded
    assert.equal(await page.locator("#thm-outer").evaluate(el => el.classList.contains("is-collapsed")), false, "Outer collapsed callout expands");
    assert.equal(await page.locator("#thm-euler > .callout-content").evaluate(el => getComputedStyle(el).display), "block", "Nested folded callout targeted via anchor expands");

    // Targeting a .cl-video-ready callout syncs aria-expanded and mounts iframe
    await page.evaluate(() => { location.hash = "#vid-target"; });
    await page.waitForTimeout(80);
    assert.equal(await page.locator("#vid-target > .callout-title").getAttribute("aria-expanded"), "true");
    assert.equal(await page.locator("#vid-target iframe").count(), 1);

    const embedBorder = await page.locator("#embed-callout > .markdown-embed").evaluate(el => getComputedStyle(el).borderWidth);
    assert.equal(embedBorder, "0px", "Whole-callout transclusion removes border");
    const embedSourceLinkDisplay = await page.locator("#embed-callout > .markdown-embed-link").evaluate(el => getComputedStyle(el).display);
    assert.equal(embedSourceLinkDisplay, "none", "Whole-callout embed source link is hidden without chrome");
    const embedTitleDisplay = await page.locator("#embed-note > .markdown-embed > .markdown-embed-title").evaluate(el => getComputedStyle(el).display);
    assert.notEqual(embedTitleDisplay, "none", "Multi-block note embed title is not hidden");

    // Subsequent folding test
    await page.locator("#thm-euler > .callout-title").click();
    assert.equal(await page.locator("#thm-euler > .callout-content").evaluate(el => getComputedStyle(el).display), "none");

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test("templates/head.njk preserves Theme defaults reset after reload and survives corrupt preferences JSON", { timeout: 30000 }, async () => {
  assert(chrome, "Install Chrome/Edge or set CHROME_PATH");
  const headHtml = fs
    .readFileSync(path.join(root, "templates/head.njk"), "utf8")
    .replace(/\{\{[\s\S]*?\}\}/g, JSON.stringify({ supportedModes: "both", rememberMode: true, rememberPreferences: true }));
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body.theme-dark { background: #151719; color: #f4f4f4; --background-primary: #151719; --background-secondary: #202428; --background-modifier-border: #3a4048; --text-normal: #f4f4f4; --text-muted: #9aa0a6; --interactive-accent: #7c6df2; --text-accent: #7c6df2; --link-color: #7c6df2; }
    body.theme-light { background: #fafafa; color: #222; --background-primary: #fafafa; --background-secondary: #eeeeee; --background-modifier-border: #d0d4d8; --text-normal: #222; --text-muted: #555; --interactive-accent: #4c3fc7; --text-accent: #4c3fc7; --link-color: #4c3fc7; }
    main.content { font-size: var(--dg-content-font-size, 18px); line-height: var(--dg-content-line-height, 1.5); }
  </style>
  ${headHtml}
</head>
<body class="theme-dark">
  <main class="content"><p>Sample <a class="internal-link" href="#a">link</a>.</p></main>
</body>
</html>`;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Case 1: saved size/spacing applied pre-paint, then Theme defaults must reset cleanly to 18px / 1.5
    await page.addInitScript(() => {
      if (!window.__seededPrefs) {
        window.__seededPrefs = true;
        localStorage.setItem("dgThemeToggle.mode", "dark");
        localStorage.setItem("dgAppearanceReading.preferences", JSON.stringify({ size: 24, spacing: 1.9, font: "Serif" }));
      }
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    for (const css of ["styles/nav-tools.css", "styles/theme-toggle.css"]) {
      await page.addStyleTag({ content: fs.readFileSync(path.join(root, css), "utf8") });
    }
    for (const js of ["assets/nav-tools.js", "assets/color-options.js", "assets/theme-toggle.js"]) {
      await page.addScriptTag({ content: fs.readFileSync(path.join(root, js), "utf8") });
    }
    await page.locator("#dg-appearance-control").click();
    await page.locator(".dg-appearance-reset").click();
    const afterReset = await page.evaluate(() => {
      const content = document.querySelector("main.content");
      return {
        bodyFontSizeVar: document.body.style.getPropertyValue("--dg-content-font-size"),
        bodyLineHeightVar: document.body.style.getPropertyValue("--dg-content-line-height"),
        computedFontSize: getComputedStyle(content).fontSize,
        sliderSizeVal: document.querySelector('.dg-appearance-dialog input[name="size"]').value,
        sliderSpacingVal: document.querySelector('.dg-appearance-dialog input[name="spacing"]').value
      };
    });
    assert.equal(afterReset.bodyFontSizeVar, "", "Theme defaults clears --dg-content-font-size");
    assert.equal(afterReset.bodyLineHeightVar, "", "Theme defaults clears --dg-content-line-height");
    assert.equal(afterReset.computedFontSize, "18px", "Computed font size returns to theme resting 18px");
    assert.equal(afterReset.sliderSizeVal, "18");
    assert.equal(afterReset.sliderSpacingVal, "1.5");

    // Case 2: corrupt dgAppearanceReading.preferences JSON must not abort pre-paint mode restoration
    const page2 = await context.newPage();
    await page2.addInitScript(() => {
      localStorage.setItem("dgThemeToggle.mode", "light");
      localStorage.setItem("dgAppearanceReading.preferences", "{corrupt");
    });
    await page2.goto(url, { waitUntil: "domcontentloaded" });
    const modeState = await page2.evaluate(() => ({
      isLight: document.body.classList.contains("theme-light"),
      htmlScheme: document.documentElement.getAttribute("data-dg-color-scheme")
    }));
    assert.equal(modeState.isLight, true, "Corrupt preferences JSON must not block pre-paint light mode");
    assert.equal(modeState.htmlScheme, "light");
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
