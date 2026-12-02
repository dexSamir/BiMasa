import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChallengePreview } from '@bimasa/shared'
import { preloadTable } from './table-loading'

type Preview = { status: 'loading' } | { status: 'ready'; value: ChallengePreview } | { status: 'error'; key: string }

export function ChallengeAccept({ code, roomId, busy, accept, practice, back }: {
  code: string; roomId: string; busy: boolean
  accept: () => void; practice: () => void; back: () => void
}) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<Preview>({ status:'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const deadline = window.setTimeout(() => {
      setPreview({ status:'error', key:'challengePreviewFailed' })
      controller.abort()
    }, 8000)
    void fetch('/api/challenge/preview', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ code, roomId }),
      signal:controller.signal,
    }).then(async response => {
      if (!response.ok) {
        const error = await response.json() as { error?: string }
        throw new Error(error.error ?? 'challengePreviewFailed')
      }
      const value = await response.json() as ChallengePreview
      if (!controller.signal.aborted) {
        setPreview({ status:'ready', value })
        preloadTable(value.game)
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setPreview({ status:'error', key:error instanceof Error ? error.message : 'challengePreviewFailed' })
    }).finally(() => window.clearTimeout(deadline))
    return () => { window.clearTimeout(deadline); controller.abort() }
  }, [attempt, code, roomId])

  return <div className="form-stack">
    {preview.status === 'ready' ? <>
      <p>{t('challengeIntro', { game:t(preview.value.game) })}</p>
      <p className="muted">{t('publicOpenSeats', { count:preview.value.openSeats })}</p>
      <button className="button primary full-width" disabled={busy} type="button" onClick={accept}>{t('acceptDirectChallenge')}</button>
    </> : preview.status === 'loading' ? <p role="status">{t('challengeChecking')}</p>
      : <>
        <p role="alert">{t(preview.key, { defaultValue:t('challengePreviewFailed') })}</p>
        <button className="button secondary" type="button" onClick={() => {
          setPreview({ status:'loading' })
          setAttempt(value => value + 1)
        }}>{t('retry')}</button>
      </>}
    <div className="actions">
      <button type="button" className="quiet-button" disabled={busy} onClick={back}>{t('browseTables')}</button>
      <button type="button" className="quiet-button" disabled={busy} onClick={practice}>{t('tryBots')}</button>
    </div>
  </div>
}
