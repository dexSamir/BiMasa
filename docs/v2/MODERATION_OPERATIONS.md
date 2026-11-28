# Closed-beta moderation operations

Before admitting a cohort, name a primary moderator, a backup, an escalation lead and a service owner. Publish coverage hours and the response channel. Run a tabletop exercise with synthetic cases before enabling stranger chat. During unstaffed periods, pause admitting new participants or disable stranger chat until coverage resumes.

## Triage and escalation

1. Review open reports by age and distinguish severity from status. Assign an owner before investigating. Save a brief decision note using factual, observable language.
2. Restrict selected message and incident context to investigators who need it. Avoid screenshots or exports of unrelated messages. Record evidence access and use synthetic examples in training.
3. Prioritize credible immediate danger, coercion, or exploitation. Escalate immediately to the service owner according to the incident plan, restrict access when needed, and use the appropriate local emergency or reporting channel. Avoid asking moderators to investigate outside the platform on their own.
4. For repeated rule violations, choose proportionate restrictions with a clear review date. Network-based throttling is a pacing control. A shared IP address is not evidence that accounts belong to one person.
5. Offer a private appeal channel, let a different moderator review when possible, and document the outcome. Keep explanations specific without identifying the reporter.

## Evidence and access

Follow the service's published retention policy and record separately authorized legal holds. Do not extend retention without a defined reason, access scope and review date. Closed-beta launch requires approved retention, incident contacts, and coverage. Application controls alone cannot establish staffing readiness.

## Provision and rotate moderator access

Keep the `MODERATOR_ACCOUNTS` JSON array in the server secret manager. Each entry has `id`, `name`, `role` and `credential`. Create an individually stored password of at least 20 characters. Pipe it from the approved secret manager into `npm exec -- tsx scripts/moderator-credential.ts operator-id "Display name" reviewer`. The tool emits a JSON entry containing a salted scrypt credential, never the password. Treat entry output as sensitive, then insert it in the server secret array. Use unique operator IDs and do not include password input in terminal history or logs. The previous shared-token configuration no longer grants access.

- `triage` can list reports, claim ownership, set severity and escalate. This role cannot see raw incident evidence or apply sanctions.
- `reviewer` can review recorded context, resolve reports and apply timed suspensions.
- `admin` can impose permanent suspensions, restore access and revoke other moderator sessions. Use named admin accounts sparingly.

The dashboard is at `/moderation.html`. Moderator cookies are HttpOnly, SameSite Strict and Secure with the production HTTPS setting. Each session lasts four hours and can be revoked from the session list. To revoke all sessions for an operator or rotate their credential, remove the account or replace its credential and restart with the new configuration. Rotation or role change invalidates earlier sessions. Deploy the same server-side configuration to every process that accepts operator sessions. Practice account removal, rotation and backup restoration before granting wider beta access.

## Player account requests

Sign out, per-session revoke, sign out everywhere and deletion act on the signed-in player's BiMasa sessions. Existing anonymous cookies are accepted until expiry or revocation. Accounts associated with a hosted identity also require provider-side sign-out or identity deletion where applicable. Confirm the hosted provider workflow before declaring a request fully processed. Account deletion removes the profile and ordinary friendship and chat links, while moderation evidence and sanctions keep their existing retention. Game snapshot identifiers can remain in interrupted room records until room retention expires.

## Optional verification after repeated sanctions

`BETA_RISK_VERIFY=true` limits new outgoing social activity from a single known player after two distinct moderator suspension cases in 30 days. Duplicate decisions on a case do not count twice. Verified Google linkage lifts this automatic threshold after the active sanction has ended. Playing, leaving a room and reporting remain separate. Enable this only with verified Supabase Google linking and a staffed appeals path. It does not correlate devices or sanction people for sharing an address. It cannot establish that two distinct guest accounts belong to the same person.
