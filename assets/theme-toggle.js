(function () {
  "use strict";
  var SLIDERS_SVG = '<svg class="dg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>';
  var PIPETTE_SVG = '<svg class="dg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>';

  function readConfig() {
    if (window.DG_THEME_TOGGLE && typeof window.DG_THEME_TOGGLE === "object") {
      return window.DG_THEME_TOGGLE;
    }
    var el = document.getElementById("dg-theme-toggle-config") || document.getElementById("dg-theme-toggle-head-config");
    if (el && el.textContent) {
      try {
        var parsed = JSON.parse(el.textContent);
        if (parsed && typeof parsed === "object") {
          window.DG_THEME_TOGGLE = parsed;
          return parsed;
        }
      } catch (_) {}
    }
    return {};
  }

  function boot() {
    if (document.getElementById("dg-appearance-control")) return;
    var config = readConfig();
    var support = "both";
    var preference = { size: 0, spacing: 0, font: "Theme", accent: 0, customColor: null };
    var storageKey = "dgAppearanceReading.preferences";
    try {
      var saved = config.rememberPreferences !== false && JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved && typeof saved === "object") {
        preference.size = Number.isFinite(saved.size) && saved.size >= 12 ? Math.min(26, saved.size) : 0;
        preference.spacing = Number.isFinite(saved.spacing) && saved.spacing >= 1.2 ? Math.min(2, saved.spacing) : 0;
        preference.font = ["Theme", "Sans serif", "Serif"].includes(saved.font) ? saved.font : "Theme";
        preference.customColor = typeof saved.customColor === "string" && /^#[0-9a-f]{6}$/i.test(saved.customColor) ? saved.customColor.toLowerCase() : null;
        preference.accent = saved.accent === "custom" && preference.customColor ? "custom" : Number.isInteger(saved.accent) ? Math.max(0, Math.min(5, saved.accent)) : 0;
      }
    } catch (_) {}

    var colorsManaged = [
      "--interactive-accent",
      "--interactive-accent-hover",
      "--text-accent",
      "--text-accent-hover",
      "--link-color",
      "--link-color-hover",
      "--text-on-accent"
    ];
    var prePaintOriginals = window.__dgPrePaintOriginals || null;
    var original = new Map(
      colorsManaged.concat(["--dg-content-font-size", "--dg-content-line-height"]).map(function (key) {
        if (prePaintOriginals && Object.prototype.hasOwnProperty.call(prePaintOriginals, key)) {
          return [key, prePaintOriginals[key]];
        }
        return [key, document.body.style.getPropertyValue(key)];
      })
    );
    var content = document.querySelector("main.content:not(.canvas-page)");

    var restingSize = 18;
    var restingSpacing = 1.5;
    if (content) {
      var prevSize = document.body.style.getPropertyValue("--dg-content-font-size");
      var prevLine = document.body.style.getPropertyValue("--dg-content-line-height");
      var origSize = original.get("--dg-content-font-size");
      var origLine = original.get("--dg-content-line-height");
      if (origSize) document.body.style.setProperty("--dg-content-font-size", origSize);
      else document.body.style.removeProperty("--dg-content-font-size");
      if (origLine) document.body.style.setProperty("--dg-content-line-height", origLine);
      else document.body.style.removeProperty("--dg-content-line-height");
      var cs = getComputedStyle(content);
      var parsedSize = parseFloat(cs.fontSize);
      if (Number.isFinite(parsedSize) && parsedSize >= 12 && parsedSize <= 26) {
        restingSize = Math.round(parsedSize);
      }
      var parsedLine = parseFloat(cs.lineHeight);
      if (Number.isFinite(parsedLine) && Number.isFinite(parsedSize) && parsedSize > 0) {
        var ratio = Math.round((parsedLine / parsedSize) * 10) / 10;
        if (ratio >= 1.2 && ratio <= 2.0) restingSpacing = ratio;
      }
      if (prevSize) document.body.style.setProperty("--dg-content-font-size", prevSize);
      else document.body.style.removeProperty("--dg-content-font-size");
      if (prevLine) document.body.style.setProperty("--dg-content-line-height", prevLine);
      else document.body.style.removeProperty("--dg-content-line-height");
    }

    var button = document.createElement("button");
    button.type = "button";
    button.className = "dg-theme-toggle";
    button.title = "Appearance & Reading";
    button.setAttribute("aria-label", "Appearance and reading preferences");
    button.innerHTML = SLIDERS_SVG;
    window.DGNavTools.mount("dg-appearance-control", button);

    var dialog = document.createElement("dialog");
    dialog.className = "dg-appearance-dialog";
    dialog.setAttribute("aria-label", "Appearance and reading preferences");
    dialog.innerHTML =
      '<form method="dialog">' +
      "<h2>Appearance &amp; Reading</h2>" +
      '<label class="dg-appearance-mode"><span>Dark mode</span><input type="checkbox" role="switch" aria-label="Dark mode"></label>' +
      '<fieldset><legend>Accent</legend><div class="dg-appearance-swatches" role="group" aria-label="Theme-derived accent colors"></div></fieldset>' +
      '<label class="dg-appearance-reading">Text size<span><input name="size" type="range" min="12" max="26" step="1"><output data-size></output></span></label>' +
      '<label class="dg-appearance-reading">Line spacing<span><input name="spacing" type="range" min="1.2" max="2" step="0.1"><output data-spacing></output></span></label>' +
      '<label class="dg-appearance-reading">Typeface<select name="font"><option>Theme</option><option>Sans serif</option><option>Serif</option></select></label>' +
      '<footer><button type="button" class="dg-appearance-reset">Theme defaults</button><button type="submit" class="dg-appearance-done">Done</button></footer>' +
      "</form>";
    document.body.appendChild(dialog);

    if (!content) {
      dialog.querySelectorAll(".dg-appearance-reading").forEach(function (row) {
        row.hidden = true;
      });
    }

    var modeInput = dialog.querySelector('[role="switch"]');
    var size = dialog.querySelector('[name="size"]');
    var spacing = dialog.querySelector('[name="spacing"]');
    var font = dialog.querySelector('[name="font"]');
    var customSwatch = document.createElement("label");
    customSwatch.className = "dg-appearance-custom";
    customSwatch.innerHTML = PIPETTE_SVG + '<input type="color" aria-label="Custom accent color">';
    var customInput = customSwatch.querySelector("input");

    var cachedPaletteKey = null;
    var cachedColors = [];

    function resetVariable(key) {
      var value = original.get(key);
      if (value) document.body.style.setProperty(key, value);
      else document.body.style.removeProperty(key);
    }

    function resolved(variable, fallback) {
      var probe = document.createElement("span");
      probe.style.setProperty("color", "var(" + variable + ", " + fallback + ")", "important");
      probe.hidden = true;
      document.body.appendChild(probe);
      var color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }

    function themeAccent() {
      if (content) {
        var links = content.querySelectorAll("a.internal-link:not(.is-unresolved)");
        for (var i = 0; i < links.length; i++) {
          if (!links[i].closest(".callout-title")) {
            return getComputedStyle(links[i]).color;
          }
        }
      }
      return resolved("--link-color", "var(--text-accent, var(--color-accent, var(--interactive-accent, #777)))");
    }

    function detectSupport() {
      if (["both", "light", "dark"].includes(config.supportedModes)) return config.supportedModes;
      var modes = new Set();
      function inspect(rules) {
        Array.from(rules).forEach(function (rule) {
          if (rule.selectorText) {
            if (/\.theme-light(?![\w-])/.test(rule.selectorText)) modes.add("light");
            if (/\.theme-dark(?![\w-])/.test(rule.selectorText)) modes.add("dark");
          }
          try {
            if (rule.cssRules) inspect(rule.cssRules);
          } catch (_) {}
        });
      }
      Array.from(document.styleSheets).forEach(function (sheet) {
        if (sheet.href && new URL(sheet.href, location.href).pathname.includes("/styles/_theme.")) {
          try {
            inspect(sheet.cssRules);
          } catch (_) {}
        }
      });
      return modes.size === 1 ? Array.from(modes)[0] : "both";
    }

    function save() {
      if (config.rememberPreferences !== false) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(preference));
        } catch (_) {}
      }
    }

    function computeColors() {
      colorsManaged.forEach(resetVariable);
      var accent = themeAccent();
      var bg = resolved("--background-primary", "white");
      var key = accent + "|" + bg;
      if (key !== cachedPaletteKey || !cachedColors.length) {
        cachedPaletteKey = key;
        cachedColors = window.DGAppearanceColors.generate(accent, bg).slice(0, 6);
      }
      return cachedColors;
    }

    function apply(preserveSwatches) {
      var colors = preserveSwatches && cachedColors.length ? cachedColors : computeColors();
      if (preserveSwatches) colorsManaged.forEach(resetVariable);
      if (typeof preference.accent === "number" && preference.accent >= colors.length) {
        preference.accent = 0;
      }
      var hasCustom = Boolean(preference.customColor);
      var customColor = preference.customColor || colors[0].color;
      var selected = preference.accent === "custom" && hasCustom ? { color: customColor } : colors[preference.accent || 0];
      var isDark = document.body.classList.contains("theme-dark");

      if (preference.accent && selected) {
        var hover =
          typeof window.DGAppearanceColors.hoverColor === "function"
            ? window.DGAppearanceColors.hoverColor(selected.color, isDark)
            : selected.color;
        document.body.style.setProperty("--interactive-accent", selected.color);
        document.body.style.setProperty("--text-accent", selected.color);
        document.body.style.setProperty("--link-color", selected.color);
        document.body.style.setProperty("--interactive-accent-hover", hover);
        document.body.style.setProperty("--text-accent-hover", hover);
        document.body.style.setProperty("--link-color-hover", hover);
        document.body.style.setProperty(
          "--text-on-accent",
          window.DGAppearanceColors.contrast(selected.color, "white") >= window.DGAppearanceColors.contrast(selected.color, "black")
            ? "white"
            : "black"
        );
      }

      var swatches = dialog.querySelector(".dg-appearance-swatches");
      if (!preserveSwatches) {
        swatches.replaceChildren();
        colors.forEach(function (color, index) {
          var swatch = document.createElement("button");
          swatch.type = "button";
          swatch.className = "dg-appearance-swatch";
          swatch.style.setProperty("--dg-swatch-color", color.color);
          swatch.style.setProperty("background-color", color.color, "important");
          swatch.title = color.label;
          swatch.setAttribute("aria-label", color.label + " accent");
          swatch.setAttribute("aria-pressed", String(index === preference.accent));
          swatch.addEventListener("click", function () {
            preference.accent = index;
            apply(true);
            save();
          });
          swatches.appendChild(swatch);
        });
        swatches.appendChild(customSwatch);
      }

      swatches.querySelectorAll(".dg-appearance-swatch").forEach(function (swatch, index) {
        swatch.setAttribute("aria-pressed", String(index === preference.accent));
      });

      customSwatch.classList.toggle("dg-appearance-custom-unpicked", !hasCustom);
      if (hasCustom) {
        customSwatch.style.setProperty("--dg-swatch-color", customColor);
        customSwatch.style.setProperty("background-color", customColor, "important");
        customSwatch.style.setProperty(
          "--dg-swatch-ink",
          window.DGAppearanceColors.contrast(customColor, "white") >= window.DGAppearanceColors.contrast(customColor, "black")
            ? "white"
            : "black"
        );
        customSwatch.title = "Custom accent: " + customColor;
      } else {
        customSwatch.style.removeProperty("--dg-swatch-color");
        customSwatch.style.removeProperty("background-color");
        customSwatch.style.removeProperty("--dg-swatch-ink");
        customSwatch.title = "Pick a custom accent color";
      }
      customSwatch.classList.toggle("dg-appearance-custom-selected", preference.accent === "custom" && hasCustom);
      customInput.value = customColor;
      customInput.setAttribute("aria-label", "Custom accent color" + (preference.accent === "custom" && hasCustom ? ", selected" : ""));

      if (preference.size) document.body.style.setProperty("--dg-content-font-size", preference.size + "px");
      else resetVariable("--dg-content-font-size");
      if (preference.spacing) document.body.style.setProperty("--dg-content-line-height", String(preference.spacing));
      else resetVariable("--dg-content-line-height");

      if (preference.font === "Serif") document.body.setAttribute("data-dg-font", "serif");
      else if (preference.font === "Sans serif") document.body.setAttribute("data-dg-font", "sans");
      else document.body.removeAttribute("data-dg-font");

      size.value = String(preference.size || restingSize);
      spacing.value = String(preference.spacing || restingSpacing);
      size.setAttribute("aria-valuetext", preference.size ? preference.size + " pixels" : "Theme default (" + restingSize + " pixels)");
      spacing.setAttribute("aria-valuetext", preference.spacing ? preference.spacing + " line height" : "Theme default (" + restingSpacing + ")");
      font.value = preference.font;
      dialog.querySelector("[data-size]").textContent = preference.size ? preference.size + " px" : "Theme";
      dialog.querySelector("[data-spacing]").textContent = preference.spacing ? String(preference.spacing) : "Theme";
      dialog.querySelector(".dg-appearance-mode").hidden = support !== "both";
      modeInput.checked = isDark;
      document.dispatchEvent(new CustomEvent("dg:appearance-change"));
    }

    function setMode(next, persist) {
      document.body.classList.toggle("theme-light", next === "light");
      document.body.classList.toggle("theme-dark", next === "dark");
      document.body.setAttribute("data-dg-color-scheme", next);
      document.documentElement.setAttribute("data-dg-color-scheme", next);
      if (persist && config.rememberMode !== false) {
        try {
          localStorage.setItem("dgThemeToggle.mode", next);
        } catch (_) {}
      }
      cachedPaletteKey = null;
      apply(false);
      document.dispatchEvent(new CustomEvent("dg:theme-change", { detail: { mode: next } }));
    }

    function initialize() {
      support = detectSupport();
      var next = document.body.classList.contains("theme-light") ? "light" : "dark";
      if (support !== "both") next = support;
      else if (config.rememberMode !== false) {
        try {
          var savedMode = localStorage.getItem("dgThemeToggle.mode");
          if (["light", "dark"].includes(savedMode)) next = savedMode;
        } catch (_) {}
      }
      setMode(next, false);
    }

    function onLoadReconcile() {
      var latestSupport = detectSupport();
      if (latestSupport !== support) {
        support = latestSupport;
        if (support !== "both") setMode(support, false);
        else apply(false);
      }
    }

    button.addEventListener("click", function () {
      cachedPaletteKey = null;
      apply(false);
      if (!dialog.open) dialog.showModal();
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    modeInput.addEventListener("change", function () {
      if (support === "both") setMode(modeInput.checked ? "dark" : "light", true);
    });
    size.addEventListener("input", function () {
      preference.size = Number(size.value);
      apply(true);
      save();
    });
    spacing.addEventListener("input", function () {
      preference.spacing = Number(spacing.value);
      apply(true);
      save();
    });
    font.addEventListener("change", function () {
      preference.font = font.value;
      apply(true);
      save();
    });
    function chooseCustom() {
      preference.accent = "custom";
      preference.customColor = customInput.value.toLowerCase();
      apply(true);
      save();
    }
    customInput.addEventListener("input", chooseCustom);
    customInput.addEventListener("change", chooseCustom);
    dialog.querySelector(".dg-appearance-reset").addEventListener("click", function () {
      preference = { size: 0, spacing: 0, font: "Theme", accent: 0, customColor: preference.customColor };
      apply(true);
      save();
    });

    function onStorage(event) {
      if (event.key === "dgThemeToggle.mode" && config.rememberMode !== false && support === "both" && ["light", "dark"].includes(event.newValue)) {
        setMode(event.newValue, false);
      }
    }
    function onPageHide(event) {
      if (!event.persisted) {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener("load", onLoadReconcile);
        window.removeEventListener("pagehide", onPageHide);
      }
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", onPageHide);
    initialize();
    if (document.readyState !== "complete") {
      window.addEventListener("load", onLoadReconcile, { once: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
