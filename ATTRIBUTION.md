# Attribution & Provenance

## Origin

**Eclipse Dark Mode** is a derivative work of:

> **Dark Background and Light Text**
> by **Mikhail Khvoinitsky**
> <https://github.com/m-khvoinitsky/dark-background-light-text-extension>

The upstream project is licensed under the
[Mozilla Public License, v. 2.0](./LICENSE).

## License posture (MPL-2.0)

MPL-2.0 is a **file-level copyleft** license. In keeping with its obligations:

- **Original MPL files stay MPL.** The upstream source retained in this
  repository (`src/`, `ui/`, `test/`, and the original build tooling) remains
  under the MPL-2.0, with its source available in this public repository and in
  its git history. These files have not been relicensed or made proprietary.
- **New files are MPL-2.0 too.** Every new file added by this derivative
  (`manifest.json`, everything under `background/`, `content/`, `popup/`,
  `settings/`, and `icons/`) is licensed under the MPL-2.0 and carries the
  Exhibit A notice:
  > *This Source Code Form is subject to the terms of the Mozilla Public
  > License, v. 2.0. If a copy of the MPL was not distributed with this file,
  > You can obtain one at http://mozilla.org/MPL/2.0/.*
- **Notices preserved.** Copyright notices, the license text (`LICENSE`), and
  this attribution are retained.
- **Source available.** Because this repository is public, recipients can always
  obtain the source of the MPL-covered files.

## What changed

This derivative:

- Renames the add-on to **Eclipse Dark Mode** with original iconography/branding.
- Re-implements the extension as a clean, **Manifest V3** WebExtension with **no
  build step** (the JavaScript is the source).
- Renames and revises the operating modes:
  - *Stylesheet processor* → **Eclipse** (one-pass proportional-lightness rewrite),
  - *Simple CSS* → **Plain** (direct overlay),
  - *Invert* → **Inverse** (inverse-palette filter transform),
  - *Disabled* → **Disable** (now the **initial default** mode).
- Introduces the **Total** and **Penumbra** palettes plus **Custom** colors.
- Adds a new toolbar popup (per-site radio control), a new settings page
  (default mode, palette/custom colors, per-site list with delete, CSV
  import/export, and a reset-confirmation flow).
- Reduces the permission surface (drops `webRequest`, `webRequestBlocking`, and
  `browserSettings`).

The Eclipse proportional-lightness algorithm and the overall approach to
rewriting page colors draw on the ideas in the upstream stylesheet color
processor.
