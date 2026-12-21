# BiMasa Family 3.1

From this directory, use Node 22.14+ and npm. Run `npm ci`, then `npm run dev`. Open http://127.0.0.1:4292 exactly. The command builds dist once and serves it on loopback. Rebuild after frontend changes and restart after server changes.

Open **Oyunlar** and choose UNO (2 seats or 2×2 teams), Okey (4), Mafya (4–8) or Çizgi Zinciri (3). Pick **Botla pratik** and **Hazırım** for solo play. For local multiplayer, open independent browser profiles and choose the same game and **Hızlı eşleş**. Each player confirms readiness. A quick match keeps everyone at the same temporary table after play. **Bir tur daha** proposes the same game and **Başka bir şey** opens the picker. Choose **Devam etsin** to keep the table. Once everyone responds or ten minutes pass, at least two consenting players can keep a private table without becoming friends. Only those who accepted stay. Unconfirmed quick tables are lost on server restart. Enable **Keşifte görünürlük** under **Arkadaşlar** to appear in discovery. Players at the same game table can see each other’s summary statistics, follow one another and send friend requests even with discovery disabled. Friends can invite each other to private rooms.

Open **Tribün** beside table chat to follow a game without playing. Spectators see public progress. Çizgi Zinciri reveals drawings to the table when the chain ends. Use **Bildir** to report and hide a drawing. Drawings are never saved to the snapshot. Eliminated Mafya players can continue chatting at the table.

The header theme menu follows the system or stores an explicit light or dark preference. Favorites are local to this browser origin. Open **Masalar** to filter by topic or free seats. **Bak** previews up to five public messages without sitting down. **Otur** joins and **Çık** frees the seat. **Masalarıma ekle** saves a shortcut without reserving a seat. The eight starting tables stay open. Other public tables close after ten empty minutes. Use **Masa aç** to create a public or private table. Invite friends from **Üyeler** in a private group. **Masalarım** lists private memberships and saved public tables.

## Access and staging

A guest must declare they are at least 18 before the server sends any lobby, table or chat data. This is a self-declaration only. Legal requirements need separate review. The first public seat shows three rules. Both choices are stored per guest. Tabs share a guest key on the same origin. Use separate browser profiles on shared devices.

The repository includes `render.staging.yaml`. Deployment status is unverified. The current free blueprint has no persistent disk. **Render loses snapshot files on restart or redeploy without a persistent disk.** Persistence requires a disk-backed service and `BIMASA_SNAPSHOT_PATH` pointing to a file inside its mounted directory. See [Render persistent disks](https://render.com/docs/disks). The server does not enforce the blueprint's `BIMASA_TEST_PASSWORD`. Keep staging access restricted separately.

The server writes `.family31.json` locally and defaults to `.family-render.json` on Render. The snapshot includes guest profiles, session key digests, friendships, scores, public table metadata, membership, memories, reports and table bans. A ban lasts for the lifetime of its table. Snapshots expire after seven days without a save. **Chat and private messages are in memory only**, as are drawings, active matches, temporary quick tables and proposals.

## Offline moderation

Use the version 6 file on the server host. Listing prints report metadata and public bans. Stop the server and back up the snapshot before edits. A running server could overwrite offline changes. Use the exact identifiers from the list.

```sh
npm run moderate -- SNAPSHOT list
npm run moderate -- SNAPSHOT clear-report REPORT_ID
npm run moderate -- SNAPSHOT clear-ban TABLE_ID GUEST_ID
```

Replace `SNAPSHOT` with the file path. Each edit removes a single record. Clearing a report leaves personal blocks and bans intact. Clearing a ban does not restore membership. The script never extends the expiry.

Run `npm test` for rule checks. Run `npm run build` then `npm run qa` for isolated Playwright checks on port 4292. If needed, install Chromium with `npx playwright install chromium`. Screenshots are written to test-results/screenshots.

UNO is the catalog label for BiMasa's independent card game with single-hand and 500-point modes. It uses original art and nonstandard rules and has no official affiliation. Before play starts in standalone rooms that support bots, the host can add one bot, fill all seats or remove a guest or bot with ×. Removing a player resets readiness. Practice disables chat during play. The lounge and normal tables respect communication preferences. Sound settings are in Profile → Ayarlar, with quick mute in the arena.

Type a single line of up to 240 Unicode code points. Press Enter or Send. The arrow in the input opens approved phrases. Emoji, palette and personal pattern settings are available in all three composers. The server enforces a 600 ms message interval and a 250 ms reaction interval. A touch swipe replies. Long press opens message actions. The last 80 room messages and 80 private messages per guest are held in memory. Reaction and reply references are checked against the conversation. Personal chat styles are stored per guest on this device.

Run all commands from the BiMasa root. The full test suite includes the engine and rack comparisons.

Run `node regression/audio.mjs` for offline Chromium checks of the restored sound envelopes. Set `KEEP_SHOTS=1` for a full QA rerun that keeps existing evidence except the updated route views.

Run node social.qa.mjs after building for the five-session social cycle on 4292 with temporary local storage.

### 3.1 social entry
Choose **Arkadaş masası kur** for a group or **Davet et** beside a mutual friend for a two-person conversation. Both participants must opt into any match. Duo tables offer UNO Düello. Select a group table for the full activity list. Unsent table drafts stay in the current page when switching between a game and chat.

### Sual kartı and Birlikte tapmaca

In a social table, **Sual kartı** offers 40 questions in eight categories. Vote or write a reply, use **Sıradaki kart** to skip without answering, or choose **Kaydet** to keep the question in **Hafıza**. Anyone at the table with chat enabled can change the shared card. Opening and advancing share a two-second cooldown. **Birlikte tapmaca** runs **Üç İz** independently, so the card stays open while the group solves clues.

Startup atomically upgrades unexpired v3, v4 and v5 snapshots to v6. Back up the old file before upgrading. Existing profiles receive no automatic age declaration. Active cards, votes and puzzles stay in memory. See [table model notes](docs/TABLE-MODEL-NOTES.md) for commands and persistence.

### Mafya
Open your private role card, then confirm. At night the mafia chooses a target, the doctor protects a player and the detective privately investigates one player. Citizens sleep. Discuss during the day and select a seat to vote. A tied vote eliminates nobody. The town wins when all mafia members are out. The mafia wins at parity. Three full rounds without an elimination end in a draw. For a browser check run `node regression/mafia.mjs` against a local test server.

### Okey
Drag the left discard or the stock to an empty slot or into a row. Drag a tile to the lower right to discard. A pointer click alone never draws. With the keyboard, press Enter or Space on the stock or left pile, select a tile and activate the right pile. Escape cancels a drag. Arrow keys reposition tiles. The Istaka menu contains sorting, undo, zoom, edit mode and discard history. Select a tile and use Bitiş to attempt a finish.

## Verification

Run STUDIO=1 npm run qa for a full multiplayer scoring game, and INTERACTION=1 npm run qa for presence and card motion. Stop the dev server before QA. Run these sequentially after building on the same port 4292. The QA processes use temporary loopback listeners and do not read the active pilot snapshot.

```sh
npm test
npm run qa
EXTRA31=1 npm run qa
OKEY_MOTION=1 npm run qa
node social.qa.mjs
```

The motion check uses deterministic QA deals for a bot win and a seven-pair replay. The social cycle uses five separate Chromium contexts. Vitest compares seeded traces to fingerprints recorded from the original engines at 4546158. Production and the commands above use only local dependencies.

### In-game profiles and messages

Open a player’s profile to follow them or send a friend request. Accepted friends and mutual followers can use **Özel mesaj** without leaving the game. The bell at the table opens requests, follow-back actions and the **Anlık bildirimler** toggle. The toggle only silences popups on this browser. The existing chat preference still controls messaging.

### Atlas

Landing on Tatil cancels a bonus roll and skips the next turn. A sleeping pawn shows Zz. Roll doubles to move out of jail, or pay $60 to leave and end the turn. The former release card now awards $60 using the normal surprise reward rules.

### Isolated table regression

After building, run `FAMILY_QA=1 BM_TEST_PORT=4398 node --import tsx server.ts` and then `node regression/social-table.mjs` in another terminal. This uses an in-memory server and two isolated browser sessions.
