# Scope

This is the Digital Garden Appearance & Reading site plugin, not an Obsidian plugin.
Preserve existing reading/accent controls. Do not edit Digital Garden core or users'
notes to implement rendering features.

# Easy TikZ

Render during the build through the public setupEleventy/setupMarkdown hooks.
Keep the prebuilt lib/ runtime self-contained: gardens must not run npm installs,
launch browsers/TeX, send diagrams to external services or load an editor runtime.
Preserve callouts, normal math, unrelated fences and original Markdown. PNG URLs
are content-addressed and must invalidate on source/settings/renderer changes.
Keep resource limits and readable light/dark variants. Preserve all third-party
licenses and the pinned renderer source when rebuilding lib/.

Run focused graph tests, browser tests, and `npm run check`. Verify the actual garden
build before releasing runtime changes. Document untested UI/hosting cases honestly.

`compat/` contains separate Easy TikZ upstream source patches, not automatically
installed parts of this site plugin. Never silently monkey-patch another plugin.

# Shared visual contract: Obsidian and Digital Garden

## Priority and direction

- **Obsidian is the primary authoring experience and visual reference.** Optimize fast note taking, readability, typography, accessibility, and reliable definition/block references there first.
- **Visual changes in either direction require checking both surfaces.** When Folio or an Obsidian callout/plugin changes, update the garden counterpart. When the garden improves visually, assess and bring the same improvement back to Obsidian where it improves authoring.
- Match the two as closely as practical: light/dark palettes, typography, heading hierarchy, spacing, ordinary and mathematical callouts, video disclosures, tables, scientific images, and print/PDF sources.
- **Never degrade Obsidian merely to achieve parity.** If browser/Obsidian capabilities differ, preserve the better Obsidian presentation and adapt the garden. Record deliberate differences and their reasons; do not claim pixel identity when it was not verified.
- Parity is a design requirement, not permission to rewrite notes, rename block IDs, publish drafts, expose a vault, or alter unrelated functionality. Preserve the author's wording, sources, links, and reference IDs.
- Authoring must stay fast. A video is one line: `> [!video] [Title](YouTube URL)`. Definitions and references use native callout/block syntax. Put implementation complexity in code, never extra HTML the author must type.

## Owners and source of truth

| Surface | Repository | Owned files |
| --- | --- | --- |
| Obsidian appearance | [Folio](https://github.com/koltensaccount/Folio) | `src/*.css`, generated `theme.css` |
| Obsidian callout behavior | [callout-links](https://github.com/koltensaccount/callout-links) | `src/video.js`, `src/study-labels.js`, `src/plugin.js`, generated `main.js` |
| Garden behavior | [garden-plugin-theme-toggle](https://github.com/koltensaccount/garden-plugin-theme-toggle) | plugin source, manifest, runtime assets and styles |
| Garden integration | Digital Garden site repository | `src/site/styles/custom-style.scss`, generated `_folio-callouts.scss`, installed Appearance plugin |

Never edit a bundled/minified plugin copy as the only implementation. Keep standalone plugin fallback styles low-specificity (`:where(...)`) so companion garden stylesheets can override them cleanly.
