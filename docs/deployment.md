# Deployment

Deploy on a persistent Node.js 22.13+ service supporting WebSocket upgrades. Use one application process and terminate HTTPS at a trusted reverse proxy. Keep Fastify and the browser on the same public origin, including `/api` and `/socket.io`.

1. Install and build with `npm ci` and `npm run build`.
2. Set `NODE_ENV=production`, `PUBLIC_ORIGIN`, a random `SESSION_SECRET` of at least 32 characters, and optionally `PORT`. Provision named operators using `MODERATOR_ACCOUNTS`. Public guests confirm their age before creating an identity. See [moderation operations](v2/MODERATION_OPERATIONS.md).
3. Set `DATABASE_URL` after following the [database provisioning guide](database.md), or mount a writable, private persistent volume at `BIMASA_DATA_DIR` for the local storage backend. Point `TRUST_PROXY` only at a known proxy address or subnet when client-address rate limiting is needed behind it.
4. Start with `npm start`. Probe `GET /api/health`. Configure the proxy to forward WebSocket upgrade headers and to allow idle connections past the Socket.IO ping cycle. Serve the app over HTTPS with no intermediate CDN cache on session and chat endpoints.
5. Open two independent browser profiles, verify a private Renk table and an Okey practice hand, then verify restart recovery. Use a separate test project for OAuth and database smoke tests.
6. For operations, open `/moderation.html` and sign in with an individually assigned account. Restrict access to the operator team and rotate credentials outside the application. Never include it in share links or client configuration.

## Supabase anonymous auth and Google

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or the legacy anon key), then enable anonymous sign-ins. The browser supplies the signed access token only for the session exchange and the server verifies it with Supabase. The app uses a different random public player ID, rather than exposing the Supabase user ID as the game identity.

To enable Google, configure the provider in Supabase, add the BiMasa origin to allowed redirects, enable manual identity linking, and set `SUPABASE_GOOGLE=true`. A guest links Google from profile settings. Returning players can choose Google after confirming eligibility. The server maps the existing Supabase subject to the same BiMasa profile, preserving relationships and rooms. A Google identity already bound to another account is an account conflict. The app preserves both records and does not automatically merge them.

Local guest accounts and hosted Supabase accounts use different identity authorities. Plan the switch before inviting a public cohort. Enabling Supabase after creating local users is not a migration of those identities. Provide backups before any deployment or schema change. [Supabase anonymous authentication](https://supabase.com/docs/guides/auth/auth-anonymous), [Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
