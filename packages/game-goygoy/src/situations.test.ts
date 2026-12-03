import {expect,it} from 'vitest'
import {approvedSituations,situationCatalog,situation} from './content'
import {situationPacks} from './situations'
import {situationRevisions} from './situation-revisions'
import {goygoy} from './index'

const active = situationCatalog.filter(card=>card.status==='approved')
const normalize=(text:string)=>text.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
it('provides 500 distinct, concise original party situations in all three languages',()=>{
  expect(active.length).toBeGreaterThanOrEqual(500)
  expect(active.every(card=>card.version===3)).toBe(true)
  expect(new Set(active.map(card=>card.id)).size).toBe(active.length)
  for(const language of ['tr','en','az'] as const) {
    const texts=active.map(card=>card.text[language]!)
    expect(texts.every(text=>typeof text==='string'&&text.length>=15&&text.length<=200)).toBe(true)
    expect(new Set(texts.map(normalize)).size).toBe(active.length)
  }
  expect(new Set(active.map(card=>card.pack)).size).toBeGreaterThanOrEqual(10)
})
it('keeps all historical situation IDs and wording resolvable without dealing them',()=>{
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
