import { blank, type Board, type Move } from "./src/model";
import { subjects, inks } from "./src/pieces";
import { configFor, specFor, type Config } from "./src/modes";
import { renk, type RenkState } from "./src/original/renk";
import type { CardAction, Drawing } from "./src/original/shared";
import { RuleError as PluginError } from "./src/original/plugin";
import {
  cizgiGame,
  advanceCizgi,
  assignedChain,
  cizgiDuration,
  type ActiveCizgiState,
} from "./src/original/drawing";
import {
  advanceCizgiScore,
  cizgiScoreDuration,
} from "./src/original/drawing/score";
// A Family sketch is a validated template token. Only this adapter constructs marks.
function sketch(n: number): Drawing {
  return {
    strokes: [
      { tool: "pencil", color: "#000000", size: 1, points: [[n / 10000, 0]] },
    ],
  };
}
function token(d?: Drawing) {
  const mark = d?.strokes[0];
  return mark && "points" in mark ? Math.round(mark.points[0][0] * 10000) : -1;
}
import { RuleError, shuffled as mix } from "./src/original/core";
import { okey, type OkeyState } from "./src/original/okey";
import { physical, numberOf } from "./src/original/numbers";
import * as party from "./src/original/goygoy";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const random = (n: number) => Math.floor(Math.random() * n);
const shuffled = (a: number[]) => mix(a, random);

const valid = (n: number, len: number) =>
  Number.isInteger(n) && n >= 0 && n < len;
export class Match {
  b = blank();
  hands: number[][];
  deck: number[] = [];
  tiles?: OkeyState;
  jokes?: party.GoygoyState;
  get order() {
    return this.jokes!.entries.map((e) => Number(e.owner));
  }
  get answers() {
    return this.players.map((id) => Number(this.jokes!.selections[id] ?? -1));
  }
  config: Config;
  teams: boolean;
  players: string[];
  cards?: RenkState;
  drawing?: ActiveCizgiState;
  get chains() {
    return this.drawing?.rule === "cizgi-1"
      ? this.drawing.chains.map((c) =>
          this.players.map((_, k) => {
            const e = c.entries[k];
            return !e || e.fallback
              ? -1
              : e.kind === "text"
                ? Number(e.text)
                : token(e.drawing);
          }),
        )
      : [];
  }
  started = Date.now();
  finished = false;
  clock(duration = 45000) {
    this.b.duration = duration;
    this.b.deadline = Date.now() + duration;
  }
  constructor(
    public game: number,
    input?: Config | boolean,
    private rng = random,
  ) {
    const config = configFor(game, input);
    if (!config) throw new Error("mode");
    this.config = config;
    this.teams = specFor(config).teams;
    this.players = range(config.count).map(String);
    const options = {
      players: this.players,
      teams: this.teams,
      length: config.length,
      cizgiPace: config.pace,
      cizgiTarget: config.target,
      cizgiMode: config.id === "score" ? ("score" as const) : undefined,
    };
    this.hands = this.players.map(() => []);
    this.b.scores = this.players.map(() => 0);
    if (game < 2) this.clock();
    if (game === 0) this.syncCards(renk.start(options, rng));
    else if (game === 1) {
      let first = true;
      this.dealTiles(
        okey.start(
          {
            ...options,
            circularSequences: config.circular,
            players: ["0", "3", "2", "1"],
          },
          (n) => {
            if (first) {
              first = false;
              return 1;
            }
            return rng(n);
          },
        ),
      );
    } else if (game === 2) this.syncParty(party.goygoy.start(options, rng));
    else this.syncDrawing(cizgiGame.start(options, rng));
  }
  round(s: RenkState | OkeyState) {
    this.b.roundNumber = s.round;
    this.b.between = !!s.roundResult && !s.result;
    this.b.roundWinners = s.roundResult?.winners.map(Number);
    if (s.result) this.end(s.result.winners.map(Number));
    else if (this.b.between) this.clock(this.game === 1 ? 60000 : 12000);
  }
  syncCards(s: RenkState) {
    this.cards = s;
    Object.assign(this.b, {
      turn: s.turn,
      scores: s.scores,
      direction: s.direction,
    });
    this.round(s);
  }
  dealTiles(state: OkeyState) {
    const convert = (tile: { id: string }) => {
      const [, color, num, copy] = tile.id.split("-");
      return physical(
        color === "false"
          ? 104 + Number(num)
          : ["red", "yellow", "blue", "black"].indexOf(color) * 13 +
              Number(num) -
              1 +
              52 * Number(copy),
      );
    };
    state.stock = state.stock.map(convert);
    state.indicator = convert(state.indicator) as OkeyState["indicator"];
    for (const id of state.config.players)
      state.hands[id] = state.hands[id].map(convert);
    this.syncTiles(state);
  }
  syncTiles(s: OkeyState) {
    this.tiles = s;
    const b = this.b;
    b.indicator = numberOf(s.indicator);
    b.turn = Number(s.config.players[s.turn]);
    this.deck = s.stock.map(numberOf);
    this.hands = range(4).map((i) => s.hands[i].map(numberOf));
    b.tops = range(4).map((i) => Number(s.discards[i].at(-1)?.id ?? -1));
    b.scores = range(4).map((i) => s.scores[i]);
    if (s.round !== b.roundNumber) b.movements = [];
    this.round(s);
  }
  syncParty(s: party.GoygoyState) {
    const b = this.b,
      first = !this.jokes || this.jokes.phase !== s.phase;
    this.jokes = s;
    const players = this.players;
    const phase = ["selection", "voting", "results"].indexOf(s.phase);
    const round = s.history.length - Number(phase === 2);
    b.step = round * 3 + phase;
    b.prompt = Number(s.situations[round]);
    b.done = players.map((id) =>
      phase === 0
        ? id in s.selections
        : phase === 1
          ? id in s.favorites! || !s.entries.some((e) => e.owner !== id)
          : s.readiness.includes(id),
    );
    b.scores = players.map((id) => s.points[id] / 420);
    this.hands = players.map((id) => s.hands[id].map(Number));
    this.deck = s.deck.map(Number);
    if (first) this.clock(party.goygoyPhaseDuration[s.phase]);
    if (s.result && b.done.every(Boolean))
      this.end(s.result.winners.map(Number));
  }
  syncDrawing(s: ActiveCizgiState) {
    const b = this.b,
      changed = this.drawing?.step !== s.step;
    this.drawing = s;
    b.step = s.step;
    b.done = this.players.map(
      (p) =>
        !cizgiGame
          .project(s, p, 0)
          .legal.some((a) =>
            [
              "cizgi.text",
              "cizgi.drawing",
              "cizgi.guess",
              "cizgi.choose",
            ].includes(a),
          ),
    );
    if (s.rule === "cizgi-2") {
      b.scores = this.players.map((p) => s.scores[p]);
      b.turn = Number(s.drawer);
      b.roundNumber = s.round;
      if (s.winner) this.end([Number(s.winner)]);
      else if (changed) this.clock(cizgiScoreDuration(s));
    } else if (s.step === s.players.length) this.end([]);
    else if (changed) this.clock(cizgiDuration(s));
  }
  view(i: number): Board {
    const b = this.b,
      v = {
        ...b,
        stock: this.deck.length,
        counts: this.hands.map((h) => h.length),
        hand: this.hands[i],
      };
    if (this.cards) {
      v.uno = renk.project(this.cards, String(i), b.revision);
      v.counts = this.cards.hands.map((h) => h.length);
      v.stock = this.cards.stock.length;
    }
    if (this.tiles) {
      v.okey = okey.project(this.tiles, String(i), b.revision);
      v.claim = v.okey.legal.includes("indicator");
    }
    if (this.game === 2) {
      if (b.step % 3 === 1)
        v.choices = this.order.map((k) => (i === k ? -1 : this.answers[k]));
      if (b.step % 3 === 2 || this.finished) {
        v.choices = [...this.answers];
        v.votes = this.players.map(
          (id) =>
            this.jokes!.history.at(-1)?.entries.find((e) => e.owner === id)
              ?.votes ?? 0,
        );
      }
    } else if (this.drawing?.rule === "cizgi-2") {
      v.scoring = cizgiGame.project(this.drawing, String(i), b.step).scoreGame;
      v.prompt = token(this.drawing.drawing);
    } else if (this.drawing) {
      if (this.finished) v.stories = this.chains;
      else if (b.step)
        v.prompt =
          this.chains[assignedChain(this.drawing, String(i))][b.step - 1];
    }
    return v;
  }
  end(winners: number[]) {
    this.finished = true;
    this.b.winners = winners;
    this.b.deadline = 0;
  }
  advance() {
    const b = this.b;
    if (this.finished) return;
    if (this.game < 2) {
      if (b.between) {
        this.clock();
        if (this.cards) this.syncCards(renk.next(this.cards, this.rng));
        if (this.tiles) this.dealTiles(okey.next(this.tiles, this.rng));
        b.revision++;
      } else this.auto(b.turn, true);
      return;
    }
    if (this.jokes) {
      if (this.jokes.result) this.end(this.jokes.result.winners.map(Number));
      else this.syncParty(party.advanceGoygoy(this.jokes, this.rng));
      return;
    }
    const s = this.drawing!;
    this.syncDrawing(
      s.rule === "cizgi-1"
        ? advanceCizgi(s)
        : advanceCizgiScore(s, this.players, this.rng),
    );
  }
  act(i: number, m: Move) {
    const b = this.b,
      h = this.hands[i];
    if (!m || this.finished || !h || m.step !== b.step) return false;
    const { kind, n = -1 } = m;
    if (this.game >= 2) {
      if (b.done[i] || kind !== "pick" || !Number.isInteger(n)) return false;
      if (this.game === 2) {
        const state = this.jokes!;
        if (
          (state.phase === "results" && n !== -1) ||
          (state.phase === "voting" &&
            n !== -1 &&
            !valid(n, state.entries.length))
        )
          return false;
        try {
          this.syncParty(
            party.goygoy.apply(
              state,
              String(i),
              state.phase === "selection"
                ? { type: "goygoy.submit", card: String(n) }
                : state.phase === "voting"
                  ? {
                      type: "goygoy.favorite",
                      entry: state.entries[n]?.id ?? null,
                    }
                  : { type: "goygoy.ready" },
              this.rng,
            ),
          );
          return true;
        } catch (e) {
          if (e instanceof RuleError || e instanceof PluginError) return false;
          throw e;
        }
      } else {
        const s = this.drawing!,
          step = b.step;
        const draw = s.rule === "cizgi-1" ? step % 2 === 1 : s.phase === "draw";
        if (
          draw
            ? !valid(n, subjects.length * 256 * inks.length) || !(n % 256)
            : !valid(n, subjects.length)
        )
          return false;
        try {
          this.syncDrawing(
            cizgiGame.apply(
              s,
              String(i),
              draw
                ? { type: "cizgi.drawing", step, drawing: sketch(n) }
                : s.rule === "cizgi-1"
                  ? { type: "cizgi.text", step, text: String(n) }
                  : s.phase === "choose"
                    ? { type: "cizgi.choose", step, choice: n as 0 | 1 }
                    : { type: "cizgi.guess", step, text: subjects[n] },
              this.rng,
            ),
          );
          return true;
        } catch (e) {
          if (e instanceof PluginError) return false;
          throw e;
        }
      }
    }
    if (m.revision !== b.revision || b.between) return false;
    if (this.cards) {
      const a = m.card;
      if (
        kind !== "card" ||
        !a ||
        typeof a.type !== "string" ||
        (a.type === "play" &&
          (typeof a.id !== "string" ||
            (a.declare !== undefined && typeof a.declare !== "boolean")))
      )
        return false;
      try {
        this.syncCards(renk.apply(this.cards, String(i), a, this.rng));
      } catch (e) {
        if (e instanceof PluginError) return false;
        throw e;
      }
      b.revision++;
      b.last = a.type;
      if (
        !this.finished &&
        !b.between &&
        !["declare", "catch"].includes(a.type)
      )
        this.clock();
      return true;
    } else {
      if (
        !this.tiles ||
        !(
          kind === "draw" ||
          kind === "take" ||
          kind === "discard" ||
          kind === "finish" ||
          kind === "indicator"
        ) ||
        !Number.isInteger(n)
      )
        return false;
      try {
        const taken = b.tops[(i + 3) % 4];
        const next = okey.apply(this.tiles, String(i), {
          type: kind,
          id: String(n),
        });
        this.syncTiles(next);
        // Retain a short public sequence for coalesced snapshots. Never project a stock id.
        if (kind !== "indicator" && !(kind === "draw" && next.roundResult)) {
          const event = { actor: i, revision: b.revision + 1 };
          b.movements = (b.movements ?? []).slice(-7);
          b.movements.push(
            kind === "draw"
              ? { ...event, kind }
              : { ...event, kind, tile: kind === "take" ? taken : n },
          );
        }
        b.last =
          kind === "indicator"
            ? "Gösterge açıldı"
            : kind === "discard" || kind === "finish"
              ? "Taş atıldı"
              : "Taş alındı";
      } catch (e) {
        if (e instanceof RuleError || e instanceof PluginError) return false;
        throw e;
      }
    }
    if (!b.between && !this.finished && kind !== "indicator") this.clock();
    b.revision++;
    return true;
  }
  auto(i: number, expired = false) {
    const b = this.b,
      m = { step: b.step, revision: b.revision };
    if (this.finished || b.between) return false;
    if (this.cards) {
      const card = (
        expired ? renk.timeout(this.cards) : renk.bot(this.cards)
      ) as CardAction | null;
      return !!card && this.act(i, { ...m, kind: "card", card });
    }
    if (this.tiles) {
      const action = expired ? okey.timeout(this.tiles) : okey.bot(this.tiles);
      return (
        !!action &&
        this.act(i, {
          ...m,
          kind: action.type,
          n: "id" in action ? Number(action.id) : -1,
        })
      );
    }
    if (this.jokes) {
      const action = party.goygoyBot(this.jokes, String(i));
      if (!action || this.b.done[i]) return false;
      this.syncParty(
        party.goygoy.apply(this.jokes, String(i), action, this.rng),
      );
      return true;
    }
    const v = this.view(i);
    let n = -1;
    n =
      b.step === 0
        ? shuffled(range(subjects.length))[0]
        : b.step % 2 === 1
          ? Math.max(0, v.prompt) * 256 + 255
          : Math.max(0, Math.floor(v.prompt / 256) % subjects.length);
    return this.act(i, { ...m, kind: "pick", n });
  }
}
