import { useEffect, useState } from "react";
import { Share2, Copy } from "lucide-react";
export function ShareInvite({
  id,
  token,
  game,
}: {
  id: string;
  token: string;
  game: string;
}) {
  const url = location.origin + "/#join=" + id + "." + token;
  const text = "BiMasa’da " + game + " oynayalım!";
  const [note, set] = useState("");
  return (
    <details className="invitePanel">
      <summary>
        <Share2 size={18} /> Paylaş
      </summary>
      <p>Bağlantıya sahip herkes boş koltuğa katılabilir.</p>
      <input
        readOnly
        aria-label="Davet bağlantısı"
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            set("Bağlantı kopyalandı.");
          } catch {
            set("Bağlantıyı seçip kopyala.");
          }
        }}
      >
        <Copy size={16} /> Bağlantıyı kopyala
      </button>
      <a
        target="_blank"
        rel="noopener noreferrer"
        href={"https://wa.me/?text=" + encodeURIComponent(text + " " + url)}
      >
        WhatsApp
      </a>
      {typeof navigator.share === "function" ? (
        <button
          onClick={async () => {
            try {
              await navigator.share({ title: "BiMasa", text, url });
            } catch (e) {
              if (!(e instanceof DOMException && e.name === "AbortError"))
                set("Paylaşmak için bağlantıyı kopyala.");
            }
          }}
        >
          Instagram ve diğer uygulamalar
        </button>
      ) : (
        <small>Instagram mesajına kopyaladığın bağlantıyı yapıştır.</small>
      )}
      <small role="status">{note}</small>
    </details>
  );
}
export function JoinInvite({
  busy,
  join,
}: {
  busy: boolean;
  join: (id: string, token: string) => void;
}) {
  const [hash, read] = useState(location.hash);
  useEffect(() => {
    const update = () => read(location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const match = /^#join=([a-f0-9-]{36})\.([a-f0-9-]{36})$/.exec(hash);
  if (!match) return null;
  function close() {
    history.replaceState(null, "", location.pathname + location.search);
    read("");
  }
  return (
    <section className="panel invitePrompt" aria-label="Masa daveti">
      <strong>
        {busy
          ? "Davete katılmak için önce masadan ayrıl."
          : "Bir oyun masasına davet edildin."}
      </strong>
      {!busy && (
        <button
          className="primary"
          onClick={() => {
            join(match[1], match[2]);
            close();
          }}
        >
          Davete katıl
        </button>
      )}
      <button onClick={close}>Vazgeç</button>
    </section>
  );
}

export const roomCode = (id: string) => id.split("-")[0].toUpperCase();
export function JoinAtlas({
  rooms,
  join,
}: {
  rooms: { id: string; game: number }[];
  join: (id: string) => void;
}) {
  const [code, setCode] = useState("");
  const [failed, setFailed] = useState(false);
  return (
    <form
      className="atlasJoin"
      onSubmit={(e) => {
        e.preventDefault();
        const matches = new Set(
          rooms
            .filter(
              (r) =>
                r.game === 4 && roomCode(r.id) === code.trim().toUpperCase(),
            )
            .map((r) => r.id),
        );
        if (matches.size === 1) join([...matches][0]);
        else setFailed(true);
      }}
    >
      <label>
        Oda kodu
        <input
          required
          maxLength={8}
          value={code}
          autoComplete="off"
          onChange={(e) => {
            setCode(e.target.value);
            setFailed(false);
          }}
        />
      </label>
      <button type="submit">Kodla katıl</button>
      {failed && (
        <small role="alert">
          Masa bulunamadı veya dolu. Özel masalar için davet bağlantısını
          kullan.
        </small>
      )}
    </form>
  );
}
export function RoomCode({ id }: { id: string }) {
  const code = roomCode(id);
  const [status, set] = useState("");
  return (
    <section className="panel atlasCode">
      <strong>Oda kodu</strong>
      <button
        title="Oda kodunu kopyala"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            set("Kod kopyalandı");
          } catch {
            set("Kodu seçip kopyala");
          }
        }}
      >
        {code} <Copy size={16} />
      </button>
      <small role="status">{status}</small>
    </section>
  );
}
