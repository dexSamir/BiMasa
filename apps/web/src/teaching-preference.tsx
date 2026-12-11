import {useSyncExternalStore} from 'react'
import {useTranslation} from 'react-i18next'

export const teachingPreferenceKey = 'bimasa.teachingHints'
const changed = 'bimasa:teaching-hints'
export function teachingEnabled(storage: Pick<Storage,'getItem'>): boolean {
  const preference = storage.getItem(teachingPreferenceKey)
  if (preference !== null) return preference === 'on' || preference === 'true'
  return false // Teaching is opt-in; missing or legacy guide state never enables unsolicited tips.
}
function subscribe(notify: () => void) {
  window.addEventListener(changed, notify)
  window.addEventListener('storage', notify)
  return () => { window.removeEventListener(changed, notify); window.removeEventListener('storage', notify) }
}
export function useTeachingHints() {
  return useSyncExternalStore(subscribe, () => teachingEnabled(localStorage), () => false)
}
export function TeachingPreference() {
  const enabled = useTeachingHints()
  const {t} = useTranslation()
  return <label className="checkbox-row"><input type="checkbox" checked={enabled} onChange={event => {
    localStorage.setItem(teachingPreferenceKey, event.currentTarget.checked ? 'on' : 'off')
    window.dispatchEvent(new Event(changed))
  }}/>{t('teachingMode')}</label>
}
