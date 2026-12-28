import { atlasCues } from "./atlas/sounds";
import { games, type View } from "./model";
// Only transitions in accepted snapshots produce network sounds.
export function cues(prev: View | undefined, next: View): string[] {
  if (!prev || prev.me.id !== next.me.id) return [];
  const out: string[] = [],
    r = next.room,
    old = prev.room;
  if (
    next.invites.some((t) => !prev.invites.some((p) => p.id === t.id)) ||
    next.requests.some((id) => !prev.requests.includes(id))
  )
    out.push("invite");
  if (
    !prev.quiet &&
    next.mail[0]?.from !== next.me.id &&
    !next.quiet &&
    next.mail[0]?.id &&
    prev.mail[0]?.id !== next.mail[0].id
  )
    out.push("message");
  if (!r) return out;
  const total = r.config?.count ?? games[r.game].count;
  if (old?.id !== r.id)
    return r.players.length === total ? [...out, "found"] : out;
  const msg = r.messages.at(-1);
  if (
    !next.quiet &&
    !prev.quiet &&
    msg &&
    msg.from !== next.me.id &&
    msg.id !== old.messages.at(-1)?.id
  )
    out.push("message");
  if (old.round !== r.round) return [...out, "again"];
  if (old.players.length < r.players.length)
    out.push(r.players.length === total ? "found" : "join");
  if (r.replay.length > old.replay.length) out.push("ready");
  if (
    old.ready.length < r.ready.length &&
    old.players.length === r.players.length
  ) {
    if (r.ready.length === total)
      return [...out, ["deal", "rack", "prompt", "subject", "deal"][r.game]];
    out.push("ready");
  }
  if (r.ready.length !== total || old.winner) return out;
  const i = r.players.indexOf(next.me.id),
    a = old.board,
    b = r.board;
  if (r.winner)
    return [
      ...out,
      r.game === 3 && !b.scoring
        ? "story"
        : !b.winners.length
          ? "tie"
          : b.winners.includes(i)
            ? r.game === 1
              ? "handWin"
              : "win"
            : "loss",
    ];
  if (r.game === 4) {
    if (a.atlas && b.atlas) out.push(...atlasCues(a.atlas, b.atlas, i));
    if (b.turn === i && a.turn !== i && !out.includes("atlas-cash")) out.push("ready");
    return out;
  }
  if (r.game < 2 && a.revision !== b.revision) {
    if (b.roundNumber !== a.roundNumber) out.push(r.game ? "rack" : "deal");
    else if (r.game === 0 && b.uno) {
      if (b.last === "play") {
        out.push(b.uno.top.kind === "number" ? "play" : b.uno.top.kind);
        if (b.counts[a.turn] === 1)
          out.push(b.uno.vulnerable ? "uno" : "declare");
      } else if (b.last === "declare") out.push("declare");
      else if (b.last !== "pass")
        out.push(b.last === "chooseColor" ? "color" : "draw");
    } else if (r.game === 0)
      out.push(
        b.stock < a.stock && b.tops[0] === a.tops[0]
          ? "draw"
          : b.counts[a.turn] === 1
            ? "color"
            : "play",
      );
    else if (b.movements?.at(-1)?.revision !== b.revision)
      out.push(
        b.last === "Gösterge açıldı"
          ? "joker"
          : a.turn === b.turn
            ? "tileDraw"
            : "discard",
      );
    if (a.turn !== i && b.turn === i) out.push("turn");
  } else if (r.game >= 2) {
    if (a.step !== b.step) {
      if (r.game === 2)
        out.push(
          b.mafia?.phase === "vote"
            ? "voteOpen"
            : b.mafia?.phase === "night"
              ? "deal"
              : "reveal",
        );
      else if (b.scoring)
        out.push(
          {
            choose: "subject",
            draw: "canvas",
            guess: "guessOpen",
            recap: "score",
            finished: "win",
          }[b.scoring.phase],
        );
      else out.push(b.step % 2 ? "canvas" : "guessOpen");
    } else if (!a.done[i] && b.done[i])
      out.push(
        r.game === 2
          ? b.mafia?.phase === "vote"
            ? "vote"
            : "ready"
          : ["choose", "drawing", "guess"][!b.step ? 0 : b.step % 2 ? 1 : 2],
      );
  }
  return out;
}
