import { memo } from "react";
import { physical, indicator } from "./original/numbers";
import { jokerFace, publicTile } from "./original/tiles";
import { face, wild, symbols } from "./pieces";
export function tileName(n: number, ind: number) {
  const f = face(n, ind),
    c = Math.floor(f / 13),
    number = (f % 13) + 1;
  const mark = n >= 104 ? "S" : String(number);
  return (
    mark +
    " " +
    symbols[c] +
    (wild(n, ind) ? " ★ Okey " : n >= 104 ? " Sahte okey " : " ") +
    ["Kırmızı", "Sarı", "Mavi", "Siyah"][c] +
    (n >= 104 ? " " + number : "")
  );
}
function TileFace({
  tile,
  joker,
}: {
  tile: ReturnType<typeof publicTile>;
  joker: ReturnType<typeof jokerFace>;
}) {
  const face = tile.color === null ? joker : tile;
  return (
    <span
      className={`tile-print tile-${face.color ?? "black"}`}
      aria-hidden="true"
    >
      <b>{tile.color === null ? "★" : tile.number}</b>
      {tile.color !== null && <span className="tile-dot" />}
    </span>
  );
}
export const Tile = memo(function Tile({ n, ind }: { n: number; ind: number }) {
  if (n < 0) return <span className="tile emptyTile">–</span>;
  const joker = jokerFace(indicator(ind));
  return (
    <span className="tile okey-tile" role="img" aria-label={tileName(n, ind)}>
      <TileFace tile={publicTile(physical(n), joker)} joker={joker} />
    </span>
  );
});
