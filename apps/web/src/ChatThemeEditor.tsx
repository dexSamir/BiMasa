import { useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { chatBubbleStyles, chatThemePatterns, chatThemePresets, type ChatTheme, type Profile } from '@bimasa/shared'
import { sessionRequest } from './api'
import { chatThemeStyle, setLocalChatTheme, themeColorFields, themeColors } from './chat-theme'
import { Dialog } from './Dialog'

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']})
  return () => observer.disconnect()
}

function documentTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function ChatThemeEditor({ player, initial, connected, onClose }: {
  player: Profile; initial: ChatTheme; connected: boolean; onClose: () => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const mode = useSyncExternalStore(subscribeTheme, documentTheme)
  const colors = themeColors(draft, mode)

  async function apply() {
    setPending(true)
    setError(false)
    try {
      if (connected) {
        await sessionRequest('/api/profile/chat-theme', draft)
        setLocalChatTheme(player.id)
      } else {
        setLocalChatTheme(player.id, draft)
      }
      onClose()
    } catch {
      setError(true)
      setPending(false)
    }
  }

  return <Dialog title={t('chatTheme')} onClose={() => { if (!pending) onClose() }} className="chat-theme-dialog">
    <form className="form-stack" onSubmit={event => { event.preventDefault(); if (!pending) void apply() }}>
      <div className="chat-theme chat-theme-preview" data-chat-pattern={draft.pattern} data-chat-bubble={draft.bubble} style={chatThemeStyle(draft)} aria-label={t('chatThemePreview')}>
        <p>{t('chatThemeSampleIn')}</p>
        <p>{t('chatThemeSampleOut')}</p>
      </div>
      <fieldset disabled={pending}>
        <legend>{t('chatThemePresets')}</legend>
        <div className="chat-theme-presets">{chatThemePresets.map(preset => {
          return <label key={preset} className="chat-theme-preset">
            <input type="radio" name="chat-theme-preset" checked={draft.preset === preset} onChange={() => setDraft({preset})}/>
            <span className="chat-theme chat-theme-swatch" style={chatThemeStyle({preset})} aria-hidden="true"><i/><i/></span>
            <span>{t(`chatPreset_${preset}`)}</span>
          </label>
        })}</div>
      </fieldset>
      <details className="profile-details">
        <summary>{t('chatThemeCustom')}</summary>
        <fieldset className="chat-theme-custom" disabled={pending}>
          {themeColorFields.map((field, index) => <label className="field" key={field}>
            <span>{t(`chatColor_${field}`)}</span>
            <input type="color" value={colors[index]} onChange={event => setDraft({...draft, [field]:event.currentTarget.value})}/>
          </label>)}
          <label className="field"><span>{t('chatThemePattern')}</span>
            <select value={draft.pattern ?? 'plain'} onChange={event => {
              const pattern = chatThemePatterns.find(value => value === event.currentTarget.value)
              if (pattern) setDraft({...draft, pattern})
            }}>{chatThemePatterns.map(pattern => <option key={pattern} value={pattern}>{t(`chatPattern_${pattern}`)}</option>)}</select>
          </label>
          <label className="field"><span>{t('chatThemeBubble')}</span>
            <select value={draft.bubble ?? 'rounded'} onChange={event => {
              const bubble = chatBubbleStyles.find(value => value === event.currentTarget.value)
              if (bubble) setDraft({...draft, bubble})
            }}>{chatBubbleStyles.map(bubble => <option key={bubble} value={bubble}>{t(`chatBubble_${bubble}`)}</option>)}</select>
          </label>
        </fieldset>
      </details>
      {error && <p className="form-error" role="alert">{t('error')}</p>}
      <div className="actions">
        <button type="button" className="quiet-button" disabled={pending} onClick={() => setDraft({preset:'bimasa'})}>{t('chatThemeReset')}</button>
        <button type="button" className="quiet-button" disabled={pending} onClick={onClose}>{t('cancel')}</button>
        <button className="button primary" disabled={pending}>{t('chatThemeApply')}</button>
      </div>
    </form>
  </Dialog>
}
