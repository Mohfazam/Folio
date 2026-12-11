# Foolioo Admin (`admin.foolioo.app`)

Standalone Next.js 16 (App Router) founder operations console for Foolioo. Proxies support ticket management, email replies (`support@foolioo.app`), and system health diagnostics through the existing Folio Express backend (`BACKEND_API_URL`) with founder-only allowlist gating.

## Local Setup

1. Install workspace dependencies from the repository root:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` in `apps/admin`:

   ```bash
   cp apps/admin/.env.example apps/admin/.env.local
   ```

3. Fill in the variables in `apps/admin/.env.local`:

   - `BACKEND_API_URL`: Origin of the running Folio Express backend (e.g. `http://localhost:4000`)
   - `FOOLIOO_APP_URL` / `NEXT_PUBLIC_FOOLIOO_APP_URL`: Main web app URL (e.g. `https://foolioo.app` or `http://localhost:3001`)
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase project credentials for Google OAuth
   - `FOUNDER_ADMIN_EMAILS` / `CO_FOUNDER_ADMIN_EMAILS`: Comma-separated founder emails matching the backend allowlist
   - `JWT_SECRET` *(optional)*: Matches backend `JWT_SECRET` for local cryptographic `foolioo_session` cookie verification when the backend is offline

4. Run the development server (starts on `http://localhost:3003`):

   ```bash
   pnpm --filter admin dev
   ```

5. Run typecheck, lint, and production build checks:

   ```bash
   pnpm --filter admin typecheck
   pnpm --filter admin lint
   pnpm --filter admin build
   ```

## Vercel Deployment

Deploy `apps/admin` as a separate Vercel project from `foolioo.app`:

1. Import the repository in Vercel and set **Root Directory** to `apps/admin`.
2. Framework Preset: **Next.js** (Install command: `pnpm install`, Build command: `pnpm build`).
3. Add the following **Environment Variables** in Vercel:

   | Variable | Required | Purpose |
   | --- | --- | --- |
   | `BACKEND_API_URL` | Yes | Production Folio Express backend URL (server-only) |
   | `FOUNDER_ADMIN_EMAILS` | Yes | Comma-separated founder emails (must match backend) |
   | `CO_FOUNDER_ADMIN_EMAILS` | Optional | Comma-separated co-founder emails (must match backend) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Yes (for Google OAuth) | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes (for Google OAuth) | Supabase publishable/anon key |
   | `FOOLIOO_APP_URL` | Recommended | Main `https://foolioo.app` URL probed by `/health` |
   | `NEXT_PUBLIC_FOOLIOO_APP_URL` | Recommended | Public `https://foolioo.app` fallback link |
   | `JWT_SECRET` | Recommended | Matches backend `JWT_SECRET` so `/health` remains accessible if backend is down |

   > Note: `DATABASE_URL` and SMTP credentials are **not** needed in `apps/admin`; all database queries and email deliveries stay behind `BACKEND_API_URL`.

4. Add `https://admin.foolioo.app/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs**.
   If signing in through the Vercel deployment URL, add its callback URL too (for example,
   `https://folio-9t69.vercel.app/auth/callback`). For preview deployments, add a narrowly
   scoped Vercel pattern such as `https://*-<team-or-account-slug>.vercel.app/**`.
   The sign-in flow returns to the current admin origin; if that callback URL is not allowed,
   Supabase can fall back to the project's Site URL instead.

## Live Monitor Availability History

The Operations page shows current backend process uptime separately from rolling 30-day availability. The availability history is sampled once per minute by the independent Worker and stored in Postgres, so it remains observable during backend process restarts. It only counts intervals covered by recent probe samples; gaps are shown as reduced monitoring coverage rather than assumed uptime.

Before deploying the Worker, apply migrations with `pnpm --filter @repo/db db:migrate` and configure `BACKEND_URL` plus `DATABASE_URL` on the Worker service. Set `WORKER_SERVICE_URL` on the backend to the Worker’s public URL so its live metrics can be probed. The database role used by the Worker should be limited to the grants documented in `../worker/.env.example`. Availability coverage begins when the monitor starts and builds over time; no historical uptime is fabricated for the period before then.

## DNS Configuration (`admin.foolioo.app`)

1. In your Vercel project → **Settings → Domains**, add `admin.foolioo.app`.
2. In your DNS provider for `foolioo.app`, create a `CNAME` record:

   | Type | Name | Value / Target | TTL |
   | --- | --- | --- | --- |
   | `CNAME` | `admin` | `cname.vercel-dns.com` | Auto |

3. Wait for DNS propagation and SSL certificate issuance in Vercel.
