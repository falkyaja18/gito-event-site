# GITO · Get In Touch

GITO event discovery storefront prototype, styled with the supplied navy and ivory theme.

## Run locally

Requires Node.js 20 or newer. No packages need to be installed.

```sh
npm start
```

Open the local URL printed in the terminal (normally `http://127.0.0.1:4173`). The server binds to the local machine only.

## Current scope

- Event listings and browser filters use the shared data in `events.mjs`.
- The demo checkout sends ticket selections to the local server. The server validates quantities and prices, then records a `demo_pending` order in `data/orders.json` without storing attendee name, email, or phone.
- Browser ticket receipts and saved events stay in that browser's local storage.
- Sign-in and organizer inquiries are preview forms; neither sends or stores submitted personal information.
- The event data is sample content. Demo order IDs are not valid tickets and no payment is charged.

This is a local prototype, not a production ticketing service. Real accounts, event publishing, QR validation, email delivery, payment processing, and privacy controls need production services and configuration.
