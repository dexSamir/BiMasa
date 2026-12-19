import { modes, defaults, specFor, lengthLabel, type Config } from "./modes";
export function ModePicker({
  game,
  max = 10,
  value,
  onChange,
}: {
  game: number;
  max?: number;
  value: Config;
  onChange: (c: Config) => void;
}) {
  const spec = specFor(value);
  return (
    <div className="stack">
      <div className="flex">
        {modes
          .filter((s) => s.game === game)
          .map((s) => (
            <button
              key={s.id}
              aria-pressed={s === spec}
              className={s === spec ? "primary" : ""}
              onClick={() => onChange(defaults(game, s.id))}
            >
              {s.title}
            </button>
          ))}
      </div>
      <div className="flex">
        {spec.min !== spec.max && (
          <label>
            Oyuncu sayısı{" "}
            <select
              value={value.count}
              onChange={(e) => onChange({ ...value, count: +e.target.value })}
            >
              {Array.from(
                { length: Math.min(max, spec.max) - spec.min + 1 },
                (_, i) => (
                  <option key={i}>{i + spec.min}</option>
                ),
              )}
            </select>
          </label>
        )}
        {spec.lengths.length > 1 && (
          <label>
            Maç{" "}
            <select
              value={value.length}
              onChange={(e) =>
                onChange({
                  ...value,
                  length: e.target.value as Config["length"],
                })
              }
            >
              {spec.lengths.map((l) => (
                <option value={l} key={l}>
                  {lengthLabel(game, l)}
                </option>
              ))}
            </select>
          </label>
        )}
        {game === 1 && (
          <label>
            <input
              type="checkbox"
              checked={!!value.circular}
              onChange={(e) =>
                onChange({ ...value, circular: e.target.checked })
              }
            />{" "}
            Döngüsel seri · 13-1-2 geçerli
          </label>
        )}
        {game === 4 && (
          <>
            <label>
              Başlangıç kredisi{" "}
              <select
                value={value.capital}
                onChange={(e) =>
                  onChange({ ...value, capital: +e.target.value })
                }
              >
                {[1200, 1800, 2400].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={value.auctions}
                onChange={(e) =>
                  onChange({ ...value, auctions: e.target.checked })
                }
              />{" "}
              Açık artırma
            </label>
            <label>
              <input
                type="checkbox"
                checked={value.bonusRolls}
                onChange={(e) =>
                  onChange({ ...value, bonusRolls: e.target.checked })
                }
              />{" "}
              Çift zarda tekrar at
            </label>
          </>
        )}
        {game >= 3 && (
          <label>
            Tempo{" "}
            <select
              value={value.pace}
              onChange={(e) =>
                onChange({ ...value, pace: e.target.value as Config["pace"] })
              }
            >
              <option value="quick">Hızlı</option>
              <option value="normal">Normal</option>
              <option value="relaxed">Rahat</option>
            </select>
          </label>
        )}
        {value.id === "score" && (
          <label>
            Hedef{" "}
            <select
              value={value.target}
              onChange={(e) =>
                onChange({
                  ...value,
                  target: +e.target.value as Config["target"],
                })
              }
            >
              {[50, 100, 150].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p>
        {spec.teams && "Karşılıklı oturan oyuncular eş olur. "}
        {spec.scoring}
      </p>
    </div>
  );
}
