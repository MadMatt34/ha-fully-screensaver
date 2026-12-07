# Installation – Home Assistant and Fully Kiosk

## 1. Copy the files to Home Assistant

Create:

```text
/config/www/fully-screensaver/
```

Copy the following files while keeping their directory structure:

```text
index.html
app.js
styles.css
src/
  config.js
  markdown.js
```

Home Assistant serves the `www` directory under `/local/`. The page URL is:

```text
https://HOME-ASSISTANT-ADDRESS/local/fully-screensaver/index.html
```

Use the same hostname and scheme (HTTP or HTTPS) as the Home Assistant UI opened in Fully Kiosk. The page opens its WebSocket connection on the same host at `/api/websocket`.

> **Important for Internet access: use HTTPS.** The token is sent to Home Assistant during WebSocket authentication. Do not expose the page and its token over an unencrypted HTTP connection.

## 2. Create a dedicated Home Assistant user

1. Open **Settings → People** (the wording may vary by version).
2. Create a dedicated local user, for example `screensaver`.
3. Do not grant administrator privileges.
4. Make sure this user can open the selected dashboard and read the entities used by the Markdown templates.
5. Sign in once as this user, then create a **long-lived access token** from the user profile.
6. Copy the token; it will not be fully displayed again.

Long-lived tokens belong to the user who created them. Treat them like passwords; they can be revoked from the profile.

## 3. Configure the page

Open `/local/fully-screensaver/index.html` in Fully Kiosk. The settings dialog opens on first launch.

Enter:

| Field | Value | Example |
|---|---|---|
| Dashboard URL (`url_path`) | Dashboard segment after the host | `dashboard-screensaver` |
| View path | View segment | `home` |
| Markdown card index | Zero-based index among Markdown cards in the view | `0` |
| Long-lived token | Token created for the dedicated user | (secret) |
| Pixel Shift interval | Delay between movements | `60` seconds |
| Shift distance | Maximum movement on each axis | `3` pixels |

A typical Home Assistant dashboard URL looks like:

```text
https://HOME-ASSISTANT-ADDRESS/dashboard-screensaver/home
```

In this example, `dashboard-screensaver` is the dashboard `url_path` and `home` is the view path. Do not include leading or trailing slashes in the fields.

The card index is counted among Markdown cards found in the selected view, including supported Lovelace containers. The first Markdown card has index `0`. If there are multiple cards, change the index and verify the displayed content.

Save the configuration. The settings and token are stored in the browser's local storage for this origin.

## 4. Configure Fully Kiosk

In Fully Kiosk Browser:

1. Open **Screensaver Settings**.
2. Set **Screensaver Wallpaper URL** to:

   ```text
   https://HOME-ASSISTANT-ADDRESS/local/fully-screensaver/index.html
   ```

3. Leave the playlist empty for this use case.
4. Set the Screensaver timer and brightness as required.
5. Test the Screensaver.

This is a standalone HTML document. It does not use an iframe and does not require `?hide_header` or Kiosk Mode.

## 5. Updating the files

Replace `index.html`, `app.js`, `styles.css`, and the `src/` directory with the versions from the repository. Browser settings and the token are retained unless the storage keys are intentionally changed.

## Troubleshooting

### “No Markdown card ... was found”

Check the dashboard `url_path`, view path, and that the view contains a card with `type: markdown` and a string `content` field.

### The wrong card is displayed

Change the index. Counting starts at zero and includes Markdown cards found in supported containers.

### The token is rejected

Check that it is complete, has not been revoked, and belongs to the dedicated user. Make sure the user has access to the dashboard.

### The page connects but templates fail

Check entity read permissions and Jinja errors in Home Assistant. Templates are evaluated by Home Assistant, not in the browser.

### The page cannot connect behind NAT or a proxy

The page uses the current host and opens `/api/websocket` using `ws://` for an HTTP page and `wss://` for an HTTPS page. Check that the NAT or proxy supports WebSockets and that HTTPS is correctly configured.

### The output differs from the Home Assistant Markdown card

See [Architecture and compatibility](ARCHITECTURE_FR.md). The standalone Markdown renderer does not reproduce every feature of the Home Assistant frontend component. Arbitrary HTML and custom elements are not interpreted.
