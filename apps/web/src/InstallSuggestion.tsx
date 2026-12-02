import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { sendCommand } from './api'
import { Dialog } from './Dialog'

type InstallChoice = { outcome: 'accepted' | 'dismissed' }
type InstallPrompt = Event & { prompt: () => Promise<InstallChoice | undefined>; userChoice?: Promise<InstallChoice> }

function safariOnIOS() {
  const { userAgent, platform, maxTouchPoints } = navigator
  const appleMobile = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
  return appleMobile && /Version\/.+Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)
}

function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function InstallSuggestion({ engaged, available }: { engaged: boolean; available: boolean }) {
  const { t } = useTranslation()
  const [prompt, setPrompt] = useState<InstallPrompt>()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('bimasa.installDismissed') === 'yes')
  const [previousPlay] = useState(() => localStorage.getItem('bimasa.installEngaged') === 'yes')
  const [standalone, setStandalone] = useState(isStandalone)
  const [instructions, setInstructions] = useState(false)
  const manual = safariOnIOS()

  useEffect(() => {
    if (engaged) localStorage.setItem('bimasa.installEngaged', 'yes')
  }, [engaged])
  useEffect(() => {
    const displayMode = matchMedia('(display-mode: standalone)')
    function promptAvailable(event: Event) {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    function installed() { setStandalone(true); setPrompt(undefined) }
    function displayChanged() { setStandalone(isStandalone()) }
    window.addEventListener('beforeinstallprompt', promptAvailable)
    window.addEventListener('appinstalled', installed)
    displayMode.addEventListener?.('change', displayChanged)
    return () => {
      window.removeEventListener('beforeinstallprompt', promptAvailable)
      window.removeEventListener('appinstalled', installed)
      displayMode.removeEventListener?.('change', displayChanged)
    }
  }, [])

  function dismiss() {
    localStorage.setItem('bimasa.installDismissed', 'yes')
    setDismissed(true)
  }

  if (!available || (!engaged && !previousPlay) || (!prompt && !manual) || dismissed || standalone) return null
  return <aside className="site-main install-suggestion">
    <p>{t('installBiMasaText')}</p>
    <div className="actions">
      <button type="button" className="button secondary" onClick={async () => {
        if (!prompt) { setInstructions(true); return }
        setPrompt(undefined)
        try {
          const choice = await prompt.prompt() ?? await prompt.userChoice
          if (choice?.outcome === 'accepted') void sendCommand({ type:'analytics', name:'pwa_install_accepted' })
          if (choice?.outcome === 'dismissed') dismiss()
        } catch { /* The browser may withdraw its install prompt. */ }
      }}><Download size={17} aria-hidden="true"/>{t('installBiMasa')}</button>
      <button type="button" className="quiet-button" onClick={dismiss}>{t('surveySkip')}</button>
    </div>
    {instructions && <Dialog title={t('installBiMasa')} onClose={() => setInstructions(false)}>
      <ol className="guidelines install-steps">
        <li>{t('installSafariShare')}</li><li>{t('installSafariAdd')}</li><li>{t('installSafariConfirm')}</li>
      </ol>
    </Dialog>}
  </aside>
}
