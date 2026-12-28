export type Role = "mafia" | "doctor" | "detective" | "citizen";
export const roleName = {
  mafia: "Mafya",
  doctor: "Doktor",
  detective: "Komiser",
  citizen: "Vatandaş",
};
export type Phase = "deal" | "night" | "day" | "vote" | "end";
export const phaseSeconds = { deal: 20, night: 35, day: 60, vote: 30, end: 0 };
export type MafiaView = {
  phase: Phase;
  day: number;
  role: Role;
  alive: boolean[];
  known: (Role | null)[];
  partnerTarget?: number;
  targets: number[];
  choice: number | null;
  checks: { seat: number; mafia: boolean }[];
  dawn?: number;
  verdict?: number;
  votes: number[];
  team?: "mafia" | "town" | "draw";
};
type Random = (n: number) => number;
function leader(picks: (number | null)[], count: number) {
  const totals = Array<number>(count).fill(0);
  for (const pick of picks) if (pick !== null && pick >= 0) totals[pick]++;
  const max = Math.max(...totals);
  return {
    totals,
    seat:
      max > 0 && totals.indexOf(max) === totals.lastIndexOf(max)
        ? totals.indexOf(max)
        : -1,
  };
}
export class Mafia {
  phase: Phase = "deal";
  day = 1;
  roles: Role[];
  alive: boolean[];
  picks: (number | null)[];
  checks: MafiaView["checks"] = [];
  dawn?: number;
  verdict?: number;
  votes: number[] = [];
  team?: MafiaView["team"];
  private quietRounds = 0;
  constructor(
    count: number,
    private random: Random,
  ) {
    this.roles = ["mafia", "doctor", "detective"];
    if (count >= 7) this.roles.push("mafia");
    while (this.roles.length < count) this.roles.push("citizen");
    for (let i = count - 1; i > 0; i--) {
      const j = random(i + 1);
      [this.roles[i], this.roles[j]] = [this.roles[j], this.roles[i]];
    }
    this.alive = this.roles.map(() => true);
    this.picks = this.roles.map(() => null);
  }
  done(i: number) {
    return !this.alive[i] || this.picks[i] !== null || this.phase === "end";
  }
  targets(i: number) {
    if (this.done(i)) return [];
    return this.roles.flatMap((role, k) => {
      if (!this.alive[k]) return [];
      if (this.phase === "vote") return i === k ? [] : [k];
      if (this.phase !== "night") return [];
      switch (this.roles[i]) {
        case "mafia":
          return role === "mafia" ? [] : [k];
        case "doctor":
          return [k];
        case "detective":
          return k === i ? [] : [k];
        default:
          return [];
      }
    });
  }
  private partnerTarget(i: number) {
    if (this.phase !== "night" || this.roles[i] !== "mafia" || !this.alive[i])
      return;
    const ally = this.roles.findIndex(
      (role, k) => k !== i && role === "mafia" && this.alive[k],
    );
    const target = this.picks[ally];
    return target != null && target >= 0 ? target : undefined;
  }
  view(i: number): MafiaView {
    const role = this.roles[i];
    return {
      partnerTarget: this.partnerTarget(i),
      phase: this.phase,
      day: this.day,
      role,
      alive: [...this.alive],
      targets: this.targets(i),
      choice: this.picks[i],
      known: this.roles.map((r, k) =>
        this.team ||
        i === k ||
        !this.alive[k] ||
        (role === "mafia" && r === "mafia")
          ? r
          : null,
      ),
      checks: role === "detective" ? this.checks.map((c) => ({ ...c })) : [],
      dawn: this.dawn,
      verdict: this.verdict,
      votes: this.phase === "vote" ? leader(this.picks, this.roles.length).totals : [...this.votes],
      team: this.team,
    };
  }
  act(i: number, n: number) {
    if (this.done(i) || (n !== -1 && !this.targets(i).includes(n)))
      return false;
    this.picks[i] = n;
    if (this.roles.every((_, k) => this.done(k))) this.advance();
    return true;
  }
  bot(i: number) {
    const targets = this.targets(i);
    if (!targets.length) return this.act(i, -1);
    const role = this.roles[i];
    const partner = this.partnerTarget(i);
    if (partner !== undefined) return this.act(i, partner);
    const preferred = targets.filter((k) => {
      if (role === "mafia") return this.roles[k] !== "mafia";
      if (role === "detective")
        return this.phase === "night"
          ? !this.checks.some((c) => c.seat === k)
          : this.checks.some((c) => c.seat === k && c.mafia);
      return true;
    });
    const pool = preferred.length ? preferred : targets;
    return this.act(i, pool[this.random(pool.length)]);
  }
  private resolve() {
    const mafia = this.roles.filter(
      (r, i) => this.alive[i] && r === "mafia",
    ).length;
    const town = this.alive.filter(Boolean).length - mafia;
    if (!mafia) this.team = "town";
    else if (mafia >= town) this.team = "mafia";
    else if (this.quietRounds >= 3) this.team = "draw";
    if (this.team) this.phase = "end";
  }
  advance() {
    if (this.phase === "end") return;
    if (this.phase === "deal") this.phase = "night";
    else if (this.phase === "night") {
      const attacks = this.picks.map((n, i) =>
        this.roles[i] === "mafia" ? n : null,
      );
      const victim = leader(attacks, this.roles.length).seat;
      const saved = this.picks[this.roles.indexOf("doctor")];
      const inspected = this.picks[this.roles.indexOf("detective")];
      if (inspected !== null && inspected >= 0)
        this.checks.push({
          seat: inspected,
          mafia: this.roles[inspected] === "mafia",
        });
      this.dawn = victim === saved ? -1 : victim;
      if (this.dawn >= 0) this.alive[this.dawn] = false;
      this.phase = "day";
      this.resolve();
    } else if (this.phase === "day") this.phase = "vote";
    else {
      const { seat, totals } = leader(this.picks, this.roles.length);
      this.verdict = seat;
      this.votes = totals;
      if (seat >= 0) this.alive[seat] = false;
      this.quietRounds =
        seat < 0 && this.dawn === -1 ? this.quietRounds + 1 : 0;
      this.phase = "night";
      this.resolve();
      if (!this.team) {
        this.day++;
        this.dawn = undefined;
      }
    }
    this.picks.fill(null);
  }
  winners() {
    if (!this.team || this.team === "draw") return [];
    return this.roles.flatMap((role, i) =>
      (role === "mafia") === (this.team === "mafia") ? [i] : [],
    );
  }
}
