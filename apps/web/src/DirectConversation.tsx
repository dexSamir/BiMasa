import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Archive, UserRoundMinus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DirectView, Friend, Message, Profile } from "@bimasa/shared";
import { Avatar } from "./Avatar";
import { BlockButton, Conversation, type RunCommand } from "./Conversation";
import "./table.css";

export default function DirectConversation({
  player,
  friend,
  incoming,
  connected,
  command,
  onBack,
  draft,
  onDraft,
}: {
  player: Profile;
  friend: Friend;
  incoming?: DirectView;
  connected: boolean;
  command: RunCommand;
  onBack: () => void;
  draft?: string;
  onDraft?: (value: string) => void;
}) {
  const { t } = useTranslation();
  const live = useRef(incoming);
  const [page, setPage] = useState<{
    messages: Message[];
    atRequest?: DirectView;
  } | null>(null);
  const [error, setError] = useState(false);
  const id = friend.id;
  const messages =
    incoming && incoming !== page?.atRequest
      ? incoming.messages
      : (page?.messages ?? []);
  const messageId = messages.at(-1)?.id;

  useEffect(() => {
    live.current = incoming;
  }, [incoming]);

  useEffect(() => {
    if (!connected) return;
    const atRequest = live.current;
    setError(false);
    const aborter = new AbortController();
    void fetch("/api/dm/" + encodeURIComponent(id), { signal: aborter.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("error");
        const result = (await response.json()) as { messages: Message[] };
        setPage({ messages: result.messages, atRequest });
      })
      .catch(() => {
        if (!aborter.signal.aborted) setError(true);
      });
    return () => aborter.abort();
  }, [connected, id]);

  useEffect(() => {
    if (connected) void command({ type: "dm.read", player: id });
    // A read receipt is needed when this recipient or latest message changes.
  }, [command, connected, id, messageId]);

  return (
    <div className="form-stack">
      <div className="friend-name">
        <Avatar animal={friend.avatar} />
        <strong>{friend.nickname}</strong>
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {t("error")}
        </p>
      ) : (
        <Conversation
          recent={messages}
          connected={connected}
          player={player}
          direct={id}
          command={command}
          draft={draft}
          onDraft={onDraft}
        />
      )}
      <p className="muted safety-explanation">{t("conversationSafety")}</p>
      <div className="actions">
        <button className="quiet-button" onClick={onBack}>
          <ArrowLeft size={16} />
          {t("back")}
        </button>
        <button
          className="quiet-button"
          onClick={() => {
            void command({ type: "dm.hide", player: id }).then((ok) => {
              if (ok) onBack();
            });
          }}
        >
          <Archive size={16} />
          {t("hideConversation")}
        </button>
        <button
          className="quiet-button"
          onClick={() => {
            void command({ type: "friend.remove", player: id }).then((ok) => {
              if (ok) onBack();
            });
          }}
        >
          <UserRoundMinus size={16} />
          {t("friendRemove")}
        </button>
        <BlockButton
          player={id}
          command={async (value) => {
            const ok = await command(value);
            if (ok) onBack();
            return ok;
          }}
        />
      </div>
    </div>
  );
}
