# Security policy

## Supported versions

Security fixes are applied to the latest version on the default branch. Older snapshots may not receive fixes.

## Reporting a vulnerability

Do not publish access tokens, personal data, or exploitable details in a public issue. Contact the repository owner privately through GitHub's security advisory feature where available.

## Token handling

- The Home Assistant long-lived token is stored in browser `localStorage` for the page origin.
- The token is never placed in the URL or committed to the repository.
- The page loads no third-party JavaScript or CDN resources.
- Markdown is converted into DOM nodes without `innerHTML`; arbitrary raw HTML is not executed.
- Use a dedicated non-administrator Home Assistant user and HTTPS.
- The `/config/www` directory is publicly served by Home Assistant under `/local/`; never place secrets there.

Anyone who can execute JavaScript on the same Home Assistant origin may be able to access local storage. This project cannot protect a token from a compromised Home Assistant origin or a compromised browser device. Revoke the token if the tablet is lost or compromised.
