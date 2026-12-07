# Home Assistant – Fully Kiosk Screensaver

Standalone screensaver page for Fully Kiosk Browser. It reads a Markdown card from a Home Assistant dashboard created through the UI, renders its Jinja template through Home Assistant's WebSocket API, and applies a configurable pixel shift.

## Project source

The complete source tree for version **0.1.0** is available in the archive:

- [Download source archive (ZIP)](https://github.com/MadMatt34/ha-screensaver/raw/main/ha-fully-screensaver-0.1.0.zip)

Extract the archive to review the application, documentation (French and English), tests, and CI workflow.

## Important compatibility and security notes

- No third-party Home Assistant integration is required.
- The page is standalone; it does not embed Home Assistant in an iframe.
- Live template updates use Home Assistant's native WebSocket `render_template` subscription.
- Dashboard configuration is retrieved using the native `lovelace/config` WebSocket command. This command is used by the Home Assistant frontend but is not documented as a stable external-client API. Compatibility must be checked when upgrading Home Assistant.
- The long-lived access token is stored in the browser's local storage. Use a dedicated, non-administrator Home Assistant account and protect access to the device and browser profile.
- The standalone Markdown renderer intentionally supports a safe Markdown subset. It does not reproduce every Home Assistant frontend feature (for example, full MDI rendering or arbitrary HTML).

## Quick start

1. Download and extract the source archive.
2. Copy the application files to a directory served by Home Assistant, for example `/config/www/fully-screensaver/`.
3. Open `/local/fully-screensaver/index.html` in Fully Kiosk.
4. Configure the dashboard URL path, view path, Markdown card index, and dedicated user's long-lived access token.
5. Check the detailed installation guide in `docs/INSTALLATION_FR.md` or `docs/INSTALLATION_EN.md`.

## Development

Requires Node.js 22 or 24.

```bash
npm run check
npm test
```

See [CHANGELOG.md](https://github.com/MadMatt34/ha-screensaver/raw/main/ha-fully-screensaver-0.1.0.zip) for the version history in the source archive.
