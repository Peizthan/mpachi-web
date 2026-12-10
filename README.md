# MPACHI Web

MPACHI Web is a Vite + React + TypeScript application for María Paz Jiménez and BEING Educación Emocional. The public catalog, account dashboard, and administrator workspace use Supabase.

## Current release-candidate behavior

- Visitors can browse published guides without signing in.
- A purchase request is created only after authentication and only when transfer and WhatsApp instructions are configured.
- The database derives the current product price and bundle contents. A request snapshots its product name, amount, and currency.
- Guide content is stored separately from catalog metadata and is readable only by an administrator or a customer with a confirmed paid entitlement.
- An administrator must verify receipt of the transfer and confirm it in the dashboard before access is enabled.
- PYG prices are stored as whole major-unit amounts. Legacy USD `price_cents` values retain their cents semantics; other legacy currencies are not inferred.
- Unapproved biography and consultation details remain hidden until an administrator publishes them. Unfinished blog entries remain hidden.

## Local setup

Requirements: Node.js 20+ and Docker Desktop for local Supabase.

```sh
npm install
npx supabase start
npx supabase status
```

Use the **local** API URL and anon key reported by `supabase status` in an ignored `.env.local` file. Do not copy production credentials into local tests. The local seed contains synthetic guides, has no bank details configured, and does not target production.

```sh
npm run dev
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npm run build
npm run test:unit
npm run test:db
```

`npm run test:db` runs the pgTAP security checks against the local Supabase database. It requires Docker and must not be pointed at the restored production project.

## Supabase migration safety

The local migration directory includes `20260424000100_backfill_missing_profiles.sql` and `20260424000200_fix_profiles_rls_recursion.sql`. The restored remote migration inventory supplied for this release lists migrations only through `20260422000300_page_content_and_discounts`. Do not run `supabase db push`, repair migration history, seed, or otherwise change the remote database until the owner and infrastructure auditor reconcile the SQL effects with the remote schema and migration ledger.

The latest local migration is `20261209000100_secure_manual_sales.sql`. Review the migration and [production release checklist](docs/production-release-checklist.md) before any production operation.

## Operator and release documents

- [Guía de operación para Pachi](docs/operating-guide-es.md)
- [Guion de demostración](docs/demo-script.md)
- [Lista de verificación para producción](docs/production-release-checklist.md)
- [Lista separada para retirar Stripe remotamente](docs/stripe-decommission-checklist.md)
- [Informe de implementación](docs/release-report.md)

## Stack and scripts

- Vite, React 18, TypeScript, Tailwind CSS, shadcn/ui
- Supabase Auth, Postgres, Row Level Security, and Storage
- `npm run dev` — local web app
- `npm run lint` — ESLint
- `npx tsc --noEmit -p tsconfig.app.json` — TypeScript check
- `npm run build` — production frontend build
- `npm run test:unit` — currency behavior tests
- `npm run test:db` — local pgTAP security tests

## Production environment variables

The Vercel frontend requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never put a service-role key, payment secret, or other privileged credential in frontend environment variables. Production promotion is outside this release-candidate task.
