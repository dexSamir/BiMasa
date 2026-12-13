import {useTeachingHints} from './teaching-preference'
import {useEffect, useState, type ReactNode} from 'react'
import {ArrowRight, Check, Copy, Download, Share2, Flag, Maximize2, Star, Trophy} from 'lucide-react'
import {AnimatePresence, animate, motion, useMotionValue, useTransform, useReducedMotion} from 'motion/react'
import {useTranslation} from 'react-i18next'
import {roomResultPlayers, type GoygoyAction, type GoygoyMeme, type GoygoyScoredEntry, type GoygoyView, type RoomView} from '@bimasa/shared'
import {Avatar} from './Avatar'
import {Dialog} from './Dialog'
import type {RunCommand} from './Conversation'
import './goygoy.css'
import {downloadMomentCard} from './moment-card'

function MemeArt({meme, preview = false}: {meme: GoygoyMeme; preview?: boolean}) {
  const {t} = useTranslation()
  const [failedAsset, setFailedAsset] = useState<string>()
  if(meme.originalCaption) return <span className="goygoy-writing-card">{meme.caption.tr}</span>
  if (failedAsset === meme.asset) return <span className="goygoy-image-unavailable">{t('goygoyAssetUnavailable')}</span>
  return <img src={meme.asset} width={320} height={240} loading={preview ? 'eager' : 'lazy'} decoding="async"
    alt="" onError={() => setFailedAsset(meme.asset)}/>
}

type MemeMoment = {meme: GoygoyMeme; situation: GoygoyView['situation']}

function MemePreview({meme, situation, share = false, command, onClose, children}: MemeMoment & {
  share?: boolean; command: RunCommand; onClose: () => void; children?: ReactNode
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const moment = `BiMasa · Goygoy\n${situation.text[language] ?? situation.text.tr}\n${meme.caption[language] ?? meme.caption.tr}\n${new URL('/', window.location.origin).href}`
  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)
  return <Dialog title={t('goygoyMemeTitle')} className="goygoy-preview" onClose={onClose}>
    <p className="goygoy-preview-situation">{situation.text[language] ?? situation.text.tr}</p>
    <MemeArt meme={meme} preview/>
    {!meme.originalCaption && <details className="goygoy-description"><summary>{t('goygoyDescription')}</summary><p>{meme.caption[language] ?? meme.caption.tr}</p></details>}
    <div className="goygoy-preview-actions">
      {children}
      {share && <><button type="button" className="quiet-button" onClick={()=>downloadMomentCard(situation.text[language]??situation.text.tr,meme.caption[language]??meme.caption.tr)}><Download size={16}/>{t('dailyDownload')}</button><button type="button" className="quiet-button" onClick={async()=>{try{if(navigator.share)await navigator.share({text:moment});else{await navigator.clipboard.writeText(moment);setCopyState('copied')}}catch{setCopyState('manual')}}}><Share2 size={16}/>{t('shareResult')}</button></>}
      {share && <button type="button" className="quiet-button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(moment)
          setCopyState('copied')
        } catch { setCopyState('manual') }
      }}><Copy size={16} aria-hidden="true"/>{t(copyState === 'copied' ? 'goygoyMomentCopied' : 'goygoyCopyMoment')}</button>}
      <button type="button" className="quiet-button" disabled={reported || reporting} onClick={async () => {
        setReporting(true)
        try { setReported(await command({type:'goygoy.report', card:meme.id})) }
        finally { setReporting(false) }
      }}><Flag size={16} aria-hidden="true"/>{t(reported ? 'goygoyReported' : 'goygoyReport')}</button>
    </div>
    {share && copyState === 'manual' && <label className="goygoy-copy-fallback">{t('goygoyCopyManually')}
      <textarea aria-label={t('goygoyCopyManually')} readOnly value={moment} onFocus={event => event.currentTarget.select()}/>
    </label>}
    <span className="sr-only" role="status">{copyState === 'copied' ? t('goygoyMomentCopied') : ''}</span>
    {meme.credit && <a className="quiet-button goygoy-source" href={meme.credit.url} target="_blank" rel="noreferrer">{meme.credit.text}</a>}
    {meme.asset.startsWith('/goygoy/v1/') && <small className="muted">{t('goygoyAttribution')}</small>}
  </Dialog>
}

function ScoreCounter({value,language}:{value:number;language:string}) {
  const reduce=useReducedMotion()
  const current=useMotionValue(reduce?value:0)
  const format=new Intl.NumberFormat(language,{maximumFractionDigits:2})
  const shown=useTransform(current,number=>format.format(number))
  useEffect(()=>{const controls=animate(current,value,{duration:reduce?0:.45,ease:'easeOut'});return()=>controls.stop()},[current,value,reduce])
  return <><span className="sr-only">{format.format(value)}</span><motion.span aria-hidden="true">{shown}</motion.span></>
}

function RoundMemes({entries, situation, room, open, favorites, winners}: {
  entries: GoygoyScoredEntry[]; situation: GoygoyView['situation']; room: RoomView; open: (moment: MemeMoment) => void; favorites: boolean; winners?: string[]
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  const reducedMotion = useReducedMotion()
  const highestQualified = Math.max(0, ...entries.filter(entry => entry.qualified).map(entry => entry.score))
  const sorted = [...entries].sort((a,b) => b.score - a.score)
  const players = roomResultPlayers(room)
  if (!sorted.length) return <p className="muted">{t('goygoyNoSubmissions')}</p>
  return <ul className="goygoy-cards goygoy-revealed" data-speech-obstacle>
    {sorted.map(entry => {
      const owner = players.find(seat => seat.id === entry.owner)
      const best = winners ? winners.includes(entry.owner) : entry.qualified && entry.score === highestQualified && entry.score > 0
      return <motion.li key={entry.id} data-best={best || undefined}
        initial={{opacity:0, y:reducedMotion ? 0 : 8}} animate={{opacity:1, y:0}} transition={{duration:.2}}>
        <button type="button" className="goygoy-meme" aria-label={entry.meme.caption[language] ?? entry.meme.caption.tr} onClick={() => open({meme:entry.meme,situation})}>
          <MemeArt meme={entry.meme}/>
          {!entry.meme.originalCaption && <strong>{entry.meme.caption[language] ?? entry.meme.caption.tr}</strong>}
        </button>
        <div className="goygoy-credit">
          {owner && <><Avatar animal={owner.avatar} appearance={owner.avatarStyle} size={25} square/><span>{owner.nickname}</span></>}
          <strong>{best && <Star size={15} aria-hidden="true"/>} <ScoreCounter value={entry.score} language={language}/></strong>
        </div>
        <motion.small initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reducedMotion?0:.25}} className="goygoy-vote-count">{t(favorites || entry.qualified ? 'goygoyRatingCount' : 'goygoyNoScore', {count:entry.votes})}</motion.small>
      </motion.li>
    })}
  </ul>
}

export function GoygoyResults({board, room, command}: {board: GoygoyView; room: RoomView; command: RunCommand}) {
  const {t, i18n} = useTranslation()
  const [preview, setPreview] = useState<MemeMoment>()
  const scored = board.history.flatMap(round => round.entries).filter(entry => entry.qualified)
  const highest = Math.max(0, ...scored.map(entry => entry.score))
  const best = scored.filter(entry => entry.score === highest)
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  return <motion.div className="goygoy-results" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.2}}>
    {highest > 0 && best.length > 0 && <section><h3>{t('goygoyBestMemes', {count:best.length})}</h3>
      {board.history.filter(round => round.entries.some(entry => entry.qualified && entry.score === highest)).map(round => <div key={round.situation.id}>
        <p className="goygoy-highlight-situation">{round.situation.text[language] ?? round.situation.text.tr}</p>
        <RoundMemes entries={round.entries.filter(entry => entry.qualified && entry.score === highest)} situation={round.situation} room={room} open={setPreview} favorites={board.rule === "goygoy-2" || board.rule === "goygoy-3"}/>
      </div>)}
    </section>}
    {board.history.map((round, index) => <details key={round.situation.id}>
      <summary>{t('goygoyRound', {round:index + 1, total:board.rounds})} · {round.situation.text[language] ?? round.situation.text.tr}</summary>
      <RoundMemes entries={round.entries} situation={round.situation} room={room} open={setPreview} favorites={board.rule === "goygoy-2" || board.rule === "goygoy-3"}/>
    </details>)}
    {preview && <MemePreview {...preview} share command={command} onClose={() => setPreview(undefined)}/>}
  </motion.div>
}

function PlayableMeme({meme, label, selected, choose, open, disabled, revealIndex, children}: {
  meme: GoygoyMeme; label: string; selected?: boolean;
  choose?: () => void; open: () => void; disabled?: boolean; revealIndex?: number; children?: ReactNode
}) {
  const reducedMotion = useReducedMotion()
  const {t} = useTranslation()
  return <motion.li data-picked={selected || undefined}
    initial={revealIndex === undefined ? false : {opacity:0, rotateY:reducedMotion ? 0 : -70}}
    animate={{opacity:1, rotateY:0, y:selected && !reducedMotion ? -5 : 0}}
    exit={{opacity:0, y:selected && !reducedMotion ? -24 : 0, scale:selected && !reducedMotion ? .92 : 1}}
    whileHover={choose && !disabled && !reducedMotion ? {y:-5} : undefined}
    whileTap={choose && !disabled && !reducedMotion ? {scale:.98} : undefined}
    transition={{duration:reducedMotion ? .1 : .22,
      opacity:{delay:revealIndex === undefined || reducedMotion ? 0 : revealIndex * .035},
      rotateY:{delay:revealIndex === undefined || reducedMotion ? 0 : revealIndex * .035}}}>
    <button type="button" className="goygoy-meme" aria-label={label} aria-pressed={choose ? Boolean(selected) : undefined}
      onClick={choose ?? open} disabled={Boolean(choose && disabled)}>
      <MemeArt meme={meme}/>
      {!meme.originalCaption && <strong>{label}</strong>}
      {selected && <span className="goygoy-selected"><Check size={13} aria-hidden="true"/></span>}
    </button>
    <button type="button" className="icon-button goygoy-card-preview" aria-label={t('goygoyPreview',{caption:label})}
      onClick={open}><Maximize2 size={16} aria-hidden="true"/></button>
    {children}
  </motion.li>
}

export default function GoygoyBoard({board, room, player, busy, action, command, seats, timer, clockOffset=0}: {
  board: GoygoyView; room: RoomView; player: string; busy: boolean; action: (action: GoygoyAction) => Promise<boolean>;
  command: RunCommand; seats: ReactNode; timer: ReactNode; clockOffset?:number
}) {
  const teaching = useTeachingHints()
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  const [previewState, setPreviewState] = useState<MemeMoment & {scope:string}>()
  const [captionDraft,setCaptionDraft]=useState({round:board.round,text:''})
  const caption=captionDraft.round===board.round?captionDraft.text:''
  const writing=board.rule==='goygoy-3'
  const reducedMotion = useReducedMotion()
  const [clock,setClock]=useState(Date.now())
  useEffect(()=>{if(board.phase!=='results') return; const timer=setInterval(()=>setClock(Date.now()),250);return ()=>clearInterval(timer)},[board.phase,board.round])
  const readyAllowed=clock+clockOffset >= (room.resultReadyAt ?? 0)
  useEffect(()=>{
    const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
    if(connection?.saveData || connection?.effectiveType==='2g') return
    // Only project-authorized current hand/entries; never fetch the catalog.
    const assets=(board.phase==='selection'?board.hand:board.entries.map(entry=>entry.meme)).slice(0,8)
    for(const meme of assets) {const image=new Image();image.src=meme.asset}
  },[board.phase,board.round,board.hand,board.entries])
  // Scope ephemeral choices to the server phase, without remounting the shared table.
  const scope = `${board.round}:${board.phase}`
  const preview = previewState?.scope === scope ? previewState : undefined
  const setPreview = (meme?:GoygoyMeme) => setPreviewState(meme ? {scope,meme,situation:board.situation} : undefined)
  const openMoment = (moment:MemeMoment) => setPreviewState({...moment,scope})
  const [selection, setSelection] = useState<{scope:string; id:string}>()
  const picked = selection?.scope === scope ? selection.id : undefined
  const setPicked = (id:string) => setSelection({scope,id})
  const [ballot, setBallot] = useState<{scope:string; values:Record<string, number | null>}>({scope:'',values:{}})
  const ratings = ballot.scope === scope ? ballot.values : {}
  const favorites = board.rule === 'goygoy-2' || board.rule === 'goygoy-3'
  const done = board.completed.includes(player)
  const eligible = new Set(board.eligible)
  const activeVote = !done && eligible.size > 0
  const completeBallot = board.eligible.every(id => Object.hasOwn(ratings, id))
  const round = board.history.at(-1)
  const previewEntry = preview?.situation.id === board.situation.id ? board.entries.find(entry => entry.meme.id === preview.meme.id) : undefined
  const winners = board.roundResult?.winners ?? []
  const winnerSeats = roomResultPlayers(room).filter(seat => winners.includes(seat.id))
  const number = new Intl.NumberFormat(language, {maximumFractionDigits:2})
  const pickedMeme = board.phase === 'selection' ? board.hand.find(meme => meme.id === picked)
    : board.entries.find(entry => entry.id === picked)?.meme
  const previewButton = pickedMeme && <button className="icon-button" type="button"
    aria-label={t('goygoyPreview', {caption:pickedMeme.caption[language] ?? pickedMeme.caption.tr})}
    onClick={() => setPreview(pickedMeme)}><Maximize2 size={16} aria-hidden="true"/></button>
  const phaseLabel = favorites && board.phase === 'voting' ? 'goygoyFavoritePhase' : `goygoyPhase_${board.phase}`
  const submit = async (id: string) => {
    if (await action({type:'goygoy.submit', card:id})) setPreview(undefined)
  }

  return <div className="goygoy-board" data-phase={board.phase}>
    <div className="table-surface goygoy-table">
    {seats}
    {room.players.find(seat=>seat.id===player)?.pending && <p className="late-join-notice" role="status">{t('lateJoinWaiting')}</p>}
    <motion.section key={board.situation.id} className="goygoy-situation"
      initial={{opacity:.5, y:reducedMotion ? 0 : 8}} animate={{opacity:1,y:0}} transition={{duration:.22}} data-speech-obstacle>
      <div><span>{t('goygoyRound', {round:board.round, total:board.rounds})}</span>{timer}</div>
      <span className="goygoy-situation-mark" aria-hidden="true">{t(board.phase === 'selection' && !done ? 'goygoyNewSituation' : 'goygoySituation')}</span>
      <h2>{board.situation.text[language] ?? board.situation.text.tr}</h2>
    </motion.section>
    <div className="goygoy-submissions" aria-hidden="true">{board.phase === 'selection' && board.completed.map(id => <motion.span className="goygoy-card-back" key={id} initial={{opacity:0,y:reducedMotion ? 0 : 18,scale:reducedMotion ? 1 : .8}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.25}}>✦</motion.span>)}</div>
    </div>
    <div className="goygoy-phase-banner" data-stage={board.phase === 'results' ? 'results' : done ? 'waiting' : board.phase} role="status">
      <motion.strong key={`${scope}:${done}`} initial={{opacity:.4}} animate={{opacity:1}} transition={{duration:.15}}>
        {t(board.phase === 'selection' ? done ? 'goygoyWaiting' : writing ? 'goygoyCaptionSelection' : 'goygoyPhase_selection'
          : board.phase === 'voting' ? done ? 'goygoyVoteSaved' : phaseLabel : 'goygoyPhase_results')}
      </motion.strong>
      {board.phase !== 'results' && <span>{t('goygoyProgress', {count:board.completed.length, total:room.players.length})}</span>}
    </div>
    {board.phase==='selection' && writing && !done && !room.players.find(seat=>seat.id===player)?.pending && <form className="goygoy-writing-form field" onSubmit={event=>{event.preventDefault();void action({type:'goygoy.caption',text:caption})}}><label htmlFor="goygoy-caption">{t('goygoyWriteCaption')}</label><textarea id="goygoy-caption" value={caption} onChange={event=>setCaptionDraft({round:board.round,text:event.target.value})} minLength={1} maxLength={160} disabled={busy}/><div className="actions"><small>{caption.length}/160</small><button className="button primary" disabled={busy||!caption.trim()}>{t('kelimeSubmit')}</button></div></form>}
    {board.phase === 'selection' && !writing && <>
      <div className="goygoy-actions" data-speech-obstacle>
        <p hidden={!teaching} className="goygoy-instruction">{t(done ? 'goygoySubmitted' : 'goygoyChoose')}</p>
        {!done && <div className="actions">{previewButton}
          <button className="button primary" type="button" disabled={!pickedMeme || busy}
            onClick={() => { if (picked) void submit(picked) }}>{t('goygoySendMeme')}<ArrowRight size={17} aria-hidden="true"/></button>
        </div>}
      </div>
      <AnimatePresence initial={false}>{!done && <motion.ul key={`hand:${board.round}`} className="goygoy-cards goygoy-hand"
        exit={{opacity:0}} transition={{duration:.15}} data-speech-obstacle aria-label={t('goygoyHand')}>
        {board.hand.map(meme => <PlayableMeme key={meme.id} meme={meme} label={(meme.caption[language] ?? meme.caption.tr)}
          selected={picked === meme.id} disabled={busy} choose={() => setPicked(meme.id)} open={() => setPreview(meme)}/>)}
      </motion.ul>}</AnimatePresence>
    </>}
    {board.phase === 'voting' && <>
      <div className="goygoy-actions" data-speech-obstacle>
        <p hidden={!teaching} className="goygoy-instruction">{t(activeVote ? favorites ? 'goygoyFavoriteHelp' : 'goygoyVoteHelp' : 'goygoyWaitVotes')}</p>
        {activeVote && favorites && <div className="actions">{previewButton}
          <button className="quiet-button" type="button" disabled={busy}
            onClick={() => void action({type:'goygoy.favorite', entry:null})}>{t('goygoySkipVote')}</button>
          <button className="button primary" type="button" disabled={busy || !pickedMeme || !eligible.has(picked ?? '')}
            onClick={() => { if (picked) void action({type:'goygoy.favorite', entry:picked}) }}>
            {t('goygoyLockVote')}<Check size={16} aria-hidden="true"/>
          </button>
        </div>}
      </div>
      <ul className="goygoy-cards goygoy-ballot" data-speech-obstacle aria-label={t(phaseLabel)}>
        {board.entries.map((entry, index) => <PlayableMeme key={entry.id} revealIndex={index} meme={entry.meme} label={(entry.meme.caption[language] ?? entry.meme.caption.tr)}
          selected={favorites && picked === entry.id} disabled={busy} choose={favorites && activeVote && eligible.has(entry.id) ? () => setPicked(entry.id) : undefined}
          open={() => setPreview(entry.meme)}>
          {!eligible.has(entry.id) ? <small>{t('goygoyYourMeme')}</small> : favorites ? <small>{t(done ? 'goygoyVoteLocked' : 'goygoyCanVote')}</small> : <label className="goygoy-rating">
            <Star size={15} aria-hidden="true"/>
            <select disabled={done || busy} aria-label={t('goygoyRating', {caption:(entry.meme.caption[language] ?? entry.meme.caption.tr)})}
              value={ratings[entry.id] === null ? 'skip' : ratings[entry.id] ?? ''}
              onChange={event => {
                const value = event.currentTarget.value
                setBallot(previous => {
                  const next = {...(previous.scope === scope ? previous.values : {})}
                  if (!value) delete next[entry.id]
                  else next[entry.id] = value === 'skip' ? null : Number(value)
                  return {scope,values:next}
                })
              }}>
              <option value="">{t('goygoyRate')}</option>
              {[1,2,3,4,5].map(rating => <option key={rating} value={rating}>{rating} / 5</option>)}
              <option value="skip">{t('goygoySkip')}</option>
            </select>
          </label>}
        </PlayableMeme>)}
      </ul>
      {activeVote && !favorites && <button className="button primary goygoy-confirm" type="button" disabled={busy || !completeBallot}
        onClick={() => void action({type:'goygoy.vote', ratings:board.eligible.map(entry => ({entry, rating:ratings[entry]!}))})}>
        {t('goygoySendVotes')} <ArrowRight size={17} aria-hidden="true"/>
      </button>}
    </>}
    {board.phase === 'results' && round && <>
      <p className="muted" role="status">{t('goygoyVotingComplete')}</p>
      {board.result && clock + clockOffset >= (room.resultReadyAt ?? 0) - 6_000 && <motion.section className="goygoy-match-winner" role="status" initial={reducedMotion ? false : {opacity:0,scale:.96}} animate={{opacity:1,scale:1}} transition={{type:'spring',bounce:0,duration:.4}}>
        <Trophy size={24} aria-hidden="true"/><h2>{t(board.result.winners.length === 1 ? 'goygoyMatchWinner' : 'goygoyMatchTie')}</h2>
        {roomResultPlayers(room).filter(seat => board.result!.winners.includes(seat.id)).map(seat => <span className="goygoy-winner" key={seat.id}><Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={44}/><strong>{seat.nickname}</strong></span>)}
      </motion.section>}
      <motion.div className="goygoy-actions goygoy-reveal" initial={{opacity:0,y:reducedMotion ? 0 : 8}} animate={{opacity:1,y:0}} transition={{duration:.25}} data-speech-obstacle data-winner={winners.length > 0 || undefined}>
        <div><Trophy size={18} aria-hidden="true"/><strong>{t(winners.length === 0 ? 'goygoyNoVotes' : winners.length === 1 ? 'goygoyWinner' : 'goygoyTiedRound')}</strong>
          {winnerSeats.map(seat => <span className="goygoy-winner" key={seat.id}><Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={28} square/>{seat.nickname}
            <small>+{number.format(round.entries.find(entry => entry.owner === seat.id)?.score ?? 0)}</small></span>)}</div>
        <button className="button secondary" type="button" disabled={busy || !readyAllowed}
          onClick={() => void action({type:'goygoy.ready',ready:!done})}>{t(done ? 'cancelReady' : board.result ? 'continue' : 'goygoyReady')}</button>
      </motion.div>
      <RoundMemes entries={round.entries} situation={round.situation} room={room} open={openMoment} favorites={favorites} winners={winners}/>
      <ul className="goygoy-standings" aria-label={t('scores')}>
        {[...room.players].sort((a,b) => (board.scores[b.id] ?? 0) - (board.scores[a.id] ?? 0))
          .map(seat => <li key={seat.id}><span>{seat.nickname}</span><motion.strong initial={{opacity:.3}} animate={{opacity:1}} transition={{duration:.25}}><ScoreCounter value={board.scores[seat.id] ?? 0} language={language}/></motion.strong></li>)}
      </ul>
    </>}
    {done && board.phase !== 'results' && round && <details className="goygoy-recap" data-speech-obstacle>
      <summary>{t('goygoyLastRound')}</summary>
      <p className="goygoy-highlight-situation">{round.situation.text[language] ?? round.situation.text.tr}</p>
      <RoundMemes entries={round.entries} situation={round.situation} room={room} open={openMoment} favorites={favorites}/>
    </details>}
    {preview && <MemePreview key={`${preview.situation.id}:${preview.meme.id}`} {...preview}
      share={board.phase === 'results' || preview.situation.id !== board.situation.id} command={command} onClose={() => setPreview(undefined)}>
      {board.phase === 'voting' && favorites && activeVote && previewEntry && eligible.has(previewEntry.id) && <button type="button" className="button primary" disabled={busy}
        onClick={async () => { if (await action({type:'goygoy.favorite',entry:previewEntry.id})) setPreview(undefined) }}>{t('goygoyLockVote')} <Check size={16} aria-hidden="true"/></button>}
      {board.phase === 'selection' && !done && board.hand.some(meme => meme.id === preview.meme.id) && <button type="button" className="button primary" disabled={busy}
        onClick={() => void submit(preview.meme.id)}>{t('goygoySendMeme')} <ArrowRight size={17} aria-hidden="true"/></button>}
    </MemePreview>}
  </div>
}
