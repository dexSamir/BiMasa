import {expect,it} from 'vitest'
import {approvedSituations,situationCatalog,situation} from './content'
import {situationPacks} from './situations'
import {situationRevisions} from './situation-revisions'
import {goygoy} from './index'
import {partySituationPacks} from './party-situations'
import {finalSituationRevisions} from './final-situation-revisions'
import {partySituationRevisions} from './party-situation-revisions'

const active = situationCatalog.filter(card=>card.status==='approved')
const normalize=(text:string)=>text.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
it('provides 500 distinct, concise original party situations in all three languages',()=>{
  expect(active.length).toBeGreaterThanOrEqual(500)
  expect(active.every(card=>card.version===3||card.version===4||card.version===5)).toBe(true)
  expect(new Set(active.map(card=>card.id)).size).toBe(active.length)
  for(const language of ['tr','en','az'] as const) {
    const texts=active.map(card=>card.text[language]!)
    expect(texts.every(text=>typeof text==='string'&&text.length>=15&&text.length<=200)).toBe(true)
    expect(new Set(texts.map(normalize)).size).toBe(active.length)
  }
  expect(new Set(active.map(card=>card.pack)).size).toBeGreaterThanOrEqual(10)
})
it('keeps all historical situation IDs and wording resolvable without dealing them',()=>{
  for(const [pack,rows] of Object.entries(partySituationPacks)) rows.forEach((row,index)=>{
    const id=`${pack}-party-${index+1}`
    const [tr,en,az]=row.split('|')
    expect(situation(id)).toEqual({id,text:{tr,en,az}})
    expect(approvedSituations.includes(id)).toBe(!partySituationRevisions[id]&&!finalSituationRevisions[id])
  })
  for(const row of Object.values(situationPacks).flat()) {
    const [id,tr,en]=row.split('|')
    expect(situation(id!)).toEqual({id,text:{tr,en}})
    expect(approvedSituations).not.toContain(id)
    const revision=situationRevisions[id!]
    if(revision) {
      expect(situation(id+'-v2').text).toEqual({tr:revision[0],en:revision[1],az:revision[2]})
      expect(approvedSituations).not.toContain(id+'-v2')
    }
  }
})
it('preserves all 50 benchmark examples in the active catalog',()=>{
  const benchmark:Record<string,number[]>={friends:[1,5,14,18,49],relationships:[4,18,19,31,36],university:[1,9,18,20,43],family:[1,5,10,24,49],internet:[1,4,19,27,48],gaming:[1,3,7,17,36],awkward:[5,6,15,21,40],work:[1,2,6,8,28],money:[5,9,14,30,50],everyday:[1,2,16,33,45]}
  for(const [pack,indices] of Object.entries(benchmark)) for(const index of indices)
    expect(approvedSituations).toContain(`${pack}-party-${index}`)
})
it('excludes revised equivalents of recently played situations',()=>{
  const recent=Object.keys(partySituationRevisions).slice(0,48)
  expect(recent.length).toBeGreaterThan(0)
  for(const suffix of ['', '-v4']) {
    const state=goygoy.start({players:['a','b','c'],teams:false,length:'extended',recentSituations:recent.map(id=>id+suffix)},()=>0)
    expect(state.situations.every(id=>!recent.includes(id.replace(/-v\d+$/,'')))).toBe(true)
  }
})
it('uses the existing shuffle/history rules to avoid repeats within matches and consecutive rematches',()=>{
  let recent:string[]=[]
  for(let match=0;match<12;match++) {
    const state=goygoy.start({players:['a','b','c'],teams:false,length:'extended',recentSituations:recent},max=>max-1)
    expect(state.situations).toHaveLength(7)
    expect(new Set(state.situations).size).toBe(7)
    expect(state.situations.every(id=>!recent.includes(id))).toBe(true)
    recent=[...recent,...state.situations].slice(-48)
  }
})
