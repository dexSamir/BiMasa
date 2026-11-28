# BiMasa implementation plan

Use one TypeScript repository with a React/Vite web app, Fastify/Socket.IO authoritative server, shared wire contracts and deterministic packages per game. Development runs on a first-party signed guest session. Hosted Supabase authentication and PostgreSQL are deployment integrations. Room runtime stays single-process until durable coordination justifies splitting it.

| Phase | Work | Acceptance |
|---|---|---|
| 1 Foundation | Establish workspace, design tokens and art, guest identity, age gate, translations, lobby, private tables, queue and ready checks | Independent clients can enter and join the same room without fabricated presence |
| 2 Renk | Design the engine boundary, 108-card composition, action cards, penalties, declarations, challenges, score modes and original card UI | Two to four players can finish a server-owned round and each receives only their own hand |
| 3 Okey | Implement the 106 tiles, stock and discard flow, wildcard-aware validator, individual scores and two-row rack | Four-player game and bot practice exercise real rule transitions and finish validation |
| 4 Social | Preserve chat through results, introduce localized conversation prompts, consent-based friends and DMs, rematches and positive awards | Players can stay after a completed hand and resume the same table |
| 5 Reliability and moderation | Add team variants, reconnect and abandonment, blocks, reports, operator workflows and persistence | Role and ownership tests cover each data boundary. Interrupted games have a fair visible outcome |
| 6 Release checks | Browser tests on separate profiles, visual checks, performance, deploy and recovery instructions | Lint, typecheck, tests and build report executed results. Release gaps remain visible |

Use npm workspaces for applications and game packages. The server owns timestamps, random draws, membership, queue and game action order. Explicit validation sits at transport boundaries. Game tests inject randomness. Public state travels with an independent private projection addressed to the authenticated seat. Chat controls are an independent preference from game modes.

After each phase, update PROGRESS.md with coverage, evidence and remaining integration work.


## 2.0 audit resolution

Use the [traceability matrix](v2/AUDIT_RESOLUTION_MATRIX.md) to track each original finding. Implement safety and recovery first, then rule correctness and interaction changes. Preserve the original screenshots and collect fresh captures under v2. Grade beta gates using actual evidence, keeping hosted and human-operational gates open until verified.
