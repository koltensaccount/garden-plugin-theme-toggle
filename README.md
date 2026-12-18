# Appearance and Reading

Appearance and Reading adds visitor theme and reading controls, build-time Easy TikZ graph publishing, lazy YouTube video callouts, and math formatting to Digital Garden.

![Appearance and Reading in a Digital Garden](screenshot.png)

## Visitor theme and reading controls

A control in the navigation footer opens the Appearance and Reading dialog. When the sidebar is hidden, a floating corner button opens the dialog instead. Visitors can switch between light and dark modes on dual-mode themes, pick a theme-derived or custom accent color, and adjust text size, line spacing, and typeface.

- Single-mode themes hide the mode switch while keeping the reading controls visible.
- The Theme swatch matches the installed theme's prose link accent. Generated accent variations maintain at least 4.5 to 1 contrast against the primary theme background.
- The custom color picker saves the visitor's chosen color in browser storage when enabled. Selecting Theme defaults restores theme styling while keeping the saved custom color. Custom colors are not contrast-adjusted.
- The plugin saves preferences locally in the visitor's browser, and visitors can reset them at any time.

## Mathematical callout links and synced embeds

Appearance and Reading styles read-only Obsidian block references such as `[[Note#^def-ring|ring]]` and `![[Note#^def-ring]]` when the Digital Garden publisher emits the block anchor and transclusion:

- Targeted mathematical and study callouts get sticky-header scroll clearance and a target highlight, covering `definition`, `theorem`, `proposition`, `lemma`, `corollary`, `remark`, `axiom`, `conjecture`, `notation`, `example`, `exercise`, `question`, `proof`, `answer`, and `solution`. When the visitor enables reduced motion, the plugin displays a static outline instead. Folded targets or targets nested inside collapsed callouts or `<details>` elements expand when opened.
- Whole-callout embeds render the callout directly without an outer embed card, title, or source-link icon. Multi-block note and heading embeds keep their standard layout.

## Lazy YouTube video callouts

Write a one-line callout such as `> [!video] [Lecture title](https://youtu.be/VIDEO_ID)`. The parser also supports `[!video-source]`, `/watch?v=`, `/shorts/`, `/live/`, `/embed/`, trailing slashes, and `t=` or `start=` timestamps. On the published site, the callout starts folded and responds to `Enter` and `Space`. The page creates no `<iframe>` and sends no third-party request until a visitor opens the callout, which then loads a `youtube-nocookie.com` embed. Closing the callout removes the player and stops playback.

## Study labels and folded solutions

Standalone bold labels `**Question.**`, `**Exercise:**`, and `**Example**`, along with their plural forms, receive uppercase label styling without altering document headings or outline entries. Folded `[!solution]-` and `[!answer]-` callouts use low-specificity disclosure styles so companion themes such as Folio can override them.

## Math display and inline scrolling

- **Normalize single-line display equations.** The build separates Obsidian `$$...$$` equations written inline with prose into display blocks. It leaves your Obsidian notes, Markdown tables, lists, fenced code blocks, and inline code untouched. This step runs on every build.
- **Scroll wide inline equations.** Wide inline formulas keep their normal font size and add keyboard-accessible horizontal scrolling only when their container is narrower than the equation. The scroll state recalculates when panes resize or hover previews open.

## Easy TikZ graph publishing

Keep editing graphs with Easy TikZ and publish notes as usual. During the Digital Garden build, Appearance and Reading renders `easy-tikz` fences and JSON `tikz` fences into cached transparent PNGs at 2x to 4x scale, defaulting to 4x, and copies them to `/img/appearance-tikz/` in your built site.

- The build writes nothing to your Obsidian vault and requires no browser runtime, TeX installation, or external rendering API.
- Light and dark PNG variants switch with the site theme. Printing uses the light variant.
- Content-addressed filenames invalidate when a graph or scale setting changes. Unchanged graphs reuse `.cache/dg-appearance-tikz/`.
- The renderer supports Easy TikZ 4.6.0 text and JSON charts in 2D and 3D, plus JSON `tikz` fences. Raw LaTeX TikZ and browser-side graph editing are not supported.
- Generated images build `alt` text from chart titles or plot expressions when present, and fall back to `"Graph"`.
- Invalid chart syntax stops the build with an error message. Exports are capped at 128,000 source characters, 2,400 CSS pixels per axis, and 24 megapixels to bound build memory. Turn off Publish Easy TikZ graphs automatically in settings to output plain code blocks instead.

## Prerequisites

- Node.js 22 or newer for building your Digital Garden site.
- A Digital Garden repository with plugin loader support, including `src/helpers/pluginLoader.js` and the `common.head` and `common.footer` slots.

## Installation

### Install from Obsidian Plugin Manager

1. In Obsidian, open Settings, go to Digital Garden, then Plugins, then Manage plugins, and choose Browse and install.
2. Until the plugin appears in the community gallery, choose Install from GitHub and enter `koltensaccount/garden-plugin-theme-toggle`.
3. Save your settings and rebuild your site. Your garden needs no extra packages or setup scripts.

### Install manually from a local clone

Run the install script from a local clone of this repository:

```bash
npm run install:garden -- /path/to/your-garden
```

This command copies the runtime plugin files into `src/plugins/theme-toggle/` in your garden repository and preserves existing settings. Builds cache generated Easy TikZ graphs in `.cache/dg-appearance-tikz/` and emit them to `/img/appearance-tikz/`.

## Settings

Configure these options in Obsidian under Settings, then Digital Garden, then Plugins, then Appearance and Reading:

| Setting name | Key | Options or range | Default | Behavior |
| --- | --- | --- | --- | --- |
| Publish Easy TikZ graphs automatically | `renderEasyTikz` | `true` or `false` | `true` | Renders `easy-tikz` and JSON `tikz` code blocks into cached PNGs during build. Turn off to output raw code blocks. Display `$$...$$` block normalization still runs. |
| Graph PNG resolution multiplier | `tikzScale` | `2` to `4` | `4` | Sets exported PNG resolution scaling. Values outside `2` to `4` fall back to `4`. |
| Theme mode support | `supportedModes` | `auto`, `both`, `light`, `dark` | `auto` | `auto` inspects `/styles/_theme.*` stylesheets for `.theme-light` and `.theme-dark` rules and hides the switch for single-mode themes. Cross-origin or inline themes fall back to `both` unless overridden. |
| Remember visitor mode | `rememberMode` | `true` or `false` | `true` | Saves light and dark choice in browser `localStorage` under `dgThemeToggle.mode`. |
| Remember reading preferences | `rememberPreferences` | `true` or `false` | `true` | Saves accent color, text size, line spacing, and typeface in browser `localStorage` under `dgAppearanceReading.preferences`. |

## Compatibility and accessibility

- **Load preferences before first paint.** An inline script in `common.head` restores saved light or dark mode and reading typography before first paint to prevent theme flashes on page loads.
- **Run standalone or alongside other plugins.** The plugin works on its own or with other Digital Garden reading plugins. When the navigation sidebar is absent, a floating fallback button respects viewport safe-area insets.
- **Meet keyboard and touch standards.** Interactive controls use 36 to 44 px touch targets, keyboard navigation, visible `:focus-visible` outlines, reduced-motion rules, and screen-only overrides that leave print styles intact.
- **Degrade safely on restricted browsers.** Storage errors do not break page rendering. Browsers without relative OKLCH support or with canvas-blocking settings keep the Theme and Custom swatches.

## FAQ

### Does this modify notes in my Obsidian vault?

No. Easy TikZ PNG generation and display-math formatting run only during the Digital Garden build. Your vault Markdown files stay unchanged.

### Does Easy TikZ require LaTeX, Docker, or a cloud API?

No. The bundled renderer in `lib/` runs locally in Node.js 22 or newer without network calls or extra software.

### What happens if a theme supports only light or dark mode?

The mode switch hides when the plugin detects a single-mode theme or when `supportedModes` is `light` or `dark`. Text size, line spacing, typeface, and accent controls stay available.

### Is visitor data tracked or sent off-site?

No analytics or remote requests run for reading preferences. Preferences stay in browser `localStorage` and can be turned off in settings. Expanding a `[!video]` callout loads an embed from `youtube-nocookie.com`.

### What happens if I disable or uninstall the plugin?

Easy TikZ fences render as plain code blocks on the next build, your note Markdown stays unchanged, and visitors see your theme defaults.

## Development

Building and testing require Node.js 22 or newer:

```bash
npm ci
npm run check
npm test
```

Tests run with Node's test runner and Playwright using Chrome, Edge, Chromium, or Playwright Chromium. Set `CHROME_PATH` to pick a specific browser binary. Browser tests never open an operating system print dialog. `package.json` sets `"private": true` to prevent accidental publishing to npm.

### Rebuilding the bundled Easy TikZ renderer

The `lib/` directory ships the headless renderer, rasterizer, Noto Sans font, and license notices so garden installs do not run `npm`. Follow these steps to rebuild it:

1. Check out Easy TikZ commit `51c6a7c2b86d0a5b439191e0511518ea22b203bc`.
2. Apply `compat/easy-tikz-4.6-endpoint-styles.patch` if you want filled and hollow point markers plus independent path `start` and `end` decorations for `none`, `arrow`, `dot`, and `hollow`.
3. Set `EASY_TIKZ_SOURCE` to that checkout directory and run `node scripts/build-tikz.cjs`.

The file `compat/easy-tikz-4.6-callout-save.patch` is a separate local patch for saving Easy TikZ graphs inside Obsidian callouts. This site plugin does not install it.

### Optional built-garden integration checks

- Run `GARDEN_DIST=/path/to/garden/dist node --test tests/callout-colors.test.cjs` to check callout colors in a built garden. You can also set `GARDEN_HOVER_PATH=/path/to/note/` and `GARDEN_HOVER_LINK_SELECTOR` to test live hover previews.
- Run `node scripts/verify-tikz-garden.cjs /path/to/test-garden` to verify Easy TikZ output on a garden that includes a `tikz-integration` page.

See [VALIDATION.md](VALIDATION.md) for verification history and [AGENTS.md](AGENTS.md) for shared design guidelines.

## License and third-party notices

The plugin source code uses the [MIT License](LICENSE), copyright 2026 koltensaccount.

The bundled Easy TikZ renderer in `lib/` includes third-party software and font assets listed in [`lib/THIRD-PARTY.txt`](lib/THIRD-PARTY.txt):

- Easy TikZ 4.6.0 by Saiki77 uses MIT. See [`lib/EASY-TIKZ-LICENSE.txt`](lib/EASY-TIKZ-LICENSE.txt).
- `@resvg/resvg-wasm` 2.6.2 by Brooooooklyn and contributors uses MPL-2.0. See [`lib/RESVG-LICENSE.txt`](lib/RESVG-LICENSE.txt).
- Noto Sans Regular by The Noto Project Authors uses the SIL Open Font License 1.1. See [`lib/NOTO-LICENSE.txt`](lib/NOTO-LICENSE.txt).
- MathJax 3.2.2, `mhchemParser` under Apache-2.0, `linkedom` under ISC, and other bundled JavaScript packages are documented in [`lib/THIRD-PARTY-LICENSES.txt`](lib/THIRD-PARTY-LICENSES.txt) and [`lib/easy-tikz-renderer.cjs.LEGAL.txt`](lib/easy-tikz-renderer.cjs.LEGAL.txt).
