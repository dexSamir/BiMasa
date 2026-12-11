import {readdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join} from 'node:path';
import {promisify} from 'node:util';
import {brotliCompress, constants, gzip} from 'node:zlib';

const brotli = promisify(brotliCompress);
const gzipFile = promisify(gzip);
const extensions = new Set(['.css', '.html', '.js', '.svg']);
const encodings = {
  '.br': input => brotli(input, {params: {[constants.BROTLI_PARAM_QUALITY]: 8}}),
  '.gz': input => gzipFile(input, {level: 9}),
};

async function compressDirectory(directory) {
  const files = await readdir(directory, {withFileTypes:true});
  // Bound native Brotli contexts as well as JavaScript heap during constrained builds.
  for (const file of files) {
    const path = join(directory, file.name);
    if (file.isDirectory()) { await compressDirectory(path); continue; }
    if (!file.isFile() || !extensions.has(extname(path))) continue;
    const content = await readFile(path);
    if (content.length < 1024) continue;
    await Promise.all(Object.entries(encodings).map(async ([suffix, encode]) => {
      const compressed = await encode(content);
      if (compressed.length < content.length) await writeFile(path + suffix, compressed);
    }));
  }
}

await compressDirectory('dist/web');
