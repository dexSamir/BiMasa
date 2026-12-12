import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Archive, Bell, BellOff, UserRoundMinus, Ellipsis, Gamepad2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DirectView, Friend, Message, Profile } from "@bimasa/shared";
import { Avatar } from "./Avatar";
import { BlockButton, ReportDialog, Conversation, type RunCommand } from "./Conversation";
import "./table.css";
import {motion,useReducedMotion} from "motion/react";
import {Dialog} from "./Dialog";
const ProfileOverview=lazy(()=>import("./PlayerProfile").then(module=>({default:module.ProfileOverview})));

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
  onFullProfile,
  draft,
  onDraft,
  receiptsEnabled,
  receiptUpdate,
  inviteCard,
  canInvite,
}: {
  inviteCard?: ReactNode;
  canInvite?: boolean;
  receiptUpdate?: DirectView['receipts'];
  receiptsEnabled?: boolean;
  player: Profile;
  friend: Friend;
  incoming?: DirectView;
  connected: boolean;
  muted: boolean;
  busy: boolean;
  unread: number;
  command: RunCommand;
  onBack: () => void;
  onFullProfile?: () => void;
  draft?: string;
  onDraft?: (value: string) => void;
}) {
  const { t } = useTranslation();
  const reduce=useReducedMotion();
  const live = useRef(incoming);
  const run=useRef(command);
  useEffect(()=>{run.current=command},[command]);
  const [page, setPage] = useState<{
    messages: Message[];
    receipts?: DirectView['receipts'];
    atRequest?: DirectView;
  } | null>(null);
  const [error, setError] = useState(false);
  const id = friend.id;
  const [menu, setMenu] = useState(false);
  const [profileOpen,setProfileOpen]=useState(false);
  const [report,setReport]=useState(false);
  const openProfile=()=>setProfileOpen(true);
  const viewportPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = viewportPanel.current?.closest('dialog');
    if (!viewport || !element) return;
    const resize = () => element.style.setProperty("--dm-viewport", `${viewport.height}px`);
    resize();
    viewport.addEventListener("resize", resize);
    return () => { viewport.removeEventListener("resize", resize); element.style.removeProperty('--dm-viewport'); };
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
        const result = (await response.json()) as DirectView;
        setPage({ messages: result.messages, receipts:result.receipts, atRequest });
        const last=result.messages.at(-1);
        if(last) void run.current({type:'dm.delivered',player:id,message:last.id});
      })
      .catch(() => {
        if (!aborter.signal.aborted) setError(true);
      });
    return () => aborter.abort();
  }, [connected, id]);

  const receipts=receiptUpdate ?? (incoming && incoming !== page?.atRequest ? incoming.receipts : page?.receipts);
  const readState=useRef({connected,messageId,error,unread});
  useEffect(()=>{readState.current={connected,messageId,error,unread}},[connected,messageId,error,unread]);
  const readTimer=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(()=>()=>{if(readTimer.current)clearTimeout(readTimer.current)},[]);
  const readVisibleThread=useCallback(()=>{
    if(readTimer.current) return;
    readTimer.current=setTimeout(()=>{
      readTimer.current=undefined;
      const current=readState.current;
      const log=viewportPanel.current?.querySelector('.chat-log');
      const workspace=viewportPanel.current?.closest('dialog');
      if(workspace && [...document.querySelectorAll('dialog[open]')].at(-1)!==workspace) return;
      if(current.connected && current.messageId && !current.error && current.unread &&
        document.visibilityState==='visible' && document.hasFocus() && log &&
        log.scrollHeight-log.scrollTop-log.clientHeight<48)
        void run.current({type:'dm.read',player:id,message:current.messageId});
    },250);
  },[id]);
  useEffect(()=>{readVisibleThread()},[connected,error,messageId,unread,readVisibleThread]);

  return (
    <motion.div initial={reduce?false:{opacity:0,x:12}} animate={{opacity:1,x:0}} transition={{duration:.2}} className="direct-conversation" ref={viewportPanel}>
      <header className="direct-header">
      <button type="button" className="icon-button" aria-label={t("back")} title={t("back")} onClick={onBack}><ArrowLeft size={21}/></button>
      <button type="button" className="friend-name profile-open" title={t('openPlayerProfile', {name:friend.nickname})} onClick={openProfile}>
        <Avatar animal={friend.avatar} appearance={friend.avatarStyle} />
        <span><strong>{friend.nickname}</strong><small data-online={friend.connected}>{t(friend.connected ? "online" : "notOnline")}</small></span>
      </button>
      {canInvite && <button type="button" className="icon-button" aria-label={t('friendInvite')} title={t('friendInvite')} disabled={busy || !connected}
        onClick={()=>void command({type:'friend.invite',player:id})}><Gamepad2 size={20}/></button>}
      <button type="button" className="icon-button" aria-label={t("messageActions")} title={t("messageActions")} aria-expanded={menu} aria-controls="dm-context-actions" onClick={() => setMenu(value => !value)}><Ellipsis size={21}/></button>
      </header>
      {menu && <div className="direct-context-actions" id="dm-context-actions">
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({ type:"dm.mute",player:id,muted:!muted }); }}>{muted ? <Bell size={16}/> : <BellOff size={16}/>} {t(muted ? "dmUnmute" : "dmMute")}</button>
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({type:"dm.hide",player:id}).then(ok => {if(ok) onBack()}); }}><Archive size={16}/>{t("hideConversation")}</button>
        <button className="quiet-button" disabled={busy || !connected} onClick={() => { void command({type:"friend.remove",player:id}).then(ok => {if(ok) onBack()}); }}><UserRoundMinus size={16}/>{t("friendRemove")}</button>
<button className="quiet-button" onClick={()=>setReport(true)}>{t("report")}</button>
        <BlockButton name={friend.nickname} player={id} command={async value => { const ok = await command(value); if(ok) onBack(); return ok; }}/>
      </div>}
      {inviteCard}
      {error ? (
        <p className="form-error" role="alert">
          {t("error")}
        </p>
      ) : (
        <Conversation
          recent={messages}
          receipts={receipts && receiptsEnabled !== false ? receipts : receipts && {...receipts,read:0}}
          onReadVisible={readVisibleThread}
          connected={connected}
          player={player}
          direct={id}
          command={command}
          draft={draft}
          onDraft={onDraft}
          openProfile={openProfile}
        />
      )}
      {report&&<ReportDialog onClose={()=>setReport(false)} onReport={reason=>command({type:"social.report",player:id,reason})}/>}
      {profileOpen&&<Dialog title={friend.nickname} className="friend-profile-drawer" animated onClose={()=>setProfileOpen(false)}><motion.div initial={reduce?false:{opacity:0,x:12}} animate={{opacity:1,x:0}} transition={{duration:.2}}><Suspense fallback={<p role="status">{t('loading')}</p>}><ProfileOverview player={friend} viewer={player.id} online={friend.connected} command={command} actions={() => onFullProfile && <button type="button" className="button secondary" onClick={onFullProfile}>{t('viewFullProfile')}</button>}/></Suspense></motion.div></Dialog>}
      <p className="muted safety-explanation">{t("conversationSafety")}</p>
    </motion.div>
  );
}
