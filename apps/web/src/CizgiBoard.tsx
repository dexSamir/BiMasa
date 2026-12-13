import {PrivateDrawing,loadCizgiDrawing,pruneCizgiDrawings,clearCizgiDrawings} from './cizgi-drawings'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {motion,useReducedMotion} from 'motion/react'
import {useTranslation} from 'react-i18next'
import {ArrowLeft,ArrowRight,Play,Pause,RotateCcw,Flag,Download,Check,CheckCheck,GalleryVerticalEnd,PanelsTopLeft,PenLine} from 'lucide-react'
import type {CizgiScoreView,CizgiView,CizgiChain,CizgiChainView,CizgiEntryView,Drawing,GameAction,RoomView} from '@bimasa/shared'
import type {RunCommand} from './Conversation'
import {Avatar} from './Avatar'
import {useTeachingHints} from './teaching-preference'
import {DrawingCanvas} from './DrawingCanvas'
import {drawingSchema,renderDrawing} from '../../../packages/game-cizgi/src/drawing'
import './cizgi.css'

type Props={board:CizgiView;room:RoomView;player:string;action:(value:GameAction)=>Promise<boolean>;command:RunCommand;busy:boolean;timer?:ReactNode;clockOffset?:number}
function draftKey(room:RoomView,board:CizgiView,player:string){return `bimasa.cizgi.${room.rackKey??room.id}.${player}.${board.step}`}
function readDraft(key:string):{text:string;drawing:Drawing;revision:number}{try{const value=JSON.parse(sessionStorage.getItem(key)??'{}');return {revision:Number.isSafeInteger(value.revision)?Math.max(1,value.revision):1,text:typeof value.text==='string'?value.text.slice(0,160):'',drawing:drawingSchema.safeParse(value.drawing).success?value.drawing:{strokes:[]}}}catch{return {text:'',drawing:{strokes:[]},revision:0}}}
export default function CizgiBoard(props:Props){
 const {board,room,player}=props
 useEffect(()=>()=>clearCizgiDrawings(),[room.id,room.rackKey,player])
 useEffect(()=>{if(board.phase!=='reveal')return;try{const prefix=`bimasa.cizgi.${room.rackKey??room.id}.`;for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith(prefix))sessionStorage.removeItem(key)}}catch{/* Browser storage may be unavailable. */}},[board.phase,room.rackKey,room.id])
 if(board.scoreGame)return <CizgiScoreBoard {...props} score={board.scoreGame}/>
 return <>{board.autoSubmitted&&<p className="cizgi-autosave-notice" role="status">{board.autoSubmitted.kind==='drawing'?<CheckCheck size={16}/>:<Check size={16}/>}<AutoSubmissionNotice kind={board.autoSubmitted.kind}/></p>}{board.phase==='reveal'?<CizgiStories {...props}/>:<CizgiPhase key={`${room.rackKey}:${board.step}:${player}`} {...props}/>}</>
}
function AutoSubmissionNotice({kind}:{kind:'text'|'drawing'}){const {t}=useTranslation();return <>{t(kind==='drawing'?'cizgiAutoDrawing':'cizgiAutoText')}</>}
function useCizgiDraft({board,room,player,command,clockOffset=0}:Props,draw:boolean,submitted:boolean){
 const key=draftKey(room,board,player)
 const [draft,setDraft]=useState(()=>{
  const local=readDraft(key),saved=board.draft;
  return saved&&saved.revision>=local.revision?{revision:saved.revision,text:saved.action.type==='cizgi.text'?saved.action.text:'',drawing:saved.action.type==='cizgi.drawing'?saved.action.drawing:{strokes:[]}}:local
 })
 const [saveState,setSaveState]=useState<'saved'|'saving'|'retry'>('saved')
 const latest=useRef(draft),synced=useRef(JSON.stringify(board.draft?.action??null)),inFlight=useRef(false),lastSent=useRef(0)
 useEffect(()=>{latest.current=draft},[draft])
 useEffect(()=>{
  let active=true
  const flush=async()=>{
   if(submitted||inFlight.current||Date.now()-lastSent.current<1500||!room.rackKey||!room.deadline||Date.now()+clockOffset>=room.deadline)return
   const value=latest.current,action=draw?{type:'cizgi.drawing' as const,drawing:value.drawing,step:board.step}:{type:'cizgi.text' as const,text:value.text.trim(),step:board.step}
   const stamp=JSON.stringify(action)
   if(stamp===synced.current){if(active)setSaveState('saved');return}
   if(!board.draft&&synced.current==='null'&&(draw?!value.drawing.strokes.length:!value.text.trim())){if(active)setSaveState('saved');return}
   inFlight.current=true;lastSent.current=Date.now();if(active)setSaveState('saving')
   const ok=await command({type:'cizgi.draft',roomId:room.id,matchId:room.rackKey,revision:value.revision,action}).catch(()=>false)
   inFlight.current=false
   if(ok)synced.current=stamp
   if(active)setSaveState(ok?'saved':'retry')
  }
  const timer=setInterval(()=>void flush(),1500)
  const wake=()=>void flush()
  window.addEventListener('online',wake);window.addEventListener('pagehide',wake);document.addEventListener('visibilitychange',wake)
  void flush()
  return()=>{active=false;clearInterval(timer);window.removeEventListener('online',wake);window.removeEventListener('pagehide',wake);document.removeEventListener('visibilitychange',wake)}
 },[submitted,draw,room.rackKey,room.id,room.deadline,board.step,clockOffset,command])
 function checkpoint(drawing:Drawing){const value={...latest.current,drawing,revision:Math.max(latest.current.revision,board.draft?.revision??0)+1};latest.current=value;try{sessionStorage.setItem(key,JSON.stringify(value))}catch{/* Best effort local recovery. */}}
 function update(patch:Partial<typeof draft>){setSaveState('saving');setDraft(value=>({...value,...patch,revision:Math.max(value.revision,latest.current.revision,board.draft?.revision??0)+1}))}
 useEffect(()=>{try{for(let i=sessionStorage.length-1;i>=0;i--){const old=sessionStorage.key(i);if(old?.startsWith('bimasa.cizgi.')&&old!==key)sessionStorage.removeItem(old)}if(submitted)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(draft))}catch{/* Drawing remains in memory if browser storage is unavailable. */}},[draft,key,submitted])
 return {draft,saveState,checkpoint,update}
}
function CizgiPhase(props:Props){
 const {board,room,player,action,command,busy,clockOffset=0}=props
 const {t}=useTranslation(),teaching=useTeachingHints()
 const submitted=board.submittedByYou,draw=board.phase==='draw'
 const {draft,saveState,checkpoint,update}=useCizgiDraft(props,draw,submitted)
 const source=board.previous
 const reduced=useReducedMotion()
 return <motion.section className="cizgi-board cizgi-workspace" initial={{opacity:0,y:reduced?0:6}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.18}}>
  <div className="cizgi-phase-heading"><div><small>{t('cizgiStep',{step:board.step+1,count:board.phases})}</small><span className="cizgi-personal-state" data-submitted={submitted}>{submitted?<CheckCheck size={15}/>:<PenLine size={15}/>} {t(submitted?'cizgiWaiting':'cizgiEditing')}</span></div><CizgiCountdown room={room} clockOffset={clockOffset}/></div>
  <ul className="cizgi-players" aria-label={t('cizgiSubmissions')}>{room.players.map(p=><li key={p.id} title={p.nickname} aria-label={`${p.nickname} · ${board.submitted.includes(p.id)?t('cizgiSubmitted'):t('playerWaiting')}`} data-self={p.id===player} data-ready={board.submitted.includes(p.id)}><Avatar animal={p.avatar} appearance={p.avatarStyle} size={28}/><span>{p.nickname}</span>{board.submitted.includes(p.id)&&<Check className="cizgi-submission-check" size={14} aria-label={t('cizgiSubmitted')}/>}</li>)}</ul>
  <p className="cizgi-count" role="status">{t('cizgiSubmittedCount',{done:board.submitted.length,count:board.roster.length})}{submitted&&` · ${t('cizgiSubmitted')}`}</p>
  {teaching&&board.step===0&&<ol className="cizgi-onboarding"><li>{t('cizgiOnboardWrite')}</li><li>{t('cizgiOnboardDraw')}</li><li>{t('cizgiOnboardGuess')}</li></ol>}
  {source&&<div className="cizgi-source">{source.kind==='text'?<blockquote>{source.text}</blockquote>:<PrivateDrawing entry={source} room={room} player={player} label={t('cizgiPreviousDrawing')}/>}<button className="quiet-button" aria-label={t('cizgiReport')} disabled={busy} onClick={()=>void command({type:'cizgi.report',chain:(board.roster.indexOf(player)-board.step+board.roster.length)%board.roster.length,step:source.step})}><Flag size={14}/>{t('cizgiReport')}</button></div>}
  {draw?<DrawingCanvas settingsKey={`${room.rackKey}:${player}`} drawing={draft.drawing} onCheckpoint={checkpoint} onChange={drawing=>update({drawing})} disabled={busy||submitted}/>:<div className="cizgi-writing"><label htmlFor="cizgi-sentence">{t(board.phase==='write'?'cizgiSentence':'cizgiGuess')}</label><textarea id="cizgi-sentence" maxLength={160} rows={3} value={draft.text} disabled={busy||submitted} onChange={e=>update({text:e.target.value})}/><div className="cizgi-writing-footer"><small>{draft.text.length}/160</small>{board.phase==='write'&&!submitted&&<button className="quiet-button" disabled={busy} onClick={()=>update({text:t('cizgiStarter')})}>{t('cizgiSuggestion')}</button>}</div></div>}
  {!submitted&&<p className="cizgi-save-status" role="status">{t(saveState==='saving'?draw?'cizgiSavingDrawing':'cizgiSavingText':saveState==='retry'?'cizgiDraftRetry':'cizgiAutoHint')}</p>}
  <div className="cizgi-submit"><button className="button primary" disabled={busy||submitted||(!draw&&!draft.text.trim())} onClick={()=>void action(draw?{type:'cizgi.drawing',drawing:draft.drawing,step:board.step}:{type:'cizgi.text',text:draft.text,step:board.step})}>{t(submitted?draw?'cizgiDrawingSent':'cizgiSubmitted':draw?'cizgiSendDrawing':'cizgiSendText')}<ArrowRight size={17}/></button></div>
 {submitted&&<p className="cizgi-waiting-note" role="status"><CheckCheck size={18}/>{t('cizgiWaitingNote')}</p>}
 </motion.section>
}
function CizgiScoreDrawing(props:Props){
 const {board,room,player,action,busy}=props
 const {t}=useTranslation()
 const {draft,saveState,checkpoint,update}=useCizgiDraft(props,true,false)
 return <>
  <DrawingCanvas settingsKey={room.rackKey+':'+player} drawing={draft.drawing} onCheckpoint={checkpoint}
    onChange={drawing=>update({drawing})} disabled={busy}/>
  <p className="cizgi-save-status" role="status">{t(saveState==='saving'?'cizgiSavingDrawing':saveState==='retry'?'cizgiDraftRetry':'cizgiAutoHint')}</p>
  <div className="cizgi-submit"><button className="button primary" disabled={busy||!draft.drawing.strokes.length}
    onClick={()=>void action({type:'cizgi.drawing',drawing:draft.drawing,step:board.step})}>{t('cizgiSendDrawing')}<ArrowRight size={17}/></button></div>
 </>
}

function CizgiScoreGuess({step,action,busy}:{step:number;action:Props['action'];busy:boolean}){
 const {t}=useTranslation(),[guess,setGuess]=useState('')
 return <form className="cizgi-score-guess" onSubmit={event=>{
  event.preventDefault()
  if(!busy&&guess.trim())void action({type:'cizgi.guess',text:guess.trim(),step})
 }}>
  <label className="field"><span>{t('cizgiScoreGuess')}</span><input maxLength={80} autoComplete="off" value={guess}
    onChange={event=>setGuess(event.currentTarget.value)}/></label>
  <button className="button primary" disabled={busy||!guess.trim()}>{t('cizgiSubmitGuess')}<ArrowRight size={17}/></button>
 </form>
}

function CizgiScoreBoard(props:Props&{score:CizgiScoreView}){
 const {board,room,player,action,command,busy,score,clockOffset=0}=props
 const {t}=useTranslation()
 const drawer=room.players.find(seat=>seat.id===score.drawer)
 const canDraw=score.drawer===player&&score.phase==='draw'
 const source=board.previous?.kind==='drawing'?board.previous:undefined
 const scores=room.players.filter(seat=>board.roster.includes(seat.id)).sort((a,b)=>(board.scores[b.id]??0)-(board.scores[a.id]??0))
 useEffect(()=>{pruneCizgiDrawings(room,player,source?[source]:[])},[room.id,room.rackKey,player,source?.ref.step])
 return <section className="cizgi-board cizgi-workspace cizgi-score-board">
  <div className="cizgi-phase-heading"><div><small>{t('cizgiScoreRound',{count:board.round})} · {t('cizgiTargetCount',{count:score.target})}</small>
    {drawer&&<strong>{t('cizgiScoreDrawer',{name:drawer.nickname})}</strong>}</div>
    <CizgiCountdown room={room} clockOffset={clockOffset}/>
  </div>
  <ol className="cizgi-score-list" aria-label={t('scores')}>{scores.map(seat=><li key={seat.id}>
    <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={28}/><span>{seat.nickname}</span>
    {score.correct.includes(seat.id)&&<Check size={15} aria-label={t('cizgiGuessCorrect')}/>}
    <strong>{board.scores[seat.id]??0}</strong>
  </li>)}</ol>
  {score.last&&(score.phase==='choose'||score.phase==='recap')&&<p className="cizgi-count" role="status">{t('cizgiRound_'+score.last.reason,{
    name:room.players.find(seat=>seat.id===score.last?.drawer)?.nickname??'',count:score.last.correct,
  })}</p>}
  {score.phase==='choose'&&score.choices&&<fieldset className="cizgi-score-choices"><legend>{t('cizgiChoosePrompt')}</legend>
    {([0,1] as const).map(choice=><button key={choice} type="button" className="button secondary" disabled={busy}
      onClick={()=>void action({type:'cizgi.choose',choice,step:board.step})}>{score.choices?.[choice]}</button>)}
  </fieldset>}
  {(score.phase==='choose'&&!score.choices||score.phase==='draw'&&!canDraw)&&<p className="cizgi-waiting-note" role="status">{t('cizgiWaitingForDrawer')}</p>}
  {score.answer&&<div className="cizgi-source"><blockquote>{score.answer}</blockquote></div>}
  {canDraw&&<CizgiScoreDrawing key={draftKey(room,board,player)} {...props}/>}
  {source&&<div className="cizgi-source">
    <PrivateDrawing entry={source} room={room} player={player} label={t('cizgiDrawingBy',{name:drawer?.nickname??''})}/>
    {source.player!==player&&<button className="quiet-button" disabled={busy}
      onClick={()=>void command({type:'cizgi.report',chain:source.ref.chain,step:source.ref.step})}><Flag size={14}/>{t('cizgiReport')}</button>}
  </div>}
  {score.phase==='guess'&&(score.correct.includes(player)
    ?<p className="cizgi-waiting-note" role="status"><CheckCheck size={18}/>{t('cizgiGuessCorrect')}</p>
    :board.legal.includes('cizgi.guess')
      ?<CizgiScoreGuess key={board.step} step={board.step} action={action} busy={busy}/>
      :<p className="cizgi-waiting-note" role="status">{t('cizgiWaitingForGuesses')}</p>)}
 </section>
}

async function exportChain(chain:CizgiChain,room:RoomView,title:string){
 const width=900,padding=50,cardHeight=560,canvas=document.createElement('canvas');canvas.width=width;canvas.height=140+chain.entries.length*cardHeight
 const ctx=canvas.getContext('2d');if(!ctx)return
 ctx.fillStyle='#f6efdf';ctx.fillRect(0,0,width,canvas.height);ctx.fillStyle='#243c32';ctx.font='bold 32px sans-serif';ctx.fillText(`BiMasa · ${title}`,padding,65)
 chain.entries.forEach((entry,i)=>{const y=140+i*cardHeight;ctx.fillStyle='#243c32';ctx.font='22px sans-serif';ctx.fillText(`${i+1}. ${room.players.find(p=>p.id===entry.player)?.nickname??'BiMasa'}`,padding,y)
  if(entry.kind==='drawing'){ctx.save();ctx.translate(padding,y+25);renderDrawing(ctx,entry.drawing,width-padding*2,(width-padding*2)*.625);ctx.restore()}
  else{ctx.font='30px sans-serif';let line='',row=0;for(const word of entry.text.split(' ')){if(ctx.measureText(line+word).width>width-padding*2){ctx.fillText(line,padding,y+100+row++*44);line=''}line+=word+' '}ctx.fillText(line,padding,y+100+row*44)}
 })
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='bimasa-cizgi-zinciri.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function CizgiCountdown({room,clockOffset}:{room:RoomView;clockOffset:number}) {
 const {t}=useTranslation(),[now,setNow]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(timer)},[])
 if(!room.deadline)return null
 const seconds=Math.max(0,Math.ceil((room.deadline-now-clockOffset)/1000)),progress=Math.max(0,Math.min(1,(room.deadline-now-clockOffset)/(room.turnDurationMs??75000)))
 return <div className="cizgi-countdown" data-urgent={seconds<=10} role="timer" aria-label={t('timeLeft',{count:seconds})}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/><circle cx="20" cy="20" r="16" pathLength="1" strokeDasharray={`${progress} 1`}/></svg><strong>{seconds}<small>s</small></strong></div>
}

async function hydrateChain(chain:CizgiChainView,room:RoomView,player:string):Promise<CizgiChain>{
 return {author:chain.author,entries:await Promise.all(chain.entries.map(async entry=>entry.kind==='text'?entry:{player:entry.player,step:entry.step,kind:'drawing' as const,...(entry.fallback&&{fallback:true as const}),drawing:entry.fallback?{strokes:[]}:await loadCizgiDrawing(room,player,entry.ref,true)}))};
}
export function CizgiStories({board,room,player,action,command,busy}:Props){
 const {t}=useTranslation(),reduced=useReducedMotion(),[chainIndex,setChain]=useState(0),[step,setStep]=useState(0),[auto,setAuto]=useState(false),[overview,setOverview]=useState(false),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState(false)
 useEffect(()=>()=>clearCizgiDrawings(),[room.id,room.rackKey,player])
 const chains=board.chains??[],chain=chains[chainIndex],entry=chain?.entries[step],owner=room.players.find(p=>p.id===chain?.author)
 const endOfChain=step===(chain?.entries.length??0)-1,last=chainIndex===chains.length-1&&endOfChain
 useEffect(()=>{pruneCizgiDrawings(room,player,chains.flatMap(c=>c.entries))},[board.version,room.rackKey,player])
 function next(){if(!endOfChain)setStep(step+1);else if(chainIndex<chains.length-1){setChain(chainIndex+1);setStep(0)}else setAuto(false)}
 useEffect(()=>{if(!auto||document.hidden||overview)return;const timer=setTimeout(next,3000);return()=>clearTimeout(timer)},[auto,step,chainIndex,overview])
 if(!chain||!entry)return null
 const consent=chain.entries.every(e=>board.consent.includes(e.player)),ready=board.readiness.includes(player),archived=room.status==='aftergame'
 function card(value:CizgiEntryView,index:number){const participant=room.players.find(p=>p.id===value.player);return <motion.article className="cizgi-story-card" data-entry={value.kind} key={`${chainIndex}:${index}`} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.18}}>
  <div className="cizgi-entry-author">{participant&&<Avatar animal={participant.avatar} appearance={participant.avatarStyle} size={28}/>}<strong>{participant?.nickname}</strong><small>{t(value.kind==='drawing'?'cizgiDrawing':index===0?'cizgiSentence':'cizgiGuess')}</small><button className="icon-button" aria-label={t('cizgiReport')} disabled={busy} onClick={()=>void command({type:'cizgi.report',chain:chainIndex,step:index})}><Flag size={15}/></button></div>
  {value.fallback?<p className="cizgi-fallback">{t('cizgiMissed')}</p>:value.kind==='text'?<blockquote>{value.text}</blockquote>:<PrivateDrawing entry={value} room={room} player={player} label={t('cizgiDrawingBy',{name:participant?.nickname})}/>}
 </motion.article>}
 const first=chain.entries[0],final=chain.entries.at(-1),interpretation=[...chain.entries].reverse().find(e=>e.kind==='text')
 return <section className="cizgi-stories cizgi-board">
  <div className="cizgi-phase-heading"><div><small>{t('cizgiStories')} · {chainIndex+1}/{chains.length}</small><h2>{t('cizgiHowHere')}</h2></div><button className="cizgi-tool" aria-label={t(overview?'cizgiStepView':'cizgiOverview')} aria-pressed={overview} onClick={()=>{setOverview(!overview);setAuto(false)}}>{overview?<PanelsTopLeft size={20}/>:<GalleryVerticalEnd size={20}/>}</button></div>
  <div className="cizgi-chain-tabs" role="group" aria-label={t('cizgiStories')}>{chains.map((c,i)=>{const author=room.players.find(p=>p.id===c.author);return <motion.button whileTap={reduced?undefined:{scale:.96}} className="cizgi-chain-owner" key={c.author} aria-label={author?.nickname??String(i+1)} aria-pressed={i===chainIndex} onClick={()=>{setChain(i);setStep(0);setAuto(false)}}>{author&&<Avatar animal={author.avatar} appearance={author.avatarStyle} size={32}/>}<span>{author?.nickname??i+1}</span><small>{i+1}</small></motion.button>})}</div>
  <div className="cizgi-story-author">{owner&&<Avatar animal={owner.avatar} appearance={owner.avatarStyle} size={28}/>}<span>{t('cizgiOriginalAuthor',{name:owner?.nickname??''})}</span><strong>{t('cizgiStep',{step:step+1,count:chain.entries.length})}</strong></div>
  {!overview&&<div className="cizgi-timeline" aria-label={t('cizgiChainProgress')}>{chain.entries.map((e,i)=><button key={i} aria-label={t('cizgiStep',{step:i+1,count:chain.entries.length})} aria-current={i===step?'step':undefined} onClick={()=>{setStep(i);setAuto(false)}}><span>{i+1}</span>{t(e.kind==='drawing'?'cizgiDrawing':i===0?'cizgiSentence':'cizgiGuess')}</button>)}</div>}
  {overview?<ol className="cizgi-story-overview">{chain.entries.map((value,i)=><li key={i}><span className="cizgi-overview-step">{i+1}</span>{card(value,i)}</li>)}</ol>:card(entry,step)}
  {(endOfChain||overview)&&<motion.section className="cizgi-comparison" initial={{opacity:0}} animate={{opacity:1}} aria-label={t('cizgiComparison')}><div><CheckCheck size={18}/><strong>{t('cizgiChainComplete')}</strong></div><div className="cizgi-compare-pair"><blockquote><small>{t('cizgiBeginning')}</small>{first?.kind==='text'?first.text:'…'}</blockquote><ArrowRight size={20}/><blockquote><small>{t('cizgiEnding')}</small>{interpretation?.kind==='text'?interpretation.text:'…'}{final?.kind==='drawing'&&!final.fallback&&<PrivateDrawing entry={final} room={room} player={player} label={t('cizgiDrawing')}/>}</blockquote></div></motion.section>}
  {!overview&&<div className="cizgi-story-controls"><button className="button secondary" aria-label={t('cizgiPrevious')} disabled={chainIndex===0&&step===0} onClick={()=>{setAuto(false);if(step)setStep(step-1);else{setChain(chainIndex-1);setStep(chains[chainIndex-1].entries.length-1)}}}><ArrowLeft size={18}/><span>{t('cizgiPrevious')}</span></button><div><button className="cizgi-tool" aria-label={t(auto?'cizgiPause':'cizgiAuto')} aria-pressed={auto} onClick={()=>setAuto(!auto)}>{auto?<Pause size={18}/>:<Play size={18}/>}</button><button className="cizgi-tool" aria-label={t('cizgiReplay')} onClick={()=>{setStep(0);setChain(0);setAuto(false)}}><RotateCcw size={18}/></button></div><button className="button primary" aria-label={t('cizgiNext')} disabled={last} onClick={()=>{setAuto(false);next()}}><span>{t(endOfChain?'cizgiNextStory':'cizgiNext')}</span><ArrowRight size={18}/></button></div>}
  <div className="cizgi-reactions" role="group" aria-label={t('cizgiReactions')}>{(['😂','❤️','👏'] as const).map(reaction=><motion.button whileTap={reduced?undefined:{scale:1.12,rotate:-5}} key={reaction} className="quiet-button" disabled={busy||archived} aria-label={`${t('cizgiReact')} ${reaction}`} aria-pressed={board.reactions[chainIndex]?.[player]===reaction} onClick={()=>void action({type:'cizgi.react',chain:chainIndex,reaction})}>{reaction}<motion.small key={Object.values(board.reactions[chainIndex]??{}).filter(r=>r===reaction).length} initial={reduced?false:{y:4,opacity:0}} animate={{y:0,opacity:1}}>{Object.values(board.reactions[chainIndex]??{}).filter(r=>r===reaction).length}</motion.small></motion.button>)}</div>
  <details className="cizgi-export"><summary>{t('cizgiMemory')}</summary><p>{t('cizgiExportConsent')}</p><label className="checkbox-row"><input type="checkbox" checked={board.consent.includes(player)} disabled={busy} onChange={e=>void action({type:'cizgi.consent',allowed:e.target.checked})}/>{t('cizgiConsent')}</label><button className="button secondary" disabled={!consent||busy||exporting} onClick={async()=>{setExporting(true);setExportError(false);try{const full=await hydrateChain(chain,room,player);await exportChain(full,room,t('cizgi'))}catch{setExportError(true)}finally{setExporting(false)}}}><Download size={16}/>{t(exporting?'loading':'cizgiExport')}</button>{exportError&&<p role="alert">{t('cizgiContentUnavailable')}</p>}</details>
  {!archived&&<div className="cizgi-submit"><button className="button primary" disabled={busy} onClick={()=>void action({type:'cizgi.revealReady',ready:!ready})}>{t(ready?'cancelReady':'cizgiAftergame')}<ArrowRight size={17}/></button></div>}
 </section>
}
