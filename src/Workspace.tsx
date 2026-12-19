import { useState, useEffect } from "react";
import { m } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  Gamepad2,
  MessageCircle,
  Users,
} from "lucide-react";
import { socket } from "./connection";
import { games, type View } from "./model";
import { topics } from "./living";
import { defaults, label } from "./modes";
import { ModePicker } from "./ModePicker";
import { Art, Avatar } from "./art";
import Chat from "./Chat";
import "./living.css";
export function act(...args: unknown[]) {
  if (socket.connected) socket.emit("living", ...args);
}
function Timer({ end }: { end: number }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const h = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  return <span>{Math.max(0, Math.ceil((end - now) / 1000))} sn</span>;
}
export default function Living({
  v,
  friend,
}: {
  v: View;
  friend: (id: string) => void;
}) {
  const s = v.live!,
    q = s.proposal,
    t = s.topic,
    owner = s.owner === v.me.id;
  const [panel, set] = useState(""),
    [g, game] = useState(0),
    [config, change] = useState(defaults(0));
  const run = (cmd: string, ...args: unknown[]) => act(cmd, s.id, ...args);
  const toggle = (k: string) => set(panel === k ? "" : k);
  const available = v.people.filter(
    (p) => v.friends.includes(p.id) && !s.members.includes(p.id),
  );
  const pick = (n: number) => {
    run("topic", n);
    set("");
  };
  const [passed, pass] = useState("");
  useEffect(() => {
    if (q) set("");
  }, [q?.id]);
  return (
    <section className="living">
      <div className="liveTitle">
        <button aria-label="Masalarıma dön" onClick={() => run("back")}>
          <ArrowLeft />
        </button>
        <h1>{s.name}</h1>
        <button
          aria-expanded={panel === "people"}
          onClick={() => toggle("people")}
        >
          <Users />
          {s.present.length}/{s.duo ? 2 : 6} · Üyeler
        </button>
      </div>
      <div className="liveGrid">
        <aside>
          <div className="tools30">
            {!v.quiet && (
              <button onClick={() => toggle("topics")}>
                <MessageCircle />
                Konu aç
              </button>
            )}
            {!q && !s.playing && (
              <button className="primary" onClick={() => toggle("pick")}>
                <Gamepad2 />
                Oyun öner
              </button>
            )}
            <button
              aria-label="Hafıza · kayıtlı konular"
              onClick={() => toggle("memory")}
            >
              <Bookmark />
              <span>Hafıza</span>
            </button>
          </div>
          {panel === "people" && (
            <div className="box30">
              <b>
                Üyeler · {s.members.length}/{s.duo ? 2 : 6}
              </b>
              {s.members.map((id) => {
                const p = v.people.find((p) => p.id === id);
                return (
                  <div className="seat30" key={id}>
                    <Avatar n={p?.avatar} size={32} />
                    {p?.name}
                    <small>
                      {s.present.includes(id) ? "Burada" : "Dışarıda"}
                    </small>
                    {id !== v.me.id && (
                      <>
                        {v.friends.includes(id) && (
                          <button onClick={() => friend(id)}>Profil</button>
                        )}
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "Bu üyeyi engelleyip ortak masalardan ayrılmak istiyor musun? Masa sahibiysen diğer üye çıkarılır.",
                              )
                            )
                              socket.emit("action", "block", id);
                          }}
                        >
                          Engelle
                        </button>
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "Yerel bildirim oluşturulsun ve üye engellensin mi?",
                              )
                            )
                              socket.emit("action", "report", id);
                          }}
                        >
                          Bildir
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
              {owner && !s.duo && s.members.length < 6 && (
                <>
                  <b>Arkadaş davet et</b>
                  <small>Katılanlar son 80 mesajı görebilir.</small>
                  {available.length ? (
                    available.map((p) => (
                      <button
                        key={p.id}
                        disabled={s.pending.includes(p.id)}
                        onClick={() => run("offer", p.id)}
                      >
                        {p.name} ·{" "}
                        {s.pending.includes(p.id)
                          ? "Davet gönderildi"
                          : "Davet et"}
                      </button>
                    ))
                  ) : (
                    <button onClick={() => friend("")}>Arkadaşlarım</button>
                  )}
                </>
              )}
              <small>
                Saygılı ol, kişisel bilgi paylaşma. Engelleme ve bildirme için
                profili aç.
              </small>
              <button
                onClick={() =>
                  confirm("Üyeliğin silinsin mi?") && run("forget")
                }
              >
                Üyelikten ayrıl
              </button>
              {owner && (
                <button
                  onClick={() =>
                    confirm("Masa herkes için silinsin mi?") && run("delete")
                  }
                >
                  Masayı sil
                </button>
              )}
            </div>
          )}
          {panel === "topics" && (
            <div className="box30">
              {topics.map(([title], i) => (
                <button key={title} onClick={() => pick(i)}>
                  {title}
                </button>
              ))}
            </div>
          )}
          {panel === "memory" && (
            <div className="box30">
              <b>Masa hafızası</b>
              {!s.memory.length && (
                <small>
                  Konu kartındaki kaydet düğmesiyle bir soruyu burada sakla.
                </small>
              )}
              {s.memory.map((i) => (
                <div key={i}>
                  <p>{topics[i][0]}</p>
                  <div className="flex">
                    {!v.quiet && <button onClick={() => pick(i)}>Aç</button>}
                    <button onClick={() => run("unpin", i)}>Sil</button>
                  </div>
                </div>
              ))}
              {s.results.map((r, i) => (
                <small key={i}>{r}</small>
              ))}
            </div>
          )}
          {panel === "pick" && !q && !s.playing && (
            <div className="box30">
              <div className="choices30">
                {games.map(
                  (a, i) =>
                    (!s.duo || i === 0 || i === 4) && (
                      <button
                        key={i}
                        aria-pressed={i === g}
                        onClick={() => {
                          game(i);
                          change(defaults(i));
                        }}
                      >
                        <Art g={i} />
                        {a.name}
                      </button>
                    ),
                )}
              </div>
              {s.duo && g === 0 ? (
                <small>İki kişilik masa · UNO Düello</small>
              ) : (
                <ModePicker
                  game={g}
                  value={config}
                  onChange={change}
                  max={s.duo ? 2 : 6}
                />
              )}
              <button
                className="primary"
                onClick={() => {
                  run("suggest", g, config);
                  set("");
                }}
              >
                Öneriyi paylaş · {config.count} kişi
              </button>
            </div>
          )}
          {q && (
            <m.div
              key={q.id}
              className="box30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <div className="seat30">
                <Art g={q.game} />
                <b>{games[q.game].name}</b>
                <Timer end={q.expires} />
              </div>
              <small>
                {label(q.config)} · {games[q.game].time}
              </small>
              <details>
                <summary>Kurallar</summary>
                {games[q.game].rule}
              </details>
              <b role="status">
                {q.ready}/{q.config.count} hazır
              </b>
              <progress value={q.ready} max={q.config.count} />
              {!q.mine && (
                <button className="primary" onClick={() => run("yes", q.id)}>
                  Hazırım
                </button>
              )}
              <button
                disabled={!q.mine && passed === q.id}
                onClick={() => {
                  run("pass", q.id);
                  pass(q.id);
                }}
              >
                {q.mine
                  ? "Vazgeç"
                  : passed === q.id
                    ? "Sohbette kalıyorsun"
                    : "Şimdi değil"}
              </button>
              {q.by === v.me.id && (
                <button onClick={() => run("cancel", q.id)}>
                  Öneriyi iptal et
                </button>
              )}
            </m.div>
          )}
          {s.playing && (
            <details className="box30">
              <summary>Tribün · {s.status}</summary>
              {s.playing.names.join(" · ")}
              <p>Tur {s.playing.round}</p>
            </details>
          )}
          {t && (
            <div className="box30">
              <b>{topics[t.index][0]}</b>
              {t.puzzle && (
                <>
                  <small>
                    İpuçlarını birlikte açın. Yanlış seçim bir ipucu daha
                    gösterir.
                  </small>
                  {t.puzzle.clues.map((text, n) => (
                    <p key={text}>
                      {n + 1} · {text}
                    </p>
                  ))}
                  {t.puzzle.solved ? (
                    <strong role="status">Buldunuz! {t.puzzle.solved}</strong>
                  ) : (
                    <>
                      {t.puzzle.options.map((text, n) => (
                        <button
                          key={text}
                          disabled={t.puzzle!.misses.includes(n)}
                          onClick={() => run("guess", t.id, n)}
                        >
                          {text}
                        </button>
                      ))}
                      {t.puzzle.clues.length < 3 && (
                        <button
                          className="primary"
                          onClick={() =>
                            run("hint", t.id, t.puzzle!.clues.length)
                          }
                        >
                          İpucu aç
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
              {topics[t.index].slice(1).map((a, i) => (
                <button
                  key={a}
                  aria-pressed={t.mine === i}
                  onClick={() => run("vote", t.id, i)}
                >
                  {a} · {t.counts[i]}
                </button>
              ))}
              {t.mine !== undefined && (
                <small>
                  {
                    [
                      "Yanına tek bir eşya alabilsen ne seçerdin?",
                      "Orada bir gün nasıl geçerdi?",
                      "İlk cümleyi sen yazsan ne olurdu?",
                    ][t.index]
                  }
                </small>
              )}
              <div className="flex">
                {!t.puzzle && (
                  <button
                    disabled={s.memory.includes(t.index)}
                    onClick={() => run("pin", t.id)}
                  >
                    {s.memory.includes(t.index) ? "Kaydedildi" : "Kaydet"}
                  </button>
                )}
                <button onClick={() => run("close", t.id)}>Kapat</button>
              </div>
            </div>
          )}
          {s.duo && s.pending.length > 0 && (
            <p className="result30">
              Davet gönderildi. Arkadaşın katılınca buradaki mesajları
              görebilir.
            </p>
          )}
          {!panel && !q && !s.playing && (
            <div className="box30 roll30" tabIndex={0}>
              {s.present.map((id) => {
                const p = v.people.find((p) => p.id === id);
                return (
                  <div className="seat30" key={id} title={p?.name}>
                    <Avatar n={p?.avatar} size={34} />
                    <span>{p?.name}</span>
                  </div>
                );
              })}
              {owner && !s.duo && s.members.length < 6 && (
                <button onClick={() => set("people")}>Arkadaş davet et</button>
              )}
            </div>
          )}
          {!panel && s.results.length > 0 && (
            <p className="result30" role="status">
              {s.results[0]}
            </p>
          )}
        </aside>
        {v.quiet ? (
          <button onClick={() => socket.emit("action", "quiet")}>
            Sohbeti aç
          </button>
        ) : (
          <Chat v={v} />
        )}
      </div>
    </section>
  );
}
