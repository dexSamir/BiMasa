# BiMasa release candidate manifest — 2026-12-07

**Checkpoint candidate for restricted acceptance; public release remains on hold.** This manifest describes the current uncommitted implementation, not a deployed or tagged release. See [checkpoint validation and manual commit procedure](RELEASE_CANDIDATE.md), [acceptance checklist](ACCEPTANCE_CHECKLIST.md) and [release readiness](RELEASE_READINESS.md).

## Supported state and content

| Surface | Required compatibility |
| --- | --- |
| Kelime Klasik | `kelime-1`; missing mode remains classic; original catalog IDs/aliases remain readable. |
| Kelime Parti | `kelime-2`; retain frozen plans, rarity, jury votes/electorate, deadlines, action IDs, scores and pending seats. |
| Goygoy | Legacy `goygoy-1` (missing saved rule), `goygoy-2` cards, `goygoy-3` captions; retain old scoring/projections and new caption author attribution. |
| Renk | `renk-classic-v1`, `renk-partnership-v1`. |
| Okey | `okey-classic-v2`, `okey-partnership-v2`. |
| Curated questions | `curated-1-*` question/answer IDs alongside original IDs in the resolver. New Parti uses 36 reviewed revisions; new Daily Seven uses 23 eligible revisions. Preserve saved definitions rather than regenerating them. |
| Daily Seven | Frozen per-date definition, rarity and attempts/deadlines; Europe/Istanbul reset. Old frozen catalog plans remain readable. |

## Storage and runtime

- Node.js **22.13+**, installed lockfile dependencies, React/Vite web artifact and bundled Fastify server built together. Preserve the matching web assets for already-open clients.
- PostgreSQL **15+** is the supported minimum; actual isolated verification passed **twice on 17.12**. Read snapshot formats **1 and 2**, write **2**. The authoritative singleton JSONB snapshot and normalized profiles, identities, friendships and blocks commit together under revision fencing. One active application writer only; persist before acknowledgement/broadcast.
- Atomic JSON file storage remains available for local development in `BIMASA_DATA_DIR`. Production startup requires PostgreSQL. Changing adapters does not import state automatically.
- Apply the three existing SQL migrations in filename order only when absent, using the separate migration owner and [documented procedure](database.md). No new SQL migration is introduced by this product update; no Persistence V2 migration is included.
- Reuse [successful migration/RLS/real-adapter evidence](POSTGRESQL_VERIFICATION.md). No relevant adapter, migration or runtime-state code changed during checkpoint preparation, so no third PostgreSQL run was performed. This is logical committed recovery evidence, not power-loss or production-load certification.

## Environment contract

| Setting | Requirement |
| --- | --- |
| `NODE_ENV=production` | Required production mode; enables secure defaults. |
| `SESSION_SECRET` | Required, at least 32 characters; keep stable across restart/rollback and server-only. |
| `PUBLIC_ORIGIN` | Exact HTTPS origin, no path/trailing slash. Render may supply `RENDER_EXTERNAL_URL` when `RENDER=true`. |
| `DATABASE_URL` | Required in production; dedicated restricted `bimasa_runtime` login, verified TLS for hosted PostgreSQL. Never use the migration owner. |
| `MODERATOR_ACCOUNTS` | Required named administrator in the configured salted-scrypt operator list; see [operations](v2/MODERATION_OPERATIONS.md). |
| `DATABASE_CA_CERT` / `DATABASE_CA_CERT_BASE64` | One trusted CA source required on Render; retain verified TLS configuration. |
| `HOST`, `PORT`, `TRUST_PROXY` | Defaults: production loopback and port 3001. Configure the hosting listener/proxy explicitly; trust only known proxy addresses. |
| `BIMASA_DATA_DIR`, `WEB_ROOT` | Local auxiliary/runtime directory and matching built web root; defaults `.bimasa` and `dist/web`. Keep runtime data out of Git. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Optional identity-provider pair, configured together; publishable/legacy anon key only, never a secret/service-role key. No provider was accessed in checkpoint preparation. |
| `SUPABASE_GOOGLE`, `GOOGLE_OAUTH_VERIFIED` | Enable only after separate authorized hosted verification; Google in production requires both true and provider configuration. |
| `BETA_FEEDBACK`, `BETA_RISK_VERIFY` | Optional; risk verification requires verified Google linking and a staffed appeals path. |
| `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT` | Optional matching VAPID pair/contact, all three if configured; server-only private key. Delivery additionally requires its feature control and individual opt-in. |
| Timing/performance | Existing `TURN_MS`, `RECONNECT_GRACE_MS`, `GOYGOY_*_MS`, `BIMASA_PERF_LOG`; retain validated bounds/defaults in `.env.example` and the entrypoint. |

All five controls below default **false** in the production entrypoint and secure server factory. `.env.example` explicitly sets false; invalid values are rejected. Development defaults true unless overridden. `/api/config` exposes effective booleans, not override authority.

```dotenv
BIMASA_FEATURE_PUBLIC_PROFILES=false
BIMASA_FEATURE_KELIME_PARTY=false
BIMASA_FEATURE_DAILY_KELIME=false
BIMASA_FEATURE_GOYGOY_WRITING=false
BIMASA_FEATURE_WEB_PUSH=false
```

Keep these off for production. An operator may enable only the surface required for an isolated, authorized adult acceptance session. Controls prevent new creation/public exposure; they intentionally preserve existing games, daily attempts, deadlines and reconnect.

## Rollback constraints

1. Disable new affected creation and public exposure first; retain current moderation/report controls. Feature flags cannot control an older executable that predates them.
2. Prefer a compatibility build retaining `kelime-2`, `goygoy-3`, original and `curated-1-*` resolvers, storage formats and public-profile safety controls. The pre-curated implementation cannot recover new curated match/day definitions.
3. A downgrade without those readers requires affected matches/pending admissions to drain, and the current Daily Seven resolver to remain available through its Istanbul reset. Validate all remaining persisted collections with the actual older reader on an isolated copy; draining games alone does not prove downgrade safety. Never erase state or reset attempts to force compatibility.
4. Quiesce writes, save, stop the current writer, retain an access-controlled consistent backup and a compatible recovery binary, then switch. Never overlap writers. Keep `SESSION_SECRET`, database role/TLS configuration and matching assets stable.
5. Rehearse restore before rollout. Restoring an older snapshot loses accepted activity and requires an explicit incident decision; it is not routine rollback. No backup, deployment, credential rotation or production action was performed here.
