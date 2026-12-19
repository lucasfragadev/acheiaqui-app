# AcheiAqui

A production web app for local commerce: a city business directory with reviews, favorites, advertising and a digital menu with online ordering. Live at [acheiaqui.app.br](https://acheiaqui.app.br) (UI in Brazilian Portuguese).

Built and operated end to end by one developer: product, frontend, database design, security hardening and deploy.

## Highlights

- **Public catalog** with search, category filters, "open now", favorites and proximity sorting.
- **Digital menu and ordering** with delivery or pickup, cash / card on delivery / Pix (QR code and copy-and-paste), receipt upload and order tracking through a tokenized link.
- **Merchant dashboard**: daily and period sales summary, real-time incoming orders with sound alerts, menu and option management, review replies.
- **Admin panel** for businesses, owners, banners, ad modals and metrics.
- **Multi-city**: businesses, banners and modals are scoped by city.
- **Installable PWA** with dynamic meta tags for shared business and menu links.

## Engineering notes

**Security lives in the database, not only in the client.** 80 SQL migrations define the schema and the rules around it:
- Row Level Security on the main tables, with separate policies for users, owners and admins.
- Triggers that restrict which columns each role can update (for example, owners cannot change fields they should not touch).
- Rate limits implemented as triggers for orders and reviews, plus security event auditing.
- Data constraints for sizes, formats, money values and status values.
- Order tracking and receipt upload go through RPCs that require a token and an ownership link.
- Client-side validation with Zod, and a strict CSP and security headers in `public/_headers`.

**Read-heavy traffic is absorbed at the edge.** A load test with 100 concurrent users showed that every visitor triggered the same Supabase queries (business list, banners, menu) and exhausted the free-tier instance. `functions/api/publico/[[rota]].js` serves a closed allowlist of public reads through the Cloudflare cache, with stale-while-revalidate: an expired copy is served immediately while a single background refresh runs, and if Supabase fails the stale copy keeps being served. The client falls back to querying Supabase directly if the route fails.

**Real-time where it matters.** Merchants get new orders through Supabase Realtime, and customers see order status updates on the tracking page.

## Stack

| Area | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router |
| Data and state | TanStack React Query, Zod |
| Backend | Supabase: Auth (email/password and Google), Postgres, Storage, Realtime, RPCs, RLS |
| Edge | Cloudflare Pages Functions (dynamic meta tags, cached public API) |
| PWA | vite-plugin-pwa (service worker, manifest) |
| Quality | Vitest (unit), Playwright (E2E), ESLint, `tsc` |

## Project structure

```text
.
├── functions/            # Edge functions: cached public API, dynamic meta tags
├── public/               # Static assets, PWA files, SEO, headers, redirects
├── src/
│   ├── components/       # UI components and panels
│   ├── config/           # City and site configuration
│   ├── contexts/         # Auth context
│   ├── hooks/            # Data and behavior hooks
│   ├── lib/              # Clients, validation, utilities, Pix, security helpers
│   ├── pages/            # Routed pages
│   ├── router/           # Router and route guards
│   ├── services/         # Data services and RPC wrappers
│   └── types/            # Supabase database types
├── supabase/
│   ├── functions/        # Supabase Edge Functions (delivery route calculation)
│   └── migrations/       # Schema, RLS, triggers, constraints, hardening
└── tests/e2e/            # Playwright tests
```

## Getting started

You need Node.js and your own Supabase project (or the Supabase CLI for a local one).

```bash
npm install
cp .env.example .env     # fill in your Supabase URL and publishable (anon) key
npm run dev:dev
```

The migrations in `supabase/migrations` create the schema. Never put a `service_role` key in a `VITE_` variable or in the repository.

### Environment variables

| Variable | Used by |
| --- | --- |
| `VITE_SUPABASE_URL` | Frontend |
| `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | Frontend (publishable/anon key) |
| `VITE_GOOGLE_MAPS_API_KEY` | Maps and address autocomplete (public, restrict by domain) |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key (public) |
| `VITE_CONTACT_WHATSAPP`, `VITE_CONTACT_INSTAGRAM`, `VITE_CONTACT_EMAIL` | Optional contact details (footer, menu, ad pages); placeholders by default |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Edge functions in `functions/` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:dev` / `npm run dev:prod` | Dev server in development / production mode |
| `npm run build` | Production build |
| `npm run typecheck` | Type check with `tsc` |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | E2E tests (Playwright), see `tests/e2e/README.md` |

Unit tests need `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` to be set (dummy values are enough).

## Notes

- This repository is a public copy of a private production repository. The commit history and deploy configuration are not included.
- The Supabase project, secrets and production data are not part of this repository.

## License

[MIT](LICENSE)
