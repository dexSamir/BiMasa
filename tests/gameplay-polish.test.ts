import {describe,expect,it} from 'vitest';
import {renk} from '../packages/game-renk/src';
import {createOkeyTiles,validateOkeyHand} from '../packages/game-okey/src';
import {suggestOkeyGroups} from '../packages/game-okey/src/validator';
import {publicTile,type NumberedTile} from '../packages/game-okey/src/tiles';
import {kelime} from '../packages/game-kelime/src';
import {partyMatcher} from '../packages/game-kelime/src/party-matcher';
import {curatedKelimeQuestions} from '../packages/game-kelime/src/curated';
import type {KelimeQuestion} from '../packages/game-kelime/src/catalog';

it('shares only the opposite teammate hand in 2v2, as a detached projection',()=>{
 const state=renk.start({players:['a','b','c','d'],teams:true,length:'quick'},()=>0);
 for(let seat=0;seat<4;seat++){
  const view=renk.project(state,state.players[seat],1);
  expect(view.teammate).toEqual({player:state.players[(seat+2)%4],hand:state.hands[(seat+2)%4]});
  expect(Object.keys(view)).not.toContain('hands');
  view.teammate!.hand[0].id='changed';
  expect(state.hands.flat().some(c=>c.id==='changed')).toBe(false);
 }
 const solo=renk.start({players:['a','b','c','d'],teams:false,length:'quick'},()=>0);
 expect(renk.project(solo,'a',1)).not.toHaveProperty('teammate');
});

it('the screenshot rack cannot finish after any discard; star is black 13, not wild',()=>{
 const tiles=createOkeyTiles();
 const take=(color:string|null,number:number|null)=>tiles.find(t=>t.color===color&&t.number===number)!;
 const indicator=take('black',12) as NumberedTile;
 const hand=[take(null,null),take('black',1),take('black',2),...['blue','yellow','red'].map(c=>take(c,8)),...[12,13,1,2,3,6].map(n=>take('red',n)),...['black','yellow','blue'].map(c=>take(c,7))];
 expect(hand).toHaveLength(15);
 for(const discard of hand)expect(validateOkeyHand(hand.filter(t=>t.id!==discard.id),indicator)).toBeNull();
 const groups=suggestOkeyGroups(hand.filter(t=>t.number!==6).map(t=>publicTile(t,{color:'black',number:13})),{color:'black',number:13}).filter(g=>g.length>=3);
 expect(groups.flat()).toHaveLength(9);
});

describe('party-only fair matching',()=>{
 const question:KelimeQuestion={id:'test',category:'test',text:'Objects',difficulty:'easy',sources:[],answers:[
  {id:'a',text:'Çay bardağı',aliases:['İnce belli']},
  {id:'b',text:'Tencere',aliases:[]},
  {id:'c',text:'Bardak',aliases:[]},
  {id:'d',text:'Bardal',aliases:[]},
  {id:'e',text:'Model 12',aliases:[]},
 ]};
 const match=partyMatcher(question);
 it.each(['caybardagi','Çay-bardağı!','Çay bardakğı','Çay bardağılar','cay bardgai'])('accepts harmless variant %s',text=>expect(match(text)?.id).toBe('a'));
 it('accepts aliases but does not guess short, ambiguous or numeric answers',()=>{
  expect(match('ince belli')?.id).toBe('a');
  expect(match('Bardam')).toBeUndefined();
  expect(match('Model 13')).toBeUndefined();
  expect(match('tea')).toBeUndefined();
 });
 it('accepts family members with the same canonical scoring ID',()=>{
  const q=curatedKelimeQuestions.find(q=>q.category==='kafe-siparisleri')!;
  expect(partyMatcher(q)('flat white')?.id).toBe(partyMatcher(q)('kahve')?.id);
 });
});


it('Party typo variants retain canonical scoring IDs and cannot score the same family twice',()=>{
 let state=kelime.start({players:['a','b','c'],teams:false,length:'quick',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}},()=>0);
 state.questionId='curated-1-kafe-siparisleri';
 state=kelime.apply(state,state.turn,{type:'kelime.answer',text:'flat-white!'},()=>0);
 expect(state.used[0].text).toBe('Kahve');
 expect(()=>kelime.apply(state,state.turn,{type:'kelime.answer',text:'kahveler'},()=>0)).toThrow('kelime_duplicate');
 expect(kelime.project(state,'a',2).party?.upcoming?.[0]).toBe(state.turn);
});
