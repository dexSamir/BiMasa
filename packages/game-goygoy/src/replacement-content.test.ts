import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {expect,it} from 'vitest'
import replacements from '../review/replacement-meme-manifest.json'
import {approvedAssets,legacyMemeCatalog,memeDeckCatalog,approvedSituations,situation,situationCatalog,playableMemes} from './content'
import {createGoygoy,goygoy} from './index'

it('records genuinely new assets with accurate provenance, permissions and verified file hashes',()=>{
  const approved=new Set(approvedAssets.map(card=>card.id))
  const oldHashes=new Set(legacyMemeCatalog.map(card=>{
    const base=approved.has(card.id)?'../../../apps/web/public/goygoy':'../review'
    return createHash('sha256').update(readFileSync(new URL(`${base}/memes/${card.pack}/${card.localFilename}`,import.meta.url))).digest('hex')
  }))
  expect(replacements).toHaveLength(500)
  expect(new Set(replacements.map(card=>card.sha256)).size).toBe(replacements.length)
  for(const card of replacements) {
    expect(oldHashes.has(card.sha256)).toBe(false)
    expect(legacyMemeCatalog.some(old=>old.id===card.id)).toBe(false)
    expect(card.sourceUrl).toMatch(/^https:\/\//)
    expect(card.attribution.length).toBeGreaterThan(0)
    expect(card.copyrightNotice.length).toBeGreaterThan(0)
    if(card.permissionStatus==='licensed') {
      expect(card.licenseUrl).toMatch(/^https:\/\/creativecommons.org\/licenses\//)
      expect(card.credit).toBeTruthy()
    } else {
      expect(card.permissionStatus).toBe('unverified')
      expect(card.license).toBeNull()
      expect(playableMemes()).toContain(card.id)
    }
    const base=approved.has(card.id)?'../../../apps/web/public/goygoy':'../review'
    const bytes=readFileSync(new URL(`${base}/memes/${card.pack}/${card.localFilename}`,import.meta.url))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(card.sha256)
  }
})
it('uses the replacement collection for all configurations without reducing hands or repeating cards',()=>{
  expect(memeDeckCatalog).toHaveLength(500)
  for(let count=3;count<=8;count++) for(const [length,rounds]of [['quick',3],['standard',5],['extended',7]] as const) {
    const players=Array.from({length:count},(_,i)=>String(i))
    const state=goygoy.start({players,teams:false,length},max=>max-1)
    expect(state.situations).toHaveLength(rounds)
    expect(Object.values(state.hands).every(hand=>hand.length===7)).toBe(true)
    const ids=[...Object.values(state.hands).flat(),...state.deck]
    expect(ids).toHaveLength(count*(7+rounds-1))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(id=>memeDeckCatalog.some(card=>card.id===id))).toBe(true)
  }
})
it('resumes saved legacy hands and historical wording after retiring the old active deck',()=>{
  const legacy=createGoygoy(()=>legacyMemeCatalog.filter(card=>!['mona-lisa','the-scream','kaplumbaga-terbiyecisi'].includes(card.id)).map(card=>card.id))
  const state=legacy.start({players:['a','b','c'],teams:false,length:'quick'},max=>max-1)
  const archived=situationCatalog.find(card=>card.version===3&&card.status==='disabled')!
  state.situations[0]=archived.id
  const restored=JSON.parse(JSON.stringify(state)) as typeof state
  const view=goygoy.project(restored,'a',1)
  expect(view.hand).toEqual(legacy.project(state,'a',1).hand)
  expect(view.situation).toEqual(situation(archived.id))
  const continued=goygoy.apply(restored,'a',{type:'goygoy.submit',card:view.hand[0]!.id},max=>max-1)
  expect(goygoy.project(continued,'a',2).completed).toContain('a')
  expect(playableMemes()).not.toContain(view.hand[0]!.id)
})
it('embeds the actual active catalog and current approved situations in the single local preview gallery',()=>{
  const html=readFileSync(new URL('../review/index.html',import.meta.url),'utf8')
  const data=JSON.parse(html.match(/<script id="catalog-data" type="application\/json">(.*?)<\/script>/s)![1]!)
  expect(data.memes).toEqual(replacements)
  expect(data.situations.map((card:{id:string})=>card.id)).toEqual(approvedSituations)
  expect(data.situations).toEqual(situationCatalog.filter(card=>card.status==='approved'))
})
