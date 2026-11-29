# Urban Air Quality Assistant

GenAI-powered Next.js (React 18 + Node.js) web app helping families and communities navigate severe winter smog with live AQI data, hourly smog windows, grounded impact estimates, and tailored low-emission guidance.

## Features
- **Living-atmosphere UI & Breathing Gauge**: Dynamic gradients, GPU-light particles, and a breathing US AQI ring with severity symbols.
- **Global City + State Autocomplete**: Prefix search formatted as `City, State` plus browser geolocation (rounded to 2 decimals).
- **Hourly Smog Windows**: Computes the cleanest 2-hour `best_window`, `avoid_window`, and `stagnant_air` inversion flag from Open-Meteo hourly forecasts.
- **Tailored Guidance + Grounded Impact Badges**: Structured `Daily Routines`, `Indoor Air Hacks`, and `Sustainable Alternatives` with Health / City emissions badges (`lib/impactFactors.mjs`) and expandable details.
- **Offline Smart Fallback**: If Gemini is unavailable, returns live AQI + deterministic band-specific advice (`degraded: true`).
- **What-If Exposure Simulator, Follow-Up Chat (3 turns), & Shareable Action Card**: Interactive local PM2.5 delta table, scoped follow-up Q&A, and WhatsApp-ready community pledge sharing.

## Architecture
- `app/page.js`, `app/layout.js`, `app/globals.css`, `app/components/`: Thin React UI composition and accessible modular components.
- `app/api/`: Next.js Node API routes (`/api/health`, `/api/cities`, `/api/advice`, `/api/followup`) with 4 KB body limits and per-IP rate limiting.
- `lib/`: `cache.mjs` (TTL + LRU), `constants.mjs` (AQI bands & themes), `air.mjs` (Open-Meteo + smog windows), `advisor.mjs` (Gemini `gemini-2.5-flash` + follow-up), `fallbackAdvice.mjs`, `impactFactors.mjs`, `rateLimit.mjs`, `requestUtils.mjs`, `schemas.mjs`.
- `middleware.js`: Per-request nonce-based CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy`.

## Environment Variables
- `GEMINI_API_KEY` (required for AI-tailored guidance; falls back to offline smart advice if missing or unavailable). Copy `.env.example` to `.env` for local runs.

## Setup, Run & Tests
1. `npm install`
2. `npm run dev` (open `http://localhost:3000`)
3. `npm run lint` (ESLint)
4. `npm test` (Node test runner + React Testing Library, zero network calls)
5. `npm run build` (production Next.js build)

## Live Demo & Preview
- **Live deployment:** Deploy directly to Vercel (`npx vercel --prod` with `GEMINI_API_KEY` set).
- **UI Preview:** Living-atmosphere gradient background + breathing US AQI ring gauge + expandable grounded impact cards + interactive CADR/PM2.5 simulator + printable SVG community poster.

## Known Limitations
- In-memory caches (`lib/cache.mjs`) and rate limiters (`lib/rateLimit.mjs`) are per-instance; multi-region serverless deployments do not share state across instances.
- Impact badges and simulator numbers are approximate planning estimates, not clinical or sensor-calibrated measurements.
