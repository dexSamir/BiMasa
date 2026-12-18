import { Studio, Contribution } from "./Studio";
import { socket } from "./connection";
import { library } from "./original/content";
import { sound } from "./audio";
import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { jokes, prompts } from "./pieces";

import type { Props } from "./Arena";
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
            <small>{library[preview].category} · BiMasa</small>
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

  if (r.game === 3 && (!r.winner || b.scoring))
    return <Studio key={b.step} {...props} />;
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
          <div className="flex">
            {["😂", "❤️", "👏"].map((icon, index) => (
              <button
                key={icon}
                aria-pressed={b.cheers?.[story]?.[i] === icon}
                onClick={() => move("cheer", story, index)}
              >
                {icon}{" "}
                {
                  Object.values(b.cheers?.[story] ?? {}).filter(
                    (x) => x === icon,
                  ).length
                }
              </button>
            ))}
          </div>
          {b.chains![story].entries.map(
            (value, k) =>
              (overview || step === k) && (
                <m.div key={k} initial={{ y: 6 }} animate={{ y: 0 }}>
                  <Contribution
                    entry={value}
                    report={() =>
                      socket.emit(
                        "action",
                        "artReport",
                        r.id,
                        r.round,
                        value.player,
                      )
                    }
                  />
                  <b>
                    {k + 1} · {names[(story + k) % names.length]} ·{" "}
                    {k % 2 ? "Çizen" : "Yazan"}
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
      <Reactions {...props} />
    </m.div>
  );
}
function Reaction({ n }: { n: number }) {
  const mood = n % 5;
  const stamp = library[n].stamp;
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
        {stamp && (
          <text
            x="58"
            y="22"
            fontSize="22"
            textAnchor="middle"
            stroke="none"
            fill="#18233c"
          >
            {stamp}
          </text>
        )}
        {n % 3 === 1 && (
          <path d="M20 13L17 2l11 5 8-6 7 6 11-5-2 11Z" fill="#ffc644" />
        )}
      </g>
    </svg>
  );
}
