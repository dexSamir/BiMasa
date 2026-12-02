import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameId } from '@bimasa/shared'
import { Avatar } from './Avatar'
import './gameplay-preview.css'

export function GameplayPreview() {
  const { t } = useTranslation()
  const [game, setGame] = useState<GameId>('renk')
  const [paused, setPaused] = useState(false)
  const target = useRef<HTMLElement>(null)

  useEffect(() => {
    const preview = target.current
    if (!preview) return
    let visible = false
    function update() {
      if (preview) preview.dataset.visible = String(visible && document.visibilityState === 'visible')
    }
    const observer = new IntersectionObserver(([item]) => {
      visible = item?.isIntersecting ?? false
      update()
    }, { threshold: .18 })
    observer.observe(preview)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return <figure className="gameplay-demo" ref={target} data-paused={paused}>
    <figcaption>
      <span>{t('gameplayPreview')}</span>
      <div className="demo-tools">
        <div className="demo-games" role="group" aria-label={t('chooseGame')}>
          {(['renk', 'okey'] as const).map(value => <button type="button" key={value}
            aria-pressed={game === value} onClick={() => setGame(value)}>{t(value)}</button>)}
        </div>
        <button type="button" className="demo-pause" aria-label={t(paused ? 'previewResume' : 'previewPause')}
          onClick={() => setPaused(value => !value)}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button>
      </div>
    </figcaption>
    <div className="demo-felt" data-game={game} key={game} aria-hidden="true">
      <div className="demo-player demo-opponent"><Avatar animal="owl" size={40}/><i/></div>
      <div className="demo-stock demo-piece"><span>{game === 'renk' ? '✦' : '◆'}</span></div>
      <div className="demo-discard demo-piece">{game === 'renk' ? '9' : '7'}</div>
      <div className="demo-hand">
        <span className="demo-piece">{game === 'renk' ? '3' : '6'}</span>
        <span className="demo-piece">{game === 'renk' ? '5' : '7'}</span>
        <span className="demo-piece demo-move">{game === 'renk' ? '7' : '8'}</span>
        <span className="demo-piece">{game === 'renk' ? '2' : '11'}</span>
      </div>
      <div className="demo-player demo-self"><Avatar animal="fox" size={40}/><i/></div>
      <span className="demo-chat">{t('previewChat')}</span>
    </div>
  </figure>
}
