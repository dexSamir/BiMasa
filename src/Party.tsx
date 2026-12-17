import { Undo2, Redo2, Trash2 } from "lucide-react";
import { sound } from "./audio";
import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { inks, jokes, subjects, prompts } from "./pieces";

import type { Props } from "./Arena";
const paths = [
  [
    "M45 49L49 12 80 36",
    "M80 36L111 12 115 49",
    "M115 49Q145 112 80 113T45 49",
    "M61 60v4m38 -4v4",
    "M73 76Q80 89 87 76Z",
    "M77 83q-9 13-17 2",
    "M83 83q9 13 17 2",
    "M48 71L17 67M48 80L17 87M112 71L143 67M112 80L143 87",
  ],
  [
    "M16 64Q65 1 118 59",
    "M16 64Q65 123 118 65",
    "M118 59L146 28V94L118 65",
    "M48 53v5",
    "M24 73q18 5 18-5",
    "M62 33L82 12 96 39",
    "M64 39Q83 62 64 89",
    "M23 30a6 6 0 1 0 .1 0",
  ],
  [
    "M29 56L80 10 131 56Z",
    "M40 57V108H120V57",
    "M70 108V75H91V108",
    "M83 90h1",
    "M48 67h14v14H48Z",
    "M98 67h14v14H98Z",
    "M98 26V13H111V37",
    "M18 108H144",
  ],
  [
    "M80 28a35 35 0 1 0 .1 0",
    "M80 6V19M80 106V119",
    "M24 63H35M124 63H138",
    "M40 23L49 32M111 94L120 103",
    "M40 103L49 94M111 32L120 23",
    "M67 54v4",
    "M93 54v4",
    "M65 73Q80 89 95 73",
  ],
  [
    "M17 81H143L120 101H40Z",
    "M78 80V9",
    "M77 10L28 71H77",
    "M86 24L129 71H86Z",
    "M13 109q20 12 40 0t40 0t40 0",
    "M78 11h23L78 20",
    "M56 89v2M79 89v2M102 89v2",
    "M25 22a9 9 0 1 0 .1 0",
  ],
  [
    "M80 30a13 13 0 1 0 .1 0",
    "M69 34Q42 1 80 8Q117 1 91 34",
    "M69 34Q31 11 38 44Q30 79 69 54",
    "M91 34Q129 11 122 44Q130 79 91 54",
    "M69 54Q49 85 80 75Q111 85 91 54",
    "M80 76V115",
    "M80 108Q44 112 40 84Q66 79 80 108",
    "M80 107Q116 112 120 84Q94 79 80 107",
  ],
];
function Sketch({ code, edit }: { code: number; edit?: (k: number) => void }) {
  if (code < 0) return <p>Çizim gelmedi.</p>;
  return (
    <svg
      className="sketch"
      viewBox="0 0 160 124"
      role="img"
      aria-label="Zincir çizimi"
    >
      {paths[Math.floor(code / 256) % subjects.length].map((d, k) => (
        <g key={k} onClick={() => edit?.(k)}>
          <path
            d={d}
            stroke={
              code & (1 << k)
                ? inks[Math.floor(code / (256 * subjects.length))][0]
                : edit
                  ? "#a2aaca"
                  : "transparent"
            }
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {edit && (
            <path d={d} fill="none" stroke="transparent" strokeWidth="12" />
          )}
        </g>
      ))}
    </svg>
  );
}
function Timer({ end }: { end: number }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <b className="timer">{Math.max(0, Math.ceil((end - now) / 1000))} sn</b>
  );
}
function Drawing({
  prompt,
  storage,
  submit,
}: {
  storage: string;
  prompt: number;
  submit: (n: number) => void;
}) {
  const [steps, record] = useState(() => {
      try {
        const value = Number(sessionStorage.getItem(storage));
        if (
          Number.isInteger(value) &&
          value > 0 &&
          value < subjects.length * 256 * inks.length
        )
          return [value];
      } catch {}
      return [Math.max(0, prompt) * 256];
    }),
    [cursor, jump] = useState(0);
  const code = steps[cursor],
    ink = Math.floor(code / (256 * subjects.length)),
    subject = Math.floor(code / 256) % subjects.length,
    mask = code % 256;
  useEffect(() => {
    try {
      sessionStorage.setItem(storage, String(code));
    } catch {}
  }, [code, storage]);
  function change(n: number) {
    if (n === code) return;
    record([...steps.slice(0, cursor + 1), n]);
    jump(cursor + 1);
  }
  const toggle = (k: number) => change(code ^ (1 << k));
  return (
    <>
      <div className="drawPrompt">
        <h2>Çiz · {subjects[prompt] ?? "Serbest seçim"}</h2>
        <select
          aria-label="Çizim şablonu"
          value={subject}
          onChange={(e) => {
            sound("tool");
            change((ink * subjects.length + Number(e.target.value)) * 256);
          }}
        >
          {subjects.map((s, k) => (
            <option value={k} key={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="inkPad" role="group" aria-label="Çizgi rengi">
        {inks.map(([color, label], k) => (
          <button
            key={color}
            aria-label={label}
            data-sound="tool"
            aria-pressed={ink === k}
            style={{ backgroundColor: color }}
            onClick={() => change((k * subjects.length + subject) * 256 + mask)}
          >
            {ink === k ? "✓" : ""}
          </button>
        ))}
      </div>
      <Sketch code={code} edit={toggle} />
      <div className="tools">
        <div role="group" aria-label="Çizgiler" className="strokes">
          {paths[subject].map((_, k) => (
            <button
              key={k}
              aria-pressed={!!(mask & (1 << k))}
              onClick={() => toggle(k)}
            >
              {k + 1}
            </button>
          ))}
        </div>
        <div className="edits">
          <button
            data-sound="tool"
            aria-label="Geri al"
            disabled={!cursor}
            onClick={() => jump(cursor - 1)}
          >
            <Undo2 />
          </button>
          <button
            data-sound="tool"
            aria-label="Yinele"
            disabled={cursor === steps.length - 1}
            onClick={() => jump(cursor + 1)}
          >
            <Redo2 />
          </button>
          <button
            aria-label="Temizle"
            disabled={!mask}
            onClick={() => {
              if (confirm("Çizim temizlensin mi?"))
                change((ink * subjects.length + subject) * 256);
            }}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      <div className="drawFooter">
        <small>Çizgileri dokunarak veya numarayla seç.</small>
        <button
          className="primary"
          disabled={!mask}
          onClick={() => submit(code)}
        >
          Çizimi gönder
        </button>
      </div>
    </>
  );
}
import { Check, Maximize2 } from "lucide-react";
import { m as motion, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";
function PlayableMeme({
  meme,
  label,
  selected,
  choose,
  open,
  disabled,
  revealIndex,
  children,
}: {
  meme: number;
  label: string;
  selected?: boolean;
  choose?: () => void;
  open: () => void;
  disabled?: boolean;
  revealIndex?: number;
  children?: ReactNode;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.li
      data-picked={selected || undefined}
      initial={
        revealIndex === undefined
          ? false
          : { opacity: 0, rotateY: reducedMotion ? 0 : -70 }
      }
      animate={{
        opacity: 1,
        rotateY: 0,
        y: selected && !reducedMotion ? -5 : 0,
      }}
      exit={{
        opacity: 0,
        y: selected && !reducedMotion ? -24 : 0,
        scale: selected && !reducedMotion ? 0.92 : 1,
      }}
      whileHover={choose && !disabled && !reducedMotion ? { y: -5 } : undefined}
      whileTap={
        choose && !disabled && !reducedMotion ? { scale: 0.98 } : undefined
      }
      transition={{
        duration: reducedMotion ? 0.1 : 0.22,
        opacity: {
          delay:
            revealIndex === undefined || reducedMotion
              ? 0
              : revealIndex * 0.035,
        },
        rotateY: {
          delay:
            revealIndex === undefined || reducedMotion
              ? 0
              : revealIndex * 0.035,
        },
      }}
    >
      <button
        type="button"
        className="goygoy-meme"
        data-sound="meme"
        aria-label={label}
        aria-pressed={choose ? Boolean(selected) : undefined}
        onClick={choose ?? open}
        disabled={Boolean(choose && disabled)}
      >
        <Reaction n={meme} />
        <span>{label}</span>
        {selected && (
          <span className="goygoy-selected">
            <Check size={13} aria-hidden="true" />
          </span>
        )}
      </button>
      <button
        type="button"
        className="icon-button goygoy-card-preview"
        aria-label={"Büyüt · " + label}
        onClick={open}
      >
        <Maximize2 size={16} aria-hidden="true" />
      </button>
      {children}
    </motion.li>
  );
}

function Reactions({ r, i, names, move, seats }: Props) {
  const b = r.board,
    phase = b.step % 3,
    [selected, select] = useState(-1),
    [preview, show] = useState(0),
    dialog = useRef<HTMLDialogElement>(null);
  const list = phase ? b.choices : b.hand,
    done = b.done[i];
  return (
    <>
      <h2 aria-live="polite">
        {["Tepkini seç", "En komik karta oy ver", "Tur sonucu"][phase]}
      </h2>
      <div className="felt jokeTable">
        {seats}
        <div className="prompt">
          <div>
            <b>
              Tur {Math.floor(b.step / 3) + 1} /{" "}
              {r.config?.length === "extended"
                ? 7
                : r.config?.length === "standard"
                  ? 5
                  : 3}
            </b>
            <Timer end={b.deadline} />
          </div>
          {prompts[b.prompt]}
          <small>
            {b.done.filter(Boolean).length} / {names.length} hazır
          </small>
        </div>
      </div>
      {done ? (
        <m.p initial={{ y: 8 }} animate={{ y: 0 }} aria-live="polite">
          Kaydedildi. Diğer oyuncular bekleniyor…
        </m.p>
      ) : (
        <>
          <div className="responseActions">
            <b>
              {phase === 0
                ? "Elin · " + list.length + " kart"
                : phase === 1
                  ? "Bir kart seç"
                  : "Her oy bir puan"}
            </b>
            {phase === 1 && (
              <button onClick={() => move("pick", -1)}>Pas geç</button>
            )}
            <button
              className="primary"
              disabled={phase !== 2 && selected < 0}
              onClick={() =>
                move(
                  "pick",
                  phase === 2 ? -1 : phase ? selected : list[selected],
                )
              }
            >
              {["Kartı gönder", "Oy ver", "Devam"][phase]}
            </button>
          </div>
          <dialog
            ref={dialog}
            className="previewMeme"
            aria-label="Kart önizleme"
          >
            <Reaction n={preview} />
            <p>{jokes[preview]}</p>
            <button onClick={() => dialog.current?.close()}>Kapat</button>
          </dialog>
          <ul className="memes" tabIndex={0} aria-label="Tepki kartları">
            {list.map((n, k) =>
              n < 0 ? null : (
                <PlayableMeme
                  key={n}
                  meme={n}
                  label={jokes[n]}
                  selected={selected === k}
                  choose={phase === 2 ? undefined : () => select(k)}
                  open={() => {
                    show(n);
                    dialog.current?.showModal();
                  }}
                  revealIndex={phase ? k : undefined}
                >
                  {phase === 2 && (
                    <small>
                      {names[k]} · +{b.votes[k]} oy
                    </small>
                  )}
                </PlayableMeme>
              ),
            )}
          </ul>
        </>
      )}
    </>
  );
}
export default function Party(props: Props) {
  const { r, i, names, move, seats } = props,
    b = r.board,
    phase = !b.step ? 0 : b.step % 2 ? 1 : 2,
    submit = (n: number) => move("pick", n);
  const [story, set] = useState(0),
    [step, setStep] = useState(0),
    [auto, setAuto] = useState(false),
    [overview, setOverview] = useState(true);
  const end = names.length - 1,
    last = step === end && story === end;
  function next() {
    if (step !== end) setStep(step + 1);
    else if (story < end) {
      set(story + 1);
      setStep(0);
    } else setAuto(false);
  }
  useEffect(() => {
    if (!auto || overview || !r.winner) return;
    const timer = setInterval(() => {
      if (!document.hidden) {
        next();
        if (!last) sound("reveal");
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [auto, step, story, overview, r.winner]);

  if (b.scoring) {
    const s = b.scoring;
    return (
      <div className="party scored" key={b.step}>
        <h2>
          {names[+s.drawer]} · {b.roundNumber}. tur · Hedef {s.target}
        </h2>
        {!r.winner && seats}
        {!r.winner && <Timer end={b.deadline} />}
        <div className="flex">{s.choices?.map((word, k) => (
          <button key={word} onClick={() => submit(k)}>
            {word}
          </button>
        ))}
        </div>
        {s.phase === "draw" && s.answer && (
          <Drawing
            storage={r.id + ":" + r.round + ":" + b.step}
            prompt={subjects.indexOf(s.answer)}
            submit={submit}
          />
        )}
        {b.prompt >= 0 && <Sketch code={b.prompt} />}
        <div className="flex">{s.phase === "guess" &&
          !b.done[i] &&
          subjects.map((word, k) => (
            <button key={word} onClick={() => submit(k)}>
              {word}
            </button>
          ))}
        </div>
        {s.phase === "recap" || r.winner ? (
          <p>Cevap · {s.answer}</p>
        ) : (
          b.done[i] && (
            <p>
              {s.phase === "guess"
                ? "Tahminler bekleniyor…"
                : "Çizer bekleniyor…"}
            </p>
          )
        )}
      </div>
    );
  }
  if (r.winner && r.game === 3) {
    return (
      <>
        <div className="flex">
          {names.map((name, k) => (
            <button
              data-sound="reveal"
              key={k}
              aria-pressed={story === k}
              onClick={() => {
                setAuto(false);
                setStep(0);
                set(k);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <m.div
          className="story"
          key={story + ":" + step + ":" + overview}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {b.stories[story].map(
            (value, k) =>
              (overview || step === k) && (
                <m.div key={k} initial={{ y: 6 }} animate={{ y: 0 }}>
                  {k % 2 === 1 && <Sketch code={value} />}
                  <b>
                    {k + 1} · {names[(story + k) % names.length]} ·{" "}
                    {k % 2 ? "Çizen" : (subjects[value] ?? "Tahmin yok")}
                  </b>
                </m.div>
              ),
          )}
        </m.div>
        <div className="flex">
          <button
            onClick={() => {
              setAuto(false);
              setStep(0);
              setOverview(!overview);
            }}
          >
            {overview ? "Adım adım" : "Tümünü gör"}
          </button>
          {!overview && (
            <>
              <button
                disabled={!step && !story}
                onClick={() => {
                  setAuto(false);
                  if (step) setStep(step - 1);
                  else {
                    set(story - 1);
                    setStep(end);
                  }
                }}
              >
                Önceki
              </button>
              <button
                onClick={() => {
                  if (last) {
                    set(0);
                    setStep(0);
                  }
                  setAuto(!auto);
                }}
              >
                {auto ? "Duraklat" : last ? "Baştan oynat" : "Oynat"}
              </button>
              <button
                disabled={last}
                onClick={() => {
                  setAuto(false);
                  next();
                }}
              >
                Sonraki
              </button>
            </>
          )}
        </div>
      </>
    );
  }
  if (r.winner)
    return (
      <div className="score">
        {names.map((name, k) => (
          <div className="row" key={name}>
            {name}
            <strong>{b.scores[k]} oy</strong>
          </div>
        ))}
      </div>
    );
  return (
    <m.div className="party" key={b.step} initial={{ y: 5 }} animate={{ y: 0 }}>
      {r.game === 2 ? (
        <Reactions {...props} />
      ) : (
        <>
          <div className="title">
            <b>
              Adım {b.step + 1} / {names.length} ·{" "}
              {b.done.filter(Boolean).length} kişi hazır
            </b>
            <Timer end={b.deadline} />
          </div>
          {seats}
          {b.done[i] ? (
            <m.p initial={{ y: 8 }} animate={{ y: 0 }} aria-live="polite">
              Kaydedildi. Diğer oyuncular bekleniyor…
            </m.p>
          ) : phase === 1 ? (
            <Drawing
              storage={
                "drawing:" + r.id + ":" + r.round + ":" + i + ":" + b.step
              }
              prompt={b.prompt}
              submit={submit}
            />
          ) : (
            <>
              <h2>{phase ? "Çizimi tahmin et" : "Bir konu seç"}</h2>
              {phase === 2 && <Sketch code={b.prompt} />}
              <div className="flex">
                {subjects.map((s, k) => (
                  <button key={k} onClick={() => submit(k)}>
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </m.div>
  );
}
function Reaction({ n }: { n: number }) {
  const mood = n % 5;
  return (
    <svg
      className="reaction"
      aria-hidden="true"
      viewBox="0 0 76 70"
      width="70"
      height="64"
      stroke="#192542"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    >
      <g transform={"rotate(" + ((n % 3) - 1) * 10 + " 38 38)"}>
        <rect
          x="9"
          y="10"
          width="58"
          height="54"
          rx={n % 2 ? 19 : 27}
          fill={["#ffc644", "#88d8c2", "#ff9877", "#ada3ff", "#93caff"][mood]}
        />
        {mood === 0 ? (
          <path d="M19 32h13m12 0h13M22 28l-3 4m28 -4-3 4" />
        ) : mood === 1 ? (
          <path d="M19 32q6 -11 13 0m12 0q6 -11 13 0" />
        ) : (
          <path d="M25 28v5m24 -5v5" strokeWidth="5" />
        )}
        {mood === 2 ? (
          <ellipse cx="38" cy="45" rx="5" ry="7" fill="#192542" />
        ) : mood === 3 ? (
          <path d="M22 41q16 31 32 0Z" fill="#fff" />
        ) : mood === 4 ? (
          <path d="M25 46q11 -9 24 0" />
        ) : (
          <path d="M29 43q9 10 18 -1" />
        )}
        {mood === 4 && <path d="M53 4q-12 17 0 17T53 4Z" fill="#65ceff" />}
        {n % 3 === 1 && (
          <path d="M20 13L17 2l11 5 8-6 7 6 11-5-2 11Z" fill="#ffc644" />
        )}
      </g>
    </svg>
  );
}
