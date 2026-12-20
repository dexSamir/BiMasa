import { RoomCode, ShareInvite } from "./Invite";
import { PlayerFace } from "./Player";
import Chat from "./Chat";
import { lazy, Suspense, useRef, type ReactNode } from "react";
import { m } from "framer-motion";
import { X, LogOut, MessageCircle, RotateCw, Trophy } from "lucide-react";
import { Mute } from "./Sound";
import { games, type View, type Room, type Move } from "./model";
import { Avatar, Art } from "./art";
import "./arena.css";
const AtlasTable = lazy(() => import("./atlas/AtlasTable"));
const MafiaTable = lazy(() => import("./MafiaTable"));
const TileMotion = lazy(() =>
  import("./TileMotion").then((m) => ({ default: m.TileMotion })),
);
const Cards = lazy(() => import("./Cards")),
  Tiles = lazy(() => import("./Tiles")),
  Party = lazy(() => import("./Party"));
import { specFor, label } from "./modes";
import { OpponentHand } from "./original/OpponentHand";
export type Props = {
  r: Room;
  seats: ReactNode;
  profiles?: ReactNode[];
  avatars?: number[];
  i: number;
  names: string[];
  dragged: React.MutableRefObject<number>;
  move: (kind: string, n?: number, color?: number) => void;
};
export default function Arena({
  v,
  send,
  openChat,
  profile,
}: {
  v: View;
  send: (cmd: string, ...args: unknown[]) => void;
  openChat: (id: string) => void;
  profile: (id: string) => void;
}) {
  const dragged = useRef(-1);
  const r = v.room!,
    { game: g, players, ready, winner, board: b } = r,
    a = { ...games[g], count: r.config?.count ?? games[g].count },
    bots =
      !r.config || (specFor(r.config).bots && r.config.allowBots !== false),
    me = v.me.id,
    i = players.indexOf(me);
  const person = (id: string) => v.people.find((p) => p.id === id);
  const names = players.map((id) => person(id)?.name ?? "Oyuncu");
  const playing = ready.length === a.count,
    waiting = players.length < a.count,
    away = players.some((id) => !person(id)?.online);
  const options = v.people.filter(
    (p) => v.friends.includes(p.id) && p.online && !players.includes(p.id),
  );
  const move: Props["move"] = (kind, n, color) =>
    send(
      "move",
      { kind, n, color, step: b.step, revision: b.revision } satisfies Move,
      r.id,
      r.round,
    );
  const Game =
    g === 0
      ? Cards
      : g === 1
        ? Tiles
        : g === 2
          ? MafiaTable
          : g === 4
            ? AtlasTable
            : Party;
  const peers = v.people.filter(
    (p) => players.includes(p.id) && p.id !== me && !p.id.startsWith("bot"),
  );
  const seats = (
    <div
      className={"seats n" + a.count + (a.count > 4 ? " many" : "")}
      style={{ "--columns": Math.ceil(a.count / 2) } as React.CSSProperties}
    >
      {Array.from({ length: a.count }, (_, k) => {
        const relative = (k - i + a.count) % a.count;
        // Start at the bottom centre and continue clockwise along the perimeter.
        const columns = Math.ceil(a.count / 2);
        const start = Math.floor((a.count - columns) / 2) + 1;
        const offset = (relative - start + a.count) % a.count;
        const lower = offset >= columns;
        const id = players[k],
          p = person(id),
          active =
            playing &&
            !winner &&
            !b.between &&
            (g < 2 ? b.turn === k : !b.done[k]);
        return (
          <m.div
            className={active ? "current" : ""}
            data-lower={(a.count > 4 && lower) || undefined}
            style={
              playing && !winner && g !== 3 && a.count > 4
                ? {
                    gridRow: lower ? 2 : 1,
                    gridColumn: lower ? a.count - offset : offset + 1,
                  }
                : undefined
            }
            data-partner={(g === 0 && r.teams && relative === 2) || undefined}
            data-seat={(k - i + a.count) % a.count}
            key={id || k}
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
          >
            {p ? (
              <PlayerFace
                p={p}
                v={v}
                active={active}
                send={send}
                chat={() => openChat(p.id)}
              />
            ) : (
              <div className="slot">?</div>
            )}
            {p && !playing && !v.live && r.host === me && id !== me && (
              <button className="removeSeat" aria-label={p.name + " · Masadan çıkar"}
                onClick={() => {
                  if (id.startsWith("bot") || confirm(p.name + " masadan çıkarılsın mı?")) send("kick", r.id, id);
                }}><X size={16}/></button>
            )}
            <b>
              {g === 1 && k + 1 + ". "}
              {p?.name || "Boş koltuk"}
              {i === k && " · Sen"}
              {r.teams && (i + 2) % 4 === k && " · Eşin"}
            </b>
            <m.small
              key={playing ? b.scores[k] : Number(ready.includes(id))}
              initial={{ y: 2 }}
              animate={{ y: 0 }}
            >
              {!p
                ? "Bekleniyor"
                : !p.online
                  ? "Bağlantı yok"
                  : !playing
                    ? ready.includes(id)
                      ? "✓ Hazır"
                      : "Hazır değil"
                    : g < 2
                      ? b.counts[k] +
                        (g
                          ? " taş · " + b.scores[k] + " puan"
                          : " kart · " + b.scores[k] + " puan")
                      : (b.scoring ? b.scores[k] + " puan · " : "") +
                        (winner || b.done[k] ? "✓" : "…")}
            </m.small>
            {playing && g === 0 && k !== i && !(r.teams && relative === 2) && (
              <OpponentHand count={b.counts[k]} />
            )}
          </m.div>
        );
      })}
    </div>
  );
  return (
    <>
      <div className="title gameTitle">
        <div>
          <h1>{a.name}</h1>
          <small>
            {
              {
                bot: "Botla pratik",
                open: "Açık masa",
                private: "Özel masa",
                quick: "Hızlı eşleşme",
              }[r.mode]
            }{" "}
            · {r.round}. oyun {r.config && " · " + label(r.config)}
          </small>
        </div>
        <div className="arenaActions">
          <Mute />
          <button
            onClick={() => {
              if (
                !playing ||
                winner ||
                confirm(
                  v.live
                    ? "Oyun herkes için sonlandırılsın mı?"
                    : "Maç sonuçlanmadan masadan ayrılsın mı?",
                )
              )
                send("leave");
            }}
          >
            <LogOut />
            {v.live
              ? "Sohbete dön"
              : winner
                ? "Ana sayfa"
                : playing
                  ? "Ayrıl"
                  : "İptal"}
          </button>
        </div>
      </div>
      <div className="columns arena">
        <section
          className={
            "center game g" + g + (playing && !winner ? " live" : " panel")
          }
        >
          {(!playing || (winner && g !== 1 && g !== 2 && g !== 4)) && seats}
          {away && (
            <p role="alert">
              Bağlantı bekleniyor. Koltuk 60 saniye korunur. Zamanlı turlar
              devam eder.
            </p>
          )}
          {!playing ? (
            <>
              <div className={"preview c" + g}>
                <Art g={g} />
              </div>
              <h2 aria-live="polite">
                {waiting
                  ? r.mode === "quick"
                    ? "Rakip aranıyor…"
                    : r.mode === "private"
                      ? "Özel masa"
                      : "Oyuncu bekleniyor…"
                  : ready.includes(me)
                    ? "Diğer oyuncular bekleniyor"
                    : "Masa hazır!"}
              </h2>
              <p>
                {a.rule} {r.config && label(r.config)}
                {r.teams && " Karşılıklı oturan oyuncular eş."}
              </p>
              {waiting ? (
                <>
                  <p>
                    {r.notice ||
                      players.length + " / " + a.count + " oyuncu masada"}
                  </p>
                  {g !== 4 && r.inviteToken && (
                    <ShareInvite
                      game={a.name}
                      id={r.id}
                      token={r.inviteToken}
                    />
                  )}
                  {bots && r.host === me && !v.live && (
                    <button disabled={away} onClick={() => send("addBot", r.id)}>Bir bot ekle</button>
                  )}
                  {bots && r.host === me && !v.live && (
                    <button
                      className="primary"
                      disabled={away}
                      onClick={() => send("fill", r.id)}
                    >
                      Boş yerleri botla doldur
                    </button>
                  )}
                  {bots && !r.config?.linkOnly && players.length === 1 && (
                    <button onClick={() => send("start", g, "bot", r.config)}>
                      Botla pratik yap
                    </button>
                  )}
                </>
              ) : (
                <button
                  className="primary"
                  disabled={away || ready.includes(me)}
                  onClick={() => send("ready")}
                >
                  Hazırım
                </button>
              )}
            </>
          ) : (
            <>
              <details className="rules">
                <summary>Nasıl oynanır?</summary>
                <p>
                  {a.rule} {r.config && label(r.config)}
                  {r.teams && " Karşılıklı oturan oyuncular eş."}
                </p>
              </details>
              {b.between && (
                <h2 role="status">
                  {b.roundNumber}. el ·{" "}
                  {b.roundWinners?.map((k) => names[k]).join(" & ") ||
                    "Berabere"}{" "}
                  · Yeni el için bekleniyor…
                </h2>
              )}
              {winner && (
                <m.div
                  initial={{ scale: 0.97 }}
                  animate={{ scale: 1 }}
                  className="result"
                >
                  <h2 aria-live="polite">
                    <Trophy />
                    {g === 2 && b.mafia?.team !== "draw"
                      ? b.mafia?.team === "mafia"
                        ? "Mafya kazandı"
                        : "Şehir kazandı"
                      : g === 3 && !b.scoring
                        ? "Hikâyeler hazır!"
                        : !b.winners.length
                          ? "Berabere!"
                          : b.winners.includes(i)
                            ? b.winners.length > 1
                              ? "Zaferi paylaştın!"
                              : "Kazandın!"
                            : b.winners.map((k) => names[k]).join(", ") +
                              " kazandı"}
                  </h2>
                  {g !== 1 && (
                    <p>
                      {v.history[0]?.score} · {r.config && label(r.config)}
                    </p>
                  )}
                  <div className="flex">
                    <button
                      className="primary"
                      disabled={away || r.replay.includes(me)}
                      onClick={() => send(v.live ? "leave" : "again")}
                    >
                      <RotateCw />
                      {v.live ? "Sohbete dön" : "Tekrar oyna"}
                    </button>
                    {r.replay.length > 0 && (
                      <small>
                        {r.replay.length}/
                        {players.filter((id) => !id.startsWith("bot")).length}{" "}
                        onay
                      </small>
                    )}
                  </div>
                </m.div>
              )}
              <fieldset disabled={away && !winner} className="playArea">
                <Suspense fallback="Oyun hazırlanıyor…">
                  {g === 1 && (
                    <TileMotion
                      dragged={dragged}
                      board={b}
                      me={i}
                      key={"motion" + r.round + ":" + b.roundNumber}
                    />
                  )}
                  <Game
                    dragged={dragged}
                    avatars={players.map((id) => person(id)?.avatar ?? 0)}
                    seats={seats}
                    profiles={g === 4 ? players.map(id => {
                      const p = peers.find(peer => peer.id === id);
                      return p && <PlayerFace key={id} p={p} v={v} active={false} named send={send} chat={() => openChat(id)} />;
                    }) : undefined}
                    key={r.round + ":" + (g < 2 ? b.roundNumber : 0)}
                    r={r}
                    i={i}
                    names={names}
                    move={move}
                  />
                </Suspense>
              </fieldset>
            </>
          )}
        </section>
        <div>
          {g === 4 && (
            <>
              <RoomCode id={r.id} />
              {r.inviteToken && (
                <ShareInvite game={a.name} id={r.id} token={r.inviteToken} />
              )}
            </>
          )}
          {waiting && (
            <section className="panel">
              <h2>
                {r.mode === "quick" || r.config?.linkOnly || r.host !== me
                  ? "Oyun ipucu"
                  : "Arkadaş davet et"}
              </h2>
              {r.mode === "quick" || r.config?.linkOnly || r.host !== me ? (
                <p>
                  {
                    [
                      "Renk, sayı veya eylemden biri eşleşmeli.",
                      "Serileri renk, takımları sayı ile sırala.",
                      "Rol kartını yalnız sen görebilirsin.",
                      "Çizimlerini parça parça oluştur.",
                      "Tüm ülkeleri gez, pasaportunu tamamla ve $360 al.",
                    ][g]
                  }
                </p>
              ) : options.length ? (
                options.map((p) => (
                  <article className="row" key={p.id}>
                    <Avatar n={p.avatar} />
                    <span>{p.name}</span>
                    <button onClick={() => send("invite", p.id)}>
                      Davet et
                    </button>
                  </article>
                ))
              ) : (
                <p>Davet edebileceğin çevrimiçi arkadaşın yok.</p>
              )}
            </section>
          )}
          <Chat key={r.id} v={v} />
          {playing && g === 2 && peers.map((p) => (
            <PlayerFace key={"peer-"+p.id} p={p} v={v} active={false} named send={send} chat={() => openChat(p.id)} />
          ))}
          {peers.map((p) => (
            <details className="safety" key={p.id}>
              <summary>{p.name} · Oyuncu seçenekleri</summary>
              <div className="flex">
                {winner && (
                  <>
                    {(p.discoverable || v.requests.includes(p.id)) &&
                      !v.friends.includes(p.id) &&
                      !v.sent.includes(p.id) && (
                        <button
                          onClick={() =>
                            send(
                              v.requests.includes(p.id) ? "accept" : "request",
                              p.id,
                            )
                          }
                        >
                          {v.requests.includes(p.id)
                            ? "Kabul et"
                            : "Arkadaş ekle"}
                        </button>
                      )}
                    {(p.discoverable || v.friends.includes(p.id)) && (
                      <button onClick={() => profile(p.id)}>
                        Ayrıl ve profili gör
                      </button>
                    )}
                  </>
                )}
                {["block", "report"].map((cmd, j) => (
                  <button
                    key={cmd}
                    onClick={() => {
                      if (confirm("Oyuncu engellensin ve masadan çıkılsın mı?"))
                        send(cmd, p.id);
                    }}
                  >
                    {j ? "Bildir ve engelle" : "Engelle"}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
