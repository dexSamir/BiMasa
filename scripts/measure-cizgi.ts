/** Isolated deterministic fixtures; never reads rooms, accounts, or remote services. */
import {writeFileSync} from 'node:fs';
import {cizgi,type CizgiState} from '../packages/game-cizgi/src';
import {drawingSchema,drawingLimits,drawingPointCount,simplifyPoints} from '../packages/game-cizgi/src/drawing';
import type {Drawing,GameAction} from '../packages/shared/src';
const bytes=(value:unknown)=>Buffer.byteLength(JSON.stringify(value));
const fixture=(strokes:number,points:number):Drawing=>({strokes:Array.from({length:strokes},(_,i)=>({color:'#347fd0',size:5,tool:'pencil' as const,points:simplifyPoints(Array.from({length:points},(_,p)=>[p/(points-1),.5+Math.sin(p*.19+i)*.35]))}))});
function fullMatch(drawing:Drawing,count:number){let state=cizgi.start({players:Array.from({length:count},(_,i)=>`synthetic-${i}`),length:'quick',teams:false},()=>0);while(state.step<count){for(const p of state.players){const action:GameAction=state.step%2?{type:'cizgi.drawing',step:state.step,drawing}:{type:'cizgi.text',step:state.step,text:'Synthetic sentence. '.repeat(8)};state=cizgi.apply(state,p,action,()=>0)}}return state as CizgiState;}
const results=Object.fromEntries([['typical',fixture(24,50)],['dense',fixture(40,60)]].map(([name,drawing])=>{
 const valid=drawingSchema.parse(drawing),state=fullMatch(valid,10);
 return [name,{strokes:valid.strokes.length,points:drawingPointCount(valid.strokes),drawingBytes:bytes(valid),submissionBytes:bytes({type:'game.action',roomId:'00000000-0000-4000-8000-000000000001',version:1,actionId:'00000000-0000-4000-8000-000000000002',action:{type:'cizgi.drawing',step:1,drawing:valid}}),tenPlayerStateBytes:bytes(state),tenPlayerRevealBytes:bytes(cizgi.project(state,state.players[0],101))}];
}));
const output={limits:drawingLimits,fixtures:results};writeFileSync('docs/game-refinement/payload-measurements.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output,null,2));
