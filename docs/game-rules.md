# BiMasa game rules

This specification records the game behaviors, source editions and digital table decisions for the initial rule versions. See [implementation progress](PROGRESS.md) for what is available in the application and which behaviors have been verified.

| Rule version | Seats | Formats |
|---|---:|---|
| `renk-classic-v1` | 2, 3 or 4 | Quick round and 500-point match |
| `renk-partnership-v1` | 4 | Fixed 2v2, quick round and 500-point match |
| `okey-classic-v2` | 4 | Quick hand and 20-point match |
| `okey-partnership-v2` | 4 | Fixed 2v2, quick hand and 20-point match |

## Renk

Renk uses the classic 108-card matching rules. The four colors have one zero each, two of each number from 1 through 9, and two each of Skip, Reverse and Draw Two. Add four Wild and four Wild Draw Four cards. Every physical card has its own ID. The English portions of Mattel's basic and G7942 instructions supplement the requested edition, whose text encoding is difficult to extract. [Mattel requested edition](https://service.mattel.com/instruction_sheets/42001pr.pdf) · [Mattel basic instructions](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf) · [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

### Deal and turns

Each player receives seven cards. The highest card drawn for the initial dealer is the reference rule, with action cards valued at zero for that purpose. BiMasa selects the first dealer randomly and rotates the deal to the left across subsequent rounds. The server shuffles a complete deck for each round. Play starts clockwise at the seat to the dealer's left unless changed by the opening card. [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

| Opening card | Effect |
|---|---|
| Number | The player to the dealer's left plays first. |
| Skip | The player to the dealer's left is skipped. |
| Reverse | The dealer plays first and play proceeds toward the dealer's right. |
| Draw Two | The player to the dealer's left draws two and is skipped. |
| Wild | The player to the dealer's left chooses the active color and makes the opening play. |
| Wild Draw Four | Return the card to the draw pile and turn up another. BiMasa can defer rejected cards until a valid opening is chosen, then shuffle them back into the stock. |

Opening effects follow the classic instructions. At a two-seat table, opening Skip and Draw Two leave the dealer with the first play, as does an opening Reverse. [Mattel basic instructions](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf)

- A player can put down one card matching the active color, top number or top action symbol. An ordinary Wild matches any discard and requires the player to select an active color. A colored card updates the active color to its own color. Skip moves past the next seat. Reverse changes the direction. Draw Two makes the next seat draw two and miss its turn. The skipped or penalized player cannot play another penalty in response. When a later player takes a regular turn, a matching Draw Two on top of a settled Draw Two is a normal symbol match. [Mattel basic instructions](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf)
- A player may choose to draw even when there is a match in their hand. Draw one card. If it can be played, that card alone can be played on the same turn. The player can also keep it and pass. An unplayable draw ends the turn. When the stock runs out, shuffle the discard pile below its top card to replenish it without losing the active color. [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)
- In two-player rounds, Reverse and Skip give the acting player another turn. Draw Two and a settled Wild Draw Four give the acting player another turn when the other seat served the penalty. A successful challenge leaves the challenger eligible to play. [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

### Wild Draw Four

The server records whether the actor held a colored card of the active color before the play. A card that matches only the number or symbol is irrelevant to this check. This rule version follows the older 108-card rules, so colorless Wilds do not count as color matches. Some later Mattel editions treat Wilds as matches. The actor may risk a bluff, and only the affected next player can accept or challenge. [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf) · [Mattel W2087 edition](https://service.mattel.com/instruction-sheets/files/W2087%20UNO%5BEnglish-Greek-Turkish-Romanian-Bulgarian-Croatian-Serbian-Arabic%5D%20%5B8LE%5D.PDF.pdf)

| Response | Draw | Next turn |
|---|---|---|
| Accept | Target draws four. | Target is skipped. |
| Challenge succeeds | Actor draws four. | Target takes its turn. |
| Challenge fails | Target draws six. | Target is skipped. |

Keep the selected color in each case. The server adjudicates against the saved eligibility fact and publishes the ruling. This replaces the physical hand inspection and keeps other players' hands private. On timeout, accept the four-card penalty. A final Wild Draw Four remains pending through the response and any resulting draw. The round ends when the actor's hand is still empty after settlement. A final Draw Two applies its draw before scoring. [Mattel basic instructions](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf) · [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

### Last card and scoring

Call last card when playing down from two cards to one. BiMasa accepts the declaration with the play or separately before another player catches it. A missed call can be caught once, between the second-to-last play and the next turn's first draw or play. A successful catch draws two cards for the player who missed the call. The server serializes declaration, catch and turn actions. The window closes at the next turn's first committed action, including a second turn for the same seat. A multi-step mandatory penalty needs an opportunity for call or catch before the penalty draw is committed. [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

BiMasa protects the online declaration opportunity using server time. After an unannounced penultimate card, the owner has a 600 ms declaration head start. Then any eligible other player may catch it, with ordinary turn progression, mandatory penalty settlement and automatic actions held until 1.6 seconds after the play. Declaring or catching can release the hold early. If neither happens, the next committed move still closes the usual catch opportunity. A combined play-and-declare never introduces this pause.

Number cards score their face value. Colored action cards score 20 each and Wilds score 50 each. When one player goes out, sum their opponents' remaining cards after any final draw. Quick mode ends after that round. The full match ends when a player's cumulative score reaches at least 500. The four-seat partnership version pairs opposite seats. Either partner can go out, and the two opposing hands alone score for the winning team. Use the same 500-point target for the full team match. Partners keep their hands private. [Mattel basic instructions](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf) · [Mattel G7942 edition](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)

BiMasa rejects ordinary mismatches before committing an action and leaves the turn available so keyboard and touch mistakes can be corrected. The official optional stacking and alternative scoring variants are outside these versions. Keep Renk's name and artwork original. Review naming, artwork and relevant rights before commercial distribution. [Mattel basic instructions and optional house rules](https://service.mattel.com/instruction_sheets/uno%20basic%20is.pdf)

## Traditional Turkish Okey

### Deal and turns

Use 106 uniquely identified tiles. Each of the four colors has two physical copies of every numbered tile from 1 through 13. There are two additional false jokers. Select a numbered indicator, remove it from the stock and show it for the hand. Each physical tile one higher in its color is a true joker. A 13 indicator makes the two matching-color 1s jokers. Each false joker has the fixed face represented by the true joker for this particular hand. For example, with a red 4 indicator, the two physical red 5s are wild and each false joker acts as an ordinary red 5. BiMasa uses a shuffled pool and draws the first eligible numbered indicator to implement the documented simplified deal. [Pagat's equipment and distribution rules](https://www.pagat.com/rummy/okey.html#distribution)

Start with a random dealer and rotate to the right between hands. The player to that dealer's right receives 15 tiles and discards first. Everyone else receives 14, leaving 48 tiles in stock after removal of the indicator. Play counterclockwise. On later turns, take the immediately preceding player's latest discard or draw one tile from the stock, then discard to return to 14 tiles. Discard tops are visible to all. The owner and the player with the opportunity to take from that discard pile can inspect its older tiles privately. Those older tiles cannot be taken. Rack arrangement is a local preference. An opponent's rack and stock faces stay private. [Pagat's play and discard rules](https://www.pagat.com/rummy/okey.html#play)

The indicator stays out of the stock. A player initially holding its exact physical counterpart may show it in the opening stage before their own first draw, or before the opening discard if they are the starting player. This reveals that tile while keeping it in the rack. One copy can be claimed once per hand. BiMasa displays the bonus with the hand's score changes. [Pagat's scoring rules](https://www.pagat.com/rummy/okey.html#scoring) · [Chat.org.tr's indicator and scoring guidance](https://chat.org.tr/okey-puan-hesaplama)

### Winning and stock exhaustion

A finish submits a discard from the 15-tile rack. The server verifies that the other 14 physical tiles can be partitioned into valid groups. A classic set has three or four different colors of the same rank. A run has three or more consecutive ranks in one color. Accept both `1–2–3` and `12–13–1`. A single run can use rank 1 at one endpoint only, so `13–1–2` is invalid. A seven-pair finish consists of seven pairs matching both color and rank. True jokers can fill a missing face where legal, including making a pair with any tile. The two true jokers can represent the same chosen face when paired together. False jokers use their fixed face in sets, runs and pairs. [Pagat's winning-hand rules](https://www.pagat.com/rummy/okey.html#play)

Use exact multiset partitioning with memoization over remaining tile counts and wildcard count. Sets and runs should try alternative legal groups because a duplicate or joker used in one can make a later group impossible. Check seven pairs separately. If both arrangements are valid, the player can claim the higher-scoring pair finish. Only a successful finish publishes the winning rack. Regular discards reveal a single tile. [Pagat's winning-hand rules](https://www.pagat.com/rummy/okey.html#play)

When the last drawable stock tile is taken, its recipient can still finish. At a later decision with an empty stock, the previous discard remains available. If the player elects to end the hand instead of taking it, the hand is drawn. A drawn hand has no finish debit. The indicator is never drawn. [Pagat's play and scoring rules](https://www.pagat.com/rummy/okey.html#play)

**Online repetition policy.** Okey v2 closes a hand as a draw after 32 consecutive completed discard-sourced turns, equal to eight full-table laps. Drawing from the stock resets this counter. The first opening discard is excluded. A legal finish takes precedence over the limit, and neither a repetition draw nor an exhausted-stock draw debits finish points. Indicator points already applied remain in the score. A standard match follows its usual next-hand and top-score rules. Existing persisted hands begin with zero recorded discard-only turns after upgrade.

The winning hand projection includes the validated groups, physical tiles and interpreted faces, the finishing discard, the finish debit and its charged seats, and scores just before the debit. A wildcard can be shown as its substituted face alongside its physical identity. Other racks remain private. Legacy completed hands may lack this breakdown.

### Scores and regional choices

The following countdown values use Pagat's ordinary and double finishes, plus the documented online combined double. A quick hand ends on its finish or draw. A full match starts each score at 20 and checks for completion at the end of each hand. [Pagat's scoring rules and variations](https://www.pagat.com/rummy/okey.html#scoring) · [Chat.org.tr's classic scoring reference](https://chat.org.tr/okey-puan-hesaplama)

| Event | Debit to each opposing seat in solo, or to the opposing team once |
|---|---:|
| Ordinary sets or runs finish | 2 |
| Sets or runs finish discarding a true joker | 4 |
| Seven-pair finish | 4 |
| Seven-pair finish discarding a true joker | 8 |
| Opening indicator claim | 1 |
| Drawn hand finish | 0 |

The matching false joker discarded at the finish carries its ordinary fixed face, so it does not trigger the true-joker multiplier. A recorded indicator claim is a separate debit from the hand finish. In the 20-point match, someone reaching zero or below ends the match after settlement. BiMasa places the highest remaining score first and shares a placement across equal scores, following the documented online top-score variant. Pagat also describes a top-two-winners convention and a player-elimination variant. [Pagat's variations](https://www.pagat.com/rummy/okey.html#variations) · [Chat.org.tr's classic scoring reference](https://chat.org.tr/okey-puan-hesaplama)

Partnerships pair opposite seats and use one score per team. A player can finish individually. Only the opposing team's single score is debited when a player finishes or claims the indicator. At the end of a full match, the surviving higher-scoring team wins, or the teams draw when equal. BiMasa uses the same stock and turn rules as in its solo format. Variants that draw the indicator, add a color multiplier or require publicly committing to pairs are outside these rule versions. [Şanlıurfa's published partnership rules](https://sanliurfa.com/oyun/esli-okey) · [Pagat's variations](https://www.pagat.com/rummy/okey.html#variations)

## Online table behavior

The server owns randomness, deadlines, action ordering and scoring. It exposes a public view of table events and a separate private view to each authenticated seat. Practice bots are labeled and use their own legal view of the same engine. Online timing is room policy and must be communicated before play. A turn timeout resolves a pending choice using its announced default. When a match is interrupted and recovery is unavailable, record it as interrupted without awarding a rules-based win. See the [implementation progress](PROGRESS.md) for the active timeout, rematch and recovery behavior.
