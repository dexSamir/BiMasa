import {useTeachingHints} from './teaching-preference'
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {ArrowRight, Check, CornerDownRight, Heart, ShieldAlert, SkipForward} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {rarityTiers, type GameAction, type KelimeView, type RoomView} from '@bimasa/shared';
import './kelime.css';

export default function KelimeBoard({board,room,player,action,busy,seats,timer,error=''}:{board:KelimeView; room:RoomView; player:string; action:(action:GameAction)=>Promise<boolean>; busy:boolean; seats:ReactNode; timer:ReactNode; error?:string}) {
  const teaching = useTeachingHints()
  const {t}=useTranslation();
  const reduce=useReducedMotion();
  const [draft,setDraft]=useState({question:board.question.id,text:''});
  const text=draft.question===board.question.id?draft.text:'';
  const setText=(value:string)=>setDraft({question:board.question.id,text:value});
  const [rejection,setRejection]=useState<{turn:string;round:number;attempt:number}|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const active=board.legal.includes('kelime.answer');
  const eliminated=board.eliminated.includes(player);
  const excluded=board.excluded.includes(player);
  const who=room.players.find(seat=>seat.id===board.turn)?.nickname ?? '';
  const rejected=active && !busy && rejection?.turn===board.turn && rejection.round===board.round;
  const lostLife=board.move?.action==='kelime.skip';
  const actor=room.players.find(seat=>seat.id===board.move?.actor)?.nickname ?? '';
  const actorEliminated=board.eliminated.includes(board.move?.actor ?? '');
  const actorExcluded=board.excluded.includes(board.move?.actor ?? '');
  const survivors=Object.values(board.lives).filter(lives=>lives>0).length;
  const latest=board.party?.lastAnswer ?? board.used.at(-1);
  const latestAuthor=room.players.find(seat=>seat.id===latest?.player)?.nickname ?? '';
  const upcoming=board.party?.upcoming ?? room.players.slice(room.players.findIndex(seat=>seat.id===board.turn)).concat(room.players.slice(0,room.players.findIndex(seat=>seat.id===board.turn))).map(seat=>seat.id).filter(id=>board.lives[id]>0);
  const canDraft=!excluded && !eliminated && !board.result && !board.roundResult && !board.party?.jury;
  // Return keyboard focus after the server acknowledges a rejection or a new turn.
  useEffect(()=>{
    if(active && !busy) {
      input.current?.focus({preventScroll:true});
      if(rejected) input.current?.select();
    }
  },[active,busy,board.round,board.cycle,rejected,rejection?.attempt]);
  const submit=async()=> {
    if(!active || !text.trim() || busy) return;
    if(await action({type:'kelime.answer',text:text.trim()})) {setText('');setRejection(null);}
    else {
      setRejection(previous=>({turn:board.turn,round:board.round,attempt:(previous?.attempt ?? 0)+1}));
    }
  };
  return <div className="kelime-table" data-party={Boolean(board.party)||undefined} data-cycle={board.cycle} data-your-turn={active || undefined} data-rejected={rejected || undefined}>
    {seats}
    {room.players.find(seat=>seat.id===player)?.pending && <p className="late-join-notice" role="status">{t('lateJoinWaiting')}</p>}
    <nav tabIndex={0} className="kelime-turn-order" aria-label={t('kelimeTurnOrder')}><ol>{upcoming.slice(0,room.players.length).map((id,index)=><li key={`${id}:${index}`} aria-current={index===0?'step':undefined}><span>{index+1}</span>{room.players.find(seat=>seat.id===id)?.nickname}{index===0 && <strong>{t('kelimeNow')}</strong>}</li>)}</ol></nav>
    <section className="kelime-center" aria-label={t('kelime')}>
      <div className="kelime-round"><span>{t('kelimeQuestion', {count:board.round})}{board.party && ` / ${board.party.rounds} · ${t('kelimeMode_party')}`}</span><div className="kelime-cycles" aria-label={t('kelimeCycle',{count:board.cycle})}><span data-current={board.cycle===1}>1</span><span data-current={board.cycle===2}>2</span><strong>{t('kelimeCycle',{count:board.cycle})}</strong></div>{timer}</div>
      <motion.div className="kelime-question" key={board.question.id} initial={reduce?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
        <span className="kelime-eyebrow">{t('kelimeCategory')}</span>
        {board.round>1 && <motion.span className="kelime-category-transition" role="status" initial={{opacity:1}} animate={{opacity:[1,1,0]}} transition={{duration:2.5,times:[0,.8,1]}}>{t('kelimeNewCategory')}</motion.span>}
        <h2>{board.question.text}</h2>
        <span className="kelime-cycle-hint">{t(board.cycle===1?'kelimeOneCycleLeft':'kelimeFinalCycle')}</span>
      </motion.div>
      <motion.p className={`kelime-turn ${active?'is-yours':''}`} key={`${board.turn}:${board.cycle}`} initial={reduce?false:{opacity:.5,y:4}} animate={{opacity:1,y:0}} transition={{duration:.2}} role="status"><CornerDownRight size={18}/>{t(active?'yourTurn':'otherTurn', {name:who})}</motion.p>
      <div className="kelime-match-context"><span><Heart size={12} aria-hidden="true"/>{t('kelimeLivesCount',{count:board.lives[player] ?? 0})}</span><span>{t('kelimeSurvivors',{count:survivors})}</span></div>
      <div className="kelime-answer-heading"><span>{t('kelimeUsed')}</span><strong>{board.used.length}</strong></div>
      <div className="kelime-answers" aria-label={t('kelimeUsed')} aria-live="polite" aria-relevant="additions">
        {!board.used.length && <span className="kelime-empty">{t('kelimeFirstAnswer')}</span>}
        <AnimatePresence initial={false}>{board.used.toReversed().map(answer=><motion.span className={`kelime-answer ${answer.player===player?'is-mine':''}`} data-latest={answer.id===latest?.id || undefined} key={`${board.question.id}:${answer.id}`} initial={reduce?false:{opacity:0,scale:.95}} animate={{opacity:1,scale:1}} transition={{duration:.15}} title={room.players.find(p=>p.id===answer.player)?.nickname}><Check size={12} aria-hidden="true"/><span>{answer.text}<small>{room.players.find(p=>p.id===answer.player)?.nickname}</small></span></motion.span>)}</AnimatePresence>
      </div>
      <div className="kelime-accepted" role="status">{latest && <motion.span key={`${board.question.id}:${latest.id}`} initial={reduce?false:{opacity:0,y:3}} animate={{opacity:1,y:0}} transition={{duration:.15}}><Check size={14} aria-hidden="true"/>{t('kelimeAcceptedBy',{name:latestAuthor,answer:latest.text})}</motion.span>}</div>
      {lostLife && <motion.div key={board.move?.version} className="kelime-life-loss" initial={reduce?false:{opacity:.5}} animate={{opacity:1}} role="status"><Heart size={16} aria-hidden="true"/><span>{t(board.move?.kelimeTimeout?'kelimeTimedOut':'kelimeLostLife',{name:actor})} <strong>{t(actorEliminated?'kelimeEliminated':actorExcluded?'kelimeOutThisCategory':'kelimeBackInPlay')}</strong></span></motion.div>}
      {latest?.tier && <motion.div className="rarity-reveal" data-tier={latest.tier} key={`${latest.id}:${latest.total}`} initial={reduce?false:{scale:.92,y:6}} animate={{opacity:1,scale:1,y:0}} transition={{duration:.25}} role="status"><span>{latest.text}</span><strong>{t(`rarity_${latest.tier}`)} · +{latest.points}</strong><small>{t('kelimeTowerScore',{count:latest.total ?? 0})}</small></motion.div>}
      {board.party?.bonus?.round===board.round && <p className="kelime-bonus" role="status">♛ {room.players.find(p=>p.id===board.party?.bonus?.player)?.nickname} · +{board.party.bonus.points}</p>}
      {board.roundResult && <p className="kelime-round-result" role="status">{t('kelimeRoundOver')}</p>}
      {board.party?.jury && <section className="kelime-jury" aria-label={t('kelimeJury')}><strong>{t('kelimeJury')}</strong><p>{board.party.jury.text}</p><small>{t('kelimeJuryHint')}</small><p className="kelime-jury-progress">{t('kelimeJuryProgress',{count:board.party.jury.voted.length,total:board.party.jury.eligible.length})}</p>{board.legal.includes('kelime.jury') && <div className="actions"><button className="button secondary" disabled={busy} onClick={()=>void action({type:'kelime.jury',approve:true})}>{t('kelimeJuryYes')}</button><button className="button secondary" disabled={busy} onClick={()=>void action({type:'kelime.jury',approve:false})}>{t('kelimeJuryNo')}</button></div>}</section>}
      {board.legal.includes('kelime.predict') && <fieldset className="kelime-prediction"><legend>{t('kelimePredict')}</legend><div className="segmented">{rarityTiers.map(tier=><button className="quiet-button" type="button" key={tier} disabled={busy} onClick={()=>void action({type:'kelime.predict',tier})}>{t(`rarity_${tier}`)}</button>)}</div></fieldset>}
      {canDraft?<form className="kelime-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <label htmlFor="kelime-answer">{t(active?'kelimeAnswer':'kelimeDraft')}</label>
        <motion.div className="kelime-input-row" animate={rejected && !reduce?{x:[0,-4-(rejection?.attempt ?? 0)%2,4,-2,0]}:{x:0}} transition={{duration:.24}}>
          <input id="kelime-answer" ref={input} value={text} onChange={event=>{setText(event.currentTarget.value);setRejection(null);}} maxLength={120} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" disabled={busy} aria-invalid={rejected || undefined} aria-describedby={rejected?'kelime-error':'kelime-rule'} placeholder={t('kelimeAnswerHint')}/>
          <button className="button primary" type="submit" disabled={busy||!active||!text.trim()} aria-label={t('kelimeSubmit')}><ArrowRight size={20}/></button>
        </motion.div>
        {rejected && <p id="kelime-error" className="kelime-error" role="alert"><ShieldAlert size={16} aria-hidden="true"/>{t(board.party && error==='kelime_duplicate' ? 'kelimePartyDuplicate' : board.party && error==='kelime_wrong' ? 'kelimePartyUnlisted' : error || 'action_rejected',{defaultValue:t('action_rejected')})}</p>}
        {teaching && board.party && <p className="kelime-matching-hint">{t('kelimeFairMatching')}</p>}
        {teaching && !active && <p className="kelime-draft-hint">{t('kelimeDraftHint')}</p>}
        {active && <button className="quiet-button kelime-skip" disabled={busy} type="button" onClick={()=>{void action({type:'kelime.skip'});}}><SkipForward size={15}/>{t('kelimeSkip')}</button>}
      </form>:<p className={`kelime-wait ${excluded || eliminated?'is-out':''}`} role="status"><Heart size={18} aria-hidden="true"/><span>{(excluded || eliminated) && <strong>{t(eliminated?'kelimeEliminated':'kelimeOutSelf')}</strong>}{t(eliminated?'kelimeEliminatedHint':excluded?'kelimeExcludedHint':'kelimeWaiting')}</span></p>}
      <small hidden={!teaching} id="kelime-rule" className="kelime-rule">{t(board.party?'kelimePartyRules':'kelimeRuleHint')}</small>
    </section>
  </div>;
}
