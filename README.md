# Home Assistant – Fully Kiosk Screensaver

Standalone screensaver page for Fully Kiosk Browser. It reads a Markdown card from a Home Assistant dashboard created through the UI, renders its Jinja template through Home Assistant's WebSocket API, and applies a configurable pixel shift.

## Status

Initial project overview committed. The complete **0.1.0** source package is currently provided separately; it has not yet been committed to this repository.

## Features

- No third-party Home Assistant integration.
- Standalone page; no Home Assistant iframe.
- Live template updates through Home Assistant's WebSocket `render_template` subscription.
- Configurable dashboard, view and Markdown-card selection.
- Configurable pixel shifting to reduce the risk of image retention.
- French and English installation and architecture documentation.
- Unit tests and GitHub Actions CI for Node.js 22 and 24.

## Compatibility and security notes

- Dashboard configuration is retrieved through the native `lovelace/config` WebSocket command. Although used by the Home Assistant frontend, it is not documented as a stable external-client API. Compatibility should be rechecked when upgrading Home Assistant.
- The long-lived access token is stored in the browser's local storage. Use a dedicated, non-administrator Home Assistant account and protect access to the device and browser profile.
- The standalone Markdown renderer intentionally supports a safe Markdown subset. It does not reproduce every Home Assistant frontend feature (for example, full MDI rendering or arbitrary HTML).

## Quick start

1. Extract the application source package.
2. Copy the application files to a directory served by Home Assistant, for example `/config/www/fully-screensaver/`.
3. Open `/local/fully-screensaver/index.html` in Fully Kiosk.
4. Configure the dashboard URL path, view path, Markdown card index, and dedicated user's long-lived access token.
5. Follow `docs/INSTALLATION_FR.md` or `docs/INSTALLATION_EN.md`.

## Development

Requires Node.js 22 or 24.

```bash
npm run check
npm test
```
