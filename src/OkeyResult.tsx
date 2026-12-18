import type { Board } from "./model";
import { Tile } from "./Tile";

export function OkeyResult({
  board: b,
  names,
  me,
}: {
  board: Board;
  names: string[];
  me: number;
}) {
  const win = b.okey?.winningHand;
  return (
    <section className="handResult">
      {win ? (
        <>
          {b.winners.length !== 1 || b.winners[0] !== Number(win.player) ? (
            <h3>{names[Number(win.player)]} eli bitirdi</h3>
          ) : null}
          <p>
            {win.kind === "pairs" ? "Yedi çift" : "Tüm taşlar gruplandı"}
            {win.jokerDiscard && " · Okeyle bitiş (×2)"} · Rakiplere −
            {win.debit} puan
          </p>
          <div className="melds">
            {win.groups.map(({ kind, tiles }, k) => (
              <section key={k}>
                <small>
                  {{ run: "Seri", set: "Grup", pair: "Çift" }[kind]}
                </small>
                <div>
                  {tiles.map(({ tile, as }) => (
                    <span key={tile.id}>
                      <Tile n={Number(tile.id)} ind={b.indicator} />
                      {(tile.joker || tile.color === null) && (
                        <small className={"tile-" + as.color}>
                          {tile.joker ? "★" : "→"} {as.number}
                        </small>
                      )}
                    </span>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
        <p>
          {b.okey?.drawCause === "empty_stock"
            ? "Deste bitti."
            : "El ilerlemedi."}{" "}
          Bitiş cezası yok.
        </p>
      )}
      <table>
        <caption>{b.roundNumber}. el · Puanlar</caption>
        <thead>
          <tr>
            <th>Oyuncu</th>
            {win && (
              <>
                <th>Bitiş öncesi</th>
                <th>Fark</th>
              </>
            )}
            <th>Son</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name, k) => {
            const delta = b.scores[k] - (win?.before[k] ?? b.scores[k]);
            return (
              <tr key={k} aria-current={me === k}>
                <th scope="row">
                  {name}
                  {k === me && " · Sen"}
                  {b.winners.includes(k) && " 🏆"}
                </th>
                {win && (
                  <>
                    <td>{win.before[k]}</td>
                    <td>{delta}</td>
                  </>
                )}
                <td>
                  <strong>{b.scores[k]}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
