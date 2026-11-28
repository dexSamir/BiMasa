# Security verification

The review used local source, isolated synthetic sessions and a disposable database. Production startup requires an exact HTTPS origin, a configured session secret, an invite, a database URL and a named administrator. Google remains disabled by default. The explicit verified flag for Google is an operational assertion, and the hosted provider callback still needs an authorized end-to-end check. [Staging policy](../../apps/server/src/staging-policy.ts)

| Control | Local evidence | Remaining boundary |
|---|---|---|
| Moderator privileges and revocation | Staging policy and security tests check authentication and role enforcement; Playwright self-revocation requires login again. | Staff availability, actual incident response and operator credential rotation. |
| Player session and deletion | Browser deletion invalidates the invited guest session. Account service tests cover removed state and revoked access. | Hosted identity lifecycle and upstream provider deletion. |
| Evidence and retention | Moderator authorization has local tests. The 90-day report and action cutoff was confirmed in the pruning code. Long-running expiry was outside these trials. | A disposable PostgreSQL 17 dump and restoration passed. A hosted backup needs equivalent restricted access and a retention rehearsal. |
| Invite, abuse and throttling | Beta and server tests exercise private admission, invite expiry and rotation, independent concurrent guests and throttling for repeated incorrect invites. | Invite distribution, coordinated abuse and policy under representative traffic require a controlled beta. |
| Blocking and confidentiality | Local tests cover blocking enforcement in DM and matchmaking, and private projections. Multiplayer checks preserve opponent private hands, and opt-in connection decisions remain private. | Additional human safety evaluation and live operator escalation. |
| Data access | SQL assertions exercise private-schema privileges and forced RLS. Application restart verifies the restricted runtime login. | Cloud firewall, TLS identity, secret rotation and hosted restore. |

Consult [unit and integration tests](../../tests), [browser tests](../../tests/browser/staging-security.e2e.ts), [data access and retention](../database.md) and [moderator operations](../v2/MODERATION_OPERATIONS.md). Unexercised combinations include production-scale concurrent signup under a real proxy, distributed abusive behavior and hosted Google linking. Assign an administrator, a review lead and an appeals contact before issuing invitations. Record incident owner, severity, actions, review deadline, participant contact and closure in a private log. Pause admission when a privacy or safety incident exceeds staffed response capacity.
