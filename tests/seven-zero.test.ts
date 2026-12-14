import {describe, expect, it} from 'vitest';
import {renk, type RenkState} from '../packages/game-renk/src/index';
import type {Card} from '../packages/shared/src/index';
const random = () => 0;
const card = (number:number, id = `r${number}`):Card => ({id,color:'red',kind:'number',number});
function state(number:number, players = ['a','b','c']):RenkState {
  return {...renk.start({players, teams:false, length:'quick', sevenZero:true},random), turn:0,direction:1,color:'red',pending:null,swapPending:null,
    hands:players.map((_,i) => i === 0 ? [card(number),card(3)] : [card(i+1,`other${i}`)]), discards:[card(2,'top')]};
}
const play = (s:RenkState) => renk.apply(s,'a',{type:'play',id:s.hands[0][0].id},random);
describe('Seven-O', () => {
 it('requires authorized target selection, blocks unrelated actions, and swaps atomically', () => {
  const before=state(7), declaring=play(before);
  expect(renk.project(declaring,'a',2).legal).toEqual(['declare']);
  expect(() => renk.apply(declaring,'a',{type:'chooseSwap',player:'b'},random)).toThrow('declaration_window');
  const pending=renk.apply(declaring,'a',{type:'declare'},random);
  expect(pending.turn).toBe(0); expect(renk.project(pending,'a',3).legal).toEqual(['chooseSwap']);
  expect(() => renk.apply(pending,'b',{type:'chooseSwap',player:'c'},random)).toThrow();
  expect(() => renk.apply(pending,'a',{type:'draw'},random)).toThrow();
  expect(() => renk.apply(pending,'a',{type:'chooseSwap',player:'a'},random)).toThrow();
  const after=renk.apply(pending,'a',{type:'chooseSwap',player:'b'},random);
  expect(after.hands[0]).toEqual(before.hands[1]); expect(after.hands[1]).toEqual([card(3)]); expect(after.turn).toBe(1);
  expect(() => renk.apply(after,'a',{type:'chooseSwap',player:'c'},random)).toThrow();
  expect(renk.project(pending,'b',2).hand).toEqual(before.hands[1]);
 });
 it.each([1,-1] as const)('rotates simultaneously in direction %s and conserves cards', direction => {
  const before={...state(0),direction}, after=play(before);
  const from=(3-direction)%3;
  expect(after.hands[0]).toEqual(before.hands[from]);
  expect(after.hands[(direction+3)%3]).toEqual([card(3)]);
  expect(after.vulnerable).toBe((direction+3)%3);
  expect(renk.project(after,after.players[after.vulnerable!],2).legal).toEqual(['declare']);
  expect(after.hands.flat().length+after.discards.length).toBe(before.hands.flat().length+before.discards.length);
  expect(after.turn).toBe((direction+3)%3);
 });
 it.each([0,7])('awards final %s to its player without transferring an empty hand',number => {
  const before=state(number,['a','b']); before.hands[0]=[card(number)];
  const after=play(before); expect(after.result?.winners).toEqual(['a']);expect(after.hands[1]).toEqual(before.hands[1]);
 });
 it('resolves timeout and bot target deterministically using public counts', () => {
  const before=state(7); before.hands[1].push(card(5)); const pending=play(before);
  expect(renk.timeout(pending)).toEqual({type:'chooseSwap',player:'c'});
  expect(renk.bot(pending)).toEqual(renk.timeout(pending));
  expect(renk.project(pending,'a',3).swapPending).toEqual({actor:'a',targets:['b','c']});
 });
 it('keeps classic saved states unchanged and preserves settings next round', () => {
  const before=state(7); delete before.sevenZero; const after=play(before);
  expect(after.turn).toBe(1); expect(after.swapPending).toBeFalsy();
  const enabled=state(0,['a','b']); enabled.hands[0]=[card(0)]; enabled.length='standard';
  expect(renk.next(play(enabled),random).sevenZero).toBe(true);
 });
});

it('opens the UNO window for the recipient of the new singleton in a two-player swap',()=>{
 const before=state(7,['a','b']);
 const after=play(before);expect(after.swapPending).toBeNull();expect(after.vulnerable).toBe(1);
 expect(after.hands[0]).toEqual(before.hands[1]);expect(after.hands[1]).toEqual([card(3)]);
 expect(renk.project(after,'a',2).legal).not.toContain('declare');expect(renk.project(after,'b',2).legal).toEqual(['declare']);
 const expired=renk.expireDeclaration!(after,random);
 expect(expired.hands.map(hand=>hand.length)).toEqual([1,2]);
 expect(renk.expireDeclaration!(expired,random)).toBe(expired);
});
it.each([0,7])('does not activate Seven-O when disabled for %s',number=>{
 const before=state(number);before.sevenZero=false;const after=play(before);
 expect(after.hands[1]).toEqual(before.hands[1]);expect(after.hands[2]).toEqual(before.hands[2]);expect(after.swapPending).toBeNull();
});

it('finishes a multiplayer final seven without a target or pending effects',()=>{
 const before=state(7);before.hands[0]=[card(7)];const after=play(before);
 expect(after.result?.winners).toEqual(['a']);expect(after.swapPending).toBeNull();
 expect(()=>renk.apply(after,'a',{type:'chooseSwap',player:'c'},random)).toThrow('round_over');
 expect(after.hands[2]).toEqual(before.hands[2]);
});
