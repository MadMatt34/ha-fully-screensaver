# Home Assistant – Fully Screensaver

A standalone web page for displaying a Home Assistant Markdown card in **Fully Kiosk Browser**, without an iframe or a third-party Home Assistant integration.

The Lovelace dashboard remains the source of the content. Home Assistant evaluates Jinja templates; the page receives the rendered result over WebSocket and updates it without reloading the screen. An independent Pixel Shift gently moves the display to avoid keeping the same pixels static.

- [Installation (French)](docs/INSTALLATION_FR.md)
- [Architecture and compatibility (French)](docs/ARCHITECTURE_FR.md)
- [Security](SECURITY.md)
- [Architecture and compatibility (English)](docs/ARCHITECTURE_EN.md)
- [English installation guide](docs/INSTALLATION_EN.md)

## Features

- Reads a storage/UI-mode dashboard through the native `lovelace/config` WebSocket command.
- Selects a view and a Markdown card, including cards inside common Lovelace containers.
- Renders Jinja templates through the Core `render_template` WebSocket command.
- Live updates when entities referenced by the template change.
- Detects dashboard configuration edits by periodically fetching the configuration (5-minute default).
- Configurable Pixel Shift: 10–3,600-second interval and 1–10-pixel distance.
- Automatic WebSocket reconnection with exponential backoff.
- Stores the token in browser local storage; no secret is written to files or URLs.
- No JavaScript or service is loaded from a CDN; no iframe is used.

## Important limitations

This first version uses a small, safe standalone Markdown renderer rather than Home Assistant's complete frontend Markdown component. It supports headings, paragraphs, line breaks, simple lists, GFM tables, blockquotes, fenced code blocks, emphasis, links, images, horizontal rules, and safe fallback rendering for `ha-icon` and `ha-alert`.

The following are not reproduced exactly: MDI icons (shown as a generic symbol with the icon name in a tooltip), custom Home Assistant elements, Mermaid, QR codes, arbitrary raw HTML, nested lists, and some Markdown extensions. Arbitrary HTML is deliberately rendered as text to prevent active content injection. **Verify the output using your actual card content before treating this initial version as complete.**

Reading UI dashboard configuration uses `lovelace/config`, a native Core WebSocket command also used by the official frontend, but it is not documented as a stable public contract for external clients. See [Architecture and compatibility](docs/ARCHITECTURE_FR.md).

## Quick start

1. Copy the repository contents into `/config/www/fully-screensaver/`.
2. Open `https://HOME-ASSISTANT-ADDRESS/local/fully-screensaver/index.html` in Fully Kiosk.
3. Create a dedicated non-administrator Home Assistant user that can view the dashboard and the entities required by its templates.
4. Create a long-lived access token for that user.
5. In the page settings, enter the dashboard `url_path`, view path, Markdown card index, and token.
6. Set this URL as Fully Kiosk's **Screensaver Wallpaper URL**.

See the [English installation guide](docs/INSTALLATION_EN.md).

## Development

Requirements: Node.js 22 or 24.

```bash
npm test
npm run check
```

No npm dependencies are required.
