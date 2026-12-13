import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'
import {URL, fileURLToPath} from 'node:url'
import process from 'node:process'
import console from 'node:console'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Only the local example imports this entry point. No server, accounts or API clients.
const root = fileURLToPath(new URL('../../', import.meta.url))
const screens = process.argv.includes('--screens')
const file = process.argv.slice(2).find(arg => arg !== '--screens') ||
  join(tmpdir(), screens ? 'BiMasa.html' : 'BiMasa-notebook.html')
const entry = screens ? 'screens/Screens' : 'Notebook'
const bundle = await build({
  absWorkingDir:root, entryPoints:['tests/notebook/' + entry + '.tsx'], write:false,
  bundle:true, minify:true, jsx:'automatic', outdir:'out', loader:{'.webp':'dataurl','.svg':'dataurl','.woff2':'dataurl'},
  define:{'process.env.NODE_ENV':'"production"'}, legalComments:'none',
})
const content = suffix => bundle.outputFiles.find(f => f.path.endsWith(suffix)).text
const licenses = await Promise.all(['react','react-dom','scheduler','lucide-react','@fontsource-variable/manrope']
  .map(name=>readFile(join(root,'node_modules',name,'LICENSE'),'utf8')))
if (screens) {
  for (const name of ['motion','framer-motion','motion-dom','motion-utils']) {
    licenses.push(await readFile(join(root,'node_modules',name,'LICENSE.md'),'utf8'))
  }
}
await writeFile(file,`<!doctype html><html lang="tr"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover${screens ? ", interactive-widget=resizes-content" : ""}">
<title>BiMasa · ${screens ? "Ekran taslakları" : "Masa defteri"}</title>
<style>${content('.css')}</style></head>
<body><div id="root"></div><script>${content('.js').replaceAll('</script','<\\/script')}</script>
<!-- ${licenses.join('\n').replaceAll('--','- -')} -->
</body></html>`)
console.log(file)
