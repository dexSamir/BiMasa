import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {expect,it} from 'vitest';
import {privateImages,matchesEtag} from '../apps/server/src/private-images';
import {createServer} from '../apps/server/src/server';
import {memeCatalog,approvedAssets} from '../packages/game-goygoy/src/content';
it('bounds cached bytes/entries, hashes actual content and invalidates changed editorial slugs',async()=>{
 const root=await mkdtemp(join(tmpdir(),'bimasa-images-'));
 try{
  const load=privateImages(10,2);for(const name of ['a','b','c'])await writeFile(join(root,name),name);
  const first=await load(join(root,'a'));expect(await load(join(root,'a'))).toBe(first);
  expect(matchesEtag(`"other", W/${first.etag}`,first.etag)).toBe(true);expect(matchesEtag('*',first.etag)).toBe(true);
  await load(join(root,'b'));await load(join(root,'c'));expect(await load(join(root,'a'))).not.toBe(first);
  await writeFile(join(root,'a'),'different bytes');expect((await load(join(root,'a'))).etag).not.toBe(first.etag);
 }finally{await rm(root,{recursive:true,force:true});}
});
it('authorizes both full images and conditional responses, including after session revocation',async()=>{
 const app=await createServer({secret:'image-test-secret-at-least-32-characters'});
 try{
  const guest=await app.inject({method:'POST',url:'/api/guest',payload:{adult:true}}),cookie=`bimasa_session=${guest.cookies[0]!.value}`;
  const card=memeCatalog.find(c=>!approvedAssets.some(a=>a.id===c.id))!,url=`/api/goygoy-review/cards/${card.id}`;
  const response=await app.inject({url,headers:{cookie}});expect(response.statusCode).toBe(200);expect(response.headers['cache-control']).toBe('private, no-cache, must-revalidate');
  const etag=response.headers.etag!;expect((await app.inject({url,headers:{cookie,'if-none-match':etag}})).statusCode).toBe(304);
  expect((await app.inject({url,headers:{'if-none-match':etag}})).statusCode).toBe(404);
  expect((await app.inject({method:'POST',url:'/api/account/sign-out',headers:{cookie},payload:{}})).statusCode).toBe(200);
  expect((await app.inject({url,headers:{cookie,'if-none-match':etag}})).statusCode).toBe(404);
 }finally{await app.close();}
});
