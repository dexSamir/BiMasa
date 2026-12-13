import {Avatar} from '../../../apps/web/src/Avatar'
import renk from '../../../apps/web/public/art/workspace-renk.webp'
import okey from '../../../apps/web/public/art/workspace-okey.webp'
import goygoy from '../../../apps/web/public/art/workspace-goygoy.webp'
import cizgi from '../../../apps/web/public/art/workspace-cizgi.webp'
import kelime from '../../../apps/web/public/art/kelime.svg'
export {default as tea} from '../tea.svg'
export {default as table} from '../../../apps/web/public/art/workspace-profile.webp'
export {default as spread} from '../../../apps/web/public/art/workspace-discovery.webp'
export {default as empty} from '../../../apps/web/public/art/workspace-binoculars.webp'
export {default as mark} from '../../../apps/web/public/art/mark.svg'
export {Button, Choices, Indicator, Navigation, Notice, QuotedText, SearchField, Sheet, Statistics, Tabs, Timestamp} from '../../../apps/web/src/ui/Reading'

export const games = [
  ['Renk', renk, 'Kart', '2–10'], ['Okey', okey, 'Taş', '4'], ['Goygoy', goygoy, 'Parti', '3–8'],
  ['Çizgi Zinciri', cizgi, 'Parti', '3–10'], ['Kelime Savaşı', kelime, 'Sözcük', '2–10'],
]
export const names = ['Defne', 'Ege', 'Deniz', 'Can']
const animals = ['fox','panda','cat','rabbit'] as const
export function Face({id, size = 40}: {id:number; size?:number}) {
  return <Avatar animal={animals[id]} size={size}/>
}
export function Group({ids = [0,1,2,3]}: {ids?:number[]}) {
  return <div className="group">{ids.map(id => <Face key={id} id={id} size={32}/>)}</div>
}
