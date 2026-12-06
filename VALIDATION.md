# Validation

## Version 1.6.1

- Verified `npm run check` (manifest, settings, declared paths, and JavaScript syntax) and `env -u CHROME_PATH npm test` (automatic Chromium discovery without `CHROME_PATH`).
- Added XSS-safe JSON template emission in `templates/config.njk` and pre-paint `common.head` preference restoration in `templates/head.njk`.
- Verified `lib/display-math-layout.cjs` preserves Markdown tables, list items, indented code inside blockquotes, and CommonMark backtick fence info strings.
- Verified singleton idempotency and `pagehide` teardown across `assets/nav-tools.js`, `assets/theme-toggle.js`, `assets/callout-references.js`, `assets/video-sources.js`, and `assets/math-layout.js`.
- Added bundled structural CSS in `styles/study-video-math.css` so standalone Digital Garden installs render responsive 16:9 video iframes without 375 px overflow, scrollable overflowing inline math, study labels, and quiet solution/answer disclosures.
- Verified >= 36 px touch targets on desktop/320 px narrow viewports (44 px on coarse pointer/floating fallback), pill dark-mode switch, distinct unpicked custom color swatch, distinct hover accent variables, alpha-aware contrast calculation, `themeAccent()` ignoring neutral callout-title links, and logical HTML `width` preservation on Easy TikZ PNGs.
- Recaptured `screenshot.png` using synthetic demonstration notes showing the sidebar trigger and polished Appearance & Reading dialog.

## Version 1.5.1: Legacy graph viewport directive

Accepted the editor-generated redundant bare `show` directive only when it precedes a later explicit viewport directive. The exporter retains explicit bounds, leaves source notes untouched, and rejects bare `show` without bounds or after the viewport.

## Version 1.5.0: Folio visual parity and fast video sources

Added rendering-only `[!video]` / `[!video-source]` lazy YouTube embed behavior and bold study label marking. Verified collapsed/expanded cards, zero network requests before expansion, keyboard controls (`Enter` and `Space`), native-listener coexistence, dynamically inserted panes, and light/dark callout title colors across main content, hover previews (`#tooltip-content`), and independent panes.

## Version 1.4.0: Endpoint styles

Preserved callout-reference support and added Easy TikZ endpoint styles (filled/hollow point markers and independent path `start`/`end` values). Verified PNG pixel differences for hollow points and independent path ends in light and dark modes.

## Version 1.3.0: Easy TikZ publishing

Verified build-side static PNG rendering: 4x PNG dimensions and signatures, distinct light/dark outputs, unchanged source text, callout containment, ordinary MathJax and unrelated fences, cache hits, corrupt-cache recovery, source-edit invalidation, disabled mode, invalid-source diagnostics, resource limits, and 2D/3D/JSON export. Verified against an upstream Digital Garden build on Node 22 with synthetic 2D-in-callout and 3D notes at 1600 px and 390 px viewports with zero uncaught page errors.

## Version 1.2.0: Accent picker and initial multi-plugin matrix

- Standalone browser test (`npm ci`, `npm run check`, `npm test`): 1 test passed, none skipped. Covered orange link accents with hostile theme button overrides, seven palette slots, live picker stability, custom-color persistence across reload and mode changes, reset behavior, and mobile overflow.
- Historical upstream integration matrix used Digital Garden commit `80a33ffa6cb198ecf733e5944b4a60510970e3b0` and registry commit `ed1b497a4cd584721edf51e7c1a3ef9481229818` on Node 22. Each of the six reading/layout plugins (`heading-folding`, `resizable-panes`, `toc-settings`, `reading-progress`, `theme-toggle`, `clean-print`) was installed and built individually without core source edits, and all 63 nonempty subsets were browser-tested at 1800, 1100, and 390 px widths (`note-lock` was introduced separately).
- Stress scenarios covered left-only, right-only, no panes, both collapsed, canvas pages, and notes without headings with zero console or uncaught page errors.

## Limits

- Headless Chromium was exercised in automated tests; physical iPadOS/iOS touch hardware, WebKit/Safari, Firefox, native OS print dialogs, and native OS color-picker dialogs were not automated.
- Optional live built-garden integration tests (`tests/callout-colors.test.cjs` and `scripts/verify-tikz-garden.cjs`) require a separately built Digital Garden (`GARDEN_DIST`).
- Accent contrast is checked against the primary background (`--background-primary`), not every possible third-party theme surface.
- Current Digital Garden core uses full-document navigation; disabling or uninstalling is supported through rebuild and page reload, not a hot-unload API.
