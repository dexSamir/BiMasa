# BiMasa

**Oyun bahane, sohbet şahane.** BiMasa is a Turkish-first social game table for Goygoy, Kelime Savaşı, Renk and classic Turkish Okey. Play with friends or choose a clearly labeled practice table, then keep chatting or play another hand together.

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
- [Public deployment on Render Free and Supabase Free](docs/v2.1/RENDER_FREE_DEPLOYMENT.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md) and [current progress and limits](docs/PROGRESS.md)
- [Product update: features, verification and deployment requirements](docs/PRODUCT_UPDATE.md)

## Safe source archives

Run `npm run archive:source -- /tmp/bimasa-source.tar.gz` to snapshot current source,
including uncommitted source changes. The destination must not already exist.
Only approved source paths are included; runtime state, secrets, dependencies,
reports, logs and caches are excluded even if tracked. Symbolic links are rejected.
The archive is verified automatically. Verify a received archive with
`npm run archive:verify -- /tmp/bimasa-source.tar.gz` and check guide links with
`npm run check:docs`. Inspect source changes for embedded credentials before sharing.

### Goygoy meme decks

New matches use the mixed deck. The server also supports selecting the global or
Türkiye pool through the Goygoy engine's `goygoyDeck` configuration. A match needs
`players × (7 + rounds − 1)` unique cards, so use the mixed pool for larger matches.

The active collection contains 500 images (300 Türkiye / 200 global) in
`packages/game-goygoy/review/replacement-meme-manifest.json`. Keep established
IDs stable because saved matches refer to them. The previous manifests and
files remain available only for saved matches. Situation cards are unchanged.
Store WebP files under `packages/game-goygoy/review/memes/{turkey,global}/`;
the existing authenticated image endpoint serves them to all signed-in players.
Only assets with documented permissions use public file storage. Permission
status does not restrict gameplay eligibility. Preserve source and copyright
metadata; an unverified source is not a license. Run `npm run validate:goygoy`
and the focused content tests after imports. Preview the actual collection in
`packages/game-goygoy/review/index.html`.

The source listings identify the templates and do not grant reuse rights.
Review image rights before public distribution.
