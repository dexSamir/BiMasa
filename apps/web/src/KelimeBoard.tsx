import {useRef, useState, type ReactNode} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {ArrowRight, CornerDownRight, Heart, SkipForward} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {GameAction, KelimeView, RoomView} from '@bimasa/shared';
import './kelime.css';

export default function KelimeBoard({board,room,player,action,busy,seats,timer}:{board:KelimeView; room:RoomView; player:string; action:(action:GameAction)=>Promise<boolean>; busy:boolean; seats:ReactNode; timer:ReactNode}) {
  const {t}=useTranslation();
  const reduce=useReducedMotion();
  const [text,setText]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const active=board.legal.includes('kelime.answer');
  const eliminated=board.eliminated.includes(player);
  const excluded=board.excluded.includes(player);
  const who=room.players.find(seat=>seat.id===board.turn)?.nickname ?? '';
  const submit=async()=> {
    if(!active || !text.trim() || busy) return;
    if(await action({type:'kelime.answer',text:text.trim()})) setText('');
    else input.current?.focus();
  };
  return <div className="kelime-table" data-cycle={board.cycle}>
    {seats}
    <section className="kelime-center" aria-label={t('kelime')}>
      <div className="kelime-round"><span>{t('kelimeQuestion', {count:board.round})}</span><motion.strong key={`${board.round}:${board.cycle}`} initial={reduce?false:{opacity:0}} animate={{opacity:1}}>{t('kelimeCycle',{count:board.cycle})}</motion.strong>{timer}</div>
      <AnimatePresence mode="wait" initial={false}><motion.div className="kelime-question" key={board.question.id} initial={reduce?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={reduce?{}:{opacity:0}} transition={{duration:.16}}>
        <span className="kelime-eyebrow">{t('kelimeCategory')}</span>
        <h2>{board.question.text}</h2>
      </motion.div></AnimatePresence>
      <motion.p className="kelime-turn" key={board.turn} initial={reduce?false:{opacity:.5}} animate={{opacity:1}}><CornerDownRight size={16}/>{t(active?'yourTurn':'otherTurn', {name:who})}</motion.p>
      <div className="kelime-answers" aria-label={t('kelimeUsed')} aria-live="polite" aria-relevant="additions">
        {!board.used.length && <span className="kelime-empty">{t('kelimeFirstAnswer')}</span>}
        <AnimatePresence initial={false}>{board.used.map(answer=><motion.span className="kelime-answer" key={`${board.question.id}:${answer.id}`} initial={reduce?false:{opacity:0,scale:.92}} animate={{opacity:1,scale:1}} transition={{duration:.15}} title={room.players.find(p=>p.id===answer.player)?.nickname}>{answer.text}</motion.span>)}</AnimatePresence>
      </div>
      {active?<form className="kelime-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <label htmlFor="kelime-answer">{t('kelimeAnswer')}</label>
        <div><input id="kelime-answer" ref={input} value={text} onChange={event=>setText(event.currentTarget.value)} maxLength={120} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" disabled={busy} placeholder={t('kelimeAnswerHint')}/><button className="button primary" type="submit" disabled={busy||!text.trim()} aria-label={t('kelimeSubmit')}><ArrowRight size={20}/></button></div>
        <button className="quiet-button kelime-skip" disabled={busy} type="button" onClick={()=>{void action({type:'kelime.skip'});}}><SkipForward size={15}/>{t('kelimeSkip')}</button>
      </form>:<motion.p className="kelime-wait" key={`${board.round}:${excluded}:${eliminated}`} initial={reduce?false:{opacity:0}} animate={{opacity:1}} role="status"><Heart size={16}/>{board.move?.kelimeTimeout && board.move.actor === player && t('kelimeTimedOutSelf') + ' '}{t(eliminated?'kelimeEliminatedHint':excluded?'kelimeExcludedHint':'kelimeWaiting')}</motion.p>}
      <small className="kelime-rule">{t('kelimeRuleHint')}</small>
    </section>
  </div>;
}
