import { lazy, Suspense } from "react";
import type { Living } from "./living";
import { socket } from "./connection";
import { tileName } from "./Tile";

const Contribution = lazy(() =>
  import("./Studio").then(({ Contribution }) => ({ default: Contribution })),
);
type Playing = NonNullable<Living["playing"]>;
type View = NonNullable<Playing["view"]>;
const colors = { red: "Kırmızı", green: "Yeşil", yellow: "Sarı", blue: "Mavi" };
const cards = {
  skip: "Pas",
  reverse: "Yön değiştir",
  draw2: "+2",
  wild: "Joker",
  wild4: "+4",
};
const phases = {
  deal: "Roller dağıtılıyor",
  night: "Gece",
  day: "Gündüz",
  vote: "Oylama",
  end: "Oyun bitti",
  choose: "Kelime seçimi",
  draw: "Çizim",
  guess: "Tahmin",
  recap: "Tur sonucu",
  finished: "Oyun bitti",
};

function situation(v: View) {
  switch (v.kind) {
    case "uno":
      return [
        v.color && colors[v.color],
        v.top.kind === "number" ? v.top.number : cards[v.top.kind],
        "· Destede " + v.stock + " kart",
      ].join(" ");
    case "okey":
      return (
        "Gösterge " +
        tileName(v.indicator, v.indicator) +
        " · " +
        v.stock +
        " taş kaldı"
      );
    case "mafia":
      return (
        phases[v.phase] +
        " · " +
        v.alive.filter(Boolean).length +
        " kişi oyunda"
      );
    case "score":
      return phases[v.phase];
    case "chain":
      return v.pictures
        ? "Çizimler açıldı"
        : v.step === 0
          ? "Cümle yazılıyor"
          : v.step % 2
            ? "Çizim yapılıyor"
            : "Çizimler tahmin ediliyor";
    case "atlas":
      return "Yolculuk sürüyor";
  }
}

function seat(v: View, i: number) {
  switch (v.kind) {
    case "uno":
      return v.counts[i] + " kart";
    case "okey":
      return (
        v.counts[i] +
        " taş" +
        (v.tops[i] >= 0
          ? " · Son atılan " + tileName(v.tops[i], v.indicator)
          : "")
      );
    case "mafia":
      return v.alive[i] ? "Oyunda" : "Elendi";
    case "score":
      return v.scores[i] + " puan";
    case "atlas": {
      const p = v.seats[i];
      return p.out ? "Elendi" : p.place + " · $" + p.cash;
    }
    case "chain":
      return null;
  }
}

export default function Spectator({
  game,
  title,
}: {
  game: Playing;
  title: string;
}) {
  const { view, names } = game;
  if (!view) return <p className="box30">{title}</p>;
  return (
    <details className="box30 stand">
      <summary>Tribün · {title}</summary>
      <div className="standBody">
        <div className="standStatus" role="status">
          <small>
            {view.kind === "chain"
              ? "Adım " +
                Math.min(view.step + 1, names.length) +
                "/" +
                names.length
              : "Tur " + game.round}
          </small>
          <strong>{situation(view)}</strong>
        </div>
        {!(view.kind === "chain" && view.pictures?.length) &&
          names.map((name, i) => (
            <div className="standRow" key={i}>
              <b>{name}</b>
              <small>
                {"turn" in view && view.turn === i && (
                  <strong>Sıra onda · </strong>
                )}
                {seat(view, i)}
              </small>
            </div>
          ))}
        {view.kind === "chain" &&
          view.pictures?.map((entry) => (
            <Suspense
              key={entry.player + ":" + entry.step}
              fallback="Çizim yükleniyor…"
            >
              <strong>{names[Number(entry.player)]}</strong>
              <Contribution
                entry={entry}
                report={() =>
                  socket.emit("action", "artReport", game.match, game.attempt, {
                    player: entry.player,
                    step: entry.step,
                  })
                }
              />
            </Suspense>
          ))}
      </div>
    </details>
  );
}
