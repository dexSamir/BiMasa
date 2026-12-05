import {useEffect,useRef,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {X} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {PublicTable,SessionView} from '@bimasa/shared';
import {dialogChange} from './Dialog';
import './live-table-notice.css';

const duration=8000;
const cooldown=60_000;
import {liveTablesEnabled} from './LiveTablePreference';
type Ledger={seen:string[];next:number};
function readLedger(key:string):Ledger {
 try {const value=JSON.parse(sessionStorage.getItem(key)??'null') as Ledger|null;if(value && Array.isArray(value.seen) && value.seen.every(id=>typeof id==='string') && Number.isFinite(value.next)) return value;}catch{/* Discard malformed browser storage. */}
 return {seen:[],next:0};
}
export function LiveTableNotice({session,connected,suppressed,join}:{session:SessionView;connected:boolean;suppressed:boolean;join:(roomId:string)=>Promise<boolean>}) {
 const {t}=useTranslation();const reduce=useReducedMotion();const player=session.profile.id;
 const ledgerKey=`bimasa.live-tables.seen.${player}`;
 const ledger=useRef(readLedger(ledgerKey));
 const [active,setActive]=useState<{id:string;expires:number}|null>(null);
 const [enabled,setEnabled]=useState(()=>liveTablesEnabled(player));
 const [typing,setTyping]=useState(()=>Boolean(document.activeElement?.matches('input,textarea,[contenteditable=true]')));
 const [dialogOpen,setDialogOpen]=useState(()=>Boolean(document.querySelector('dialog[open]')));
 const [pending,setPending]=useState(false);const [failure,setFailure]=useState(false);
 const tables=session.liveTables;
 const table=tables?.find(table=>table.id===active?.id);
 const legal=session.room?.board?.legal??[];
 const critical=legal.includes('chooseColor') || legal.includes('chooseSwap') || legal.includes('kelime.answer');
 const allowed=Boolean(connected && session.room?.practice && enabled && !suppressed && !dialogOpen && !typing && !critical);
 useEffect(()=>{const update=(event:FocusEvent)=>{const target=event.type==='focusout'?event.relatedTarget:event.target;setTyping(target instanceof Element && target.matches('input,textarea,[contenteditable=true]'));};document.addEventListener('focusin',update);document.addEventListener('focusout',update);return()=>{document.removeEventListener('focusin',update);document.removeEventListener('focusout',update);};},[]);
 useEffect(()=>{const update=()=>setDialogOpen(Boolean(document.querySelector('dialog[open]')));document.addEventListener(dialogChange,update);return()=>document.removeEventListener(dialogChange,update);},[]);
 useEffect(()=>{
  const update=(event:Event)=>setEnabled(event instanceof CustomEvent && event.detail?.player===player ? event.detail.enabled===true : liveTablesEnabled(player));window.addEventListener('bimasa:live-tables',update);window.addEventListener('storage',update);
  return()=>{window.removeEventListener('bimasa:live-tables',update);window.removeEventListener('storage',update);};
 },[player]);
 useEffect(()=>{
  if(active) {if(!tables?.some(table=>table.id===active.id))setActive(null);return;}
  if(!allowed || Date.now()<ledger.current.next) return;
  const candidate=tables?.find(table=>!ledger.current.seen.includes(table.id));
  if(!candidate)return;
  ledger.current={seen:[...ledger.current.seen,candidate.id],next:Date.now()+cooldown};
  try{sessionStorage.setItem(ledgerKey,JSON.stringify(ledger.current));}catch{/* In-memory deduplication remains active. */}
  setFailure(false);setActive({id:candidate.id,expires:Date.now()+duration});
 },[active,allowed,ledgerKey,tables]);
 useEffect(()=>{
  if(!active)return;const timeout=window.setTimeout(()=>setActive(null),Math.max(0,active.expires-Date.now()));
  const escape=(event:KeyboardEvent)=>{if(allowed && !event.defaultPrevented && event.key==='Escape'){setActive(null);event.stopPropagation();}};
  document.addEventListener('keydown',escape);
  return()=>{clearTimeout(timeout);document.removeEventListener('keydown',escape);};
 },[active,allowed]);
 useEffect(()=>{if(!failure)return;const timeout=window.setTimeout(()=>setFailure(false),4000);return()=>clearTimeout(timeout);},[failure]);
 const dismiss=()=>setActive(null);
 const selected:PublicTable|undefined=allowed?table:undefined;
 return <AnimatePresence>{selected && active && <motion.aside key={active.id} className="live-table-notice" aria-label={t('liveTableTitle')}
  initial={reduce?false:{opacity:0,y:-8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduce?0:-8}} transition={{duration:.18}}
  drag="x" dragMomentum={false} dragConstraints={{left:0,right:0}} dragElastic={.3} onDragEnd={(_,info)=>{if(Math.abs(info.offset.x)>60 || Math.abs(info.velocity.x)>500)dismiss();}}>
  <img src={`/art/${selected.game}.svg`} alt="" width="48" height="38" draggable={false}/>
  <div><strong role="status">{t('liveTableTitle')}</strong><span>{t('liveTableCount',{game:t(selected.game),count:selected.humans,capacity:selected.capacity})}</span><small>{t('liveTableInvite')}</small></div>
  <button type="button" className="button secondary" disabled={pending} onClick={()=>{setPending(true);void join(selected.id).then(ok=>{if(ok)dismiss();else{setFailure(true);dismiss();}}).finally(()=>setPending(false));}}>{t('liveTableJoin')}</button>
  <button type="button" className="icon-button" aria-label={t('liveTableDismiss')} onClick={dismiss}><X size={17}/></button>
  <motion.i className="live-table-expiry" aria-hidden="true" initial={{scaleX:Math.max(0,(active.expires-Date.now())/duration)}} animate={{scaleX:0}} transition={{duration:Math.max(0,(active.expires-Date.now())/1000),ease:'linear'}}/>
 </motion.aside>}{failure && session.room?.practice && <p className="live-table-feedback" role="status">{t('liveTableUnavailable')}</p>}</AnimatePresence>;
}
