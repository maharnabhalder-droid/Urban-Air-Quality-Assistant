# Urban Air Quality Assistant

GenAI-powered Next.js (React 18 + Node.js) web app helping families and communities navigate severe winter smog with live AQI data, local hourly smog windows, grounded impact estimates, and tailored low-emission guidance.

## Architecture & Data Flow

```mermaid
flowchart LR
  UI["React UI (app/page.js + hooks)"] -->|"GET /api/cities"| CitiesAPI["/api/cities"]
  UI -->|"POST /api/advice"| AdviceAPI["/api/advice"]
  UI -->|"POST /api/followup"| FollowupAPI["/api/followup"]
  AdviceAPI -->|"1. Rate limit + 4KB + Zod"| Orchestrator["adviceOrchestrator.mjs"]
  Orchestrator -->|"2. Live AQI + 24h windows"| AirService["airService.mjs -> Open-Meteo"]
  Orchestrator -->|"3. Structured JSON + fallback"| Advisor["advisorService.mjs -> Gemini 2.5 Flash"]
  Advisor -->|"On outage"| Fallback["fallbackService.mjs (degraded: true)"]
```

1. **Request & Validation:** Routes parse JSON with a 4 KB cap (`readJsonBody`), enforce per-IP rate limits (`getClientIp` + `rateLimit.mjs`), and validate with Zod (`adviceSchemas.mjs`).
2. **AQI & Smog Windows:** `airService.mjs` verifies city/coordinates, checks the 10-minute unified coordinate cache, fetches Open-Meteo `timezone=auto` current + 24h forecasts, and computes `best_window`, `avoid_window`, and `stagnant_air`.
3. **Gemini Guidance & Fallback:** `advisorService.mjs` calls `gemini-2.5-flash` with `responseSchema` and `<user_context>` fencing (30-min cache). On any Gemini outage or missing key, `adviceOrchestrator.mjs` returns HTTP 200 with live AQI + `fallbackService.mjs` guidance (`degraded: true`).

## Folder Structure
- `app/components/` — Presentational React components (`BreathingGauge`, `CityAutocomplete`, `ProfileForm`, `ResultsSection`, `SuggestionCard`, `WhatIfSimulator`, `HabitStreakTracker`, `FollowUpChat`, `ShareActionCard`, `AtmosphereBackground`)
- `app/hooks/` — State & side-effect hooks (`useAdvice`, `useCityAutocomplete`, `useGeolocation`, `useSavedPlan`)
- `app/api/` — Thin Next.js route handlers (`/api/health`, `/api/cities`, `/api/advice`, `/api/followup`)
- `lib/config/` — Single source of truth for constants, AQI bands, thresholds, and HTTP codes
- `lib/errors/` — Typed `AppError` classes and `toHttpResponse` mapper
- `lib/schemas/` — Zod schemas
- `lib/services/` — Open-Meteo client, smog window calculator, Gemini advisor, fallback, impact factors, and orchestrators
- `lib/utils/` — TTL+LRU cache, structured logger, rate limiter, and request utilities
- `tests/` — Unit, API, integration, accessibility (`axe-core`), and React Testing Library suites

## Security & Accessibility Decisions
- **Security:** Per-request CSP nonce in `middleware.js` (no `unsafe-eval` in production), 4 KB payload cap, spoof-resistant IP extraction, Zod sanitization, and 2-decimal coordinate rounding. See [SECURITY.md](./SECURITY.md).
- **Accessibility & Contrast:** Skip link, WAI-ARIA combobox (`aria-activedescendant`), focus moved to results heading on load, `aria-expanded`-driven drawers, 44×44px minimum interactive targets, >=14px (`0.875rem`) minimum text, `prefers-reduced-motion` + `prefers-contrast` support, and non-color severity symbols (`● ◐ ▲ ◆ ⬢ ✖`).
- **Verified Contrast Ratios (on dark glass `#0f172a` @ 80%–88% opacity):** Primary text `#f8fafc` (~15.4:1), muted text/placeholders `#cbd5e1` (~10.5:1), focus ring `#fde047` (~13.2:1), and all AQI accent badges (`#2dd4bf`, `#facc15`, `#fb923c`, `#f87171`, `#c084fc`, `#fb7185`) exceed 4.5:1 on dark surfaces.

## Environment Variables
- `GEMINI_API_KEY` — Server-side Google Gemini API key (see `.env.example`). App falls back to offline smart advice if omitted.

## Prerequisites & Quick Start
- **Prerequisites:** Node.js `>= 20.0.0` and npm `>= 10.0.0`.
1. `npm install`
2. Copy `.env.example` to `.env` and optionally set `GEMINI_API_KEY`.
3. `npm run dev` and open `http://localhost:3000`.

## API Endpoints
- `GET /api/health` — Liveness probe (`120 req/min` per IP).
- `GET /api/cities?q=...` — Prefix-matched global `City, State` autocomplete (`30 req/min` per IP, 1h cache).
- `POST /api/advice` — Live AQI + hourly smog windows + AI/fallback guidance (`20 req/min` per IP, 4 KB body cap).
- `POST /api/followup` — Scoped 3-turn follow-up Q&A (`10 req/min` per IP, 4 KB body cap).

## Commands
- `npm install` — Install dependencies
- `npm run dev` — Run locally at `http://localhost:3000`
- `npm run lint` — ESLint (`next/core-web-vitals`, `jsx-a11y`, `import/order`, `no-console`)
- `npm run format` / `npm run format:check` — Prettier formatting
- `npm test` / `npm run test:coverage` — Run all tests (zero network calls)
- `npm run check` — Run lint + format check + tests + production build

## Known Limitations
- In-memory caches and rate limiters are per-instance on serverless deployments.
- Impact badges, CADR estimates, and simulator deltas are approximate planning estimates, not clinical measurements.
