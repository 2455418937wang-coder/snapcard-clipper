# Privacy Policy — SnapCard Clipper

Last updated: 2027-01-01

## Zero Data Collection

**SnapCard Clipper** operates **100% locally** inside your browser. It has **no backend server**, **no analytics**, **no telemetry**, **no tracking scripts**, and **no third-party advertising**.

- **Webpage Content**: Page content and text selections are read only when you explicitly click the extension icon, trigger a keyboard shortcut, or choose a SnapCard context menu action. Processing happens entirely in local memory on your device.
- **Local Storage**: Your preferences, recent clip history (up to 20 items, clearable at any time), and optional Pro License Key are stored solely in your browser's `chrome.storage.local` (and temporary pending selection in `chrome.storage.session`). None of this data is transmitted anywhere.
- **License Verification**: Pro License Keys are verified offline inside your browser using ECDSA P-256 (`crypto.subtle.verify`). No network request is made during activation or verification.
- **External Links**: Clicking the optional upgrade links opens the official storefront pages on Afdian (`ifdian.net`) or Xianyu (`goofish.com`) in a new tab. No page content or personal data is appended to those URLs.
- **Permissions Used**:
  - `activeTab`: Read the current active tab only after explicit user interaction.
  - `scripting`: Inject the lightweight DOM extraction script on demand.
  - `storage`: Save local preferences, history, and license key on your device.
  - `contextMenus`: Add right-click shortcuts to clip text or pages.
  - `clipboardWrite`: Copy generated Markdown or PNG images to your clipboard when requested.

## Contact

Questions or privacy inquiries can be submitted via GitHub Issues:
https://github.com/2455418937wang-coder/snapcard-clipper/issues
