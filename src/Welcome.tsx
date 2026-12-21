import { useEffect, useRef, useState } from "react";
import {
  HeartHandshake,
  LockKeyhole,
  MessageSquareWarning,
  ShieldCheck,
} from "lucide-react";
import { socket } from "./connection";
import "./welcome.css";

export function Welcome({ offline }: { offline: boolean }) {
  const [declined, decline] = useState(false);
  return (
    <main className="welcome">
      <section className="welcomeCard" aria-labelledby="welcome-title">
        <div className="welcomeBrand">
          <ShieldCheck aria-hidden /> BiMasa
        </div>
        <h1 id="welcome-title">
          {declined
            ? "Bu alan 18 yaş ve üzeri için"
            : "18 yaşını doldurdun mu?"}
        </h1>
        {declined ? (
          <p role="status">
            Masalara ve sohbete erişim kapalı. Bu sekmeyi kapatabilirsin.
          </p>
        ) : (
          <>
            <p>
              Masalar ve sohbet yalnızca 18 yaş ve üzeri kişiler içindir.
              Beyanın bu misafir profiline kaydedilir. Doğum tarihini
              istemiyoruz.
            </p>
            {offline && <p role="status">Bağlantı bekleniyor…</p>}
            <button
              disabled={offline}
              onClick={() =>
                socket.connected && socket.emit("declareAdult", true)
              }
            >
              18 yaşını doldurdum
            </button>
            <button onClick={() => decline(true)}>18 yaşından küçüğüm</button>
          </>
        )}
      </section>
    </main>
  );
}

export function TableRules({ id }: { id: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  function leave() {
    if (socket.connected) socket.emit("living", "back", id);
  }
  return (
    <dialog
      className="welcomeCard tableRules"
      aria-labelledby="rules-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <h2 id="rules-title">Açık masa kuralları</h2>
      <ul>
        <li>
          <HeartHandshake aria-hidden />
          Saygılı konuş, kimseyi rahatsız etme.
        </li>
        <li>
          <LockKeyhole aria-hidden />
          Özel bilgilerini paylaşma. Son 5 mesaj dışarıdan görülebilir.
        </li>
        <li>
          <MessageSquareWarning aria-hidden />
          Uygunsuz içeriği bildir, gerekirse engelle.
        </li>
      </ul>
      <button
        className="primary"
        onClick={() =>
          socket.connected && socket.emit("living", "readRules", id)
        }
      >
        Kuralları okudum
      </button>
      <button onClick={leave}>Masadan çık</button>
    </dialog>
  );
}
