---
name: openclaw-router
description: OpenClaw microservice router for web search, crawl, HTTP fetch, and browser automation. Use when the task mentions OpenClaw, `/health`, `/search`, `/fetch`, `/crawl`, `/automate`, Bearer auth, Serper, or Playwright.
license: proprietary
metadata:
  copyright: "© PrinPark. All rights reserved."
---

# OpenClaw Router

OpenClaw is a Node/Express microservice that supports the `dan_ai` bot with search, crawl, proxy fetch, and browser automation.

## Interface

- `GET /health`
- `POST /search`
- `POST /fetch`
- `POST /crawl`
- `POST /automate`

## Workflow

1. Start from `server.js`.
2. Check `middleware/auth.js` for the Bearer-token gate.
3. Inspect the route handler in `routes/*.js`.
4. Verify runtime behavior with `curl` or a focused test.

## Source Map

- `server.js` boots Express, mounts auth, and wires all routes.
- `routes/search.js` calls Serper and returns search results.
- `routes/fetch.js` proxies HTTP and parses PDFs.
- `routes/crawl.js` renders pages with Playwright, then falls back to axios.
- `routes/automate.js` drives browser steps and can return a screenshot.

## Environment

- `PORT` defaults to `4000`
- `API_SECRET` protects all routes except `/health`
- `SERPER_KEY` is required for `/search`

## Verification

- Confirm the request is authenticated.
- Confirm the endpoint returns the expected JSON shape.
- Confirm Playwright fallback and PDF parsing only when relevant.
