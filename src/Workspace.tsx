import { useState, useEffect } from "react";
import { m } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  Gamepad2,
  MessageCircle,
  Puzzle,
  Users,
} from "lucide-react";
import { BrowseTables } from "./TableLobby";
import { themes } from "./tableThemes";
import { socket } from "./connection";
import { games, type View } from "./model";
import { prompts } from "./prompts";
import { defaults, label } from "./modes";
import { ModePicker } from "./ModePicker";
import { Art, Avatar } from "./art";
import Chat from "./Chat";
import "./living.css";
const categories = [...new Set(prompts.map((card) => card.category))];

export function act(...args: unknown[]) {
  if (socket.connected) socket.emit("living", ...args);
}
function Timer({ end }: { end: number }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const h = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  return <span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>;
}
export default function Living({
  v,
  friend,
  exit,
}: {
  v: View;
  exit: () => void;
  friend: (id: string) => void;
}) {
  const s = v.live!,
    q = s.proposal,
    vote = s.continuation,
    prompt = s.prompt,
    puzzle = s.puzzle,
    isPublic = s.visibility === "public",
    owner = s.owner === v.me.id;
  const [panel, set] = useState(""),
    [category, chooseCategory] = useState(categories[0]),
    [g, game] = useState(0),
    [config, change] = useState(defaults(0));
  const run = (cmd: string, ...args: unknown[]) => act(cmd, s.id, ...args);
  const toggle = (k: string) => set(panel === k ? "" : k);
  const available = v.people.filter(
    (p) => v.friends.includes(p.id) && !s.members.includes(p.id),
  );
  const pick = (id: string) => {
    run("prompt", id);
    set("");
  };
  const [passed, pass] = useState("");
  useEffect(() => {
    if (q) set("");
  }, [q?.id]);
  return (
    <section className="living">
      <div className="liveTitle">
        <button onClick={exit}>
          <ArrowLeft /> Çık
        </button>
        <h1>
          {s.name}
          {!s.duo && <small>{themes[s.theme]}</small>}
        </h1>
        <button
          aria-expanded={panel === "people"}
          onClick={() => toggle("people")}
        >
          <Users />
          {s.present.length}/{s.capacity} · Üyeler
        </button>
      </div>
      {isPublic && (
        <div className="tableUtilities">
          <button
            aria-pressed={s.saved}
            onClick={() => run("saveTable", !s.saved)}
          >
            <Bookmark size={17} fill={s.saved ? "currentColor" : "none"} />
            {s.saved ? "Masalarımdan kaldır" : "Masalarıma ekle"}
          </button>
          <BrowseTables current={s.id} tables={v.tables} />
        </div>
      )}
      {!s.playing && s.results.length > 0 && (
        <div className="result30 afterGame">
          <strong role="status">{s.results[0]}</strong>
          {!q && s.repeatable && (
            <>
              <button onClick={() => run("suggest", "repeat")}>
                Bir tur daha
              </button>
              <button aria-expanded={panel === "pick"} onClick={() => toggle("pick")}>
                Başka bir şey
              </button>
            </>
          )}
        </div>
      )}
      <div className="liveGrid">
        <aside>
          {vote?.expires && s.members.length > 1 && (
            <section className="continuation" aria-label="Masa kararı">
              <strong>Bu masa devam etsin?</strong>
              <Timer end={vote.expires} />
              <small>
                En az iki kişi kabul ederse yalnızca onlarla özel masa kurulur.
              </small>
              <button aria-pressed={vote.mine === true} onClick={() => run("continueTable", true)}>
                Devam etsin
              </button>
              <button aria-pressed={vote.mine === false} onClick={() => run("continueTable", false)}>
                Hayır
              </button>
            </section>
          )}
          {vote?.expires && s.members.length === 1 && (
            <p className="result30">Geçici masa kapanıyor · <Timer end={vote.expires} /></p>
          )}
          <div className="tools30">
            {!v.quiet && (
              <>
                <button
                  aria-expanded={panel === "prompts"}
                  onClick={() => toggle("prompts")}
                >
                  <MessageCircle /> Sual kartı
                </button>
                <button
                  aria-pressed={!!puzzle}
                  onClick={() => {
                    set("");
                    if (puzzle) run("closePuzzle", puzzle.id);
                    else run("puzzle");
                  }}
                >
                  <Puzzle /> Birlikte tapmaca
                </button>
              </>
            )}
            {!q && !s.playing && (
              <button className="primary" onClick={() => toggle("pick")}>
                <Gamepad2 />
                Oyun öner
              </button>
            )}
            <button
              aria-label="Hafıza · kayıtlı sual kartları"
              onClick={() => toggle("memory")}
            >
              <Bookmark />
              <span>Hafıza</span>
            </button>
          </div>
          {panel === "people" && (
            <div className="box30">
              <b>
                Üyeler · {s.members.length}/{s.capacity}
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
                        {isPublic && owner && (
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  "Bu üye çıkarılsın ve tekrar katılması engellensin mi?",
                                )
                              )
                                run("removeMember", id);
                            }}
                          >
                            Masadan çıkar
                          </button>
                        )}
                        {isPublic && !v.friends.includes(id) && (
                          <button
                            disabled={v.sent.includes(id)}
                            onClick={() =>
                              socket.emit(
                                "action",
                                v.requests.includes(id) ? "accept" : "request",
                                id,
                              )
                            }
                          >
                            {v.requests.includes(id)
                              ? "Kabul et"
                              : v.sent.includes(id)
                                ? "İstek gönderildi"
                                : "Arkadaş ekle"}
                          </button>
                        )}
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
                            if (isPublic) {
                              const reason = window.prompt(
                                "Şikâyet nedeni (en fazla 120 karakter). Üye engellenecek ve ortak masadan ayrılacaksınız.",
                              );
                              if (reason === null) return;
                              socket.emit(
                                "action",
                                "report",
                                id,
                                reason.trim() || "Oyuncu davranışı",
                              );
                            } else if (
                              confirm(
                                "Yerel bildirim oluşturulsun ve üye engellensin mi?",
                              )
                            ) {
                              socket.emit("action", "report", id);
                            }
                          }}
                        >
                          Bildir
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
              {owner &&
                !isPublic &&
                !s.duo &&
                s.members.length < s.capacity && (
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
              {!isPublic && !vote && (
                <button
                  onClick={() =>
                    confirm("Üyeliğin silinsin mi?") && run("forget")
                  }
                >
                  Üyelikten ayrıl
                </button>
              )}
              {owner && !isPublic && !vote && (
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
          {panel === "prompts" && !v.quiet && (
            <div className="box30 promptPicker">
              <select
                aria-label="Sual kartı kategorisi"
                value={category}
                onChange={(e) => chooseCategory(e.target.value)}
              >
                {categories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              {prompts
                .filter((card) => card.category === category)
                .map((card) => (
                  <button key={card.id} onClick={() => pick(card.id)}>
                    {card.text}
                  </button>
                ))}
            </div>
          )}
          {panel === "memory" && (
            <div className="box30">
              <b>Masa hafızası</b>
              {!s.memory.length && (
                <small>
                  Sual kartında Kaydet düğmesine basarak soruyu burada
                  saklayabilirsin.
                </small>
              )}
              {s.memory.map((text) => {
                const card = prompts.find((item) => item.text === text);
                return (
                  <div key={text}>
                    <p>{text}</p>
                    <div className="flex">
                      {!v.quiet && card && (
                        <button onClick={() => pick(card.id)}>Aç</button>
                      )}
                      <button onClick={() => run("unpin", text)}>Sil</button>
                    </div>
                  </div>
                );
              })}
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
                  max={s.capacity}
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
                {q.ready}/{q.config.count - (q.bots ?? 0)} hazır
                {!!q.bots && " · " + q.bots + " bot"}
              </b>
              <progress value={q.ready} max={q.config.count - (q.bots ?? 0)} />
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
          {prompt && (
            <section className="box30" aria-label="Açık sual kartı">
              <small>Sual kartı · {prompt.card.category}</small>
              <b aria-live="polite">{prompt.card.text}</b>
              {prompt.card.choices?.map((choice, i) => (
                <button
                  key={choice}
                  aria-pressed={prompt.mine === i}
                  onClick={() => run("vote", prompt.id, i)}
                >
                  {choice} · {prompt.counts[i]}
                </button>
              ))}
              {prompt.mine !== undefined && prompt.card.followUp && (
                <small>{prompt.card.followUp}</small>
              )}
              <button
                className="primary"
                onClick={() => run("nextPrompt", prompt.id)}
              >
                Sıradaki kart
              </button>
              <div className="flex">
                <button
                  disabled={s.memory.includes(prompt.card.text)}
                  onClick={() => run("pin", prompt.id)}
                >
                  {s.memory.includes(prompt.card.text)
                    ? "Kaydedildi"
                    : "Kaydet"}
                </button>
                <button onClick={() => run("close", prompt.id)}>Kapat</button>
              </div>
            </section>
          )}
          {puzzle && (
            <section className="box30" aria-label="Birlikte tapmaca">
              <b>Üç İz</b>
              <small>
                İpuçlarını birlikte açın. Yanlış seçim bir ipucu daha gösterir.
              </small>
              {puzzle.clues.map((text, n) => (
                <p key={text}>
                  {n + 1} · {text}
                </p>
              ))}
              {puzzle.solved ? (
                <strong role="status">Buldunuz! {puzzle.solved}</strong>
              ) : (
                <>
                  {puzzle.options.map((text, n) => (
                    <button
                      key={text}
                      disabled={puzzle.misses.includes(n)}
                      onClick={() => run("guess", puzzle.id, n)}
                    >
                      {text}
                    </button>
                  ))}
                  {puzzle.clues.length < 3 && (
                    <button
                      className="primary"
                      onClick={() =>
                        run("hint", puzzle.id, puzzle.clues.length)
                      }
                    >
                      İpucu aç
                    </button>
                  )}
                </>
              )}

              <button onClick={() => run("closePuzzle", puzzle.id)}>
                Tapmacayı kapat
              </button>
            </section>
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
              {owner &&
                !isPublic &&
                !s.duo &&
                s.members.length < s.capacity && (
                  <button onClick={() => set("people")}>
                    Arkadaş davet et
                  </button>
                )}
            </div>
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
