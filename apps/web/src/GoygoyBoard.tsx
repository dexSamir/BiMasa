import {useEffect, useRef, useState, type ReactNode} from 'react'
import {ArrowRight, Check, Flag, Maximize2, Star, Trophy} from 'lucide-react'
import {animate} from 'motion/mini'
import {useTranslation} from 'react-i18next'
import {roomResultPlayers, type GoygoyAction, type GoygoyMeme, type GoygoyScoredEntry, type GoygoyView, type RoomView} from '@bimasa/shared'
import {Avatar} from './Avatar'
import {Dialog} from './Dialog'
import type {RunCommand} from './Conversation'
import './goygoy.css'

function MemeArt({meme, preview = false}: {meme: GoygoyMeme; preview?: boolean}) {
  const {t} = useTranslation()
  const [failedAsset, setFailedAsset] = useState<string>()
  if (failedAsset === meme.asset) return <span className="goygoy-image-unavailable">{t('goygoyAssetUnavailable')}</span>
  return <img src={meme.asset} width={320} height={240} loading={preview ? 'eager' : 'lazy'} decoding="async"
    alt="" onError={() => setFailedAsset(meme.asset)}/>
}

function MemePreview({meme, command, onClose, children}: {
  meme: GoygoyMeme; command: RunCommand; onClose: () => void; children?: ReactNode
}) {
  const {t, i18n} = useTranslation()
  const [reported, setReported] = useState(false)
  const [reporting, setReporting] = useState(false)
  return <Dialog title={meme.caption[i18n.language === 'en' ? 'en' : 'tr']} className="goygoy-preview" onClose={onClose}>
    <MemeArt meme={meme} preview/>
    <div className="goygoy-preview-actions">
      {children}
      <button type="button" className="quiet-button" disabled={reported || reporting} onClick={async () => {
        setReporting(true)
        try { setReported(await command({type:'goygoy.report', card:meme.id})) }
        finally { setReporting(false) }
      }}><Flag size={16} aria-hidden="true"/>{t(reported ? 'goygoyReported' : 'goygoyReport')}</button>
    </div>
    {meme.credit && <a className="quiet-button goygoy-source" href={meme.credit.url} target="_blank" rel="noreferrer">{meme.credit.text}</a>}
    {meme.asset.startsWith('/goygoy/v1/') && <small className="muted">{t('goygoyAttribution')}</small>}
  </Dialog>
}

function RoundMemes({entries, room, open, favorites}: {
  entries: GoygoyScoredEntry[]; room: RoomView; open: (meme: GoygoyMeme) => void; favorites: boolean
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  const number = new Intl.NumberFormat(language, {maximumFractionDigits:2})
  const sorted = [...entries].sort((a,b) => b.score - a.score)
  const players = roomResultPlayers(room)
  if (!sorted.length) return <p className="muted">{t('goygoyNoSubmissions')}</p>
  return <ul className="goygoy-cards goygoy-revealed" data-speech-obstacle>
    {sorted.map((entry, index) => {
      const owner = players.find(seat => seat.id === entry.owner)
      const best = entry.qualified && entry.score === sorted[0]?.score
      return <li key={entry.id} data-best={best || undefined}>
        <button type="button" className="goygoy-meme" onClick={() => open(entry.meme)}>
          <MemeArt meme={entry.meme}/><strong>{(entry.meme.caption[language] ?? entry.meme.caption.tr)}</strong>
        </button>
        <div className="goygoy-credit">
          {owner && <><Avatar animal={owner.avatar} appearance={owner.avatarStyle} size={25} square/><span>{owner.nickname}</span></>}
          <strong>{best && index === 0 && <Star size={15} aria-hidden="true"/>} {number.format(entry.score)}</strong>
        </div>
        <small className="goygoy-vote-count">{t(favorites || entry.qualified ? 'goygoyRatingCount' : 'goygoyNoScore', {count:entry.votes})}</small>
      </li>
    })}
  </ul>
}

export function GoygoyResults({board, room, command}: {board: GoygoyView; room: RoomView; command: RunCommand}) {
  const {t, i18n} = useTranslation()
  const [preview, setPreview] = useState<GoygoyMeme>()
  const scored = board.history.flatMap(round => round.entries).filter(entry => entry.qualified)
  const highest = Math.max(0, ...scored.map(entry => entry.score))
  const best = scored.filter(entry => entry.score === highest)
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  return <div className="goygoy-results">
    {best.length > 0 && <section><h3>{t('goygoyBestMemes', {count:best.length})}</h3><RoundMemes entries={best} room={room} open={setPreview} favorites={board.rule === "goygoy-2"}/></section>}
    {board.history.map((round, index) => <details key={round.situation.id}>
      <summary>{t('goygoyRound', {round:index + 1, total:board.rounds})} · {round.situation.text[language] ?? round.situation.text.tr}</summary>
      <RoundMemes entries={round.entries} room={room} open={setPreview} favorites={board.rule === "goygoy-2"}/>
    </details>)}
    {preview && <MemePreview meme={preview} command={command} onClose={() => setPreview(undefined)}/>}
  </div>
}

function PlayableMeme({meme, label, selected, choose, open, disabled, children}: {
  meme: GoygoyMeme; label: string; selected?: boolean;
  choose?: () => void; open: () => void; disabled?: boolean; children?: ReactNode
}) {
  return <li data-picked={selected || undefined}>
    <button type="button" className="goygoy-meme" aria-pressed={choose ? Boolean(selected) : undefined}
      onClick={choose ?? open} disabled={Boolean(choose && disabled)}>
      <MemeArt meme={meme}/><strong>{label}</strong>
      {selected && <span className="goygoy-selected"><Check size={13} aria-hidden="true"/></span>}
    </button>
    {children}
  </li>
}

export default function GoygoyBoard({board, room, player, busy, action, command, seats, timer}: {
  board: GoygoyView; room: RoomView; player: string; busy: boolean; action: (action: GoygoyAction) => Promise<boolean>;
  command: RunCommand; seats: ReactNode; timer: ReactNode
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'
  const [preview, setPreview] = useState<GoygoyMeme>()
  const [picked, setPicked] = useState<string>()
  const reveal = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!reveal.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = animate(reveal.current, {opacity:[.65,1], transform:['translateY(4px)','none']}, {duration:.18})
    return () => animation.stop()
  }, [board.phase])
  const [ratings, setRatings] = useState<Record<string, number | null>>({})
  const favorites = board.rule === 'goygoy-2'
  const done = board.completed.includes(player)
  const eligible = new Set(board.eligible)
  const activeVote = !done && eligible.size > 0
  const completeBallot = board.eligible.every(id => Object.hasOwn(ratings, id))
  const round = board.history.at(-1)
  const winners = board.roundResult?.winners ?? []
  const winnerLabels = room.players.filter(seat => winners.includes(seat.id)).map(seat => seat.nickname)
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
    <section className="goygoy-situation" data-speech-obstacle>
      <div><span>{t('goygoyRound', {round:board.round, total:board.rounds})}</span>{timer}</div>
      <span className="goygoy-situation-mark" aria-hidden="true">BiMasa · GOYGOY</span>
      <h2>{board.situation.text[language] ?? board.situation.text.tr}</h2>
    </section>
    <div className="goygoy-submissions" aria-hidden="true">{board.phase === 'selection' && board.completed.map(id => <span className="goygoy-card-back" key={id}>✦</span>)}</div>
    </div>
    {board.phase === 'selection' && <>
      <div className="goygoy-actions" data-speech-obstacle>
        <p className="goygoy-instruction" role="status">{t(done ? 'goygoySubmitted' : 'goygoyChoose')}</p>
        {!done && <div className="actions">{previewButton}
          <button className="button primary" type="button" disabled={!picked || busy}
            onClick={() => { if (picked) void submit(picked) }}>{t('goygoySendMeme')}<ArrowRight size={17} aria-hidden="true"/></button>
        </div>}
      </div>
      {!done && <ul className="goygoy-cards goygoy-hand" data-speech-obstacle aria-label={t('goygoyHand')}>
        {board.hand.map(meme => <PlayableMeme key={meme.id} meme={meme} label={(meme.caption[language] ?? meme.caption.tr)}
          selected={picked === meme.id} disabled={busy} choose={() => setPicked(meme.id)} open={() => setPreview(meme)}/>)}
      </ul>}
    </>}
    {board.phase === 'voting' && <>
      <div className="goygoy-actions" data-speech-obstacle>
        <p className="goygoy-instruction" role="status">{t(activeVote ? favorites ? 'goygoyFavoriteHelp' : 'goygoyVoteHelp' : 'goygoyWaitVotes')}</p>
        {activeVote && favorites && <div className="actions">{previewButton}
          <button className="quiet-button" type="button" disabled={busy}
            onClick={() => void action({type:'goygoy.favorite', entry:null})}>{t('goygoySkipVote')}</button>
          <button className="button primary" type="button" disabled={busy || !picked}
            onClick={() => { if (picked) void action({type:'goygoy.favorite', entry:picked}) }}>
            {t('goygoyLockVote')}<Check size={16} aria-hidden="true"/>
          </button>
        </div>}
      </div>
      <ul className="goygoy-cards goygoy-ballot" data-speech-obstacle aria-label={t(phaseLabel)}>
        {board.entries.map(entry => <PlayableMeme key={entry.id} meme={entry.meme} label={(entry.meme.caption[language] ?? entry.meme.caption.tr)}
          selected={favorites && picked === entry.id} disabled={busy} choose={favorites && activeVote && eligible.has(entry.id) ? () => setPicked(entry.id) : undefined}
          open={() => setPreview(entry.meme)}>
          {!eligible.has(entry.id) ? <small>{t('goygoyYourMeme')}</small> : !favorites && <label className="goygoy-rating">
            <Star size={15} aria-hidden="true"/>
            <select disabled={done || busy} aria-label={t('goygoyRating', {caption:(entry.meme.caption[language] ?? entry.meme.caption.tr)})}
              value={ratings[entry.id] === null ? 'skip' : ratings[entry.id] ?? ''}
              onChange={event => {
                const value = event.currentTarget.value
                setRatings(previous => {
                  const next = {...previous}
                  if (!value) delete next[entry.id]
                  else next[entry.id] = value === 'skip' ? null : Number(value)
                  return next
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
      <div ref={reveal} className="goygoy-actions goygoy-reveal" data-speech-obstacle data-winner={winners.length > 0 || undefined}>
        <div><Trophy size={18} aria-hidden="true"/><strong>{t(winners.length === 0 ? 'goygoyNoVotes' : winners.length === 1 ? 'goygoyWinner' : 'goygoyTiedRound')}</strong>
          {winnerLabels.length > 0 && <span>{winnerLabels.join(' · ')}</span>}</div>
        <button className="button secondary" type="button" disabled={busy || done}
          onClick={() => void action({type:'goygoy.ready'})}>{t(done ? 'goygoyWaiting' : 'goygoyReady')}</button>
      </div>
      <RoundMemes entries={round.entries} room={room} open={setPreview} favorites={favorites}/>
      <ul className="goygoy-standings" aria-label={t('scores')}>
        {[...room.players].sort((a,b) => (board.scores[b.id] ?? 0) - (board.scores[a.id] ?? 0))
          .map(seat => <li key={seat.id}><span>{seat.nickname}</span><strong>{number.format(board.scores[seat.id] ?? 0)}</strong></li>)}
      </ul>
    </>}
    {preview && <MemePreview key={preview.id} meme={preview} command={command} onClose={() => setPreview(undefined)}>
      {board.phase === 'selection' && !done && <button type="button" className="button primary" disabled={busy}
        onClick={() => void submit(preview.id)}>{t('goygoySendMeme')} <ArrowRight size={17} aria-hidden="true"/></button>}
    </MemePreview>}
  </div>
}
