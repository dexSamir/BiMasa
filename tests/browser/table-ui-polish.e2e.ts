import {expect,test,type Page} from '@playwright/test';
import {addRenkPlayer,fitsViewport} from './helpers';

async function clearCenter(page:Page){
 const boxes=await page.locator('.renk-table').evaluate(table=>{
  const box=(selector:string)=>{const b=table.querySelector(selector)!.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height};};
  return {flow:box('.renk-flow'),center:box('.table-center'),north:box('.seat-north'),hand:box('.seat-north .uno-opponent-hand')};
 });
 expect(boxes.flow.y).toBeGreaterThan(boxes.hand.y+boxes.hand.h);
 expect(boxes.flow.y+boxes.flow.h).toBeLessThanOrEqual(boxes.center.y);
 expect(boxes.center.y).toBeGreaterThan(boxes.north.y+boxes.north.h);
 await expect(page.locator('.renk-flow')).toHaveCSS('opacity','1');
}

test('classic Renk reserves distinct north-hand, direction and pile rows at desktop and mobile sizes',async({browser,baseURL})=>{
 const peer=await addRenkPlayer(browser,baseURL!,'Layout fixture');
 try{
  const {page,wire}=peer;
  await page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  expect(await wire.command({type:'room.practice',game:'renk',mode:'classic',capacity:4,chat:false,language:'en'})).toEqual({ok:true});
  await expect(page.locator('.renk-table')).toBeVisible();
  let palette:unknown;
  for(const [width,height] of [[1440,900],[1024,768],[390,844],[320,700],[844,390]]){
   await page.setViewportSize({width,height});await fitsViewport(page);await clearCenter(page);
   const colors=await page.evaluate(()=>{
    const result:Record<string,{bg:string;image:string;ink:string}>={};
    for(const color of ['red','blue','yellow','green','wild']){
     const card=document.createElement('div');card.className=`renk-card card-${color}`;card.style.position='fixed';card.style.left='-1000px';document.body.append(card);
     const css=getComputedStyle(card);result[color]={bg:css.backgroundColor,image:css.backgroundImage,ink:css.color};card.remove();
    }
    return result;
   });
   if(palette)expect(colors).toEqual(palette);else palette=colors;
   await expect(page.locator('.table-flight')).toHaveCount(0);
   await page.screenshot({path:`/tmp/bimasa-ui-renk-${width}.png`,fullPage:true});
  }
 }finally{peer.wire.close();await peer.context.close();}
});
