# Architecture and compatibility

## Data flow

1. The page opens `/api/websocket` on the Home Assistant origin that served it.
2. It authenticates using the dedicated user's long-lived access token.
3. It requests `auth/current_user` so Jinja receives the same user name as the official Markdown card.
4. It reads the dashboard configuration using `lovelace/config`, then selects the requested view and Markdown card.
5. It sends the card's `content` field to `render_template`, with `config`, `user`, `entity_ids`, and `strict: true`.
6. Home Assistant returns the initial rendering and subsequent changes tracked from the template dependencies.
7. The page converts the rendered Markdown into DOM nodes using an explicit allow-list, without `innerHTML`.
8. The Lovelace configuration is fetched again every five minutes to detect card/content edits. This does not reload the document or stop Pixel Shift.

## API and compatibility status

- `/api/websocket`: Home Assistant's native WebSocket endpoint.
- `auth/current_user`: native Core WebSocket command.
- `render_template`: native Core WebSocket command used by the official Markdown card to render content and track its dependencies.
- `lovelace/config`: native WebSocket command provided by the Core Lovelace integration. It returns a dashboard configuration in UI/storage mode and is also used by the official frontend.

**Caveat:** `lovelace/config` is an internal frontend/Core command and has no documented public stability contract for external clients. It may change in a Home Assistant update. This project does not use `.storage` files, SQL access, or a third-party integration, but it does depend on this native, undocumented command.

The implementation was checked against Home Assistant Core `2026.12.0` source:

- [`homeassistant/components/lovelace/websocket.py` – 2026.12.0](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/lovelace/websocket.py)
- [`homeassistant/components/websocket_api/commands.py` – 2026.12.0](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/websocket_api/commands.py)
- [Official frontend `hui-markdown-card.ts`](https://github.com/home-assistant/frontend/blob/dev/src/panels/lovelace/cards/hui-markdown-card.ts)

## Dynamic templates

The browser does not attempt to interpret Jinja. It sends the card content to Home Assistant using `render_template`. The subscription then receives updated results when entities tracked by the template change, and when supported time-based dependencies change.

The card's `entity_id` field is passed as `entity_ids`, as the Home Assistant frontend does. Jinja variables `config` and `user` are supplied in the same way as the frontend Markdown card.

The page does not poll entity states. Only Lovelace configuration is periodically fetched (every five minutes) to detect card edits. When a change is detected, the previous template subscription is replaced.

## Standalone Markdown rendering

The project does not load JavaScript libraries from a CDN. It builds DOM elements explicitly and does not use `innerHTML` for dashboard content.

Supported syntax:

- Markdown headings (`#` through `######`).
- Paragraphs and line breaks (`breaks: true`, matching the HA card setting).
- Bold, italic, strikethrough, and inline code.
- HTTP(S) links and images; `mailto:` links.
- Simple ordered and unordered lists.
- Blockquotes, horizontal rules, and fenced code blocks.
- GFM tables with column alignment.
- Restricted handling of `ha-icon`, `ha-alert`, and `br` tags.

Limitations: nested lists, reference links, task checkboxes, arbitrary HTML, custom HA elements, `ha-qr-code`, Mermaid diagrams, and full MDI icons are not reproduced. `ha-icon` is shown as a generic symbol; its `icon` attribute is kept in a tooltip. HTML that is not explicitly allowed is rendered as text.

This renderer is not a universal replacement for the HA frontend component. A card that relies heavily on HTML or custom HA elements requires extending the parser with strictly allow-listed elements and tests.

## Token security

The token is stored in the page origin's `localStorage`. It is never included in the URL, configuration fields, repository, or logs. No third-party script or CDN is loaded.

Local storage can still be read by any script executed on the same origin. Use a dedicated non-administrator account, minimize its permissions, use HTTPS, and revoke the token if the tablet is lost or compromised. Home Assistant serves `/config/www` under `/local/`; never put secrets in that directory.
