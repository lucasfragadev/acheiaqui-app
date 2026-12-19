# E2E tests

Functional suite using Playwright directly. The public smoke tests run without
credentials. Flows that write to Supabase are blocked by environment variables
to avoid accidental mutation in production.

## Commands

```bash
cp .env.e2e.example .env.e2e
npm run test:e2e:list
npm run test:e2e
npm run test:e2e:ui
```

Install the Playwright browsers when needed:

```bash
npx playwright install chromium
```

On WSL/Linux, if Chromium fails because of a missing native library, install the
system dependencies:

```bash
sudo npx playwright install-deps chromium
```

Without these steps, the tests are listed, but execution may fail before
opening the browser.

## Variables

Fill in `.env.e2e` locally. This file stays out of Git; the repository
only keeps `.env.e2e.example`, without secrets.

```bash
E2E_BASE_URL=http://127.0.0.1:5173
E2E_START_SERVER=true

E2E_CUSTOMER_EMAIL=customer-test@example.com
E2E_CUSTOMER_PASSWORD=E2EPassword123

E2E_ADMIN_EMAIL=admin-test@example.com
E2E_ADMIN_PASSWORD=E2EPassword123

E2E_OWNER_EMAIL=owner-test@example.com
E2E_OWNER_PASSWORD=E2EPassword123

E2E_TEST_BUSINESS_ID=00000000-0000-4000-8000-000000000000
E2E_MENU_SLUG=business-with-menu
E2E_TRACKING_ORDER_ID=00000000-0000-4000-8000-000000000000
E2E_TRACKING_TOKEN=00000000-0000-4000-8000-000000000000

# Only enable against a test environment.
E2E_RUN_MUTATIONS=false
E2E_RUN_SIGNUP=false
```

## Coverage

- signup/login/logout;
- profile editing;
- admin;
- business owner;
- public menu;
- order creation;
- public tracking;
- receipt upload;
- groundwork for reviews/replies;
- offline notice (`offline-banner.spec.ts`). The scenario of opening the app
  already offline needs the service worker, so it only runs against `vite preview`
  (`E2E_BASE_URL=http://127.0.0.1:4173 E2E_START_SERVER=false`); on the
  development server it is skipped.

Destructive scenarios must use dedicated test accounts and a dedicated test business.
