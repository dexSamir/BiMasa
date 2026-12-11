import {motion,useReducedMotion} from 'motion/react'
import { Component, lazy, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameId } from '@bimasa/shared'

function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | undefined
  return () => pending ??= load()
}

const loadTable = loadOnce(() => import('./Table'))
const loadRenk = loadOnce(() => import('./GameBoards'))
const loadOkey = loadOnce(() => import('./OkeyBoard'))
const loadKelime = loadOnce(() => import('./KelimeBoard'))
const loadCizgi=loadOnce(()=>import('./CizgiBoard'))
const loadGoygoy = loadOnce(() => import('./GoygoyBoard'))

export const CizgiBoard=lazy(loadCizgi)
export const CizgiStories=lazy(()=>loadCizgi().then(({CizgiStories})=>({default:CizgiStories})))
export const Table = lazy(loadTable)
export const RenkBoard = lazy(() => loadRenk().then(({ RenkBoard }) => ({ default:RenkBoard })))
export const OkeyBoard = lazy(() => loadOkey().then(({ OkeyBoard }) => ({ default:OkeyBoard })))
export const WinningRack = lazy(() => loadOkey().then(({ WinningRack }) => ({ default:WinningRack })))
export const KelimeBoard = lazy(loadKelime)
export const GoygoyBoard = lazy(loadGoygoy)
export const GoygoyResults = lazy(() => loadGoygoy().then(({ GoygoyResults }) => ({ default:GoygoyResults })))

export function preloadTable(game: GameId, speculative = true) {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }).connection
  if (speculative && (connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType ?? ''))) return
  void loadTable().catch(() => {})
  void ({cizgi:loadCizgi,renk:loadRenk, okey:loadOkey, goygoy:loadGoygoy, kelime:loadKelime}[game])().catch(() => {})
}

export function TableLoading({ restoring, reload }: { restoring?: boolean; reload: () => void }) {
  const { t } = useTranslation()
  const reducedMotion=useReducedMotion()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 6000)
    return () => window.clearTimeout(timer)
  }, [])
  return <main id="main" className="site-main table-loading">
    <p role="status">{t(slow ? restoring ? 'tableRestoreSlow' : 'tableLoadSlow' : restoring ? 'tableRestoring' : 'tablePreparing')}</p>
    <div className="loading-felt" aria-hidden="true"><i/><i/><i/></div>
    <div className="loading-rack" aria-hidden="true">{Array.from({length:5},(_,i)=><motion.i key={i} initial={{opacity:reducedMotion?1:0,y:reducedMotion?0:6}} animate={{opacity:1,y:0}} transition={{duration:reducedMotion?0:.16,delay:reducedMotion?0:i*.025}}/>)}</div>
    {slow && <button className="quiet-button" onClick={reload}>{t('tableReload')}</button>}
  </main>
}

export class TableLoadBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed:false }
  static getDerivedStateFromError() { return { failed:true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
