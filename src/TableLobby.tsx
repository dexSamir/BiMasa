import { useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clapperboard,
  Compass,
  Cpu,
  Gamepad2,
  MessageCircle,
  Moon,
  Music,
  Plus,
  Users,
  VenetianMask,
  X,
} from "lucide-react";
import { Avatar } from "./art";
import { socket } from "./connection";
import {
  capacities,
  themeKeys,
  themes,
  type Preview,
  type PublicSummary,
} from "./tableThemes";
import "./tableLobby.css";

const marks = {
  sohbet: MessageCircle,
  "film-dizi": Clapperboard,
  muzik: Music,
  oyun: Gamepad2,
  kitap: BookOpen,
  teknoloji: Cpu,
  seyahat: Compass,
  "gece-sohbeti": Moon,
  "yeni-tanisanlar": Users,
  "mafya-gecesi": VenetianMask,
};
function themeOptions() {
  return themeKeys.map((key) => (
    <option key={key} value={key}>
      {themes[key]}
    </option>
  ));
}

function TableRow({
  table,
  browsing,
}: {
  table: PublicSummary;
  browsing: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview | null>();
  const Icon = marks[table.theme];
  const full = table.members >= table.capacity;
  async function look() {
    setPreview(undefined);
    dialog.current?.showModal();
    try {
      const result = await socket
        .timeout(4000)
        .emitWithAck("living", "peek", table.id);
      setPreview(result);
    } catch {
      setPreview(null);
    }
  }
  function enter() {
    dialog.current?.close();
    if (socket.connected) socket.emit("living", "enter", table.id);
  }
  return (
    <article
      className="tableRow"
      data-theme-key={table.theme}
      aria-label={table.name}
    >
      <div className="tableDetails">
        <span className="tableMark">
          <Icon size={21} />
        </span>
        <div>
          <small>
            {themes[table.theme]} · {table.members}/{table.capacity} koltuk
          </small>
          <h3>{table.name}</h3>
          <span className="tableActivity" data-present={table.present > 0}>
            {table.present
              ? table.present + " kişi burada"
              : table.members
                ? "Bağlantı bekleniyor"
                : "Masa boş"}{" "}
            · {table.activity}
          </span>
        </div>
      </div>
      <div className="tableChoices">
        {table.saved && !browsing && (
          <button
            aria-label="Masalarımdan kaldır"
            onClick={() => socket.emit("living", "saveTable", table.id, false)}
          >
            <Bookmark size={17} fill="currentColor" />
          </button>
        )}
        <button onClick={look}>Bak</button>
        {!browsing && (
          <button
            className="primary"
            disabled={!table.joinable}
            onClick={enter}
          >
            {full ? "Dolu" : "Otur"}
            {!full && <ArrowRight size={16} />}
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        className="tableDialog"
        aria-label={table.name + " önizleme"}
      >
        <div className="title">
          <h2>{table.name}</h2>
          <button
            aria-label="Önizlemeyi kapat"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {preview === undefined ? (
          <p role="status">Masa açılıyor…</p>
        ) : !preview ? (
          <p role="alert">Önizleme açılamadı. Biraz sonra tekrar dene.</p>
        ) : (
          <>
            <div className="previewMembers">
              {preview.members.map(({ name, avatar }, i) => (
                <span key={i}>
                  <Avatar n={avatar} size={30} />
                  {name}
                </span>
              ))}
            </div>
            {!preview.members.length && <p>Şu an masada kimse yok.</p>}
            <h3>Son mesajlar</h3>
            {!preview.messages.length && <p>Gösterilecek mesaj yok.</p>}
            {preview.messages.map((message, i) => (
              <p className="previewMessage" key={i}>
                <b>{message.name}</b> {message.text}
              </p>
            ))}
            {!browsing && (
              <button
                className="primary"
                disabled={!table.joinable}
                onClick={enter}
              >
                {full ? "Masa dolu" : "Otur"}
              </button>
            )}
          </>
        )}
      </dialog>
    </article>
  );
}

export function TableDirectory({
  tables,
  current,
}: {
  tables: PublicSummary[];
  current?: string;
}) {
  const [theme, filter] = useState("");
  const [free, toggle] = useState(false);
  const results = tables.filter(
    (t) =>
      t.id !== current &&
      (!theme || t.theme === theme) &&
      (!free || t.members < t.capacity),
  );
  return (
    <>
      <div className="tableFilters">
        <select
          value={theme}
          aria-label="Masa teması"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Tüm temalar</option>
          {themeOptions()}
        </select>
        <label>
          <input
            type="checkbox"
            checked={free}
            onChange={(e) => toggle(e.target.checked)}
          />
          Boş yer var
        </label>
      </div>
      <div className="tableGrid">
        {results.map((t) => (
          <TableRow key={t.id} table={t} browsing={!!current} />
        ))}
      </div>
      {!results.length && <p role="status">Bu filtrelere uygun masa yok.</p>}
    </>
  );
}

export function BrowseTables({
  tables,
  current,
}: {
  tables: PublicSummary[];
  current: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => ref.current?.showModal()}>Masalara bak</button>
      <dialog
        className="tableDialog browseTables"
        ref={ref}
        aria-label="Diğer masalar"
      >
        <div className="title">
          <h2>Diğer masalar</h2>
          <button
            aria-label="Masaya geri dön"
            onClick={() => ref.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <TableDirectory tables={tables} current={current} />
      </dialog>
    </>
  );
}

export function TableLobby({
  tables,
  mine,
  initial,
}: {
  tables: PublicSummary[];
  mine: ReactNode;
  initial: string;
}) {
  const [form, setForm] = useState(initial === "private" ? "private" : "");
  const [mineOnly, showMine] = useState(initial === "saved");
  const saved = tables.filter((t) => t.saved);
  return (
    <div className="tableLobby">
      <div className="title">
        <div className="tableSwitch">
          <button aria-pressed={!mineOnly} onClick={() => showMine(false)}>
            Herkese açık
          </button>
          <button aria-pressed={mineOnly} onClick={() => showMine(true)}>
            Masalarım
          </button>
        </div>
        <button
          className="primary"
          aria-expanded={!!form}
          onClick={() => setForm(form ? "" : "public")}
        >
          {form ? <X size={18} /> : <Plus size={18} />}{" "}
          {form ? "Vazgeç" : "Masa aç"}
        </button>
      </div>
      {form && (
        <section className="panel tableCreate">
          <div className="flex">
            <button
              aria-pressed={form === "public"}
              onClick={() => setForm("public")}
            >
              Herkese açık
            </button>
            <button
              aria-pressed={form === "private"}
              onClick={() => setForm("private")}
            >
              Özel
            </button>
          </div>
          <form
            key={form}
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const settings = {
                theme: fields.get("theme"),
                capacity: Number(fields.get("capacity")),
              };
              if (form === "private") {
                const date = fields.get("date");
                socket.emit(
                  "living",
                  "create",
                  fields.get("title"),
                  date ? Date.parse(String(date)) : null,
                  settings,
                );
              } else {
                socket.emit("living", "createPublic", {
                  ...settings,
                  title: fields.get("title"),
                });
              }
            }}
          >
            <label>
              Tema<select name="theme">{themeOptions()}</select>
            </label>
            <label>
              Masa adı · isteğe bağlı
              <input
                name="title"
                placeholder={
                  form === "private" ? "Cuma sohbeti" : "Örn. Film kulübü"
                }
                maxLength={40}
              />
            </label>
            <label>
              Koltuk sayısı
              <select name="capacity" defaultValue={6}>
                {capacities.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            {form === "private" ? (
              <label className="meetingDate">
                Buluşma zamanı · isteğe bağlı
                <input type="datetime-local" name="date" />
              </label>
            ) : (
              <small>
                Masaya herkes katılabilir. Son 5 mesaj önizlemede görünür.
              </small>
            )}
            <button className="primary">
              {form === "private" ? "Özel masa kur" : "Masayı oluştur"}
            </button>
          </form>
        </section>
      )}
      {mineOnly ? mine : <TableDirectory tables={tables} />}
      {mineOnly && saved.length > 0 && (
        <div className="tableGrid">
          {saved.map((t) => (
            <TableRow key={t.id} table={t} browsing={false} />
          ))}
        </div>
      )}
    </div>
  );
}
