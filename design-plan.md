# GITO Event Discovery Demo

## Goal
Build a responsive event discovery and ticket purchase demo for GITO (“Get In Touch”), inspired by the public YesPlis event discovery and organizer journeys.

## Design
Use the attached ivory `#F8F0E5` and navy `#082052` palette, with the provided logo as the brand mark. Create an editorial, event-poster led homepage with Indonesian sample events. Use plain HTML, CSS, and JavaScript because the workspace has no existing application or framework.

## Scope
The local prototype includes search, category/city/date/price filters, sorting, saved events, event details, available ticket counts, attendee checkout, browser-only receipts, organizer event creation, a featured-event carousel, sign-in preview, and FAQs. The Node server validates event submissions and inventory, then persists demo events and orders locally. It stays on loopback. Real payments, ticket validation, authentication, email delivery, public event publishing, and organizer accounts require production services and are not represented as live capabilities.

## Files
- `index.html`: page structure and dialogs.
- `src/client/`: browser modules grouped by UI responsibility.
- `src/data/events.js`: shared seed events and categories.
- `src/server/`: local HTTP API and file-backed event/order store.
- `src/client/styles.css`: responsive visual system and event posters.
