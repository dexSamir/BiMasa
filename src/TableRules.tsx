import { useEffect, useRef } from "react";
import {
  HeartHandshake,
  LockKeyhole,
  MessageSquareWarning,
} from "lucide-react";
import { socket } from "./connection";
import "./tableRules.css";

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
      className="tableRules"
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
