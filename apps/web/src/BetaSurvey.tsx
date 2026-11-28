import {useState} from 'react'
import {useTranslation} from 'react-i18next'

const questions = ['understand','controls','chat','meeting','replay','recommend'] as const
type Question = typeof questions[number]

export default function BetaSurvey({roomId,resultVersion,onSent}:{roomId:string;resultVersion:number;onSent:()=>void}) {
  const {t} = useTranslation()
  const [answers,setAnswers] = useState<Partial<Record<Question,boolean>>>({})
  const [text,setText] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  return <form className="form-stack survey-fields" onSubmit={async event => {
    event.preventDefault()
    if (busy || (!Object.keys(answers).length && !text.trim())) return
    setBusy(true)
    setError(false)
    try {
      const result = await fetch('/api/beta/feedback', {method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({kind:'survey',roomId,resultVersion,answers,text:text.trim() || undefined})})
      if (!result.ok && result.status !== 409) throw new Error('feedback_failed')
      onSent()
    } catch {
      setError(true)
    } finally { setBusy(false) }
  }}>
    <p className="muted">{t('surveyIntro')}</p>
    {questions.map(question => <label className="field" key={question}>
      <span>{t(`survey_${question}`)}</span>
      <select value={answers[question] === undefined ? '' : String(answers[question])} onChange={event => {
        const value = event.target.value
        setAnswers(previous => {
          const next = {...previous}
          if (!value) delete next[question]
          else next[question] = value === 'true'
          return next
        })
      }}>
        <option value="">{t('surveySkip')}</option>
        <option value="true">{t('surveyYes')}</option>
        <option value="false">{t('surveyNo')}</option>
      </select>
    </label>)}
    <label className="field"><span>{t('surveyText')}</span><textarea maxLength={800} rows={3} value={text} onChange={event=>setText(event.target.value)}/></label>
    <button className="button primary" disabled={busy || (!Object.keys(answers).length && !text.trim())}>{t('sendMessage')}</button>
    {error && <p role="alert">{t('error')}</p>}
  </form>
}
