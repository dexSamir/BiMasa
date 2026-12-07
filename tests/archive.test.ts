import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,copyFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {expect,it} from 'vitest';
it('creates reproducible source-only archives even when runtime secrets and artifacts are tracked',()=>{
 const root=mkdtempSync(join(tmpdir(),'bimasa-archive-'));
 try{
  mkdirSync(join(root,'scripts'));copyFileSync('scripts/source-archive.py',join(root,'scripts/source-archive.py'));
  for(const file of ['package.json','package-lock.json','README.md'])writeFileSync(join(root,file),'fixture');
  mkdirSync(join(root,'.bimasa'));writeFileSync(join(root,'.bimasa/session-key'),'test fixture only');writeFileSync(join(root,'.env'),'test fixture only');
  mkdirSync(join(root,'apps'));writeFileSync(join(root,'apps/main.ts'),'export const source=true;');mkdirSync(join(root,'apps/node_modules'));writeFileSync(join(root,'apps/node_modules/file'),'artifact');
  execFileSync('git',['init','-q'],{cwd:root});execFileSync('git',['add','.'],{cwd:root});
  const script=join(root,'scripts/source-archive.py'),one=join(root,'one.tar.gz'),two=join(root,'two.tar.gz');
  execFileSync('python3',[script,'create',one]);execFileSync('python3',[script,'create',two]);
  expect(readFileSync(one)).toEqual(readFileSync(two));
  const listing=execFileSync('tar',['-tzf',one],{encoding:'utf8'});expect(listing).toContain('apps/main.ts');expect(listing).not.toMatch(/\.env|\.bimasa|node_modules/);
  symlinkSync(resolve(root,'.env'),join(root,'apps/link.ts'));execFileSync('git',['add','apps/link.ts'],{cwd:root});
  expect(()=>execFileSync('python3',[script,'create',join(root,'link.tar.gz')],{stdio:'pipe'})).toThrow();
 }finally{rmSync(root,{recursive:true,force:true});}
});
