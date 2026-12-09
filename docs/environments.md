# Environments

The frontend talks to the `covera-hono` API. There are two environments and each has its own
frontend **build** and its own **worker**, because Vite **inlines** `VITE_*` values at build time —
one bundle can only talk to one environment.

Both deploys are automated (see `wrangler.toml` and `.github/workflows/`): a merge to `develop`
builds and deploys dev, a merge to `main` builds and deploys prod.

## dev

| Var | Value |
| --- | --- |
| `VITE_BASE_URL` | `https://covera-api.josutic-sutic.workers.dev` |
| `VITE_API_DOCS_URL` | `https://covera-api.josutic-sutic.workers.dev/openapi.json` |
| `VITE_SUPABASE_URL` | the existing (dev) Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | that project's anon key |
| `VITE_R2_IMAGE_URL` | the existing (dev) bucket's public `https://pub-*.r2.dev` URL |

Worker: `covera` → `https://covera.josutic-sutic.workers.dev`

## prod

| Var | Value |
| --- | --- |
| `VITE_BASE_URL` | `https://api.coveralog.com` |
| `VITE_API_DOCS_URL` | `https://api.coveralog.com/openapi.json` |
| `VITE_SUPABASE_URL` | the new prod Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | that project's anon key |
| `VITE_R2_IMAGE_URL` | the new prod bucket's public `https://pub-*.r2.dev` URL |

Worker: `covera-prod` → `https://coveralog.com`

## Where the build gets its values

Vite reads `.env` — not `.env.dev` / `.env.prod`, which are human records of the same values
(`.env.production` would be the Vite mode file, and this repo does not use one). So each deploy
workflow writes a real `.env` from that GitHub Environment's secrets before `npm run build`. `npm run
build` also runs `prebuild` (`api:generate`), which reads `VITE_API_DOCS_URL` from the same file — so
the `.env` must exist before the build, not after.

## The two rules that bite

1. **`VITE_SUPABASE_URL` must be the same Supabase project the API verifies against.** The frontend
   signs the user in and sends the JWT to the API; the API checks it with its own project. Different
   projects → `401` on every request, with nothing in the response saying why.
2. **`VITE_R2_IMAGE_URL` is a public bucket URL, not a presigned one.** Images are rendered as
   `${VITE_R2_IMAGE_URL}/${storageKey}`, so prod's bucket must have public access enabled.

## Regenerating the API client

The client is regenerated from the live document on every build. To do it by hand:

    VITE_API_DOCS_URL=https://api.coveralog.com/openapi.json npm run api:generate

`src/api/generated/requests/client.gen.ts` bakes in the dev host as a default. Every call site
overrides it with `VITE_BASE_URL` via `publicApi()` / `withAuth()` in `src/lib/api/api.ts`, so it is
harmless — but regenerating keeps the committed default from lagging further behind.
