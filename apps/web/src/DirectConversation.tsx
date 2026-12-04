import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Archive, Bell, BellOff, UserRoundMinus, Ellipsis } from "lucide-react";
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
  muted,
  busy,
  unread,
  command,
  onBack,
  draft,
  onDraft,
  openProfile,
}: {
  player: Profile;
  friend: Friend;
  incoming?: DirectView;
  connected: boolean;
  muted: boolean;
  busy: boolean;
  unread: number;
  command: RunCommand;
  onBack: () => void;
  draft?: string;
  onDraft?: (value: string) => void;
  openProfile: () => void;
}) {
  const { t } = useTranslation();
  const live = useRef(incoming);
  const [page, setPage] = useState<{
    messages: Message[];
    atRequest?: DirectView;
  } | null>(null);
  const [error, setError] = useState(false);
  const id = friend.id;
  const [menu, setMenu] = useState(false);
  const viewportPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = viewportPanel.current;
    if (!viewport || !element) return;
    const resize = () => element.style.setProperty("--dm-viewport", `${viewport.height}px`);
    resize();
    viewport.addEventListener("resize", resize);
    return () => viewport.removeEventListener("resize", resize);
  }, []);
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
    if (!connected || !messageId || error || !unread) return;
    const message = messageId;
    function readVisibleThread() {
      if (document.visibilityState === "visible" && document.hasFocus()) {
        void command({ type: "dm.read", player: id, message });
      }
    }
    readVisibleThread();
    window.addEventListener("focus", readVisibleThread);
    document.addEventListener("visibilitychange", readVisibleThread);
    return () => {
      window.removeEventListener("focus", readVisibleThread);
      document.removeEventListener("visibilitychange", readVisibleThread);
    };
  }, [command, connected, error, id, messageId, unread]);

  return (
    <div className="direct-conversation" ref={viewportPanel}>
      <header className="direct-header">
      <button type="button" className="icon-button" aria-label={t("back")} title={t("back")} onClick={onBack}><ArrowLeft size={21}/></button>
      <button type="button" className="friend-name profile-open" title={t('openPlayerProfile', {name:friend.nickname})} onClick={openProfile}>
        <Avatar animal={friend.avatar} appearance={friend.avatarStyle} />
        <span><strong>{friend.nickname}</strong><small>{t(friend.connected ? "online" : "notOnline")}</small></span>
      </button>
      <button type="button" className="icon-button" aria-label={t("messageActions")} title={t("messageActions")} aria-expanded={menu} aria-controls="dm-context-actions" onClick={() => setMenu(value => !value)}><Ellipsis size={21}/></button>
      </header>
      {menu && <div className="direct-context-actions" id="dm-context-actions">
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({ type:"dm.mute",player:id,muted:!muted }); }}>{muted ? <Bell size={16}/> : <BellOff size={16}/>} {t(muted ? "dmUnmute" : "dmMute")}</button>
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({type:"dm.hide",player:id}).then(ok => {if(ok) onBack()}); }}><Archive size={16}/>{t("hideConversation")}</button>
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({type:"friend.remove",player:id}).then(ok => {if(ok) onBack()}); }}><UserRoundMinus size={16}/>{t("friendRemove")}</button>
        <BlockButton name={friend.nickname} player={id} command={async value => { const ok = await command(value); if(ok) onBack(); return ok; }}/>
      </div>}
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
          openProfile={openProfile}
        />
      )}
      <p className="muted safety-explanation">{t("conversationSafety")}</p>
    </div>
  );
}
