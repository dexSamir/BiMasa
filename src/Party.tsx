import { Studio, Contribution } from "./Studio";
import { socket } from "./connection";
import { sound } from "./audio";
import { useState, useEffect } from "react";
import { m } from "framer-motion";
import type { Props } from "./Arena";
export default function Party(props: Props) {
  const { r, i, names, move } = props,
    b = r.board;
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

  if (!r.winner || b.scoring) return <Studio key={b.step} {...props} />;
  {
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
                        { player: value.player, step: value.step },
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
}
