import { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import {
  MoonStar,
  Sunrise,
  Vote,
  Eye,
  EyeOff,
  HeartPulse,
  Fingerprint,
  VenetianMask,
  House,
  Check,
  Spade,
} from "lucide-react";
import { Avatar } from "./art";
import { Countdown } from "./Player";
import type { Props } from "./Arena";
import { roleName } from "./mafia";
import "./mafia.css";

const roles = {
  mafia: {
    icon: VenetianMask,
    hint: "Geceleri bir hedef seç. Mafya şehirle eşit sayıya ulaşırsa kazanırsın.",
    action: "Hedefini seç",
  },
  doctor: {
    icon: HeartPulse,
    hint: "Her gece bir kişiyi koru. Kendini de seçebilirsin.",
    action: "Kimi koruyacaksın?",
  },
  detective: {
    icon: Fingerprint,
    hint: "Her gece bir kişinin mafya olup olmadığını yalnız sen öğrenirsin.",
    action: "Kimi araştıracaksın?",
  },
  citizen: {
    icon: House,
    hint: "Gündüz ipuçlarını tartış ve mafyayı bulmak için oy ver.",
    action: "Şehir uyuyor",
  },
};
const titles = {
  deal: "Rol dağıtımı",
  night: "Gece",
  day: "Gündüz",
  vote: "Oylama",
  end: "Oyun sonu",
};
export default function MafiaTable({ r, i, names, move, avatars = [] }: Props) {
  const b = r.board,
    game = b.mafia!,
    { phase, role, alive, known, targets, choice, day } = game;
  const [open, show] = useState(false);
  const [target, select] = useState<{ step: number; seat: number }>();
  const selected = target?.step === b.step ? target.seat : undefined;
  const reduce = useReducedMotion();
  const Icon = roles[role].icon;
  const PhaseIcon =
    phase === "vote" ? Vote : phase === "day" ? Sunrise : MoonStar;
  const waiting = choice !== null;
  const pick = (seat = -1) => move("pick", seat);
  const action =
    phase === "deal"
      ? "Rolümü aldım"
      : phase === "day"
        ? "Oylamaya hazırım"
        : phase === "vote"
          ? "Oy ver"
          : role === "citizen"
            ? "Uyu"
            : "Onayla";
  const description =
    phase === "end"
      ? "Tüm roller açıldı"
      : !alive[i]
        ? "Elendin · Masayı izliyorsun"
        : waiting
          ? "Diğer oyuncular bekleniyor"
          : phase === "deal"
            ? open
              ? "Rolünü aklında tut"
              : "Gizli kartını aç"
            : phase === "night"
              ? roles[role].action
              : phase === "day"
                ? r.mode === "bot"
                  ? "İpuçlarını değerlendir"
                  : "Şüphelerini masada paylaş"
                : "Kimin elenmesini istiyorsun?";
  const result = (k: number) =>
    names[k] + " (" + roleName[known[k]!] + ") elendi.";
  return (
    <div className="mafiaBoard" data-phase={phase}>
      <h2 aria-live="polite">
        <m.span
          key={phase}
          initial={reduce ? false : { rotate: -60, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
        >
          <PhaseIcon size={20} />
        </m.span>
        {day}. tur · {titles[phase]}
        {phase !== "end" && b.deadline > 0 && b.duration > 0 && (
          <Countdown key={b.deadline} end={b.deadline} duration={b.duration} />
        )}
      </h2>
      <div className="mafiaScene">
        <div className="mafiaFelt" />
        {phase !== "deal" && phase !== "end" && (
          <div key={phase} className="phaseFlash" aria-hidden="true">
            <PhaseIcon size={60} />
            {phase === "night" ? "Gece oldu" : phase === "day" ? "Gün doğdu" : "Oylama başladı"}
          </div>
        )}
        {phase === "deal" &&
          !reduce &&
          names.map((_, k) => {
            const angle = ((k - i) * Math.PI * 2) / names.length;
            return (
              <m.span
                className="dealtCard"
                aria-hidden="true"
                key={k}
                initial={{ left: "50%", top: "50%", opacity: 0, rotate: 0 }}
                animate={{
                  left: 50 - 37 * Math.sin(angle) + "%",
                  top: 50 + 38 * Math.cos(angle) + "%",
                  rotate: (angle * 180) / Math.PI,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 0.52, delay: 0.08 * k }}
              >
                <Spade size={16} />
              </m.span>
            );
          })}
        {names.map((name, k) => {
          const angle = ((k - i) * Math.PI * 2) / names.length;
          const can = targets.includes(k);
          return (
            <m.button
              type="button"
              key={k}
              data-seat={k}
              className="mafiaSeat"
              data-self={i === k}
              data-out={!alive[k]}
              data-selected={selected === k}
              style={{
                left: 50 - 37 * Math.sin(angle) + "%",
                top: 50 + 38 * Math.cos(angle) + "%",
              }}
              disabled={!can}
              onClick={() => select({ seat: k, step: b.step })}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : k * 0.045 }}
            >
              {phase === "vote" && alive[k] && (
                <strong className="voteCount" key={game.votes[k]} aria-live="polite">
                  {game.votes[k] ?? 0} oy
                </strong>
              )}
              <Avatar n={avatars[k]} size={40} />
              <span>{i === k ? "Sen" : name.replace(" · Bot", "")}</span>
              {(!alive[k] ||
                phase === "end" ||
                (open && k !== i && known[k])) && (
                <em>{roleName[known[k]!]}</em>
              )}
              {selected === k && <Check size={16} />}
            </m.button>
          );
        })}
        <m.button
          className="roleCard"
          type="button"
          data-role={open ? role : "hidden"}
          onClick={() => show(!open)}
          aria-label={open ? "Rolünü gizle" : "Rolünü göster"}
          initial={reduce ? false : { y: -45, opacity: 0, rotate: -10 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
        >
          <m.span
            key={String(open)}
            initial={reduce ? false : { rotateY: 90 }}
            animate={{ rotateY: 0 }}
            transition={{ duration: 0.2 }}
          >
            {open && <small>GİZLİ ROL</small>}
            {open ? <Icon /> : <Spade />}
            <b>{open ? roleName[role] : "Rolünü göster"}</b>
            {open ? <EyeOff size={16} /> : <Eye size={16} />}
          </m.span>
        </m.button>
      </div>
      {open && <p className="roleHint">{roles[role].hint}</p>}
      <section className="mafiaAction" aria-live="polite">
        <strong>{description}</strong>
        {game.dawn !== undefined && (
          <p>
            {game.dawn < 0
              ? "Bu gece kimse elenmedi."
              : "Gece " + result(game.dawn)}
          </p>
        )}
        {phase === "day" && alive[i] && (
          <p className="dayHint">Sohbette ipuçlarını paylaş, diğer oyuncuların fikirlerini dinle.</p>
        )}
        {phase !== "vote" && game.verdict !== undefined && (
          <p>
            {game.verdict < 0
              ? "Oylamada kimse elenmedi."
              : "Oylamada " + result(game.verdict)}{" "}
            {game.votes
              .map((n, k) => (n ? names[k] + " · " + n + " oy" : ""))
              .filter(Boolean)
              .join(" / ")}
          </p>
        )}
        {game.partnerTarget !== undefined && open && (
          <p>Ortağının hedefi · {names[game.partnerTarget]}</p>
        )}
        {!open &&
          role === "detective" &&
          phase === "day" &&
          game.checks.length > 0 && (
            <p>Araştırma sonucunu görmek için kartını aç.</p>
          )}
        {open &&
          game.checks.map(({ seat, mafia }, k) => (
            <p key={k}>
              {names[seat]} · {mafia ? "Mafya" : "Mafya değil"}
            </p>
          ))}
        {phase !== "end" && alive[i] && !waiting && (
          <div>
            {targets.length > 0 && (
              <button onClick={() => pick()}>Pas geç</button>
            )}
            <button
              className="primary"
              disabled={
                (phase === "deal" && !open) ||
                (targets.length > 0 && selected === undefined)
              }
              onClick={() => {
                if (phase === "deal") show(false);
                pick(selected);
              }}
            >
              {selected !== undefined ? names[selected] + " · " : ""}
              {action}
            </button>
          </div>
        )}
        {waiting && choice >= 0 && <p>Seçimin · {names[choice]}</p>}
      </section>
    </div>
  );
}
