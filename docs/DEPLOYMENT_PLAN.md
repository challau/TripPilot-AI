# Deployment plan

The [Render service](https://trippilot-ai-28cz.onrender.com/) hosts the Vite build and Express API on one HTTPS origin. The service deploys from GitHub main. MongoDB Atlas holds account data. Keep Render’s liveness probe at `/api/live` so the public app can serve guides and temporary plans during an Atlas outage. Monitor `/api/health` separately for database readiness. A 503 there means sign-in and saved trips are unavailable. Alert delivery and production restore are unverified. [Server entry](../backend/server.js) · [Readiness](../backend/controllers/healthController.js)

```mermaid
flowchart LR
  Git[Reviewed GitHub commit] --> CI[Lint, isolated tests, browser journeys and build]
  CI --> Stage[Staging HTTPS service]
  Stage --> Verify[Owner-approved release checks]
  Verify --> Prod[Render HTTPS web service]
  Browser[Traveller browser] --> Prod
  Prod --> Atlas[(Production Atlas database)]
  Prod --> APIs[Enabled travel and model providers]
  Prod --> Logs[Redacted events and alerts]
  Atlas --> Backup[Approved protected backup]
  Backup --> Restore[(Isolated restore verification)]
```

## Environment and configuration

| Environment | Data and access | Expected use |
| --- | --- | --- |
| Development | Local MongoDB or a separately scoped development Atlas database, local origins and development-only secrets | Build features using fixtures or permitted keyless services. |
| CI/test | Isolated MongoDB with synthetic records, fixed clocks, fake outbound provider transport, test keys only | Unit, HTTP, concurrency and browser tests. A test bootstrap must reject a production URI. |
| Staging | Separate database, credentials and host origin. Sandbox adapters labelled test | HTTPS, proxy/cookies, migration rehearsal, provider smoke tests and restore rehearsal. |
| Production | Dedicated database scope and backend secrets, host-approved egress, user-authorized provider entitlements | Enable only production-verified capabilities. Paid infrastructure requires owner approval. |

Keep `VITE_API_BASE_URL=/api` public. Configure `NODE_ENV=production`, `HOST=0.0.0.0`, host-supplied `PORT`, private `MONGODB_URI` including the database name, a stable random `JWT_SECRET` of at least 32 characters and exact HTTPS `CORS_ORIGINS`. Set `TRUST_PROXY_HOPS` to the actual verified proxy topology. Current validation checks the secret but allows HTTP origins. Enforce the production rules before public release. Optional implemented names include `LLM_API_KEY` or `OPENAI_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` and `GOOGLE_PLACES_KEY`. Existing `AMADEUS_*` settings refer to retired Self-Service endpoints. Add replacement environment settings only with supported adapters. [Environment validator](../backend/config/env.js) · [Provider conditions](EXTERNAL_INTEGRATIONS.md)

## Build and release sequence

1. Review the commit and lockfiles. Pin a Node release satisfying both package manifests. In CI, install dependencies separately in `backend` and `frontend`. Run `npm --prefix backend run lint`, `npm --prefix frontend run lint`, `npm --prefix backend test` and `npm --prefix frontend run build`. Gate on the browser suite once implemented. The Vite build needs its frontend development dependencies.
2. Use the repository root for the Render service. The planned build command is `npm --prefix backend ci && npm --prefix frontend ci --include=dev && npm --prefix frontend run build`. The start command is `npm --prefix backend start`. Express serves the produced `frontend/dist` and handles SPA routes. Configure `/api/health` as readiness. [Render web service setup](https://render.com/docs/web-services)
3. Obtain the host's actual outbound ranges, choose the smallest appropriate Atlas access list and use a database-specific account. The earlier local approval covered the developer Mac's IP. Hosting needs its own approved egress. Render's regional egress ranges are shared. Review dedicated egress and cost if a narrower boundary is required. [Render egress](https://render.com/docs/outbound-ip-addresses) · [Atlas access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
4. Deploy to staging, verify TLS and secure HTTP-only SameSite cookies, login return, asset and private deep links. Register synthetic accounts and run J1–J6 there. Confirm provider outages leave saved plans usable and that a database outage produces the expected readiness signal. Record stage URL, commit, timestamp and test evidence.
5. Promote the tested revision after sign-off. Use a minimal synthetic production smoke journey and record the public origin, revision, HTTPS/cookie behavior, Atlas readiness and enabled provider modes. Render Free can sleep after 15 idle minutes. Choose an appropriate plan before committing to public availability. [Render Free limits](https://render.com/docs/free)

## Operations, privacy and restoration

- **Monitoring.** Collect request IDs, route templates, status, latency, readiness transitions, authentication failures in aggregate, model/tool failure counts, fallback rates, provider quota and cost. Exercise a staging alert and name an owner. Exclude tokens, cookies, coordinates, raw prompts/notes, receipts and personal booking references.
- **Backups.** Agree recovery point, recovery time, retention, encryption, access and cost. Proposed student pilot targets are at most 24 hours of lost writes and restoration within four hours. Atlas documents an optional paid daily-snapshot preview for eligible Free clusters. Check eligibility before selection. Encrypted logical backups with approved storage are another option. [Atlas Free backups](https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/)
- **Restore proof.** Restore an authorized backup to an empty isolated database. Validate counts, indexes, one synthetic user's trip, itinerary, chat and expense totals, and a second user's isolation. Measure elapsed time and record the recovery point and integrity results. A scheduled backup alone does not establish recoverability.
- **Rollback.** Retain the last known-good application revision and compatible configuration. Deploy additive schema changes before readers require them. On failure, turn off the affected provider, redeploy the prior compatible revision, check readiness and rerun the synthetic smoke. Obtain approval before destructive data operations. Handle a database restore as a separate incident decision.
- **Release dependencies.** Owner-approved hosting and Atlas network access, a tested recovery-email channel, secrets rotation, provider terms/quotas, on-call contact, retention rules and a successful isolated restore. [Testing gates](TESTING_STRATEGY.md) · [Decision register](PRODUCT_REQUIREMENTS.md#final-audit-and-approval)
