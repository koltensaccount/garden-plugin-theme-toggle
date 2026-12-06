# Appearance & Reading

Visitor theme and reading preferences, build-time Easy TikZ graph publishing, lazy YouTube video callouts, and math callout/equation formatting for Digital Garden.

![Appearance & Reading in a Digital Garden](screenshot.png)

## Features

### Visitor theme and reading controls

A quiet control in the navigation footer (or a floating corner button when the sidebar is hidden) opens the Appearance & Reading dialog. Visitors can switch between light and dark modes on dual-mode themes, pick from theme-derived accent colors or a custom accent color, and adjust text size, line spacing, and typeface.

- Single-mode themes hide the mode switch automatically while keeping reading preferences available.
- The **Theme** swatch matches the installed theme's prose link accent, and generated accent variations maintain at least 4.5:1 contrast against the primary theme background.
- The custom color picker saves the visitor's chosen color in browser storage when enabled. **Theme defaults** restores theme styling without discarding the saved custom color. Custom colors are not automatically contrast-adjusted.
- Preferences are stored locally in the visitor's browser and can be reset at any time.

### Mathematical callout links and synced embeds

Appearance & Reading provides read-only presentation for native Obsidian block references such as `[[Note#^def-ring|ring]]` and `![[Note#^def-ring]]` when the Digital Garden publisher emits the corresponding block anchor and transclusion:

- Targeted mathematical and study callouts (`definition`, `theorem`, `proposition`, `lemma`, `corollary`, `remark`, `axiom`, `conjecture`, `notation`, `example`, `exercise`, `question`, `proof`, `answer`, `solution`) receive sticky-header scroll clearance, a restrained target highlight (or a calm static outline when reduced motion is preferred), and automatic expansion if folded or nested inside collapsed callouts or `<details>` elements.
- Whole-callout embeds render the callout directly without the outer embed card, title, or source-link icon, while leaving ordinary multi-block note and heading embeds unchanged.

### Lazy YouTube video callouts

Write a one-line callout such as `> [!video] [Lecture title](https://youtu.be/VIDEO_ID)` (also supports `[!video-source]`, `/watch?v=`, `/shorts/`, `/live/`, `/embed/`, trailing slashes, and `t=` / `start=` timestamps). On the published site, the callout folds by default and stays keyboard-accessible (`Enter` or `Space`). No `<iframe>` or third-party network request is sent until a visitor expands the callout, at which point a privacy-enhanced `youtube-nocookie.com` embed loads; closing the callout removes the player and stops playback.

### Study labels and folded solutions

Standalone bold labels `**Question.**`, `**Exercise:**`, and `**Example**` (including plurals) are marked for subtle uppercase label styling without altering document headings or outline entries. Folded `[!solution]-` and `[!answer]-` callouts receive quiet disclosure styling by default, using low-specificity selectors so companion themes (such as Folio) can customize them cleanly.

### Math display and inline scrolling

- **Single-line display equations:** Obsidian-style `$$...$$` equations written on the same line as prose are separated into display blocks during the garden build without altering your Obsidian notes, Markdown tables, lists, fenced code blocks, or inline code. This normalization runs unconditionally during builds.
- **Long inline equations:** Oversized inline formulae keep their natural math sizing and gain keyboard-accessible local horizontal scrolling only when their container is too narrow, adapting automatically when panes resize or hover previews open.

### Easy TikZ graph publishing

Keep editing graphs with Easy TikZ and publish notes normally. During the garden build, Appearance & Reading renders `easy-tikz` fences (and JSON `tikz` fences) into cached, transparent 2x-4x PNGs (default 4x) and copies them into `/img/appearance-tikz/` in your built site.

- Nothing is written to your Obsidian vault, and no browser runtime, TeX installation, or external rendering API is required.
- Light and dark PNG variants switch automatically with the site theme; printing always uses the light variant.
- Content-addressed filenames invalidate automatically when a graph or scale setting changes, while unchanged graphs reuse `.cache/dg-appearance-tikz/`.
- Supports Easy TikZ 4.6.0 text/JSON charts (2D and 3D) and JSON `tikz` fences. Raw LaTeX TikZ and interactive browser-side graph editing are not supported.
- Generated images derive descriptive `alt` text from chart titles or plot expressions when available, falling back to `"Graph"`.
- Invalid chart syntax fails the build with an explicit diagnostic. Exports are capped at 128,000 characters of source, 2,400 CSS pixels per axis, and 24 megapixels to bound build memory. Disable **Publish Easy TikZ graphs automatically** in settings to output ordinary code blocks instead.

## Prerequisites

- **Node.js 22 or newer** for building your Digital Garden site.
- A Digital Garden repository with plugin loader support (`src/helpers/pluginLoader.js` and `common.head` / `common.footer` slot support).

## Installation

### Option 1: Obsidian Plugin Manager

1. Open **Settings > Digital Garden > Plugins > Manage plugins > Browse & install**.
2. Until listed in the community gallery, choose **Install from GitHub** and enter `koltensaccount/garden-plugin-theme-toggle`.
3. Save settings and rebuild your site. No extra dependencies or setup scripts need to run in your garden.

### Option 2: Manual CLI install (from a local clone)

```bash
npm run install:garden -- /path/to/your-garden
```

This copies the runtime plugin files into `src/plugins/theme-toggle/` inside your garden repository while preserving existing settings. During builds, generated Easy TikZ graphs are cached in `.cache/dg-appearance-tikz/` and emitted to `/img/appearance-tikz/`.

## Settings

Configure these options under **Settings > Digital Garden > Plugins > Appearance & Reading**:

| Setting name (UI) | Key | Options / Range | Default | Behavior |
| --- | --- | --- | --- | --- |
| Publish Easy TikZ graphs automatically | `renderEasyTikz` | `true` / `false` | `true` | Renders `easy-tikz` and JSON `tikz` code blocks into cached PNGs during build. Disable to output raw code blocks. (Display `$$...$$` block normalization still runs.) |
| Graph PNG resolution multiplier | `tikzScale` | `2` to `4` | `4` | Sets exported PNG resolution scaling (values outside `2`-`4` fall back to `4`). |
| Theme mode support | `supportedModes` | `auto`, `both`, `light`, `dark` | `auto` | `auto` inspects `/styles/_theme.*` stylesheets for `.theme-light` and `.theme-dark` rules and hides the switch for single-mode themes; cross-origin or inline themes fall back to `both` unless overridden. |
| Remember visitor mode | `rememberMode` | `true` / `false` | `true` | Saves light/dark choice in browser `localStorage` (`dgThemeToggle.mode`). |
| Remember reading preferences | `rememberPreferences` | `true` / `false` | `true` | Saves accent color, text size, line spacing, and typeface in browser `localStorage` (`dgAppearanceReading.preferences`). |

## Compatibility and Accessibility

- **Pre-paint preference loading:** A small inline script in `common.head` restores saved light/dark mode and reading typography before first paint to prevent theme flashing across full-document navigations.
- **Standalone and multi-plugin safe:** Works alone or alongside other Digital Garden reading plugins, with a floating fallback button respecting safe-area insets when the navigation sidebar is absent.
- **Accessible controls:** Interactive controls provide 36-44 px touch targets, keyboard navigation, visible `:focus-visible` outlines, reduced-motion support, and screen-only overrides that leave print styles intact.
- **Graceful degradation:** Browser storage failures fall back safely. Browsers without relative OKLCH support or with strict canvas-blocking privacy settings keep the **Theme** and **Custom** swatches.

## FAQ

- **Does this modify notes in my Obsidian vault?** No. Easy TikZ PNG generation and display-math formatting run only during the Digital Garden site build; your vault Markdown files stay untouched.
- **Does Easy TikZ require LaTeX, Docker, or a cloud API?** No. The prebuilt renderer in `lib/` runs locally during your Node 22+ build with zero external network calls or extra software installs.
- **What happens if a theme only supports light or dark mode?** The mode switch hides automatically when a single-mode theme is detected (or when `supportedModes` is set to `light` or `dark`), while text size, line spacing, typeface, and accent preferences stay available.
- **Is visitor data tracked or sent off-site?** No analytics or external requests are made for reading preferences (stored only in the visitor's browser `localStorage` and toggleable off in settings). If you author `[!video]` callouts, expanding one loads an embed from `youtube-nocookie.com`.
- **What happens if I disable or uninstall the plugin?** Easy TikZ fences revert to ordinary code blocks on the next build, your original note Markdown remains intact, and visitors return to your theme's default appearance.

## Development

Requires Node 22+:

```bash
npm ci
npm run check
npm test
```

Tests use Node's test runner and Playwright with automatic Chrome, Edge, Chromium, or Playwright Chromium discovery (`CHROME_PATH` overrides discovery). Browser tests never invoke an OS print dialog. The package sets `"private": true` to prevent accidental publishing to npm.

### Rebuilding the bundled Easy TikZ renderer

The ready-to-copy `lib/` bundle includes the headless renderer, rasterizer, Noto Sans font, and license notices so garden installs do not run `npm`. To rebuild it:

1. Check out Easy TikZ commit `51c6a7c2b86d0a5b439191e0511518ea22b203bc`.
2. Optionally apply `compat/easy-tikz-4.6-endpoint-styles.patch` to enable filled/hollow point markers and independent path `start`/`end` decorations (`none`, `arrow`, `dot`, `hollow`).
3. Set `EASY_TIKZ_SOURCE` to that checkout directory and run `node scripts/build-tikz.cjs`.

`compat/easy-tikz-4.6-callout-save.patch` is a separate local compatibility patch for Easy TikZ's graph-saving behavior inside Obsidian callouts. It is not automatically installed by this site plugin.

### Optional built-garden integration checks

- Built-garden callout color check: `GARDEN_DIST=/path/to/garden/dist node --test tests/callout-colors.test.cjs` (optionally set `GARDEN_HOVER_PATH=/path/to/note/` and `GARDEN_HOVER_LINK_SELECTOR` to exercise live hover previews).
- Built-garden Easy TikZ check: `node scripts/verify-tikz-garden.cjs /path/to/test-garden` (expects a `tikz-integration` page).

See [VALIDATION.md](VALIDATION.md) for verification history and [AGENTS.md](AGENTS.md) for shared design guidelines.

## License and Third-Party Notices

Plugin source code is licensed under the [MIT License](LICENSE), copyright 2026 koltensaccount.

The prebuilt Easy TikZ rendering bundle in `lib/` includes third-party open-source software and font assets under their respective licenses (summary in [`lib/THIRD-PARTY.txt`](lib/THIRD-PARTY.txt)):

- **Easy TikZ 4.6.0** (Saiki77): MIT - [`lib/EASY-TIKZ-LICENSE.txt`](lib/EASY-TIKZ-LICENSE.txt)
- **@resvg/resvg-wasm 2.6.2** (Brooooooklyn and contributors): MPL-2.0 - [`lib/RESVG-LICENSE.txt`](lib/RESVG-LICENSE.txt)
- **Noto Sans Regular** (The Noto Project Authors): SIL Open Font License 1.1 - [`lib/NOTO-LICENSE.txt`](lib/NOTO-LICENSE.txt)
- **MathJax 3.2.2**, **mhchemParser** (Apache-2.0), **linkedom** (ISC), and bundled JavaScript dependencies: [`lib/THIRD-PARTY-LICENSES.txt`](lib/THIRD-PARTY-LICENSES.txt) and [`lib/easy-tikz-renderer.cjs.LEGAL.txt`](lib/easy-tikz-renderer.cjs.LEGAL.txt)
