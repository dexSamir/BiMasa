import {
  ArrowRight,
  BookOpen,
  CirclePlay,
  Dices,
  Gamepad2,
  Hash,
  Play,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GameId, Profile } from "@bimasa/shared";
import { DailyTable } from "./DailyTable";

export type PlayMethod = "quick" | "private" | "practice";

export function Landing({
  play,
  choose,
  join,
  rules,
  count,
  profile,
}: {
  play: (game: GameId) => void;
  choose: (method: PlayMethod) => void;
  join: () => void;
  rules: () => void;
  count: number | null;
  profile: Profile | null;
}) {
  const { t } = useTranslation();
  return (
    <main id="main" className="site-main">
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <h1 id="hero-heading">
            {t("heroFirst")}
            <br />
            <em>{t("heroSecond")}</em>
          </h1>
          <p>{t("heroText")}</p>
          <div className="actions hero-actions">
            <button className="button primary" onClick={() => choose("quick")}>
              <Play size={17} fill="currentColor" /> {t("quick")}
            </button>
            <button className="button secondary" onClick={join}>
              <Hash size={18} /> {t("join")}
            </button>
          </div>
        </div>
        <img
          className="hero-art"
          src="/art/hero-table.svg"
          width="760"
          height="520"
          alt=""
          fetchPriority="high"
        />
      </section>

      {count !== null && (
        <span className="presence mobile-presence" role="status">
          <i />
          {t("presence", { count })}
        </span>
      )}
      <DailyTable key={profile?.id ?? 'guest'} profile={profile} play={play} playAny={() => choose('quick')} playWithFriends={() => choose('private')}/>
      <section
        className="games-section"
        id="oyunlar"
        aria-labelledby="games-heading"
      >
        <div className="section-heading">
          <div className="section-title">
            <span className="section-icon">
              <Gamepad2 size={21} />
            </span>
            <h2 id="games-heading">{t("chooseTable")}</h2>
          </div>
          <button className="quiet-button" onClick={rules}>
            <BookOpen size={16} />
            {t("how")}
          </button>
        </div>
        <div className="game-grid">
          {(["renk", "okey"] satisfies GameId[]).map((game) => (
            <article className={`game-card ${game}`} key={game}>
              <div className="game-media">
                <img src={`/art/${game}.svg`} alt="" width="500" height="225" />
                <span className="game-category">{t(`${game}Cat`)}</span>
              </div>
              <div className="game-info">
                <div className="game-summary">
                  <h3>{t(game)}</h3>
                  <span className="game-seats">
                    <UsersRound size={15} />
                    {t(`${game}Players`)}
                  </span>
                </div>
                <p>{t(`${game}Desc`)}</p>
                <button
                  className="game-open"
                  onClick={() => play(game)}
                  aria-label={`${t(game)} · ${t("goTable")}`}
                >
                  {t("goTable")} <ArrowRight size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="alternative-grid">
          <button className="alternative" onClick={() => choose("private")}>
            <span className="section-icon">
              <Hash size={22} />
            </span>
            <span>
              <strong>{t("privateRoom")}</strong>
              <small>{t("privateText")}</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button className="alternative" onClick={() => choose("practice")}>
            <span className="section-icon">
              <Dices size={22} />
            </span>
            <span>
              <strong>{t("practice")}</strong>
              <small>{t("practiceText")}</small>
            </span>
            <CirclePlay size={18} />
          </button>
        </div>
      </section>
    </main>
  );
}
