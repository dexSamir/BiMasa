# Controlled beta readiness

A closed beta needs a configured, privately distributed invite secret, named moderators and human staffing. The invite cookie is signed, expires in seven days, and is invalidated by rotating the invite. The server limits invite attempts at the ingress address without using that limit as a player sanction. Keep the invite out of links, logs and public configuration. Rotate it after a cohort or suspected leak.

## Before admitting a cohort

- Verify HTTPS with real secure cookies and allowed origins, deploy migrations to a staging database, and test restoration from a snapshot.
- Verify Supabase only against an authorized project and redirect allowlist. Verify both real mobile keyboards and touch interactions.
- Establish moderators, an escalation contact, reporting response hours and appeals handling.
- Document feedback as optional. Instruct guests to omit contact details, secrets and sensitive content. Never count test submissions as feedback.
- Use the existing age confirmation and community rules. Explain to participants that synthetic exercises have not established abuse or capacity thresholds for public use.

## Rollback

Pause invitations and record the incident time and build identifier. Preserve required evidence under restricted access. Restore the known compatible application and snapshot as a pair, verify health and room recovery with synthetic users, and reopen access only after the responsible operator reviews the failure. Revoke affected operator or guest sessions when a credential event warrants it.

Hosted OAuth, HTTPS verification, physical devices, and moderator staffing are external release gates. No public deployment is authorized or performed by this local work.
