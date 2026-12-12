import {paintMarks} from '../../../packages/game-cizgi/src/render.js'
import {useEffect,useId,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {motion,useReducedMotion} from 'motion/react'
import {useTranslation} from 'react-i18next'
import {Eraser,Pencil,Undo2,Redo2,Trash2,Minus,Square,RectangleHorizontal,Circle,Triangle,Shapes, Pipette,Palette,SlidersHorizontal,Check} from 'lucide-react'
import type {Drawing,DrawingMark,DrawingStroke,ShapeTool} from '@bimasa/shared'
import {drawingLimits,drawingPointCount,drawingSchema,makeShape,renderDrawing,shapeTools,simplifyPoints} from '../../../packages/game-cizgi/src/drawing'
import {Dialog} from './Dialog'

export function DrawingPreview({drawing,label}:{drawing:Drawing;label:string}) {
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{const el=canvas.current!;const paint=()=>{el.width=Math.max(2,Math.round(el.clientWidth*devicePixelRatio));el.height=Math.max(1,Math.round(el.width*.625));const ctx=el.getContext('2d');if(ctx)renderDrawing(ctx,drawing,el.width,el.height)};const observer=new ResizeObserver(paint);observer.observe(el);paint();return()=>observer.disconnect()},[drawing])
 return <canvas ref={canvas} className="cizgi-canvas cizgi-preview" role="img" aria-label={label}/>
}
export const drawingPalette=[
 ['#000000','Black'],['#555555','Charcoal'],['#AAAAAA','Gray'],['#FFFFFF','White'],
 ['#8B1C24','Burgundy'],['#E53935','Red'],['#FF7597','Pink'],['#FF7043','Coral'],
 ['#FF9800','Orange'],['#FFD54F','Gold'],['#FFFF00','Yellow'],['#795548','Brown'],
 ['#D7A574','Tan'],['#F2D3B1','Sand'],['#827717','Olive'],['#8BC34A','Lime'],
 ['#2E7D32','Forest'],['#009688','Teal'],['#00BCD4','Cyan'],['#81D4FA','Sky'],
 ['#1976D2','Blue'],['#283593','Indigo'],['#8E44AD','Purple'],['#E040FB','Magenta'],
] as const
const icons={line:Minus,square:Square,rectangle:RectangleHorizontal,circle:Circle,ellipse:Circle,triangle:Triangle}
type Tool='pencil'|'eraser'|'picker'|ShapeTool
type Settings={tool:Tool;color:string;size:number;fill:boolean}
function readSettings(key:string):Settings {
 const fallback:Settings={tool:'pencil',color:'#000000',size:5,fill:false}
 try{const value=JSON.parse(sessionStorage.getItem(key)??'{}');return {...fallback,
  ...(typeof value.color==='string'&&/^#[0-9a-f]{6}$/i.test(value.color)&&{color:value.color}),
  ...(Number.isInteger(value.size)&&value.size>=1&&value.size<=32&&{size:value.size}),
  ...(typeof value.fill==='boolean'&&{fill:value.fill}),
  ...(['pencil','eraser','picker',...shapeTools].includes(value.tool)&&{tool:value.tool}),
 }}catch{return fallback}
}
export function DrawingCanvas({drawing,onChange,onCheckpoint,disabled,settingsKey='default'}:{drawing:Drawing;onChange:(d:Drawing)=>void;onCheckpoint?:(d:Drawing)=>void;disabled:boolean;settingsKey?:string}) {
 const {t}=useTranslation(),reduced=useReducedMotion(),id=useId(),storageKey=`bimasa.cizgiTools.${settingsKey}`
 const canvas=useRef<HTMLCanvasElement>(null),draft=useRef(drawing),live=useRef<DrawingMark|null>(null),pointer=useRef<number|null>(null),frame=useRef(0),base=useRef<HTMLCanvasElement|null>(null)
 const [settings,setSettings]=useState(()=>readSettings(storageKey)),[redo,setRedo]=useState<DrawingMark[]>([]),[clear,setClear]=useState(false),[limited,setLimited]=useState(false),[canvasScale,setCanvasScale]=useState(1)
 const {tool,color,size,fill}=settings,shape=shapeTools.includes(tool as ShapeTool),closedShape=shape&&tool!=='line',ShapeIcon=closedShape?icons[tool as ShapeTool]:Shapes
 useEffect(()=>{try{for(const key of Object.keys(sessionStorage))if(key.startsWith('bimasa.cizgiTools.')&&key!==storageKey)sessionStorage.removeItem(key);sessionStorage.setItem(storageKey,JSON.stringify(settings))}catch{/* Settings remain in memory. */}},[settings,storageKey])
 function change(patch:Partial<Settings>){setSettings(s=>({...s,...patch}))}
 function cacheBase(){const el=canvas.current;if(!el||!el.width||!el.height)return;const layer=base.current??document.createElement('canvas');base.current=layer;layer.width=el.width;layer.height=el.height;renderDrawing(layer.getContext('2d')!,draft.current,layer.width,layer.height)}
 function paint(){const el=canvas.current,ctx=el?.getContext('2d');if(el&&ctx){if(base.current?.width&&base.current.height){ctx.clearRect(0,0,el.width,el.height);ctx.drawImage(base.current,0,0)}else renderDrawing(ctx,draft.current,el.width,el.height);if(live.current)paintMarks(ctx,{strokes:[live.current]},el.width,el.height)}}
 function queuePaint(){if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;paint()})}
 useEffect(()=>{draft.current=drawing;const el=canvas.current!;const resize=()=>{el.width=Math.max(2,Math.round(el.clientWidth*devicePixelRatio));el.height=Math.max(1,Math.round(el.width*.625));setCanvasScale(el.clientWidth/1000);cacheBase();paint()};const observer=new ResizeObserver(resize);observer.observe(el);resize();return()=>{observer.disconnect();cancelAnimationFrame(frame.current);frame.current=0}},[drawing])
 function point(e:PointerEvent<HTMLCanvasElement>):[number,number]{const box=e.currentTarget.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-box.left)/box.width)),Math.max(0,Math.min(1,(e.clientY-box.top)/box.height))]}
 const total=drawingPointCount(drawing.strokes),full=drawing.strokes.length>=drawingLimits.strokes
 const checkpoint=useRef(onCheckpoint);checkpoint.current=onCheckpoint
 useEffect(()=>{
  if(disabled)return
  const timer=setInterval(()=>{
   const mark=live.current;if(!mark||!checkpoint.current)return
   const remaining=drawingLimits.totalPoints-drawingPointCount(draft.current.strokes)
   const value={strokes:[...draft.current.strokes,'points' in mark?{...mark,points:simplifyPoints(mark.points).slice(0,remaining)}:{...mark}]}
   if(drawingSchema.safeParse(value).success)checkpoint.current(value)
  },1000)
  return()=>clearInterval(timer)
 },[disabled])
 function commit(strokes:DrawingMark[]){const value={strokes};if(!drawingSchema.safeParse(value).success){setLimited(true);return false}draft.current=value;cacheBase();onChange(value);setLimited(false);queuePaint();return true}
 function update(e:PointerEvent<HTMLCanvasElement>){const mark=live.current;if(!mark)return;if('points' in mark){if(mark.points.length<4000)mark.points.push(point(e))}else live.current=makeShape(mark.tool,mark.from,point(e),mark.color,mark.size,mark.fill,e.shiftKey);queuePaint()}
 function finish(e:PointerEvent<HTMLCanvasElement>){if(pointer.current!==e.pointerId)return;update(e);pointer.current=null;let mark=live.current;live.current=null;if(mark){if('points' in mark)mark={...mark,points:simplifyPoints(mark.points).slice(0,drawingLimits.totalPoints-total)};if(!('points' in mark)||mark.points.length)if(commit([...draft.current.strokes,mark]))setRedo([])}if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);queuePaint()}
 function chooseTool(next:Tool){change({tool:next});document.getElementById(`${id}-shapes`)?.hidePopover()}
 function pick(e:PointerEvent<HTMLCanvasElement>){const el=canvas.current!,ctx=el.getContext('2d')!,p=point(e),pixel=ctx.getImageData(Math.min(el.width-1,Math.floor(p[0]*el.width)),Math.min(el.height-1,Math.floor(p[1]*el.height)),1,1).data;change({color:`#${[...pixel].slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('')}`,tool:'pencil'})}
 function toolButton(value:Tool,Icon:typeof Pencil,label:string){return <motion.button type="button" className="cizgi-tool" aria-label={label} title={label} aria-pressed={tool===value} disabled={disabled} whileTap={reduced?undefined:{scale:.94}} onClick={()=>chooseTool(value)}><Icon size={19}/>{tool===value&&<motion.i className="cizgi-tool-indicator" layoutId={`${id}-tool`} transition={{duration:reduced?0:.16}}/>}</motion.button>}
 return <div className="cizgi-drawing-area">
  <div className="cizgi-canvas-frame"><canvas ref={canvas} className="cizgi-canvas" aria-label={t('cizgiCanvas')} role="img" data-drawing-canvas data-tool={tool}
   onPointerDown={e=>{if(disabled||pointer.current!==null||e.button!==0)return;e.preventDefault();if(tool==='picker'){pick(e);return}if(full||(['pencil','eraser'].includes(tool)&&total>=drawingLimits.totalPoints)){setLimited(true);return}pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);const start=point(e);live.current=shape?makeShape(tool as ShapeTool,start,start,color,size,fill):{color,size,tool:tool as DrawingStroke['tool'],points:[start]};queuePaint()}}
   onPointerMove={e=>{if(pointer.current!==e.pointerId||!live.current)return;e.preventDefault();update(e)}}
   onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/><span className="cizgi-paper-corner" aria-hidden="true"/></div>
  <div className="cizgi-toolbar" role="group" aria-label={t('cizgiTools')}>
   <div className="cizgi-tool-group cizgi-tools-main">
    {toolButton('pencil',Pencil,t('cizgiPencil'))}{toolButton('eraser',Eraser,t('cizgiEraser'))}{toolButton('line',Minus,t('cizgiTool_line'))}
    <button type="button" className="cizgi-tool" aria-label={t('cizgiShapes')} title={t('cizgiShapes')} aria-pressed={closedShape} aria-haspopup="dialog" popoverTarget={`${id}-shapes`} disabled={disabled}><ShapeIcon size={19}/>{closedShape&&<i className="cizgi-tool-indicator"/>}</button>
    {toolButton('picker',Pipette,t('cizgiPicker'))}
    <button type="button" className="cizgi-tool cizgi-color-trigger" aria-label={t('cizgiColors')} title={t('cizgiColors')} aria-haspopup="dialog" popoverTarget={`${id}-colors`} disabled={disabled}><span style={{background:color}}/><Palette size={12}/></button>
   </div>
   <div className="cizgi-tool-group cizgi-history">
    <button type="button" className="cizgi-brush-trigger" aria-label={t('cizgiBrush')} aria-haspopup="dialog" popoverTarget={`${id}-brush`} disabled={disabled}><span className="cizgi-brush-sample"><i style={{width:Math.max(1,size*canvasScale),height:Math.max(1,size*canvasScale),background:color}}/></span><small>{size}</small><SlidersHorizontal size={15}/></button>
    <button type="button" className="cizgi-tool" aria-label={t('cizgiUndo')} disabled={disabled||!drawing.strokes.length} onClick={()=>{setRedo([...redo,drawing.strokes.at(-1)!]);commit(drawing.strokes.slice(0,-1))}}><Undo2 size={19}/></button>
    <button type="button" className="cizgi-tool" aria-label={t('cizgiRedo')} disabled={disabled||!redo.length} onClick={()=>{if(commit([...drawing.strokes,redo.at(-1)!]))setRedo(redo.slice(0,-1))}}><Redo2 size={19}/></button>
    <button type="button" className="cizgi-tool" aria-label={t('cizgiClear')} disabled={disabled||!drawing.strokes.length} onClick={()=>setClear(true)}><Trash2 size={19}/></button>
   </div>
  </div>
  <div id={`${id}-shapes`} popover="auto" role="dialog" aria-label={t('cizgiShapes')} className="cizgi-tool-popover">
   <strong>{t('cizgiShapes')}</strong><div className="cizgi-shape-options">{shapeTools.filter(value=>value!=='line').map(value=>{const Icon=icons[value];return <button type="button" className="cizgi-shape-choice" key={value} aria-pressed={tool===value} onClick={()=>chooseTool(value)}><Icon size={22} style={value==='ellipse'?{transform:'scaleX(1.25)'}:undefined}/>{t(`cizgiTool_${value}`)}</button>})}</div>
   <div className="cizgi-fill-style" role="group" aria-label={t('cizgiShapeStyle')}>{[false,true].map(value=><button type="button" key={String(value)} aria-pressed={fill===value} onClick={()=>change({fill:value})}><Square size={16} fill={value?'currentColor':'none'}/>{t(value?'cizgiFilled':'cizgiOutline')}</button>)}</div>
  </div>
  <div id={`${id}-colors`} popover="auto" role="dialog" aria-label={t('cizgiColors')} className="cizgi-tool-popover">
   <strong>{t('cizgiColors')}</strong><div className="cizgi-palette">{drawingPalette.map(([value,name])=><button type="button" key={value} className="cizgi-swatch" style={{'--ink':value} as CSSProperties} aria-label={t(`cizgiColor_${name}`)} title={t(`cizgiColor_${name}`)} aria-pressed={color.toLowerCase()===value.toLowerCase()} onClick={()=>change({color:value})}>{color.toLowerCase()===value.toLowerCase()&&<Check size={17} style={{color:['#000000','#555555','#8B1C24','#795548','#2E7D32','#1976D2','#283593','#8E44AD'].includes(value)?'#ffffff':'#152017'}}/>}</button>)}</div>
   <label className="cizgi-custom">{t('cizgiCustomColor')}<input type="color" aria-label={t('cizgiCustomColor')} value={color} onChange={e=>change({color:e.target.value})}/></label>
  </div>
  <div id={`${id}-brush`} popover="auto" role="dialog" aria-label={t('cizgiBrush')} className="cizgi-tool-popover">
   <strong>{t('cizgiBrush')}</strong><label className="cizgi-brush-control"><span className="cizgi-brush-sample"><i style={{width:Math.max(1,size*canvasScale),height:Math.max(1,size*canvasScale),background:color}}/></span><input aria-label={t('cizgiBrush')} type="range" min="1" max="32" value={size} style={{'--brush-progress':`${(size-1)/31*100}%`} as CSSProperties} onChange={e=>change({size:Number(e.target.value)})}/><output>{size}</output></label>
  </div>
  {(full||limited)&&<p role="status" className="cizgi-drawing-limit">{t('cizgiDrawingFull')}</p>}
  {clear&&<Dialog title={t('cizgiClearConfirm')} onClose={()=>setClear(false)}><div className="actions"><button className="button secondary" onClick={()=>setClear(false)}>{t('cancel')}</button><button className="button primary" onClick={()=>{commit([]);setRedo([]);setClear(false)}}>{t('cizgiClear')}</button></div></Dialog>}
 </div>
}
