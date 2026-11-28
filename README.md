# BiMasa

**Bir masa, bin hikâye.** BiMasa is a Turkish-first social game table for Renk and classic Turkish Okey. Play with people or choose a clearly labeled practice table, then keep chatting or play another hand together.

## Run locally

Requires Node.js 22.13 or later and npm.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The authoritative server runs on port 3001. Try **Antrenman yap** for a bot table or use independent browser profiles to meet at a private room. For a local guest, an HttpOnly signed cookie ties the browser to its identity. The local server stores the signing key and snapshots in the ignored `.bimasa` directory. Clearing browser data removes access to an unlinked identity.

```sh
npm run lint
npm run typecheck
npm test
npm run test:browser
npm run build
npm start
```

Install the matching headless Chromium browser with `npx playwright install chromium` if required. See the Playwright configuration for local server startup.

## Project guides

- [Product research](docs/product-research.md) and [UI design system](design-system/bimasa/MASTER.md)
- [Game rules and variants](docs/game-rules.md) and [architecture](docs/architecture.md)
- [Database and roles](docs/database.md), [deployment](docs/deployment.md) and [.env configuration](.env.example)
- [Invite-only staging on Render Free and Supabase Free](docs/v2.1/RENDER_FREE_DEPLOYMENT.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md) and [current progress and limits](docs/PROGRESS.md)
