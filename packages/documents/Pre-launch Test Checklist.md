# Pre-launch Test Checklist

Use this checklist against an isolated staging environment only. Do not run test
calls, migrations, imports, or payment flows against production data. Configure
credentials in the deployment secret store or local ignored `.env` files; never
paste or commit secret values.

## Local baseline

Last checked: 2026-12-02

| Check | Result |
|---|---|
| `pnpm test` | Pass: all 6 workspace test tasks, 113 tests |
| `pnpm build` | Pass: all 8 configured build tasks |
| `pnpm check-types` | Pass: all 3 packages that define this script |
| `pnpm lint` | Fail: `apps/web` has 15 warnings and treats warnings as errors |

These are local build/unit checks, not proof that the deployed services, provider
accounts, database, or complete customer workflows work together.

## Stage 1: Prepare an isolated environment

- [ ] Create a separate staging Neon database/branch and a separate Supabase
  project. Do not reuse production data or credentials.
- [ ] Apply reviewed Drizzle migrations to staging with
  `pnpm --filter @repo/db db:migrate`. Do not use `db:push` for release
  migrations.
- [ ] Deploy the frontend, backend, and calling service to staging. Record each
  HTTPS base URL and its owning service.
- [ ] Verify the Railway service configuration before deploying. The README
  references a root `railway.toml`, but no such file is present at the repo root;
  the checked-in calling configuration is `apps/calling/railway.json`.
- [ ] Configure the backend's `ALLOWED_ORIGINS` to the exact staging frontend
  origin, not `*`. Set a unique staging `JWT_SECRET`.
- [ ] Configure matching, independently generated staging values for
  `CALLING_SERVICE_SECRET`, `WEBHOOK_SECRET`, and `BACKEND_WORKER_SECRET`.
  Provision each only to services that need it.
- [ ] Configure the frontend with staging Supabase public settings and
  `BACKEND_API_URL`. Keep server-only secrets out of `NEXT_PUBLIC_*` variables.
- [ ] Configure the backend with staging `DATABASE_URL`, `SUPABASE_URL`,
  `SUPABASE_PUBLISHABLE_KEY`, `CALLING_SERVICE_URL`, `BACKEND_PUBLIC_URL`,
  `WEBHOOK_SECRET`, and `BACKEND_WORKER_SECRET`.
- [ ] Configure the calling service with staging Plivo credentials and a
  verified test caller ID, `SARVAM_API_KEY`, `GEMINI_API_KEY`, `PUBLIC_URL`,
  `CALLING_SERVICE_SECRET`, `WEBHOOK_SECRET`, and an HTTPS `CALLBACK_URL`.
- [ ] Use a test phone number owned by the team. Confirm provider spending
  limits, call recording/consent requirements, and outbound calling windows.
- [ ] Keep public demo and payment features disabled until their own sandbox
  checks pass. Use payment-provider test mode and email sandbox accounts.

## Stage 2: Smoke checks

- [ ] Frontend staging URL loads over HTTPS and serves expected pages.
- [ ] Calling service `GET /health` returns healthy.
- [ ] Backend `GET /health` returns healthy and `GET /health/ready` reports the
  staging database ready.
- [ ] Confirm logs do not expose credentials, full phone numbers, auth tokens,
  or message/call content beyond the approved retention policy.
- [ ] Confirm a restart/redeploy does not leave health checks green while a
  required dependency is unavailable.

## Stage 3: Customer workflow checks

### Identity and tenant boundaries

- [ ] Sign up, verify email, sign in, refresh the session, sign out, and reset a
  password using staging accounts.
- [ ] Confirm unauthenticated API requests are rejected and expired/invalid
  sessions cannot access dashboard data.
- [ ] Create two test workspaces. Verify users in workspace A cannot read or
  mutate workspace B's contacts, campaigns, calls, recordings, or billing data.
- [ ] Verify initial user/workspace provisioning is idempotent and does not
  create duplicate workspaces on retry.

### Contacts, campaigns, and queue

- [ ] Create a workspace profile and campaign, then import a small synthetic
  CSV and XLSX file.
- [ ] Verify duplicate contacts, malformed rows, invalid phone numbers, formula
  cells, and over-limit files are rejected with actionable errors.
- [ ] Verify opt-outs remain excluded from queueing after import and on retries.
- [ ] Verify campaign status, calling window, client timezone, daily quota,
  credits, and retry limits prevent ineligible calls from being dispatched.
- [ ] Verify queue state and reserved credits recover correctly after a failed
  or interrupted dispatch.

### Call lifecycle and persistence

- [ ] Place a dashboard test call only to the team-owned test phone. Confirm
  caller ID, greeting, speech recognition, generated response, speech output,
  interruption, explicit decline, and hangup behavior.
- [ ] Complete a call and verify exactly one persisted call record, transcript
  and outcome fields, queue update, follow-up (when requested), and correct
  credit accounting.
- [ ] Deliver the same completion webhook twice. Confirm idempotency: no
  duplicate call, follow-up, or charge.
- [ ] Verify missing/incorrect service secrets and malformed webhook payloads
  are rejected without changing records.
- [ ] Verify recording callbacks, authorized playback, unauthorized playback
  denial, and the configured retention policy.
- [ ] Exercise provider rejection, STT disconnect, LLM failure/fallback, media
  stream interruption, webhook timeout, and service restart. Confirm a clear
  terminal state, alert/log evidence, and no accidental duplicate redial.

### Adjacent product features

- [ ] Verify support ticket creation/reply and OTP delivery through a staging
  email provider; confirm email failures are visible and do not report success.
- [ ] Exercise payment creation, verification, webhook signature validation,
  duplicate webhook handling, and refund/status display in provider sandbox.
- [ ] If enabling the public demo, follow
  [PUBLIC_DEMO_INTEGRATION.md](../../apps/frontend/PUBLIC_DEMO_INTEGRATION.md)
  and keep it disabled until the end-to-end test call and rate/cap checks pass.

## Stage 4: Operations and release decision

- [ ] Agree on launch SLOs and expected peak concurrency before load testing.
  Run load tests against staging only, with provider spend limits in place.
- [ ] Test alerting for service health, provider errors, queue stalls, webhook
  failures, and database connection failures.
- [ ] Verify backup/restore and the rollback procedure using staging data.
- [ ] Re-run `pnpm test`, `pnpm build`, `pnpm check-types`, and `pnpm lint` on
  the exact release commit.
- [ ] Confirm staging migrations and configuration match the intended release;
  review all differences before production deployment.

### Go / no-go

Go only when every critical workflow above passes, there are no unresolved
release-blocking defects, tenant boundaries and service secrets have been
verified, operational alerts and rollback are ready, and the owner signs off on
the evidence. A successful build or a few successful calls alone is not a
production-readiness result.

Current project caveats are tracked in
[Project Status Update.md](./Project%20Status%20Update.md). That status document
also identifies staging database verification, authenticated end-to-end
workflows, call-result recovery, dashboard completeness, and reliability/load
testing as open areas; revalidate each against the current release before
launch.
