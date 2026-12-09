import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {createServer} from '../apps/server/src/server';

it('serves real public routes, rejects unknown URLs and keeps private responses uncacheable and unindexed',async()=>{
 const root=await mkdtemp(join(tmpdir(),'bimasa-public-content-'));
 await writeFile(join(root,'index.html'),'<!doctype html><html lang="tr"><head><title>BiMasa</title></head><body><div id="root"></div></body></html>');
 const app=await createServer({secret:'synthetic-public-content-test-secret-32-characters',webRoot:root,secure:true,publicOrigin:'https://bimasa.example'});
 try{
  const home=await app.inject('/');expect(home.statusCode).toBe(200);expect(home.body).toContain('rel="canonical"');expect(home.body).toContain('href="/oyunlar/okey"');
  const guide=await app.inject('/oyunlar/okey');expect(guide.statusCode).toBe(200);expect(guide.body).toContain('<h1>Okey nasıl oynanır?');
  expect(guide.headers['strict-transport-security']).toBe('max-age=86400');expect(guide.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');expect(guide.headers['content-security-policy']).toContain("connect-src 'self' wss://bimasa.example");
  expect((await app.inject('/robots.txt')).body).toContain('Disallow: /api/');expect((await app.inject('/sitemap.xml')).body).not.toContain('/masa');
  const missing=await app.inject({url:'/does-not-exist',headers:{accept:'text/html'}});expect(missing.statusCode).toBe(404);
  const table=await app.inject({url:'/masa',headers:{accept:'text/html'}});expect(table.statusCode).toBe(200);expect(table.headers['x-robots-tag']).toContain('noindex');
  const privateProfile=await app.inject('/api/profile/me');expect(privateProfile.statusCode).toBe(401);expect(privateProfile.headers['cache-control']).toBe('no-store');expect(privateProfile.headers['x-robots-tag']).toContain('noindex');
  expect((await app.inject('/api/config')).json().features.kelimeParty).toBe(false);
 }finally{await app.close();await rm(root,{recursive:true,force:true})}
});
