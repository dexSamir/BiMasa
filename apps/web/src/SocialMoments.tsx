import { useId, useState, type ReactNode } from 'react'
import { Brain, Dice5, Flame, Heart, Laugh, MessageCircle, MessagesSquare, Send, Smile, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { challengeById, challengeCategories } from '@bimasa/i18n/challenges'
import { tableReactions as expression, type Language, type RoomView, type Seat } from '@bimasa/shared'
import type { RunCommand } from './Conversation'
import './social-moments.css'

const languageName: Record<string, string> = { tr:'Türkçe', az:'Azərbaycanca', en:'English' }
const categoryIcons = {
  'get-to-know': MessagesSquare, fun: Laugh, confession: Heart, thoughtful: Brain, dare: Flame, surprise: Dice5,
}

export function MomentAnswer({ choices, share, draftKey }: {
  choices?: readonly string[]
  share: (text: string) => Promise<boolean>
  draftKey: string
}) {
  const { t } = useTranslation()
  const field = useId()
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey) ?? '')
  const [emoji, setEmoji] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  function update(value: string) {
    setText(value)
    if (value) sessionStorage.setItem(draftKey, value)
    else sessionStorage.removeItem(draftKey)
  }

  return <form className="moment-answer" onSubmit={async event => {
    event.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true)
    setError(false)
    try {
      if (await share(text.trim())) {
        update('')
        setEmoji(false)
      } else setError(true)
    } catch { setError(true) }
    finally { setBusy(false) }
  }}>
    {Boolean(choices?.length) && <div className="moment-options" aria-label={t('momentQuickAnswers')} role="group">
      {choices?.map(choice => <button type="button" key={choice} disabled={busy} className="button secondary"
        aria-pressed={text === choice} onClick={() => update(choice)}>{choice}</button>)}
    </div>}
    <label className="moment-answer-label" htmlFor={field}>{t('momentYourAnswer')}</label>
    <div className="moment-composer">
      <input id={field} value={text} maxLength={400} readOnly={busy} onChange={event => update(event.target.value)} autoComplete="off"/>
      <button type="button" className="icon-button" disabled={busy} aria-label={t('momentAnswerEmoji')} aria-expanded={emoji} onClick={() => setEmoji(current => !current)}><Smile size={18}/></button>
      <button className="button primary" disabled={busy || !text.trim()}><Send size={16} aria-hidden="true"/>{t('momentShareAnswer')}</button>
    </div>
    {emoji && <div className="moment-options" aria-label={t('momentAnswerEmoji')} role="group">
      {expression.map(symbol => <button type="button" key={symbol} className="icon-button" onClick={() => {
        if (text.length + symbol.length <= 400) update(text + symbol)
        setEmoji(false)
      }}>{symbol}</button>)}
    </div>}
    {error && <p role="status" className="muted">{t('messageNotSent')}</p>}
  </form>
}

export function CommonGround({ room }: { room: RoomView }) {
  const { t } = useTranslation()
  const common = room.socialMoments?.commonGround
  const name = room.players.find(seat => seat.id === common?.player)?.nickname
  if (!common || !name) return null
  const value = common.kind === 'game' ? t(common.value) : common.kind === 'language' ? languageName[common.value] ?? common.value : common.value
  return <p className="moment-common"><Heart size={15} aria-hidden="true"/>
    <span>{t(`momentCommon_${common.kind}`, { name, value })}</span>
  </p>
}

export function PlayerReactions({ target, command }: { target: Seat; command: RunCommand }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState('')
  return <div className="moment-reaction-picker">
    <div className="moment-options" role="group" aria-label={t('momentReactTo', { name: target.nickname })}>
      {expression.map(reaction => <button type="button" className="icon-button" key={reaction} disabled={busy}
        aria-label={t('momentSendReaction', { reaction })} onClick={async () => {
          setBusy(true)
          try {
            setReceipt(t(await command({ type:'social.react', player:target.id, reaction }) ? 'momentReactionSent' : 'error'))
          } finally { setBusy(false) }
        }}>{reaction}</button>)}
    </div>
    {receipt && <small role="status">{receipt}</small>}
  </div>
}

export function AftergameChallenge({ room, player, language, command, openChat, busy }: {
  room: RoomView; player: string; language: Language; command: RunCommand; openChat: () => void; busy: boolean
}) {
  const { t } = useTranslation()
  const heading = useId()
  const [dismissedMatch, setDismissedMatch] = useState<string>()
  const view = room.aftergameChallenge
  if (!view) return null
  const { matchId, challengeId } = view
  if (view.stage === 'skipped') return null
  if (dismissedMatch === matchId) return <button type="button" className="quiet-button"
    onClick={() => setDismissedMatch(undefined)}><Sparkles size={16}/>{t(view.sharedTable ? 'challengeSharedTitle' : 'challengeTitle')}</button>
  const prompt = view.promptId ? challengeById[view.promptId] : undefined
  const choice = view.controller === player
  const chosen = room.players.find(seat => seat.id === view.responder)
  const controller = room.players.find(seat => seat.id === view.controller)
  const opt = (participating: boolean, volunteer = false) => command({ type: 'challenge.opt', matchId, participating, volunteer })
  let detail: ReactNode
  if (!view.optedIn) {
    detail = <>
      <p>{t('challengeInvite')}</p>
      <div className="moment-options">
        <button type="button" className="button primary" disabled={busy} onClick={() => void opt(true)}>{t('challengeJoin')}</button>
        {view.canVolunteer && <button type="button" className="button secondary" disabled={busy} onClick={() => void opt(true, true)}>{t('challengeVolunteer')}</button>}
        <button type="button" className="quiet-button" onClick={() => setDismissedMatch(matchId)}>{t('challengeDecline')}</button>
      </div>
    </>
  } else if (prompt && challengeId && (view.stage === 'active' || view.stage === 'shared')) {
    detail = <>
      <p className="challenge-question">{prompt.text[language]}</p>
      {view.stage === 'active' && chosen && chosen.id !== player && <p className="muted">{t('challengeResponder', { name:chosen.nickname })}</p>}
      {view.canAnswer && <MomentAnswer key={challengeId} choices={prompt.quickAnswers?.[language]} draftKey={`bimasa.challenge.${player}.${matchId}.${challengeId}`} share={async text => {
        const ok = await command({ type:'challenge.answer', matchId, challengeId, text })
        if (ok) openChat()
        return ok
      }}/>}
      <div className="moment-options">
        {view.stage === 'shared' && <button type="button" className="button secondary" onClick={openChat}><MessageCircle size={16}/>{t('challengeDiscuss')}</button>}
        {view.stage === 'active' && chosen?.id === player && <>
          <button type="button" className="quiet-button" disabled={busy} onClick={() => void command({ type:'challenge.reroll', matchId, challengeId })}><Dice5 size={16}/>{t('challengeAnother')}</button>
          <button type="button" className="quiet-button" disabled={busy} onClick={() => void command({ type:'challenge.skip', matchId, challengeId })}>{t('promptSkip')}</button>
        </>}
      </div>
    </>
  } else if (choice) {
    detail = <div className="challenge-categories" role="group" aria-label={t('challengePickCategory')}>
      {[...challengeCategories, 'surprise' as const].map(category => {
        const Icon = categoryIcons[category]
        return <button type="button" key={category} className="button secondary" disabled={busy}
          onClick={() => void command({ type:'challenge.select', matchId, category })}><Icon size={21} aria-hidden="true"/>{t(`challengeCategory_${category}`)}</button>
      })}
    </div>
  } else {
    detail = <p className="muted">{controller ? t('challengeChoosing', { name:controller.nickname }) : t('challengeWaiting')}</p>
  }

  return <section className="moment-card challenge-card" aria-labelledby={heading}>
    <h2 id={heading}><Sparkles size={19} aria-hidden="true"/>{t(view.sharedTable ? 'challengeSharedTitle' : 'challengeTitle')}</h2>
    {detail}
    {view.optedIn && <button className="quiet-button moment-decline" type="button" disabled={busy}
      onClick={async () => { if (await opt(false)) setDismissedMatch(matchId) }}>{t('challengeLeave')}</button>}
  </section>
}
