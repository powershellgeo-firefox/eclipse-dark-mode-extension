#!/usr/bin/env bash
#
# Eclipse Dark Mode — package the extension for AMO submission.
#
# Builds a ZIP with the extension's runtime files (manifest at the archive root).
# The JavaScript IS the source (no build step), so the same archive works as
# both the submission package and the source.
#
# Usage: ./pack.sh [output.zip]
#
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
#
# Derived from "Dark Background and Light Text" by Mikhail Khvoinitsky
# (https://github.com/m-khvoinitsky/dark-background-light-text-extension),
# licensed under the MPL-2.0. This derivative remains under the MPL-2.0.
set -euo pipefail

cd "$(dirname "$0")"
VERSION=$(node -e "console.log(require('./manifest.json').version)")
OUT="${1:-eclipse-dark-mode-v${VERSION}.zip}"

# Runtime files only (excludes the icon generator, upstream source, tooling).
FILES=(
  manifest.json
  LICENSE
  ATTRIBUTION.md
  PRIVACY.md
  README.md
  icons/icon16.png icons/icon24.png icons/icon32.png icons/icon48.png
  icons/icon64.png icons/icon96.png icons/icon128.png icons/icon.svg
  background/background.js
  content/lib-constants.js content/lib-colors.js content/lib-overlay.js
  content/lib-storage.js content/mode-eclipse.js content/mode-plain.js
  content/mode-inverse.js content/content.js
  popup/popup.html popup/popup.css popup/popup.js
  settings/settings.html settings/settings.css settings/settings.js
)

rm -f "$OUT"
zip -q -r "$OUT" "${FILES[@]}"
echo "Packaged $(pwd)/$OUT"
unzip -l "$OUT" | tail -n +4 | head -n -2 | awk '{print $4}' | sort
