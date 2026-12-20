import {
  Globe2,
  Map,
  Check,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
} from "lucide-react";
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
  if (game === 4) {
    const switches = [
      ["linkOnly", "Özel oda", "Yalnızca oda bağlantısıyla giriş"],
      ["allowBots", "Botlara izin ver", "Boş yerleri botlarla doldurabilirsin"],
      [
        "doubleRent",
        "Tam sette çift kira",
        "Ülke tamamlanınca binasız şehirlerin kirası ikiye katlanır",
      ],
      [
        "vacation",
        "Tatil kasası",
        "Sürpriz ve hazine kartlarının ödül ve cezaları kasaya gider",
      ],
      ["auctions", "Açık artırma", "Alınmayan mülk ihaleye çıkar"],
      ["prisonRent", "Hapiste kira al", "Hapisteki oyuncuya kira ödenir"],
      ["mortgage", "İpotek", "Değerin yarısını al, kirayı durdur"],
      ["evenBuild", "Dengeli inşaat", "Binaları eşit kur ve sat"],
      ["bonusRolls", "Çift zar bonusu", "Çift atınca yeniden oyna"],
      [
        "risingRent",
        "Artan kira",
        "12. turdan sonra her tur baz kiranın %18’i eklenir. En fazla $2000.",
      ],
      ["shuffle", "Rastgele sıra", "Başlangıçta oyuncuları karıştır"],
    ] as const;
    const rules = switches.slice(2);
    const toggle = ([key, title, desc]: (typeof switches)[number]) => (
      <label className="atlasToggle" key={key}>
        <span>
          {title}
          <small>{desc}</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={!!value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
        />
      </label>
    );
    return (
      <div className="atlasSetup">
        <div className="atlasSetupHead">
          <h2>Oyun ayarları</h2>
          <button type="button" onClick={() => onChange(defaults(4))}>
            <RotateCcw />
            Sıfırla
          </button>
        </div>
        <div className="atlasBoards" role="group" aria-label="Harita">
          {(
            [
              ["classic", "Klasik", Map, 40, 8, 22],
              ["coast", "Büyük Dünya", Globe2, 56, 12, 40],
            ] as const
          ).map(([key, name, Icon, size, countries, cities]) => (
            <button
              type="button"
              key={key}
              aria-pressed={value.board === key}
              onClick={() => onChange({ ...value, board: key })}
            >
              <Icon />
              <b>{name}</b>
              <small>
                {size} kare · {countries} ülke · {cities} şehir
              </small>
              {value.board === key && <Check />}
            </button>
          ))}
        </div>
        <div className="atlasOptions">
          <label>
            Oyuncu sayısı
            <select
              value={value.count}
              onChange={(e) => onChange({ ...value, count: +e.target.value })}
            >
              {Array.from({ length: Math.min(8, max) - 1 }, (_, i) => (
                <option key={i}>{i + 2}</option>
              ))}
            </select>
          </label>
          <label>
            Başlangıç parası
            <select
              value={value.capital}
              onChange={(e) => onChange({ ...value, capital: +e.target.value })}
            >
              {[500, 1000, 1500, 2000, 2500, 3000].map((n) => (
                <option key={n} value={n}>
                  ${n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tempo
            <select
              value={value.pace}
              onChange={(e) =>
                onChange({ ...value, pace: e.target.value as Config["pace"] })
              }
            >
              <option value="quick">Hızlı · 25 sn</option>
              <option value="normal">Normal · 45 sn</option>
              <option value="relaxed">Rahat · 75 sn</option>
            </select>
          </label>
        </div>

        {max > 6 && switches.slice(0, 2).map(toggle)}
        <details>
          <summary>
            <SlidersHorizontal />
            Oyun kuralları
            <small>{rules.filter(([key]) => value[key]).length} açık</small>
            <ChevronDown />
          </summary>
          {rules.map(toggle)}
        </details>
      </div>
    );
  }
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
