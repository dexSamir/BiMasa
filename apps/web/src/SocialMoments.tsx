import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Check, Dice5, Ellipsis, Flame, GitFork, Heart, Laugh, MessageCircle, MessagesSquare, Send, Smile, Sparkles, Target, Undo2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { challengeById, challengeCategories } from '@bimasa/i18n/challenges'
import { challengeEmojis, tableReactions as expression, type ChallengeAnswer, type Command, type Language, type RoomView, type Seat } from '@bimasa/shared'
import type { RunCommand } from './Conversation'
import './social-moments.css'
import {motion,useReducedMotion} from 'motion/react'

const languageName: Record<string, string> = { tr:'Türkçe', az:'Azərbaycanca', en:'English' }
const categoryIcons = {
  'get-to-know': MessagesSquare, fun: Laugh, dilemma: GitFork, prediction: Target, dare: Flame, surprise: Dice5,
}

export function CompactAnswer({children,compact=true}:{children:ReactNode;compact?:boolean}) {
  const {t}=useTranslation()
  const reduce=useReducedMotion()
  const [expanded,setExpanded]=useState(false)
  const id=useId()
  if(!compact)return children
  return <div className="compact-answer">
    <button type="button" className="quiet-button compact-answer-toggle" aria-expanded={expanded} aria-controls={id}
      onClick={()=>setExpanded(value=>!value)}><MessageCircle size={16}/>{t('reply')}<ChevronDown size={14} style={{rotate:expanded?'180deg':'0deg'}}/></button>
    <motion.div id={id} initial={false} animate={{height:expanded?'auto':0,opacity:expanded?1:0}} transition={{duration:reduce?0:.18}}
      aria-hidden={!expanded} inert={!expanded} className="compact-answer-body">{children}</motion.div>
  </div>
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

function ActivityChoices({ options, prediction, busy, submit }: {
  options?: readonly string[]; prediction: boolean; busy: boolean; submit: (answer: ChallengeAnswer) => Promise<boolean>
}) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState<number>()
  const [emojis, setEmojis] = useState<typeof challengeEmojis[number][]>([])
  const [error, setError] = useState(false)
  const answer: ChallengeAnswer | undefined = options
    ? choice === undefined ? undefined : {choice}
    : emojis.length === 3 ? {emojis} : undefined

  return <form className="challenge-response" onSubmit={async event => {
    event.preventDefault()
    if (answer && !busy) setError(!await submit(answer))
  }}>
    {options ? <div className="challenge-options" role="group" aria-label={t('momentQuickAnswers')}>
      {options.map((option, index) => <button type="button" key={option} className="button secondary"
        disabled={busy} aria-pressed={choice === index} onClick={() => setChoice(index)}>{option}</button>)}
    </div> : <>
      <div className="challenge-emoji-preview">
        <span role="status">{t('challengeEmojiCount', {count:emojis.length})} {emojis.join(' ')}</span>
        <button className="icon-button" type="button" aria-label={t('challengeEmojiUndo')} disabled={busy || !emojis.length}
          onClick={() => setEmojis(current => current.slice(0, -1))}><Undo2 size={16} aria-hidden="true"/></button>
      </div>
      <div className="challenge-emojis" role="group" aria-label={t('momentAnswerEmoji')}>
        {challengeEmojis.map(emoji => <button type="button" key={emoji} className="button secondary"
          disabled={busy || emojis.length >= 3} onClick={() => setEmojis(current => [...current, emoji])}>{emoji}</button>)}
      </div>
    </>}
    <button className="button primary challenge-submit" disabled={busy || !answer}>
      {prediction ? <Check size={16} aria-hidden="true"/> : <Send size={16} aria-hidden="true"/>}
      {t(prediction ? 'challengeLockChoice' : 'momentShareAnswer')}
    </button>
    {error && <p className="form-error" role="alert">{t('error')}</p>}
  </form>
}

export function AftergameChallenge({ room, player, language, command, showAnswers, busy }: {
  room: RoomView; player: string; language: Language; command: RunCommand; showAnswers: () => void; busy: boolean
}) {
  const { t } = useTranslation()
  const heading = useId()
  const panel = useRef<HTMLElement>(null)
  const headingElement = useRef<HTMLHeadingElement>(null)
  const [dismissedMatch, setDismissedMatch] = useState<string>()
  const [categoryMenu, setCategoryMenu] = useState<string>()
  const view = room.aftergameChallenge
  const [completion, setCompletion] = useState<string>()
  const previousStage = useRef<string | undefined>(undefined)
  useEffect(() => {
    const key = view?.challengeId
    if (view?.stage === 'shared' && view.submitted && [`${key}:active:false`, `${key}:active:true`, `${key}:shared:false`].includes(previousStage.current ?? '')) {
      setCompletion(key)
      const timer = setTimeout(() => setCompletion(undefined), 2200)
      previousStage.current = `${key}:${view.stage}:${view.submitted}`
      return () => clearTimeout(timer)
    }
    previousStage.current = `${key}:${view?.stage}:${view?.submitted}`
  }, [view?.challengeId, view?.stage, view?.submitted])
  if (!view) return null
  const { matchId, challengeId } = view
  const prompt = view.promptId ? challengeById[view.promptId] : undefined
  const chosen = room.players.find(seat => seat.id === view.responder)
  const nextController = room.players.find(seat => seat.id === view.nextController)
  const canChoose = view.nextController === player
  const picking = canChoose && (!challengeId || categoryMenu === challengeId)
  async function act(action: Command) {
    const focusedInside = panel.current?.contains(document.activeElement)
    const ok = await command(action)
    if (ok && focusedInside) requestAnimationFrame(() => {
      if (document.activeElement === document.body) headingElement.current?.focus({preventScroll:true})
    })
    return ok
  }
  const opt = (participating: boolean, volunteer = false) => act({ type:'challenge.opt', matchId, participating, volunteer })
  const options = prompt?.quickAnswers?.[language]
  const predicting = prompt?.format === 'prediction'
  const sharingCounts = Boolean(view.choiceCounts?.some(count => count > 0))

  let detail: ReactNode
  if (dismissedMatch === matchId) {
    detail = <button type="button" className="quiet-button challenge-leading-action" disabled={busy}
      onClick={async () => { if (await opt(true)) setDismissedMatch(undefined) }}>{t('challengeJoin')}</button>
  } else if (!view.optedIn) {
    detail = <div className="challenge-invitation-actions">
      <button type="button" className="button secondary" title={t('challengeInvite')} disabled={busy} onClick={() => void opt(true)}>{t('challengeJoin')}</button>
      <details className="challenge-invite-options"><summary aria-label={t('challengeOptions')} title={t('challengeOptions')}><Ellipsis size={18}/></summary>
        <div>{view.canVolunteer && <button type="button" className="quiet-button" disabled={busy} onClick={() => void opt(true, true)}>{t('challengeVolunteer')}</button>}
          <button type="button" className="quiet-button" onClick={() => setDismissedMatch(matchId)}>{t('challengeDecline')}</button></div>
      </details>
    </div>
  } else if (view.stage === 'shared' && view.submitted && categoryMenu !== challengeId) {
    detail = <div className="challenge-completed">
      {view.reveal && options && <p className="challenge-result-note"><strong>{t(view.reveal.guess === view.reveal.preference ? 'challengeGuessMatched' : 'challengeGuessDifferent')}</strong><small>{t('challengeGuessLabel')}: {options[view.reveal.guess]} · {t('challengePreferenceLabel')}: {options[view.reveal.preference]}</small></p>}
      {completion === challengeId && <p role="status"><Check size={16} aria-hidden="true"/>{t('challengeShared')}</p>}
      <div className="moment-options">
        <button type="button" className="quiet-button" onClick={showAnswers}><MessageCircle size={16} aria-hidden="true"/>{t('challengeDiscuss')}</button>
        {canChoose && <button type="button" className="quiet-button" disabled={busy} onClick={() => setCategoryMenu(challengeId)}><Dice5 size={16} aria-hidden="true"/>{t('challengeNextCategory')}</button>}
      </div>
    </div>
  } else if (picking) {
    detail = <>{view.stage === 'skipped' && <p className="muted" role="status">{t('challengeSkipped')}</p>}
      <div className="challenge-categories" role="group" aria-label={t('challengePickCategory')}>
      {[...challengeCategories, 'surprise' as const].map(category => {
        const Icon = categoryIcons[category]
        return <button type="button" key={category} className="button secondary" disabled={busy}
          onClick={() => void act({ type:'challenge.select', matchId, category, after:challengeId })}>
          <Icon size={22} aria-hidden="true"/>{t(`challengeCategory_${category}`)}
        </button>
      })}
    </div></>
  } else if (prompt && challengeId && (view.stage === 'active' || view.stage === 'shared')) {
    const submit = (answer: ChallengeAnswer) => act({ type:'challenge.answer', matchId, challengeId, ...answer })
    const textResponse = prompt.format === 'text' || prompt.format === 'creative'
    detail = <>
      <div className="challenge-prompt">
        <span className="challenge-kicker">{t(`challengeCategory_${prompt.category}`)}</span>
        <p className="challenge-question">{prompt.text[language]}</p>
      </div>
      {predicting && view.stage === 'active' && <p className="muted" role="status">
        {view.submitted ? t('challengePredictionSubmitted')
          : view.canAnswer && chosen ? t(view.controller === player ? 'challengeGuessRole' : 'challengePreferenceRole', {name:chosen.nickname})
            : t('challengePredictionWaiting')}
      </p>}
      {view.stage === 'active' && !predicting && !view.canAnswer && chosen && <p className="muted">{t('challengeResponder', {name:chosen.nickname})}</p>}
      {view.reveal && options && <div className="challenge-reveal" role="status">
        <strong>{t(view.reveal.guess === view.reveal.preference ? 'challengeGuessMatched' : 'challengeGuessDifferent')}</strong>
        <dl>
          <div><dt>{t('challengeGuessLabel')}</dt><dd>{options[view.reveal.guess]}</dd></div>
          <div><dt>{t('challengePreferenceLabel')}</dt><dd>{options[view.reveal.preference]}</dd></div>
        </dl>
      </div>}
      {sharingCounts && options && <ul className="challenge-counts" aria-label={t('challengeCompare')}>
        {options.map((option, index) => <li key={option}><span>{option}</span><strong>{view.choiceCounts?.[index] ?? 0}</strong></li>)}
      </ul>}
      {view.canAnswer && (textResponse
        ? <CompactAnswer key={challengeId}><MomentAnswer choices={options} draftKey={`bimasa.challenge.${player}.${matchId}.${challengeId}`} share={text => submit({text})}/></CompactAnswer>
        : <ActivityChoices key={challengeId} options={options} prediction={predicting} busy={busy} submit={submit}/>)}
      {view.submitted && !predicting && <p className="muted" role="status">{t('challengeShared')}</p>}
      <div className="moment-options challenge-actions">
        {view.stage === 'shared' && <button type="button" className="button secondary" onClick={showAnswers}><MessageCircle size={16} aria-hidden="true"/>{t('challengeDiscuss')}</button>}
        {view.stage === 'shared' && canChoose && <button type="button" className="quiet-button" onClick={() => setCategoryMenu(challengeId)}>{t('challengeNextCategory')}</button>}
        {view.canReroll && <button type="button" className="quiet-button" disabled={busy} onClick={() => void act({ type:'challenge.reroll', matchId, challengeId })}>
          <Dice5 size={16} aria-hidden="true"/>{t('challengeAnother')}
        </button>}
        {view.canSkip && <button type="button" className="quiet-button" disabled={busy} onClick={() => void act({ type:'challenge.skip', matchId, challengeId })}>{t('promptSkip')}</button>}
      </div>
    </>
  } else {
    detail = <p className="muted" role="status">{view.stage === 'skipped' ? t('challengeSkipped')
      : nextController ? t('challengeChoosing', {name:nextController.nickname}) : t('challengeWaiting')}</p>
  }

  return <section className="moment-card challenge-card" data-invitation={!view.optedIn || dismissedMatch === matchId || undefined} aria-labelledby={heading} ref={panel}>
    <header className="challenge-heading">
      <span className="challenge-mark"><Sparkles size={21} aria-hidden="true"/></span>
      <h2 id={heading} ref={headingElement} tabIndex={-1}>{t('challengeTitle')}</h2>
      {view.optedIn && dismissedMatch !== matchId && <button className="quiet-button moment-decline" type="button" disabled={busy}
        aria-label={t('challengeLeave')} title={t('challengeLeave')}
        onClick={async () => { if (await opt(false)) setDismissedMatch(matchId) }}>
        <X size={17} aria-hidden="true"/><span>{t('challengeLeave')}</span>
      </button>}
    </header>
    {detail}
  </section>
}
