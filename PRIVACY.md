# Privacy Notice

**Eclipse Dark Mode** does **not** collect, transmit, or sell any personal data
or browsing data. There is no analytics, telemetry, advertising, or tracking of
any kind.

## What stays on your device

- Your default mode, color palette / custom colors, and per-site choices are
  stored locally using the browser's extension storage
  (`browser.storage.local`). They never leave your device.

## What the extension does on pages

- To apply dark mode, the extension reads and rewrites the CSS of the pages you
  visit, **on your device**, inside the page.
- In **Eclipse** mode, the extension may fetch a page's own cross-origin
  stylesheet so its colors can be rewritten locally. This fetch is solely to
  process the page you are viewing; the content is not stored or transmitted
  anywhere by the extension.

## No remote code

The extension contains no remotely-hosted code and does not load or `eval` any
remote scripts. All code is bundled with the add-on.

## Permissions

- `storage` — to save your settings locally.
- `activeTab` — to read the current tab's address when you open the popup.
- `<all_urls>` (host permission) — to apply dark mode and read page stylesheets
  on the pages you visit.

If Mozilla's policies change in a way that affects this notice, it will be
updated accordingly.
