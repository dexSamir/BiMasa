import { useState } from "react";
import { Check, ChevronDown, MessageCircle, UserRound } from "lucide-react";
import { m } from "framer-motion";
import { Avatar } from "./art";
import { bios, names, type Person } from "./model";
import "./profile.css";

export function ProfileEditor({
  me,
  save,
  cancel,
}: {
  me: Person;
  save: (name: number, avatar: number, bio: number) => void;
  cancel: () => void;
}) {
  const [first, suffix] = me.name.split(" ");
  const [name, rename] = useState(names.indexOf(first));
  const [avatar, choose] = useState(me.avatar);
  const [bio, describe] = useState(me.bio);
  const nickname = names[name] + " " + suffix;
  return (
    <form
      className="panel profileEditor"
      onSubmit={(e) => {
        e.preventDefault();
        save(name, avatar, bio);
      }}
    >
      <section
        style={
          {
            "--tint": ["#874928", "#16735e", "#9b6814", "#5943aa", "#215693"][
              avatar
            ],
          } as React.CSSProperties
        }
      >
        <m.div key={avatar} initial={{ scale: 0.94 }} animate={{ scale: 1 }}>
          <Avatar n={avatar} size={102} />
        </m.div>
        <div>
          <h2>{nickname}</h2>
          {bios[bio]}
          <small>Çevrimiçi</small>
        </div>
      </section>
      <fieldset>
        <legend>Avatar seç</legend>
        <div className="avatarChoices">
          {[0, 1, 2, 3, 4].map((n) => (
            <label key={n}>
              <input
                type="radio"
                name="avatar"
                value={n}
                checked={avatar === n}
                onChange={() => choose(n)}
                aria-label={"Avatar " + (n + 1)}
              />
              <Avatar n={n} size={110} />
              {avatar === n && <Check size={30} />}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="profileFields">
        <label>
          Takma ad
          <span>
            <UserRound />
            <select
              aria-label="Takma ad"
              name="name"
              value={name}
              onChange={(e) => rename(+e.target.value)}
            >
              {names.map((n, i) => (
                <option key={n} value={i}>
                  {n} {suffix}
                </option>
              ))}
            </select>
            <small>{nickname.length}/24</small>
          </span>
        </label>
        <div>
          Hakkımda
          <details
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.currentTarget.open = false;
                e.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary>
              <MessageCircle />
              {bios[bio]}
              <ChevronDown />
            </summary>
            <div>
              {bios.map((t, i) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={i === bio}
                  onClick={(e) => {
                    describe(i);
                    const menu = e.currentTarget.closest("details")!;
                    menu.open = false;
                    menu.querySelector("summary")?.focus();
                  }}
                >
                  {t}
                  {bio === i && <Check />}
                </button>
              ))}
            </div>
          </details>
        </div>
      </div>
      <div className="profileActions">
        <button type="button" onClick={cancel}>
          Vazgeç
        </button>
        <button className="primary">Kaydet</button>
      </div>
    </form>
  );
}
