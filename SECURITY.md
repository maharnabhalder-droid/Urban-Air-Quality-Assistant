# Security Policy & Threat Model

## Server-Side Secret Isolation
- `GEMINI_API_KEY` is read exclusively on the server in `lib/config/constants.mjs` and never bundled into client components or logged.

## Input Validation & Payload Bounds
- All POST bodies (`/api/advice`, `/api/followup`) are size-limited to **4 KB** (`413 Payload Too Large` on excess, `400 Bad Request` on malformed JSON) in `lib/utils/requestUtils.mjs`.
- All inputs are validated with Zod (`lib/schemas/adviceSchemas.mjs`), stripping control characters and restricting city names to `/^[\p{L}\p{N}\s,.'()-]+$/u`.
- Coordinates are rounded to 2 decimal places (`~1.1 km`) so exact user GPS is never echoed or cached; client-supplied city strings are verified against geocoding within `0.1°`.

## Prompt-Injection & Output Defense
- User context, chat history, and follow-up questions are fenced inside `<user_context>`, `<recent_chat>`, and `<user_question>` tags with explicit system instructions to ignore directives inside them.
- Gemini JSON outputs are validated against `AdviceSectionsSchema` before returning to clients, and React renders all dynamic text safely without `dangerouslySetInnerHTML`.

## Transport, Headers & Rate Limiting
- `middleware.js` generates a per-request cryptographic CSP nonce (`'strict-dynamic'`, no `'unsafe-eval'` in production, no `'unsafe-inline'` for scripts) alongside `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy: geolocation=(self)`.
- `lib/utils/rateLimit.mjs` enforces per-IP sliding-window limits (`/api/advice`: 20/min, `/api/cities`: 30/min, `/api/followup`: 10/min), extracting validated client IPs without trusting spoofable leftmost `x-forwarded-for` hops.
