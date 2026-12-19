import { z } from "zod";
import type { Config } from "../modes";
import {
  type AtlasView,
  type Deal,
  route,
  boardFor,
  money as dollars,
  groups,
  minimum,
  buildPrice,
  rent,
  loan,
  release,
  canBuild,
  canSell,
  tradable,
  flights,
  members,
} from "./map";
const money = z.int().min(0).max(1000000),
  index = z.int().min(0).lt(route.length),
  list = z.array(index).max(route.length);
const action = z.union([
  z.object({
    type: z.enum([
      "roll",
      "buy",
      "skip",
      "end",
      "release",
      "pass",
      "accept",
      "reject",
      "bankrupt",
    ]),
  }),
  z.object({
    type: z.enum(["build", "sell", "mortgage", "redeem", "fly"]),
    k: index,
  }),
  z.object({ type: z.literal("bid"), amount: money }),
  z.object({
    type: z.literal("offer"),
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
        passes: 0,
        stamps: [],
      })),
      lots: route.map(empty),
      turn: order[0],
      actor: order[0],
      round: 1,
      rules: config,
      order,
      pot: 0,
      phase: "roll",
      dice: [1, 1],
      rollId: 0,
      roller: -1,
      doubles: 0,
      bonus: false,
      log: [],
      traded: false,
      flew: false,
      creditor: -1,
    };
  }
  view(i: number) {
    const v = this.v;
    return structuredClone({
      ...v,
      offer: i === v.turn || i === v.actor ? v.offer : undefined,
    });
  }
  private note(text: string, seat = this.v.turn, deal?: Deal) {
    this.v.log.unshift({
      seat,
      text,
      at: Date.now(),
      deal,
      from: deal ? this.v.turn : undefined,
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
    v.doubles = 0;
    v.bonus = v.traded = v.flew = false;
    const alive = v.players.flatMap((p, i) => (p.out ? [] : [i]));
    if (alive.length === 1) {
      this.winners = alive;
      v.phase = "end";
      return;
    }
    let index = v.order.indexOf(v.turn);
    do {
      index = (index + 1) % v.order.length;
      if (index === 0) v.round++;
    } while (v.players[v.order[index]].out);
    const i = v.order[index];
    v.turn = v.actor = i;
    v.phase = "roll";
  }
  private bank(amount: number) {
    if (this.config.vacation) this.v.pot += amount;
  }
  private settle() {
    const v = this.v;
    if (v.players[v.turn].cash < 0) {
      v.phase = "debt";
      return;
    }
    if (v.creditor >= 0) v.players[v.creditor].cash += this.due;
    else this.bank(this.due);
    this.due = 0;
    v.creditor = -1;
    v.phase = "manage";
  }
  private customs() {
    const v = this.v,
      p = v.players[v.turn];
    p.at = 8;
    p.held = 2;
    v.bonus = false;
    this.note("Hapse girdi");
    v.phase = "manage";
  }
  private move(n: number): void {
    const v = this.v,
      p = v.players[v.turn];
    if (p.at + n >= route.length) {
      p.cash += 210;
      this.note("Başlangıç · +$210");
    }
    p.at = (p.at + n) % route.length;
    const k = p.at,
      s = boardFor(v)[k],
      l = v.lots[k];
    if (s.kind === "land" && !p.stamps.includes(s.group)) {
      p.stamps.push(s.group);
      if (p.stamps.length === groups.length) {
        p.cash += 360;
        p.stamps = [];
        this.note("Pasaport tamamlandı · +$360");
      }
    }
    if (s.price) {
      if (l.owner < 0) {
        v.phase = "buy";
        return;
      }
      if (l.owner !== v.turn && rent(v, k) > 0) {
        v.creditor = l.owner;
        this.due = rent(v, k);
        p.cash -= this.due;
        this.note(s.name + " kirası · −$" + this.due);
      } else this.note(s.name + " · kira yok");
    } else if (s.kind === "inspection") return this.customs();
    else if (s.kind === "post") {
      const card = (this.rng(6) + (this.config.board === "coast" ? 2 : 0)) % 6;
      if (card === 0) {
        this.note("Sürpriz · Başlangıca uç");
        return this.move(route.length - k);
      }
      if (card === 1) {
        p.passes++;
        this.note("Sürpriz · Hapisten çıkış kartı");
      } else if (card === 2) {
        this.note("Sürpriz · Hapse git");
        return this.customs();
      } else {
        const [text, amount] = (
          [
            ["Sergi geliri", 140],
            ["Bagaj cezası", -85],
            ["Bakım cezası", -125],
          ] as const
        )[card - 3];
        p.cash += amount;
        if (amount < 0) this.due = -amount;
        this.note("Sürpriz · " + text + " " + dollars(amount));
      }
    } else if (s.kind === "rest") {
      p.cash += v.pot;
      this.note("Tatil" + (v.rules.vacation ? " · +" + dollars(v.pot) : ""));
      v.pot = 0;
    } else if (s.kind === "customs") this.note("Hapishaneyi ziyaret etti");
    this.settle();
  }
  private roll() {
    const v = this.v,
      p = v.players[v.turn],
      a = 1 + this.rng(6),
      b = 1 + this.rng(6);
    v.dice = [a, b];
    v.rollId++;
    v.roller = v.turn;
    this.note(a + " + " + b + " attı");
    if (p.held) {
      if (a === b) p.held = 0;
      else if (--p.held) {
        v.phase = "manage";
        this.note("Hapiste kaldı");
        return;
      }
      this.note("Hapisten çıktı");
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
      v.players[a.leader].cash -= a.price;
      this.bank(a.price);
      this.note(boardFor(v)[a.lot].name + " · ihale −$" + a.price, a.leader);
    }
    v.actor = v.turn;
    v.phase = "manage";
    delete v.auction;
  }
  private validDeal(d: Deal) {
    const v = this.v;
    return (
      d.to !== v.turn &&
      v.players[d.to] &&
      !v.players[d.to].out &&
      d.pay <= v.players[v.turn].cash &&
      d.ask <= v.players[d.to].cash &&
      !(d.ask && d.pay) &&
      d.take.length + d.give.length > 0 &&
      new Set([...d.give, ...d.take]).size === d.give.length + d.take.length &&
      d.give.every((k) => tradable(v, v.turn, k)) &&
      d.take.every((k) => tradable(v, d.to, k))
    );
  }
  act(i: number, input: unknown): boolean {
    const v = this.v;
    if (i !== v.actor || v.phase === "end") return false;
    const a = action.safeParse(input).data;
    if (!a) return false;
    const p = v.players[i];
    if (v.phase === "trade") {
      if (a.type !== "reject" && a.type !== "accept") return false;
      const d = v.offer!;
      if (a.type === "accept") {
        if (!this.validDeal(d)) return false;
        p.cash += d.pay - d.ask;
        v.players[v.turn].cash += d.ask - d.pay;
        d.take.forEach((k) => (v.lots[k].owner = v.turn));
        d.give.forEach((k) => (v.lots[k].owner = i));
      }
      this.note(
        a.type === "accept" ? "Takası kabul etti" : "Takası reddetti",
        i,
        a.type === "accept" ? d : undefined,
      );
      delete v.offer;
      v.actor = v.turn;
      v.phase = "manage";
      return true;
    }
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
        this.note("Teklif · " + dollars(q.price), i);
      } else return false;
      this.auction();
      return true;
    }
    if (v.phase === "buy" && a.type !== "mortgage" && a.type !== "sell") {
      const s = boardFor(v)[p.at];
      if (a.type === "buy" && p.cash >= s.price) {
        p.cash -= s.price;
        this.bank(s.price);
        v.lots[p.at].owner = i;
        this.note(s.name + " satın aldı · −$" + s.price);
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
    if (a.type === "roll" && v.phase === "roll") this.roll();
    else if (
      a.type === "release" &&
      v.phase === "roll" &&
      p.held &&
      (p.passes || p.cash >= 60)
    ) {
      if (p.passes) p.passes--;
      else {
        p.cash -= 60;
        this.bank(60);
      }
      p.held = 0;
      this.note("Hapisten çıktı");
    } else if (a.type === "end" && v.phase === "manage") this.next();
    else if (
      a.type === "bankrupt" &&
      ["roll", "manage", "debt"].includes(v.phase)
    ) {
      if (v.creditor >= 0)
        v.players[v.creditor].cash += Math.max(0, this.due + p.cash);
      else if (v.phase === "debt") this.bank(Math.max(0, this.due + p.cash));
      v.lots.forEach((l, k) => {
        if (l.owner === i) v.lots[k] = empty();
      });
      p.out = true;
      p.cash = 0;
      v.creditor = -1;
      this.due = 0;
      this.note(v.phase === "debt" ? "İflas etti" : "Oyundan çekildi");
      this.next();
    } else if (
      a.type === "offer" &&
      v.phase === "manage" &&
      !v.traded &&
      this.validDeal(a.deal)
    ) {
      v.offer = a.deal;
      v.actor = a.deal.to;
      v.phase = "trade";
      v.traded = true;
    } else if ("k" in a) {
      const k = a.k,
        l = v.lots[k],
        cost = buildPrice(v, k);
      if (l.owner !== i) return false;
      let label: string;
      if (a.type === "build" && canBuild(v, k) && p.cash >= cost) {
        p.cash -= cost;
        this.bank(cost);
        l.level++;
        label = l.level === 4 ? "otel" : "ev";
      } else if (a.type === "sell" && canSell(v, k)) {
        p.cash += cost / 2;
        l.level--;
        label = "bina satıldı";
      } else if (
        a.type === "mortgage" &&
        v.rules.mortgage &&
        tradable(v, i, k)
      ) {
        p.cash += loan(v, k);
        l.pledged = true;
        label = "ipotek +" + dollars(loan(v, k));
      } else if (a.type === "redeem" && l.pledged && p.cash >= release(v, k)) {
        p.cash -= release(v, k);
        this.bank(release(v, k));
        l.pledged = false;
        label = "ipotek kaldırıldı −" + dollars(release(v, k));
      } else if (a.type === "fly" && flights(v).includes(k)) {
        p.at = k;
        v.flew = true;
        label = "uçuş";
      } else return false;
      this.note(boardFor(v)[k].name + " · " + label);
      if (v.phase === "debt") this.settle();
    } else return false;
    return true;
  }
  bot(expired = false): AtlasAction {
    const v = this.v,
      p = v.players[v.actor];
    switch (v.phase) {
      case "roll":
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
      case "trade": {
        const d = v.offer!,
          value = (ks: number[], owner: number) =>
            ks.reduce(
              (n, k) =>
                n +
                boardFor(v)[k].price *
                  (members(v, k).every(
                    (j) => v.lots[j].owner === owner || ks.includes(j),
                  )
                    ? 1.6
                    : 1),
              0,
            );
        return {
          type:
            !expired &&
            d.pay + value(d.give, v.actor) >= d.ask + value(d.take, v.actor) &&
            p.cash - d.ask >= 60
              ? "accept"
              : "reject",
        };
      }
      case "debt": {
        const k = boardFor(v).findIndex((_, j) => canSell(v, j)),
          t = boardFor(v).findIndex((_, j) => tradable(v, v.turn, j));
        return k >= 0
          ? { type: "sell", k }
          : v.rules.mortgage && t >= 0
            ? { type: "mortgage", k: t }
            : { type: "bankrupt" };
      }
      default: {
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
          if (!v.traded && v.round % 3 === 0) {
            const target = v.lots.findIndex(
              (l, j) =>
                boardFor(v)[j].kind === "land" &&
                l.owner >= 0 &&
                l.owner !== v.turn &&
                tradable(v, l.owner, j) &&
                members(v, j).filter(
                  (n) => v.lots[n].owner === v.turn && !v.lots[n].pledged,
                ).length === 2 &&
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
