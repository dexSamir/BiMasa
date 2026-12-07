# Social table gameplay refinement — 8 December 2026

## Research and decisions

- [Hasbro Scattergories instructions](https://instructions.hasbro.com/en-us/instruction/the-game-of-scattergories): shared categories, timer and comparison of distinct answers. Applied as explicit table order, visible active player, canonical duplicate handling and clear acceptance feedback. No questions or answer collections were copied.
- [Fight List publisher listing](https://play.google.com/store/apps/details?hl=en-US&id=fr.two4tea.fightlist): friend challenges and broad category recall. Applied as forgiving Party input: punctuation/spacing, plural variants, aliases and one unambiguous spelling edit for longer alphabetic answers. No competitor catalog was inspected or imported.
- [Pointless published rules](https://cdn.waterstones.com/special/pdf/9781444782745.pdf): correct but less obvious answers provide suspense. BiMasa retains its existing editorial rarity tiers; they are not survey popularity. The visible canonical answer, author, rarity and points form the reveal. Existing jury handles unlisted human answers without silently accepting arbitrary text.

## Compatibility and boundaries

Klasik's matcher and answer IDs stay unchanged. Party retains its five rounds, two cycles, life rules, jury quorum, bot policy and frozen rarity scoring. Its new matching resolves to existing IDs, so aliases and typos cannot score twice. Numeric near misses, short fuzzy matches and ambiguous corrections are not auto-accepted. Six coffee variants resolve to the existing coffee family.

Renk shares a detached copy of the opposite seat's hand only for four-player teams; opponents and solo modes remain private. No persisted state schema or production controls change. Test-only seeded hands are confined to the local browser test server.

## Okey screenshot reconstruction

Indicator black 12, therefore real wildcard black 13 and starred false joker representing black 13. Rack: false joker; black 1,2; blue/yellow/red 8; red 12,13,1,2,3,6; black/yellow/blue 7.

All 15 possible discards leave an invalid hand under current rules. Neither black 13–1–2 nor red 12–13–1–2–3 is a valid continuous run. 12–13–1 may end a run; it cannot continue after the ace. There is no numbered wildcard in the pictured hand. The solver can cover nine remaining tiles with complete melds after discarding red 6; the remainder cannot all be partitioned into legal melds or seven pairs. This is a correct rejection with insufficient explanation, not a demonstrated validator defect.

The helper explains the rule and false joker, checks the selected discard with the real validator and shows leftovers from one possible meld arrangement. This is an illustration, not a claim that each leftover is uniquely responsible or that a suggested arrangement is a winning solution.

## Verification

- Lint, TypeScript checking and `git diff --check` passed.
- 155 focused unit/integration checks passed across 12 files: gameplay-polish, Seven-O, Okey rules, Renk rules, Kelime Party/curated/classic/catalog, Kelime rooms, Party integration, Goygoy switching and full deck.
- Both isolated multiplayer transport regressions passed with loopback networking enabled, for 157 checks total.
- 12 selected browser cases passed across focused runs: new deterministic 2v2/7/0/reverse case, Party keyboard acceptance and canonical reveal, screenshot-like Okey explanation, Seven-O fallback/reload/privacy, bot pacing, three Kelime flows (including ten-player reduced-motion/accessibility), three Goygoy flows and a complete standard Okey match.
- Desktop/mobile screenshots inspected. Added a geometry assertion that teammate cards end above the center piles. The compact desktop rule now excludes teammate and swap-selection layouts.
- Goygoy tests verify hidden descriptive text on hand cards and optional description disclosure. Existing moderation/report/share flows remain available.

Browser fixtures use synthetic local players and decks; no production data was used. Source changes are uncommitted. No push or deployment was performed.

The finite answer catalog still cannot accept every reasonable answer automatically. Party retains the existing constrained human-jury fallback. Perceived fairness, fun and pacing require moderated playtests; these are not established by automated checks.
