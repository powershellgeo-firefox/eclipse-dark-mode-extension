# Eclipse Dark Mode

A Manifest V3 Firefox extension that gives every page a calm, depth-preserving
dark theme. **Eclipse** scans the page's own CSS and rewrites each color **in
proportion to its original lightness**, so the lighter a color was, the darker it
bec — preserving the page's sense of elevation instead of flattening it to one
flat black. Plus **Plain**, **Inverse**, per-site memory, two palettes plus
custom colors, CSV import/export, and a reset flow.

> **Disable is the default mode.** Out of the box the extension does nothing;
> choose a mode per site from the toolbar popup or set a global default in
> Settings.

This extension is a derivative of [**Dark Background and Light Text**][upstream]
by **Mikhail Khvoinitsky**, licensed under the [MPL-2.0](./LICENSE). See
[ATTRIBUTION.md](./ATTRIBUTION.md). All original and new source files remain
under the MPL-2.0.

[upstream]: https://github.com/m-khvoinitsky/dark-background-light-text-extension

---

## Operating modes

| Mode | What it does |
|------|--------------|
| **Disable** *(default)* | Takes no action and makes no changes. |
| **Eclipse** | One-pass stylesheet scan + rewrite. Each color is mapped in proportion to its original lightness (`L → 100 − L`): white → black, light backgrounds → dark (depth preserved), dark text → light. Already-dark backgrounds are left alone so already-dark sites aren't broken. A pre-paint guard applies the dark palette instantly to prevent flashes, and a `MutationObserver` re-processes dynamically added styles (SPAs). |
| **Plain** | A direct overlay of your dark color settings — no scan. |
| **Inverse** | A direct transform using the *inverse* of the Plain colors (full-page `invert(1) hue-rotate(180deg)` with media re-inverted). |

### Proportional lightness mapping (Eclipse)

Depth in a UI comes from *contrast between layers*. Eclipse preserves each
layer's **relative** lightness:

| Original | Role | Result |
|----------|------|--------|
| `#FFFFFF` | page background | `#000000` |
| `#F5F5F5` | elevated card | `#0A0A0A` (still raised) |
| `#222222` | body text | `#DDDDDD` |

Eclipse is engineered to add **no more than ~0.2 s** to average page load: the
synchronous rewrite is bounded by a ~160 ms time budget, and anything not
finished is completed on a deferred continuation.

## Color settings

Colors are used directly by Eclipse (defaults for unstyled elements) and Plain;
Inverse uses their inverses.

| Property | Total *(default)* | Penumbra |
|----------|-------------------|----------|
| Background | `#000000` | `#15151C` |
| Text | `#D4D4D4` | `#E8E8E8` |
| Default link | `#6699FF` | `#7EB8DA` |
| Visited link | `#CC99FF` | `#A39BBF` |
| Active link | `#FF6655` | `#E27D60` |
| Selection | `#264F78` | `#2D3A5C` |

**Custom** lets you enter any hex code per field.

## Toolbar popup (per-site control)

Click the toolbar icon to open a popup for the current site with radio buttons:

- **Default** *(uses the global default)*
- **Disable**
- **Eclipse**
- **Plain**
- **Inverse**

Selecting a non-default mode saves it for that site and applies it on every
future visit. A **gear icon** opens the main settings page.

## Settings page

- **Default Mode** — Eclipse, Plain, Inverse, or Disable.
- **Color Settings** — Total, Penumbra, or Custom (per-field hex).
- **Per-Site Configurations** — list of `site — mode` with **Delete**, plus
  **Import / Export CSV**.
- **Reset All Settings** — confirmation dialog with **Yes**, **No**, and
  **I'm not sure**.

## Install / try it locally

1. Clone this repo.
2. In Firefox, open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select `manifest.json`.

Settings persist in `browser.storage.local` under the key `eclipseSettings`.

## Project structure

The active, ready-to-submit extension (Manifest V3, no build step — the JS is
the source):

```
manifest.json              MV3 manifest (Firefox/AMO)
icons/                     Original "eclipse" icon (SVG + PNGs) + generator
background/background.js   Event page — seeds defaults, opens settings
content/
  lib-constants.js         modes, presets, palettes, schema
  lib-colors.js            CSS color parsing + proportional mapping
  lib-overlay.js           CSS overlay builders
  lib-storage.js           settings read/write + per-site resolution
  mode-eclipse.js          Eclipse processor (scan/rewrite/observe)
  mode-plain.js            Plain overlay
  mode-inverse.js          Inverse filter
  content.js               per-frame orchestrator
popup/                     toolbar popup (HTML/CSS/JS)
settings/                  settings page (HTML/CSS/JS)
LICENSE                    MPL-2.0
ATTRIBUTION.md             authorship / provenance
PRIVACY.md                 privacy notice
```

The `src/`, `ui/`, `test/`, and build-tooling files are the **original upstream
MPL-2.0 source**, retained for provenance. They are not referenced by the MV3
manifest and are not part of the shipped package.

## Permissions (minimal, review-friendly)

| Permission | Why |
|------------|-----|
| `storage` | Save your settings and per-site choices. |
| `activeTab` | Read the current tab's URL when you open the popup. |
| `<all_urls>` (host) | Apply dark mode to every page; let Eclipse read cross-origin stylesheets to rewrite them. |

The extension uses **no** `webRequest`, `webRequestBlocking`, or
`browserSettings` permissions, sends **no** data anywhere, and includes **no**
remote/evaluated code. See [PRIVACY.md](./PRIVACY.md).

## Submitting to Mozilla Add-ons (AMO)

1. Zip the extension files (manifest at the archive root):
   ```sh
   zip -r eclipse-dark-mode.zip manifest.json icons background content popup settings LICENSE ATTRIBUTION.md PRIVACY.md
   ```
2. Upload at <https://addons.mozilla.org/developers/> → **Submit a New Add-on**.
3. The source is the JS itself (no compiled/bundled output), so the same archive
   serves as both the submission package and the source.

## License

[Mozilla Public License 2.0](./LICENSE). Original copyright belongs to the
contributors of "Dark Background and Light Text"; changes in this derivative are
attributed in [ATTRIBUTION.md](./ATTRIBUTION.md).
