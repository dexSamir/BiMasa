/* global console */
import {readFile, access, readdir} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';

async function markdownFiles(directory) {
  const files=[];
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    const path=resolve(directory,entry.name);
    if(entry.isDirectory())files.push(...await markdownFiles(path));
    else if(entry.name.endsWith('.md'))files.push(path);
  }
  return files;
}
const files = ['README.md',...await markdownFiles('docs'),...await markdownFiles('design-system')];
const broken = [];
for (const file of files) {
  const text = await readFile(file, 'utf8');
  for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1].split('#')[0];
    if (!target || /^(https?:|mailto:)/.test(target)) continue;
    try { await access(resolve(dirname(file), decodeURIComponent(target))); }
    catch { broken.push(`${file}: ${target}`); }
  }
}
if (broken.length) throw new Error(`Broken documentation links:\n${broken.join('\n')}`);
console.info(`${files.length} Markdown documents: local links verified`);
