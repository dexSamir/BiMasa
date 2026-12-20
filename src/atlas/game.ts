import { z } from "zod";
import type { Config } from "../modes";
import {
  type AtlasView,
  paired,
  type PendingTrade,
  worth,
  type AtlasCue,
  type Deal,
  route,
  boardFor,
  money as dollars,
  groupsFor,
  coastal,
  minimum,
  buildPrice,
  rent,
  loan,
  release,
  canBuild,
  canMortgage,
  canOffer,
  canSell,
  tradable,
  flights,
  members,
} from "./map";
const money = z.int().min(0).max(1000000),
  index = z.int().min(0).lt(Math.max(route.length, coastal.length)),
  list = z.array(index).max(Math.max(route.length, coastal.length));
const action = z.union([
  z.object({
    type: z.enum(["roll", "buy", "skip", "end", "release", "pass", "bankrupt"]),
  }),
  z.object({
    type: z.enum(["build", "sell", "mortgage", "redeem", "fly"]),
    k: index,
  }),
  z.object({
    type: z.enum(["accept", "reject", "withdraw"]),
    id: z.int().positive(),
  }),
  z.object({ type: z.literal("bid"), amount: money }),
  z.object({
    type: z.literal("offer"),
    counter: z.int().positive().optional(),
    deal: z.object({
      to: z.int().min(0).max(7),
      give: list,
      take: list,
      pay: money,
      ask: money,
    }),
  }),
]);
export type AtlasAction = z.infer<typeof action>;
const empty = () => ({ owner: -1, level: 0, pledged: false });
export class Atlas {
  v: AtlasView;
  winners: number[] = [];
  private due = 0;
  private started = Date.now();
  private stats: NonNullable<AtlasView["results"]> = {
    elapsed: 0,
    turns: 0,
    trades: 0,
    doubles: 0,
    messages: 0,
    visits: [],
    arrests: [],
    history: [],
  };
  message() {
    if (this.v.phase !== "end") this.stats.messages++;
  }
  private sample() {
    const history = this.stats.history;
    const point = {
      turn: this.v.rollId,
      values: this.v.players.map((_, i) => worth(this.v, i)),
    };
    if (history.at(-1)?.turn === point.turn && history.length > 1)
      history.pop();
    history.push(point);
    if (history.length > 512)
      this.stats.history = history.filter((_, i) => i % 2 === 0);
  }
  constructor(
    private config: Config,
    private rng: (n: number) => number,
  ) {
    const order = Array.from({ length: config.count }, (_, i) => i);
    if (config.shuffle)
      for (let k = order.length - 1; k > 0; k--) {
        const j = rng(k + 1);
        [order[j], order[k]] = [order[k], order[j]];
      }
    this.v = {
      players: Array.from({ length: config.count }, () => ({
        cash: config.capital ?? 1500,
        at: 0,
        out: false,
        held: 0,
        sleeping: false,
        stamps: [],
      })),
      lots: (config.board === "coast" ? coastal : route).map(empty),
      turn: order[0],
      actor: order[0],
      round: 1,
      rules: config,
      order,
      pot: 0,
      phase: "roll",
      dice: [1, 1],
      path: [],
      rollId: 0,
      roller: -1,
      doubles: 0,
      bonus: false,
      log: [],
      trades: [],
      offeredBy: [],
      changes: [],
      flew: false,
      creditor: -1,
    };
    this.stats.visits = this.v.lots.map(() => 0);
    this.stats.arrests = this.v.players.map(() => 0);
    this.sample();
  }
  view(_seat: number) {
    return structuredClone(this.v);
  }
  private tradeId = 0;
  private note(
    text: string,
    cue: AtlasCue,
    seat = this.v.turn,
    details: Partial<
      Pick<
        AtlasView["log"][number],
        | "withdrawn"
        | "mortgages"
        | "from"
        | "deal"
        | "balances"
        | "lot"
        | "recipient"
      >
    > = {},
  ) {
    this.v.log.unshift({
      id: (this.v.log[0]?.id ?? 0) + 1,
      cue,
      seat,
      text,
      at: Date.now(),
      ...details,
    });
    this.v.log.length = Math.min(this.v.log.length, 160);
  }
  private next() {
    const v = this.v;
    if (v.bonus && !v.players[v.turn].out) {
      v.bonus = false;
      v.phase = "roll";
      return;
    }
    this.stats.turns++;
    v.doubles = 0;
    v.offeredBy = [];
    v.bonus = v.flew = false;
    const alive = v.players.flatMap((p, i) => (p.out ? [] : [i]));
    if (alive.length === 1) {
      this.winners = alive;
      v.phase = "end";
      return;
    }
    let index = v.order.indexOf(v.turn);
    while (true) {
      index = (index + 1) % v.order.length;
      if (index === 0) v.round++;
      const candidate = v.players[v.order[index]];
      if (candidate.out) continue;
      if (!candidate.sleeping) break;
      candidate.sleeping = false;
    }
    const i = v.order[index];
    v.turn = v.actor = i;
    v.phase = "roll";
  }
  private bank(amount: number) {
    if (this.config.vacation) this.v.pot += amount;
  }
  private cardDebt = false;
  private pending: AtlasView["changes"] = [];
  private credit(seat: number, amount: number) {
    if (!amount) return;
    this.v.players[seat].cash += amount;
    this.pending.push({ seat, amount });
  }
  private payRent(amount: number) {
    const v = this.v,
      lot = v.players[v.turn].at;
    this.credit(v.creditor, amount);
    this.note(
      boardFor(v)[lot].name + " kirası · " + dollars(amount) + " ödedi",
      "rent",
      v.turn,
      { lot, recipient: v.creditor },
    );
  }
  private settle() {
    const v = this.v;
    if (v.players[v.turn].cash < 0) {
      v.phase = "debt";
      return;
    }
    if (v.creditor >= 0) this.payRent(this.due);
    else if (this.cardDebt) this.bank(this.due);
    this.cardDebt = false;
    this.due = 0;
    v.creditor = -1;
    v.phase = "manage";
  }
  private customs() {
    const v = this.v,
      p = v.players[v.turn];
    p.at = boardFor(v).findIndex((s) => s.kind === "customs");
    v.path.push(p.at);
    this.stats.arrests[v.turn]++;
    p.held = 2;
    v.bonus = false;
    this.note("Hapse girdi", "jail");
    v.phase = "manage";
  }
  private reward(label: string, amount: number) {
    if (this.v.rules.vacation) this.bank(amount);
    else this.credit(this.v.turn, amount);
    this.note(
      label +
        (this.v.rules.vacation ? " · Tatil kasası +" : " · +") +
        dollars(amount),
      "gift",
    );
  }
  private move(n: number): void {
    const v = this.v,
      p = v.players[v.turn];
    const board = boardFor(v);
    if (p.at + n >= board.length) {
      const reward =
        v.path.length === 1 && p.at + n === board.length ? 300 : 200;
      this.credit(v.turn, reward);
      this.note("Başlangıç · +" + dollars(reward), "lap");
    }
    p.at = (p.at + n) % board.length;
    v.path.push(p.at);
    const k = p.at,
      s = boardFor(v)[k],
      l = v.lots[k];
    if (s.kind === "land" && !p.stamps.includes(s.group)) {
      p.stamps.push(s.group);
      if (p.stamps.length === groupsFor(v).length) {
        this.credit(v.turn, 360);
        p.stamps = [];
        this.note("Pasaport tamamlandı · +$360", "passport");
      }
    }
    if (s.price) {
      this.stats.visits[k]++;
      if (l.owner < 0) {
        v.phase = "buy";
        return;
      }
      if (l.owner !== v.turn && rent(v, k) > 0) {
        v.creditor = l.owner;
        this.due = rent(v, k);
        this.credit(v.turn, -this.due);
        if (p.cash < 0)
          this.note(s.name + " kira borcu · $" + this.due, "rent", v.turn, {
            lot: k,
            recipient: l.owner,
          });
      } else this.note(s.name + " · kira yok", "land");
    } else if (s.kind === "inspection") return this.customs();
    else if (s.kind === "tax") {
      this.due = s.tax === "income" ? Math.round(p.cash * 0.1) : 75;
      this.credit(v.turn, -this.due);
      this.note(s.name + " · −" + dollars(this.due), "fine");
    } else if (s.kind === "treasure") {
      const gift = [50, 100, 150][this.rng(3)];
      this.reward("Hazine", gift);
    } else if (s.kind === "post") {
      const card = this.rng(9);
      if (card >= 6) {
        const cities = board.filter((x) => x.kind === "land");
        const destination =
          card === 7
            ? board.find((x) => x.kind === "rest")!
            : card === 6
              ? (cities.find((x) => x.name === "Londra") ??
                cities[cities.length - 1])
              : cities[this.rng(cities.length)];
        this.note("Sürpriz · " + destination.name, "surprise");
        return this.move(
          (board.indexOf(destination) - k + board.length) % board.length,
        );
      }
      if (card === 0) {
        this.note("Sürpriz · Başlangıca uç", "surprise");
        return this.move(board.length - k);
      }
      if (card === 1) {
        this.reward("Sürpriz", 60);
      } else if (card === 2) {
        this.note("Sürpriz · Hapse git", "surprise");
        return this.customs();
      } else {
        const [text, amount] = (
          [
            ["Sergi geliri", 140],
            ["Bagaj cezası", -85],
            ["Bakım cezası", -125],
          ] as const
        )[card - 3];
        if (amount > 0) this.reward("Sürpriz · " + text, amount);
        else {
          this.credit(v.turn, amount);
          this.due = -amount;
          this.cardDebt = true;
          this.note("Sürpriz · " + text + " " + dollars(amount), "fine");
        }
      }
    } else if (s.kind === "rest") {
      v.players[v.turn].sleeping = true;
      v.bonus = false;
      this.credit(v.turn, v.pot);
      this.note(
        "Tatil" + (v.rules.vacation ? " · +" + dollars(v.pot) : ""),
        "vacation",
      );
      v.pot = 0;
    } else if (s.kind === "customs")
      this.note("Hapishaneyi ziyaret etti", "land");
    this.settle();
  }
  private roll() {
    const v = this.v,
      p = v.players[v.turn],
      a = 1 + this.rng(6),
      b = 1 + this.rng(6);
    v.dice = [a, b];
    v.path = [p.at];
    if (a === b) this.stats.doubles++;
    v.rollId++;
    v.roller = v.turn;

    if (p.held) {
      if (a === b) p.held = 0;
      else {
        v.phase = "manage";
        this.note("Hapiste kaldı", "jail");
        return;
      }
      this.note("Hapisten çıktı", "freedom");
    } else if (a === b && this.config.bonusRolls) {
      if (++v.doubles === 3) return this.customs();
      v.bonus = true;
    }
    this.move(a + b);
  }
  private auction() {
    const v = this.v,
      a = v.auction!;
    a.active = a.active.filter(
      (i) => i === a.leader || v.players[i].cash >= minimum(a),
    );
    const others = a.active.filter((i) => i !== a.leader);
    if (others.length) {
      v.actor = others.find((i) => i > v.actor) ?? others[0];
      return;
    }
    if (a.leader >= 0) {
      v.lots[a.lot].owner = a.leader;
      this.credit(a.leader, -a.price);
      this.note(
        boardFor(v)[a.lot].name + " · ihale −$" + a.price,
        "purchase",
        a.leader,
        { lot: a.lot },
      );
    }
    v.actor = v.turn;
    v.phase = "manage";
    delete v.auction;
  }
  private validDeal(d: Deal, from: number) {
    const v = this.v;
    return (
      d.to !== from &&
      v.players[d.to] &&
      !v.players[d.to].out &&
      d.pay <= v.players[from].cash &&
      d.ask <= v.players[d.to].cash &&
      !(d.ask && d.pay) &&
      d.take.length + d.give.length > 0 &&
      new Set([...d.give, ...d.take]).size === d.give.length + d.take.length &&
      d.give.every((k) => tradable(v, from, k)) &&
      d.take.every((k) => tradable(v, d.to, k))
    );
  }
  act(i: number, input: unknown): boolean {
    const v = this.v;
    this.pending = [];
    const previousRoll = v.rollId;
    if (!this.apply(i, input)) return false;
    if (v.rollId === previousRoll) v.path = [];
    v.trades = v.trades.filter(
      ({ from, deal, mortgages }) =>
        v.phase !== "end" &&
        !v.players[from].out &&
        this.validDeal(deal, from) &&
        [...deal.give, ...deal.take].every(
          (k) => v.lots[k].pledged === mortgages.includes(k),
        ),
    );
    v.changes = this.pending;
    this.sample();
    if (v.phase === "end") {
      this.stats.elapsed = Date.now() - this.started;
      v.results = this.stats;
    }
    return true;
  }
  private apply(i: number, input: unknown) {
    const v = this.v;
    if (!v.players[i] || v.players[i].out || v.phase === "end") return false;
    const a = action.safeParse(input).data;
    if (!a) return false;
    if (a.type === "offer") {
      if (!this.validDeal(a.deal, i)) return false;
      if (a.counter !== undefined) {
        const previous = v.trades.find((t) => t.id === a.counter);
        if (!previous || previous.deal.to !== i || previous.from !== a.deal.to)
          return false;
        v.trades = v.trades.filter((t) => t !== previous);
      } else {
        if (!canOffer(v, i) || paired(v, i, a.deal.to)) return false;
        v.offeredBy.push(i);
      }
      v.trades.unshift({
        id: ++this.tradeId,
        from: i,
        deal: a.deal,
        mortgages: [...a.deal.give, ...a.deal.take].filter(
          (k) => v.lots[k].pledged,
        ),
        balances: [v.players[i].cash, v.players[a.deal.to].cash],
      });
      return true;
    }
    if (a.type === "accept" || a.type === "reject" || a.type === "withdraw") {
      const t = v.trades.find((t) => t.id === a.id);
      if (!t || (a.type === "withdraw" ? t.from : t.deal.to) !== i)
        return false;
      const { from, deal: d, balances } = t;
      if (a.type === "accept") {
        if (
          !this.validDeal(d, from) ||
          v.phase === "auction" ||
          v.phase === "debt"
        )
          return false;
        this.stats.trades++;
        this.credit(i, d.pay - d.ask);
        this.credit(from, d.ask - d.pay);
        d.take.forEach((k) => (v.lots[k].owner = from));
        d.give.forEach((k) => (v.lots[k].owner = i));
      }
      v.trades = v.trades.filter((x) => x !== t);
      this.note(
        a.type === "accept"
          ? "Takası kabul etti"
          : a.type === "withdraw"
            ? "Teklifi geri çekti"
            : "Takası reddetti",
        a.type === "accept" ? "accept" : "reject",
        i,
        {
          deal: d,
          from,
          balances,
          mortgages: t.mortgages,
          withdrawn: a.type === "withdraw",
        },
      );
      return true;
    }
    if (i !== v.actor) return false;
    const p = v.players[i];
    if (v.phase === "auction") {
      const q = v.auction!;
      if (a.type === "pass") q.active = q.active.filter((j) => j !== i);
      else if (
        a.type === "bid" &&
        a.amount >= minimum(q) &&
        a.amount <= p.cash
      ) {
        q.leader = i;
        q.price = a.amount;
        this.note("Teklif · " + dollars(q.price), "bid", i);
      } else return false;
      this.auction();
      return true;
    }
    if (v.phase === "buy" && a.type !== "mortgage" && a.type !== "sell") {
      const s = boardFor(v)[p.at];
      if (a.type === "buy" && p.cash >= s.price) {
        this.credit(v.turn, -s.price);
        v.lots[p.at].owner = i;
        this.note(s.name + " satın aldı · −$" + s.price, "purchase", i, {
          lot: p.at,
        });
        v.phase = "manage";
      } else if (a.type === "skip") {
        v.phase = "manage";
        if (this.config.auctions) {
          v.phase = "auction";
          v.auction = {
            lot: p.at,
            price: 0,
            leader: -1,
            active: v.players.flatMap((x, j) => (x.out ? [] : [j])),
          };
          this.auction();
        }
      } else return false;
      return true;
    }
    if (
      a.type === "roll" &&
      (v.phase === "roll" || (v.phase === "manage" && v.bonus))
    ) {
      v.bonus = false;
      this.roll();
    } else if (
      a.type === "release" &&
      v.phase === "roll" &&
      p.held &&
      p.cash >= 60
    ) {
      this.credit(v.turn, -60);
      p.held = 0;
      this.note("$60 ödeyip hapisten çıktı", "freedom");
      this.next();
    } else if (a.type === "end" && v.phase === "manage") this.next();
    else if (
      a.type === "bankrupt" &&
      ["roll", "manage", "debt"].includes(v.phase)
    ) {
      if (v.creditor >= 0) this.payRent(Math.max(0, this.due + p.cash));
      else if (this.cardDebt) this.bank(Math.max(0, this.due + p.cash));
      v.lots.forEach((l, k) => {
        if (l.owner === i) v.lots[k] = empty();
      });
      this.cardDebt = false;
      p.out = true;
      p.cash = 0;
      v.creditor = -1;
      this.due = 0;
      this.note(v.phase === "debt" ? "İflas etti" : "Oyundan çekildi", "exit");
      this.next();
    } else if ("k" in a) {
      const k = a.k,
        l = v.lots[k];
      if (l?.owner !== i) return false;
      const cost = buildPrice(v, k);
      let label: string;
      if (a.type === "build" && canBuild(v, k) && p.cash >= cost) {
        this.credit(v.turn, -cost);
        l.level++;
        label = l.level === 5 ? "otel" : "ev";
      } else if (a.type === "sell" && canSell(v, k)) {
        this.credit(v.turn, cost / 2);
        l.level--;
        label = "bina satıldı";
      } else if (a.type === "mortgage" && canMortgage(v, i, k)) {
        this.credit(v.turn, loan(v, k));
        l.pledged = true;
        label = "ipotek +" + dollars(loan(v, k));
      } else if (a.type === "redeem" && l.pledged && p.cash >= release(v, k)) {
        this.credit(v.turn, -release(v, k));
        l.pledged = false;
        label = "ipotek kaldırıldı −" + dollars(release(v, k));
      } else if (a.type === "fly" && flights(v).includes(k)) {
        this.stats.visits[k]++;
        p.at = k;
        v.flew = true;
        label = "uçuş";
      } else return false;
      this.note(boardFor(v)[k].name + " · " + label, a.type, i, { lot: k });
      if (v.phase === "debt") this.settle();
    } else return false;
    return true;
  }
  botReply({ deal: d, id }: PendingTrade): AtlasAction {
    const v = this.v,
      p = v.players[d.to];
    const value = (ks: number[], owner: number) =>
      ks.reduce(
        (n, k) =>
          n +
          (boardFor(v)[k].price - (v.lots[k].pledged ? release(v, k) : 0)) *
            (members(v, k).every(
              (j) => v.lots[j].owner === owner || ks.includes(j),
            )
              ? 1.6
              : 1),
        0,
      );
    return {
      id,
      type:
        d.pay + value(d.give, d.to) >= d.ask + value(d.take, d.to) &&
        p.cash - d.ask >= 60
          ? "accept"
          : "reject",
    };
  }

  bot(expired = false): AtlasAction {
    const v = this.v,
      p = v.players[v.actor];
    if (!expired && v.phase !== "auction" && v.phase !== "debt") {
      const incoming = v.trades.find((t) => t.deal.to === v.actor);
      if (incoming) return this.botReply(incoming);
    }
    switch (v.phase) {
      case "roll":
        if (!expired && p.held && p.cash >= 60) return { type: "release" };
        return { type: "roll" };
      case "buy":
        return {
          type:
            !expired && p.cash >= boardFor(v)[p.at].price + 80 ? "buy" : "skip",
        };
      case "auction": {
        const q = v.auction!,
          amount = Math.max(
            minimum(q),
            Math.ceil(boardFor(v)[q.lot].price * 0.7),
          );
        return !expired &&
          amount <= Math.min(p.cash - 50, boardFor(v)[q.lot].price)
          ? { type: "bid", amount }
          : { type: "pass" };
      }
      case "debt": {
        const k = boardFor(v).findIndex((_, j) => canSell(v, j)),
          t = boardFor(v).findIndex((_, j) => canMortgage(v, v.turn, j));
        return k >= 0
          ? { type: "sell", k }
          : v.rules.mortgage && t >= 0
            ? { type: "mortgage", k: t }
            : { type: "bankrupt" };
      }
      default: {
        if (v.bonus) return { type: "roll" };
        if (!expired) {
          const k = boardFor(v).findIndex(
            (_, j) => canBuild(v, j) && p.cash >= buildPrice(v, j) + 220,
          );
          if (k >= 0) return { type: "build", k };
          const t = v.lots.findIndex(
            (l, j) =>
              l.owner === v.turn && l.pledged && p.cash >= release(v, j) + 250,
          );
          if (t >= 0) return { type: "redeem", k: t };
          // Try to complete a region. Keep a reserve for rent and construction.
          if (canOffer(v, v.turn) && v.round % 3 === 0) {
            const target = v.lots.findIndex(
              (l, j) =>
                boardFor(v)[j].kind === "land" &&
                l.owner >= 0 &&
                l.owner !== v.turn &&
                !l.pledged &&
                !paired(v, v.turn, l.owner) &&
                tradable(v, l.owner, j) &&
                members(v, j).filter(
                  (n) => v.lots[n].owner === v.turn && !v.lots[n].pledged,
                ).length >= (v.round > 12 ? 1 : members(v, j).length - 1) &&
                p.cash >= Math.ceil(boardFor(v)[j].price * 1.25) + 250,
            );
            if (target >= 0)
              return {
                type: "offer",
                deal: {
                  to: v.lots[target].owner,
                  pay: Math.ceil(boardFor(v)[target].price * 1.25),
                  ask: 0,
                  give: [],
                  take: [target],
                },
              };
          }
        }
        return { type: "end" };
      }
    }
  }
}
