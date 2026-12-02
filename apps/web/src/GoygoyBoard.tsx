import {useState, type ReactNode} from 'react'
import {ArrowRight, Flag, Star} from 'lucide-react'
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
    <small className="muted">{t('goygoyAttribution')}</small>
  </Dialog>
}

function RoundMemes({entries, room, open}: {
  entries: GoygoyScoredEntry[]; room: RoomView; open: (meme: GoygoyMeme) => void
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' ? 'en' : 'tr'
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
          <MemeArt meme={entry.meme}/><strong>{entry.meme.caption[language]}</strong>
        </button>
        <div className="goygoy-credit">
          {owner && <><Avatar animal={owner.avatar} appearance={owner.avatarStyle} size={25} square/><span>{owner.nickname}</span></>}
          <strong>{best && index === 0 && <Star size={15} aria-hidden="true"/>} {number.format(entry.score)}</strong>
        </div>
        <small className="goygoy-vote-count">{t(entry.qualified ? 'goygoyRatingCount' : 'goygoyNoScore', {count:entry.votes})}</small>
      </li>
    })}
  </ul>
}

export function GoygoyResults({board, room, command}: {board: GoygoyView; room: RoomView; command: RunCommand}) {
  const {t, i18n} = useTranslation()
  const [preview, setPreview] = useState<GoygoyMeme>()
  const best = board.history.flatMap(round => round.entries).filter(entry => entry.qualified)
    .sort((a,b) => b.score - a.score)[0]
  const language = i18n.language === 'en' ? 'en' : 'tr'
  return <div className="goygoy-results">
    {best && <section><h3>{t('goygoyBestMeme')}</h3><RoundMemes entries={[best]} room={room} open={setPreview}/></section>}
    {board.history.map((round, index) => <details key={round.situation.id}>
      <summary>{t('goygoyRound', {round:index + 1, total:board.rounds})} · {round.situation.text[language]}</summary>
      <RoundMemes entries={round.entries} room={room} open={setPreview}/>
    </details>)}
    {preview && <MemePreview meme={preview} command={command} onClose={() => setPreview(undefined)}/>}
  </div>
}

export default function GoygoyBoard({board, room, player, busy, action, command, seats, timer}: {
  board: GoygoyView; room: RoomView; player: string; busy: boolean; action: (action: GoygoyAction) => Promise<boolean>;
  command: RunCommand; seats: ReactNode; timer: ReactNode
}) {
  const {t, i18n} = useTranslation()
  const language = i18n.language === 'en' ? 'en' : 'tr'
  const [preview, setPreview] = useState<GoygoyMeme>()
  const [ratings, setRatings] = useState<Record<string, number | null>>({})
  const done = board.completed.includes(player)
  const eligible = new Set(board.eligible)
  const activeVote = !done && board.eligible.length > 0
  const completeBallot = board.eligible.every(id => Object.hasOwn(ratings, id))
  const round = board.history.at(-1)
  const number = new Intl.NumberFormat(language, {maximumFractionDigits:2})

  return <div className="goygoy-board">
    {seats}
    <section className="goygoy-situation" data-speech-obstacle>
      <div><span>{t('goygoyRound', {round:board.round, total:board.rounds})}</span>{timer}</div>
      <h2>{board.situation.text[language]}</h2>
    </section>
    {board.phase === 'selection' && <>
      <p className="goygoy-instruction" role="status">{t(done ? 'goygoySubmitted' : 'goygoyChoose')}</p>
      {!done && <ul className="goygoy-cards" data-speech-obstacle aria-label={t('goygoyHand')}>
        {board.hand.map(meme => <li key={meme.id}>
          <button className="goygoy-meme" type="button" onClick={() => setPreview(meme)}>
            <MemeArt meme={meme}/><strong>{meme.caption[language]}</strong>
          </button>
        </li>)}
      </ul>}
    </>}
    {board.phase === 'voting' && <>
      <p className="goygoy-instruction" role="status">{t(activeVote ? 'goygoyVoteHelp' : 'goygoyWaitVotes')}</p>
      <ul className="goygoy-cards" data-speech-obstacle aria-label={t('goygoyPhase_voting')}>
        {board.entries.map(entry => <li key={entry.id}>
          <button className="goygoy-meme" type="button" onClick={() => setPreview(entry.meme)}>
            <MemeArt meme={entry.meme}/><strong>{entry.meme.caption[language]}</strong>
          </button>
          {!eligible.has(entry.id) ? <small>{t('goygoyYourMeme')}</small> : <label className="goygoy-rating">
            <span aria-hidden="true"><Star size={15}/></span>
            <select disabled={done || busy} aria-label={t('goygoyRating', {caption:entry.meme.caption[language]})}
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
        </li>)}
      </ul>
      {activeVote && <button className="button primary goygoy-confirm" type="button" disabled={busy || !completeBallot}
        onClick={() => void action({type:'goygoy.vote', ratings:board.eligible.map(entry => ({entry, rating:ratings[entry]!}))})}>
        {t('goygoySendVotes')} <ArrowRight size={17} aria-hidden="true"/>
      </button>}
    </>}
    {board.phase === 'results' && round && <>
      <RoundMemes entries={round.entries} room={room} open={setPreview}/>
      <ul className="goygoy-standings" aria-label={t('scores')}>
        {room.players.map(seat => <li key={seat.id}><span>{seat.nickname}</span><strong>{number.format(board.scores[seat.id] ?? 0)}</strong></li>)}
      </ul>
      <button className="button secondary goygoy-confirm" type="button" disabled={busy || done}
        onClick={() => void action({type:'goygoy.ready'})}>{t(done ? 'goygoyWaiting' : 'goygoyReady')}</button>
    </>}
    {preview && <MemePreview meme={preview} command={command} onClose={() => setPreview(undefined)}>
      {board.phase === 'selection' && !done && <button type="button" className="button primary" disabled={busy}
        onClick={async () => { if (await action({type:'goygoy.submit', card:preview.id})) setPreview(undefined) }}>
        {t('goygoySendMeme')} <ArrowRight size={17} aria-hidden="true"/>
      </button>}
    </MemePreview>}
  </div>
}
