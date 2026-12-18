import {z} from 'zod';
import type {DrawingMark,DrawingStroke,DrawingShape,ShapeTool} from '../shared';
export const drawingLimits={bytes:48_000,strokes:120,pointsPerStroke:180,totalPoints:2400} as const;
const coordinate=z.number().finite().min(0).max(1);
export const shapeTools=['line','square','rectangle','circle','ellipse','triangle'] as const;
const style={color:z.string().regex(/^#[0-9a-f]{6}$/i),size:z.number().finite().min(1).max(32)};
const point=z.tuple([coordinate,coordinate]);
const markSchema=z.union([
 z.strictObject({...style,tool:z.enum(['pencil','eraser','brush','bucket']),points:z.array(point).min(1).max(drawingLimits.pointsPerStroke)}),
 z.strictObject({...style,tool:z.enum(shapeTools),from:point,to:point,fill:z.boolean()}),
]);
export const drawingSchema=z.strictObject({strokes:z.array(markSchema).max(drawingLimits.strokes)})
 .refine(d=>d.strokes.filter(m=>m.tool==='bucket').length<=8)
 .refine(d=>drawingPointCount(d.strokes)<=drawingLimits.totalPoints)
 .refine(d=>new TextEncoder().encode(JSON.stringify(d)).byteLength<=drawingLimits.bytes);
export function drawingPointCount(marks:DrawingMark[]):number{return marks.reduce((n,m)=>n+('points' in m?m.points.length:0),0)}
/** Work in the canonical 1000 × 625 plane. Clamp the entire locked shape at the edge. */
export function makeShape(tool:ShapeTool,from:[number,number],to:[number,number],color:string,size:number,fill:boolean,lock=false):DrawingShape {
 let dx=to[0]-from[0],dy=(to[1]-from[1])*.625;
 if(tool==='square'||tool==='circle'||lock&&tool!=='line'){
  const length=Math.min(Math.max(Math.abs(dx),Math.abs(dy)),dx<0?from[0]:1-from[0],(dy<0?from[1]:1-from[1])*.625);
  dx=(dx<0?-1:1)*length;dy=(dy<0?-1:1)*length;
 }else if(tool==='line'&&lock){
  const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,length=Math.hypot(dx,dy);
  dx=Math.cos(angle)*length;dy=Math.sin(angle)*length;
  const scale=Math.min(1,dx?Math.abs((dx<0?from[0]:1-from[0])/dx):1,dy?Math.abs((dy<0?from[1]:1-from[1])*.625/dy):1);dx*=scale;dy*=scale;
 }
 const q=(n:number)=>Math.round(Math.max(0,Math.min(1,n))*10000)/10000;
 return {tool,color,size,fill,from:[q(from[0]),q(from[1])],to:[q(from[0]+dx),q(from[1]+dy/.625)]};
}

/** Quantization and distance simplification happen locally, before the one-shot submission. */
export function simplifyPoints(points:DrawingStroke['points']):DrawingStroke['points'] {
 const result:DrawingStroke['points']=[];
 for(const [x,y] of points){
  const point:[number,number]=[Math.round(Math.max(0,Math.min(1,x))*1000)/1000,Math.round(Math.max(0,Math.min(1,y))*1000)/1000];
  const last=result.at(-1);
  if(!last||Math.hypot(point[0]-last[0],point[1]-last[1])>=.003)result.push(point);
 }
 if(result.length<=drawingLimits.pointsPerStroke)return result;
 return Array.from({length:drawingLimits.pointsPerStroke},(_,i)=>result[Math.round(i*(result.length-1)/(drawingLimits.pointsPerStroke-1))]);
}
