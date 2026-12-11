import {useEffect,useSyncExternalStore} from 'react'
import {availableGames,type PortfolioFeatures} from '@bimasa/shared'
import {serverConfiguration} from './api'
let features:Partial<PortfolioFeatures>={}
const listeners=new Set<()=>void>()
export function currentGames(){return availableGames(features)}
export function useAvailableGames(){
 const snapshot=useSyncExternalStore(notify=>{listeners.add(notify);return()=>{listeners.delete(notify)}},()=>features,()=>features)
 useEffect(()=>{void serverConfiguration().then(config=>{features={kelime:config.features?.kelime===true,cizgi:config.features?.cizgi===true};for(const notify of listeners)notify()}).catch(()=>{})},[])
 return availableGames(snapshot)
}
