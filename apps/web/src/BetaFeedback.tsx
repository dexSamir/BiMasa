import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function BetaFeedback() {
  const { t } = useTranslation()
  const [kind, setKind] = useState('feedback')
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const request = useRef<{ id: string; body: string; busy: boolean }>(null)
  const hint = useId()
  const message = text.trim()
  const sending = state === 'sending'

  if (state === 'sent') return <p role="status">{t('betaThanks')}</p>
  return <form className="form-stack" aria-busy={sending} onSubmit={async event => {
    event.preventDefault()
    if (request.current?.busy || message.length < 10 || message.length > 1200) return
    const body = JSON.stringify({kind, text:message})
    const attempt = request.current?.body === body
      ? request.current : {id:crypto.randomUUID(), body, busy:false}
    request.current = attempt
    attempt.busy = true
    setError('')
    setState('sending')
    try {
      const response = await fetch('/api/beta/feedback', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({kind, text:message, requestId:attempt.id}),
      })
      if (!response.ok) {
        setError(response.status === 429 ? 'rate_limit' : 'betaSendFailed')
        setState('idle')
        return
      }
      setState('sent')
    } catch {
      setError('betaSendFailed')
      setState('idle')
    } finally {
      attempt.busy = false
    }
  }}>
    <label className="field"><span>{t('betaCategory')}</span>
      <select value={kind} disabled={sending} onChange={event => setKind(event.target.value)}>
        <option value="feedback">{t('betaSuggestion')}</option>
        <option value="bug">{t('betaBug')}</option>
      </select>
    </label>
    <label className="field"><span>{t('findMessage')}</span>
      <textarea rows={5} value={text} onChange={event => setText(event.target.value)}
        aria-describedby={hint} minLength={10} maxLength={1200} required disabled={sending}/>
      <small className="muted" id={hint}>{t('betaMessageHint')}</small>
    </label>
    {error && <p className="form-error" role="alert">{t(error)}</p>}
    <button className="button primary" disabled={sending || message.length < 10}>{t(sending ? 'betaSending' : 'sendMessage')}</button>
  </form>
}
