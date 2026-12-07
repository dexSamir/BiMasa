import {it,expect} from 'vitest';
import {createGoygoy,advanceGoygoy,goygoyBot} from './index';
const game=createGoygoy(()=>[]),players=['a','b','c'];
it('versions writing independently and keeps captions anonymous until results',()=>{
 let state=game.start({players,length:'quick',teams:false,goygoyMode:'writing'},()=>0);
 expect(state.rule).toBe('goygoy-3');expect(state.hands).toEqual({a:[],b:[],c:[]});
 for(const player of players){state=game.apply(state,player,{type:'goygoy.caption',text:`Original caption ${player}`},()=>0);}
 const view=game.project(state,'a',1);expect(view.phase).toBe('voting');expect(view.entries).toHaveLength(3);
 expect(JSON.stringify(view.entries)).not.toContain('owner');expect(view.entries.every(e=>e.meme.originalCaption)).toBe(true);
 const own=state.entries.find(e=>e.owner==='a')!;
 expect(()=>game.apply(state,'a',{type:'goygoy.favorite',entry:own.id},()=>0)).toThrow('invalid_vote');
 for(const player of players){const entry=state.entries.find(e=>e.owner!==player)!;state=game.apply(state,player,{type:'goygoy.favorite',entry:entry.id},()=>0);}
 expect(state.phase).toBe('results');expect(game.project(state,'a',2).history[0]!.entries[0]).toHaveProperty('owner');
 state=advanceGoygoy(state,()=>0);expect(state.phase).toBe('selection');expect(Object.values(state.hands).flat()).toEqual([]);
 expect(goygoyBot(state,'a')!.type).toBe('goygoy.caption');
});
it('enforces caption limits and single submissions',()=>{
 let state=game.start({players,length:'quick',teams:false,goygoyMode:'writing'},()=>0);
 expect(()=>game.apply(state,'a',{type:'goygoy.caption',text:' '.repeat(5)},()=>0)).toThrow('invalid_action');
 expect(()=>game.apply(state,'a',{type:'goygoy.caption',text:'x'.repeat(161)},()=>0)).toThrow('invalid_action');
 state=game.apply(state,'a',{type:'goygoy.caption',text:'Original'},()=>0);
 expect(()=>game.apply(state,'a',{type:'goygoy.caption',text:'Again'},()=>0)).toThrow('already_submitted');
});
