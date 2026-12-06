(function () {
  "use strict";
  if (window.DGAppearanceColors) return;
  var sharedCanvas = null;
  var sharedContext = null;

  function getContext() {
    if (sharedContext) return sharedContext;
    try {
      sharedCanvas = document.createElement("canvas");
      sharedCanvas.width = 1;
      sharedCanvas.height = 1;
      sharedContext = sharedCanvas.getContext("2d", { willReadFrequently: true });
    } catch (_) {
      sharedContext = null;
    }
    return sharedContext;
  }

  function rgba(color) {
    var context = getContext();
    if (!context) return [119, 119, 119, 1];
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "rgba(0, 0, 0, 0)";
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    var data = context.getImageData(0, 0, 1, 1).data;
    return [data[0], data[1], data[2], data[3] / 255];
  }

  function composite(fg, bg) {
    var a = fg[3];
    if (a >= 1) return [fg[0], fg[1], fg[2]];
    return [
      Math.round(fg[0] * a + bg[0] * (1 - a)),
      Math.round(fg[1] * a + bg[1] * (1 - a)),
      Math.round(fg[2] * a + bg[2] * (1 - a))
    ];
  }

  function luminanceFromRgb(channels) {
    var sum = 0;
    var weights = [0.2126, 0.7152, 0.0722];
    for (var i = 0; i < 3; i++) {
      var v = channels[i] / 255;
      sum += (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) * weights[i];
    }
    return sum;
  }

  function contrastFromLuminance(l1, l2) {
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function contrast(a, b) {
    var bgRaw = rgba(b);
    var bgRgb = bgRaw[3] < 1 ? composite(bgRaw, [255, 255, 255]) : [bgRaw[0], bgRaw[1], bgRaw[2]];
    var fgRaw = rgba(a);
    var fgRgb = composite(fgRaw, bgRgb);
    return contrastFromLuminance(luminanceFromRgb(fgRgb), luminanceFromRgb(bgRgb));
  }

  function rgbToHex(channels) {
    return (
      "#" +
      channels
        .slice(0, 3)
        .map(function (c) {
          return Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0");
        })
        .join("")
    );
  }

  function hex(color, fallbackBg) {
    var raw = rgba(color);
    var rgb = raw[3] < 1 ? composite(raw, fallbackBg || [255, 255, 255]) : raw;
    return rgbToHex(rgb);
  }

  function rgbDistance(a, b) {
    var dr = a[0] - b[0];
    var dg = a[1] - b[1];
    var db = a[2] - b[2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function hueLabel(rgb, used) {
    var r = rgb[0] / 255;
    var g = rgb[1] / 255;
    var b = rgb[2] / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var delta = max - min;
    var base = "Neutral";
    if (delta > 0.04) {
      var h;
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
      if (h < 18 || h >= 342) base = "Coral";
      else if (h < 45) base = "Amber";
      else if (h < 70) base = "Gold";
      else if (h < 150) base = "Sage";
      else if (h < 195) base = "Teal";
      else if (h < 225) base = "Sky";
      else if (h < 260) base = "Blue";
      else if (h < 300) base = "Violet";
      else base = "Rose";
    }
    var name = base;
    var suffix = 2;
    while (used.has(name)) {
      name = base + " " + suffix;
      suffix++;
    }
    used.add(name);
    return name;
  }

  function hoverColor(color, isDark) {
    var raw = rgba(color);
    var rgb = [raw[0], raw[1], raw[2]];
    var delta = isDark ? 24 : -24;
    return rgbToHex([rgb[0] + delta, rgb[1] + delta, rgb[2] + delta]);
  }

  function generate(accent, background) {
    var bgRaw = rgba(background);
    var bgRgb = bgRaw[3] < 1 ? composite(bgRaw, [255, 255, 255]) : [bgRaw[0], bgRaw[1], bgRaw[2]];
    var bgLum = luminanceFromRgb(bgRgb);
    var themeRaw = rgba(accent);
    var themeRgb = composite(themeRaw, bgRgb);
    var themeHex = rgbToHex(themeRgb);
    var colors = [{ label: "Theme", color: themeHex }];
    if (!CSS.supports("color", "oklch(from red l c h)")) return colors;
    var usedLabels = new Set(["Theme"]);
    var isDark = bgLum < 0.25;
    var preferredBase = isDark ? 0.72 : 0.45;
    var offsets = [0, -35, 35, 155, 210];
    offsets.forEach(function (offset, index) {
      var preferred = index === 0 ? (isDark ? 0.8 : 0.52) : preferredBase;
      var chroma = index === 0 ? "clamp(0.03, calc(c * 0.6), 0.085)" : "clamp(0.04, c, 0.14)";
      var bestCandidate = null;
      for (var step = 0; step < 35; step++) {
        var lightness = Math.max(0.1, Math.min(0.9, preferred + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * 0.025));
        var candidateRaw = rgba("oklch(from " + themeHex + " " + lightness + " " + chroma + " calc(h + " + offset + "))");
        var candidateRgb = composite(candidateRaw, bgRgb);
        if (contrastFromLuminance(luminanceFromRgb(candidateRgb), bgLum) >= 4.5) {
          var candidateHex = rgbToHex(candidateRgb);
          if (colors.some(function (entry) { return entry.color === candidateHex; })) continue;
          if (!bestCandidate) bestCandidate = { rgb: candidateRgb, hex: candidateHex };
          // Ensure Soft is perceptibly distinct from Theme.
          if (index === 0 && rgbDistance(candidateRgb, themeRgb) < 28) continue;
          bestCandidate = { rgb: candidateRgb, hex: candidateHex };
          break;
        }
      }
      if (bestCandidate) {
        var label = index === 0 ? "Soft" : hueLabel(bestCandidate.rgb, usedLabels);
        if (index === 0) usedLabels.add("Soft");
        colors.push({ label: label, color: bestCandidate.hex });
      }
    });
    return colors;
  }

  window.DGAppearanceColors = { generate: generate, contrast: contrast, hoverColor: hoverColor };
})();
