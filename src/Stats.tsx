import { useState } from "react";
import { Trophy, History } from "lucide-react";
import { summary } from "./metrics";
import { games, type Result } from "./model";
import { Art } from "./art";
const percent = (n: number | null) =>
  n === null ? "—" : "%" + Math.round(n * 100);
import { Entry } from "./Entry";
export default function Stats({ history }: { history: Result[] }) {
  const [filter, set] = useState(-1);
  const s = summary(history),
    rows = filter < 0 ? history : s.byGame[filter].rows;
  return (
    <>
      <div className="summary panel">
        <div
          className="winDial"
          style={{
            background:
              "conic-gradient(var(--blue) " +
              (s.rate || 0) * 360 +
              "deg,var(--line) 0)",
          }}
        >
          <span>
            <b>{percent(s.rate)}</b>Kazanma
          </span>
        </div>
        <div>
          <b>{s.count}</b> Oyun
        </div>
        <div>
          <b>{s.wins}</b> Galibiyet
        </div>
        <div>
          <b>{s.losses}</b> Yenilgi
        </div>
        <div>
          <b>{s.draws}</b> Beraberlik
        </div>
        <section className="mix">
          {s.byGame.map((g, i) => (
            <button key={i} onClick={() => set(i)} aria-pressed={filter === i}>
              {g.name}
              <span>
                <i
                  style={{
                    width: (g.count * 100) / Math.max(1, s.count) + "%",
                  }}
                />
              </span>
              {g.count}
            </button>
          ))}
        </section>
      </div>
      <div className="columns">
        <section className="panel">
          <h2>
            <Trophy />
            Oyun karnem
          </h2>
          <p>
            {s.favorite
              ? "En çok oynanan · " + s.favorite.name
              : "İlk oyununla karnen oluşacak."}
            {s.best && " · En güçlü (3+ maç) · " + s.best.name}
          </p>
          {s.byGame.map((g, i) => (
            <div className="row performance" key={i}>
              <div className={"thumb c" + i}>
                <Art g={i} />
              </div>
              <div>
                <div className="title">
                  {g.name}{" "}
                  <b>{i === 3 ? g.count + " oyun" : percent(g.rate)}</b>
                </div>
                {i !== 3 && g.count > 0 && (
                  <progress
                    aria-label={g.name + " kazanma oranı"}
                    value={g.wins}
                    max={g.count}
                  />
                )}
                <small>
                  {!g.count
                    ? "Henüz oynanmadı"
                    : i === 3
                      ? "Birlikte hikâye · puansız"
                      : g.count +
                        " maç · " +
                        g.wins +
                        " G / " +
                        g.losses +
                        " Y / " +
                        g.draws +
                        " B"}
                </small>
                {g.count > 0 && (
                  <small>
                    Son ·{" "}
                    {g.rows
                      .slice(0, 3)
                      .map((h) => h.result[0])
                      .join(" · ")}{" "}
                    · {g.rows[0].score}
                  </small>
                )}
              </div>
            </div>
          ))}
          {s.byGame.every((row) => row.count > 0) && (
            <p className="badge">
              <Trophy /> Masa gezgini · Dört oyunu da tamamladın.
            </p>
          )}
          <p>
            Maç geçmişin sana özel. Masadaki arkadaşların ve keşif açıkken diğer
            oyuncular toplam oyununu, kazanma oranını ve favori oyununu
            görebilir. Puansız oyunlar kazanma oranına katılmaz.
          </p>
        </section>
        <section className="panel">
          <h2>
            <History />
            Maç geçmişi
          </h2>
          <select
            aria-label="Geçmişi filtrele"
            value={filter}
            onChange={(e) => set(Number(e.target.value))}
          >
            <option value={-1}>Tüm oyunlar</option>
            {games.map((g, i) => (
              <option value={i} key={i}>
                {g.name}
              </option>
            ))}
          </select>
          {!rows.length ? (
            <p>Henüz tamamlanan oyun yok.</p>
          ) : (
            <div className="records">
              {rows.map((h, i) => (
                <Entry key={i} h={h} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
