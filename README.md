# GITO · Get In Touch

GITO (Get In Touch) event discovery and e-ticket prototype, styled with the supplied navy and ivory theme.

## Run locally

Requires Node.js 20 or newer. No packages need to be installed.

```sh
npm start
```

Open the local URL printed in the terminal (normally `http://127.0.0.1:4173`). The server binds to the local machine only.

## Current scope

- `src/client/` contains the browser entry point, catalog, checkout, organizer form, featured-event carousel, and shared UI helpers.
- `src/data/events.js` holds the sample events used when the local API is unavailable.
- The local API in `src/server/` lets an organizer add a demo event and lets a buyer place a demo order. It validates prices and stock, then persists events and orders in the ignored `data/store.json` file.
- Buyer contact fields and saved demo receipts stay in that browser's local storage; they are not sent to the server.
- Demo orders reduce local sample stock, but do not charge money. Demo IDs are not valid tickets.
- Sign-in remains a preview form; real accounts, email delivery, QR validation, online payment, and production security still need services and configuration.

This local prototype binds only to `127.0.0.1`; do not expose the demo server to the public internet.
