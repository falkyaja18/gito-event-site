# Dynamic GITO Events Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Turn GITO’s fixed event showcase into a readable local e-ticket prototype with organizer event creation, saved inventory, demo orders, and a browsable featured-event carousel.

**Architecture:** Keep the existing browser and Node.js stack. Split shared event data, client UI responsibilities, and server persistence into small modules; serve them from the existing local Node server. The server remains loopback-only and demo orders do not charge or store attendee contact details.

**Tech Stack:** Native browser ES modules, Node.js built-ins, JSON file persistence; no new dependencies.

**Spec:** `design-plan.md`

## Global Constraints

- Preserve the current Indonesian buyer journey, palette, logo, search, filters, saved events, and responsive layout.
- Keep the server bound to `127.0.0.1`; demo orders are not valid tickets and no payment is processed.
- Do not store buyer names, email addresses, or phone numbers on the server.

## Review Focus

- Invalid event submissions must return a useful error without changing stored events.
- Concurrent or over-capacity orders must not oversell available ticket counts.
- Existing seed events and local saved tickets must remain available after the refactor.
- New event creation and a successful demo order must refresh the visible list and remaining stock.
- Browser-only persistence fallback must remain clear when the local API is unavailable.

## Tasks

### Task 1: Organize shared data and browser modules

**Files:** Move event data to `src/data/events.js`; create `src/client/{app,ui,catalog,checkout,organizer,featured}.js`; move styles to `src/client/styles.css`; update `index.html` and `package.json`; retire the old root JS files.

- [x] Keep data, catalog rendering, checkout, organizer form, featured carousel, and event wiring in their named modules.
- [x] Keep existing event-search, category/city/date filters, favorites, dialogs, and responsive theme intact.

### Task 2: Add persistent event inventory and order flow

**Files:** Create `src/server/store.js`; replace `server.mjs` with `src/server/index.js`; update `.gitignore` and API callers.

- [x] Load seed events when no local store exists and persist new events/orders to ignored `data/store.json`.
- [x] Validate event submissions and ticket quantities on the server; recalculate prices and update remaining inventory atomically.
- [x] Refresh client event data after publishing or ordering; keep personal checkout fields in browser storage only.

### Task 3: Make featured events interactive and update run docs

**Files:** `index.html`, `src/client/featured.js`, `src/client/styles.css`, `README.md`, `design-plan.md`.

- [x] Add manual, keyboard-accessible featured-event controls that open the selected event and rotate automatically when motion is allowed.
- [x] Document the module layout, local run command, organizer flow, and demo payment limits.
