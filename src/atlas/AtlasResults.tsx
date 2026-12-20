import { useEffect, useRef, useState } from "react";
import {
  Clock,
  Handshake,
  MessagesSquare,
  MapPin,
  LockKeyhole,
  Play,
  Dices,
  Trophy,
  X,
} from "lucide-react";
import { Avatar } from "../art";
import { boardFor, colors, money, type AtlasView } from "./map";
type Stats = NonNullable<AtlasView["results"]>;
function leaders(values: number[]) {
  const max = Math.max(...values);
  return values.flatMap((x, i) => (x && x === max ? [i] : []));
}
export function AtlasResults({
  v,
  stats,
  names,
  avatars,
  winner,
}: {
  v: AtlasView;
  stats: Stats;
  names: string[];
  avatars?: number[];
  winner: number;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const node = modal.current!;
    if (open) node.showModal();
    return () => node.close();
  }, [open]);
  const seconds = Math.floor(stats.elapsed / 1000);
  const board = boardFor(v);
  const ceiling = Math.max(
    1000,
    Math.ceil(Math.max(...stats.history.flatMap((h) => h.values)) / 1000) *
      1000,
  );
  const x = (turn: number) => 62 + (turn * 426) / Math.max(1, v.rollId);
  const y = (value: number) => 274 - (250 * Math.max(0, value)) / ceiling;
  const visited = leaders(stats.visits),
    jailed = leaders(stats.arrests);
  return (
    <>
      <button onClick={() => setOpen(true)}>İstatistikler</button>
      <dialog
        className="atlasResults"
        aria-label="Oyun istatistikleri"
        ref={modal}
        onCancel={() => setOpen(false)}
      >
        <button className="atlasBack" onClick={() => setOpen(false)}>
          <X />
          Tahtaya dön
        </button>
        <div className="atlasReport">
          <section
            className="atlasChampion"
            style={{ "--champ": colors[winner] } as React.CSSProperties}
          >
            <Trophy size={54} />
            <div>
              Kazanan
              <strong>
                <Avatar n={avatars?.[winner]} size={40} />
                {names[winner]}
              </strong>
            </div>
          </section>
          <section className="atlasSummary">
            <div>
              <Clock />
              <div>
                Süre
                <strong>
                  {Math.floor(seconds / 60)} dk {seconds % 60} sn
                </strong>
              </div>
            </div>
            <div>
              <Play />
              <div>
                Sıra sayısı
                <strong>
                  {stats.turns} sıra · {v.rollId} atış
                </strong>
              </div>
            </div>
            <div>
              <Dices />
              <div>
                Çift zar<strong>{stats.doubles}</strong>
              </div>
            </div>
            <div>
              <Handshake />
              <div>
                Tamamlanan takaslar<strong>{stats.trades}</strong>
              </div>
            </div>
            <div>
              <MessagesSquare />
              <div>
                Sohbet mesajları<strong>{stats.messages}</strong>
              </div>
            </div>
          </section>
          <section className="atlasChart">
            Net servet değişimi
            <svg
              viewBox="0 0 506 321"
              role="img"
              aria-label="Atışlara göre oyuncuların net serveti"
            >
              {[0, 1, 2, 3, 4].map((j) => {
                const amount = (ceiling * j) / 4;
                return (
                  <g key={j}>
                    <path d={"M62 " + y(amount) + "H488"} stroke="#ffffff26" />
                    <text x="55" y={y(amount) + 4} textAnchor="end">
                      {money(amount)}
                    </text>
                  </g>
                );
              })}
              {Array.from({ length: Math.min(5, v.rollId) + 1 }, (_, j) =>
                Math.round((j * v.rollId) / Math.max(1, Math.min(5, v.rollId))),
              ).map((t) => (
                <text key={t} x={x(t)} y="294" textAnchor="middle">
                  {t}
                </text>
              ))}
              <text x="488" y="315" textAnchor="end">
                Atış
              </text>
              {names.map((_, i) => (
                <path
                  key={i}
                  fill="none"
                  strokeWidth="2.5"
                  stroke={colors[i]}
                  d={stats.history
                    .map(({ turn, values }, j) =>
                      j
                        ? "H" + x(turn) + "V" + y(values[i])
                        : "M62 " + y(values[i]),
                    )
                    .join(" ")}
                />
              ))}
            </svg>
            <div>
              {names.map((name, i) => (
                <span key={i}>
                  <i style={{ background: colors[i] }} />
                  {name} · {money(stats.history.at(-1)!.values[i])}
                </span>
              ))}
            </div>
          </section>
          <section>
            <MapPin />
            <div>
              En çok ziyaret edilen mülk
              <strong>
                {visited.map((k) => board[k].name).join(", ") || "—"}{" "}
                {visited.length > 0 && "(" + stats.visits[visited[0]] + ")"}
              </strong>
            </div>
          </section>
          <section>
            <LockKeyhole />
            <div>
              En çok hapse giren
              <strong>
                {jailed.map((i) => names[i]).join(", ") || "—"}{" "}
                {jailed.length > 0 && "(" + stats.arrests[jailed[0]] + ")"}
              </strong>
            </div>
          </section>
        </div>
      </dialog>
    </>
  );
}
