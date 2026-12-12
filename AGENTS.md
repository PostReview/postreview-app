# AGENTS.md

PostReview is a Next.js Pages Router app for post-publication paper reviews. Data flows through tRPC v11 to Prisma/PostgreSQL, and search uses Algolia. Use Node 24 and npm (`.nvmrc`, `package-lock.json`, `.npmrc`).

## Commands

- Dev server: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`
- Typecheck: `npx tsc` (no npm script; `tsconfig.json` sets `noEmit`)
- Tests: `npm test`
- Single test: `npx jest test/server/security.test.ts -t "redacts identities"`
- Format touched files: `npx prettier --write <files>` (Prettier config is in `package.json`)
- Prisma: `npx prisma migrate dev`, `npx prisma db seed`, `npm run studio`

Run `npx tsc`, `npm run lint`, and `npm test` before pushing. There is no CI workflow; `.husky/pre-push` runs those three commands. Hooks may not be executable in a fresh clone, so run them manually.

Commit messages use Conventional Commits. PR titles are plain imperative sentence case without a conventional-commit prefix.

## Environment and database

- Required variables are documented in `README.md`. Put secrets in `.env.local` (ignored). `.env` is tracked and should contain only shared defaults such as `APP_ORIGIN`.
- Next loads `.env.local` and `.env`; the Prisma CLI reads only `.env`. Before Prisma commands, load local variables: `set -a; source .env.local; set +a`.
- Prisma schema: `db/schema.prisma`. The client is the default export of `db/index.ts`, imported as `import db from "db"`. Migrations live in `db/migrations`.
- The seed creates the five review questions and Algolia replica indices, so it needs Algolia admin credentials.

## Architecture

- Entry point: `src/pages/_app.tsx` wires NextAuth `SessionProvider`, the MUI theme, an error boundary, and tRPC. Pages use the Pages Router `Component.getLayout` pattern; most wrap themselves in `src/core/layouts/Layout`.
- tRPC client: `src/utils/trpc.ts` uses `httpBatchLink` against `/api/trpc`. Server router: `src/server/routers/_app.ts`; register new routers there. Context (`src/server/trpc.ts`) resolves the NextAuth session on every request and exposes `publicProcedure`, `protectedProcedure`, and `adminProcedure`.
- Prisma's `ReviewAnswers` model is the `review` relation on `User` and `Article`; `ReviewComments` is `reviewComments`. Do not confuse the model and relation names.
- Article pages use one `article.getArticlePage` query for the whole page. Pass its data down instead of adding per-component refetches.
- Tailwind dark mode is `media`-based, not class-based. `theme.colors` replaces Tailwind's default palette, so use the custom colors (`green`, `gray-darkest`, etc.); don't expect `slate-*`/`violet-*`/`gray-*` utilities to generate styles.
- TypeScript is not fully strict (`strict: false`), but `strictNullChecks` and `noUncheckedIndexedAccess` are enabled.

## Security and side effects

- Anonymous reviewer identities are redacted centrally in `src/server/reviewers.ts`. Keep the reviewer `select` shared and never select `userId` inside anonymous review rows. Privacy, ownership, and rate-limit tests live in `test/server/security.test.ts`.
- Article, review, and user mutations also update Algolia indexes. Reuse `updateArticleIndex` for review changes and update the relevant index when article or user fields change. Indexing failures are intentionally non-fatal.
- Rate limiting (`src/server/rateLimit.ts`) is in-memory and per process, not shared across instances.

## Testing

- Tests use Jest with `ts-jest` and `jsdom`; `tsconfig.spec.json` typechecks tests that root `tsconfig.json` excludes.
- Server router tests call `router.createCaller(makeContext(...))` with a mocked `db`; see `test/server/security.test.ts`. They do not need a database or Algolia.

## Deploy

Heroku (`Procfile`): release runs `npx prisma migrate deploy` and `npx prisma db seed`, then `npm run start:production` on `$PORT`.
