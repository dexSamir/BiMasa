/** Canonical, dependency-free renderer shared by play, reveal, export and moderation. */
export const drawingBackground='#fffdf6';
export function renderDrawing(ctx,drawing,width,height) {
 ctx.clearRect(0,0,width,height);ctx.fillStyle=drawingBackground;ctx.fillRect(0,0,width,height);
 paintMarks(ctx,drawing,width,height);
}
export function paintMarks(ctx,drawing,width,height) {
 ctx.save();ctx.scale(width/1000,height/625);ctx.lineCap='round';ctx.lineJoin='round';
 for(const mark of drawing.strokes){
  ctx.strokeStyle=mark.tool==='eraser'?drawingBackground:mark.color;ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=mark.size;
  ctx.beginPath();
  if('points' in mark){
   const first=mark.points[0];if(!first)continue;
   if(mark.points.length===1){ctx.arc(first[0]*1000,first[1]*625,mark.size/2,0,Math.PI*2);ctx.fill();continue}
   ctx.moveTo(first[0]*1000,first[1]*625);for(const [x,y] of mark.points.slice(1))ctx.lineTo(x*1000,y*625);
   ctx.stroke();continue;
  }
  const [sx,sy]=[mark.from[0]*1000,mark.from[1]*625];
  let dx=mark.to[0]*1000-sx,dy=mark.to[1]*625-sy;
  if(mark.tool==='square'||mark.tool==='circle'){const n=Math.min(Math.abs(dx),Math.abs(dy));dx=(dx<0?-1:1)*n;dy=(dy<0?-1:1)*n}
  const x=Math.min(sx,sx+dx),y=Math.min(sy,sy+dy),w=Math.abs(dx),h=Math.abs(dy);
  if(mark.tool==='line'){ctx.moveTo(sx,sy);ctx.lineTo(sx+dx,sy+dy);ctx.stroke();continue}
  if(mark.tool==='rectangle'||mark.tool==='square')ctx.rect(x,y,w,h);
  else if(mark.tool==='circle'||mark.tool==='ellipse')ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);
  else if(mark.tool==='triangle'){ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.closePath()}
  if(mark.fill)ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
