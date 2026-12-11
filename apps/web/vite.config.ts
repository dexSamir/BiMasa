import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {validatePublicGoygoyAssets} from '../../packages/game-goygoy/src/validate-public-assets'
import { defineConfig,type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Resolve named icons before Rollup loads Lucide's entire barrel into its build graph.
function directIconImports():Plugin {
  const directory=resolve(dirname(createRequire(import.meta.url).resolve('lucide-react/package.json')),'dist/esm')
  const icons=new Map<string,string>()
  for(const match of readFileSync(resolve(directory,'lucide-react.js'),'utf8').matchAll(/export \{([^}]+)\} from '\.\/(icons\/[^']+)';/g)) {
    for(const binding of match[1].split(',')) {
      const name=binding.trim().match(/^default as (\w+)$/)?.[1]
      if(name) icons.set(name,resolve(directory,match[2]))
    }
  }
  return {
    name:'bimasa-direct-icon-imports',apply:'build',enforce:'post',
    transform(code,id) {
      if(id.includes('/node_modules/')||!code.includes('lucide-react'))return
      return {code:code.replace(/import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"];?/g,(statement,bindings:string)=>{
        const names=bindings.split(',').map(binding=>binding.trim().split(/\s+as\s+/))
        if(names.some(([name])=>!icons.has(name)))return statement
        return names.map(([name,local])=>`import ${local??name} from ${JSON.stringify(icons.get(name))};`).join('\n')
      }),map:null}
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwind(), directIconImports(), {
    name:'bimasa-public-goygoy-assets',
    configureServer(server){server.middlewares.use('/drawing-renderer.js',(_req,res)=>{res.setHeader('Content-Type','text/javascript');res.end(readFileSync(fileURLToPath(new URL('../../packages/game-cizgi/src/render.js',import.meta.url)),'utf8'))})},
    generateBundle(){this.emitFile({type:'asset',fileName:'drawing-renderer.js',source:readFileSync(fileURLToPath(new URL('../../packages/game-cizgi/src/render.js',import.meta.url)),'utf8')})},
    buildStart:() => validatePublicGoygoyAssets(fileURLToPath(new URL('./public', import.meta.url))),
  }],
  build: {
    // The server's font-src policy only permits same-origin URLs.
    assetsInlineLimit: (path) => path.endsWith('.woff2') ? false : undefined,
    rollupOptions: {
      output: {
        // Keep the stable UI runtime cacheable across BiMasa releases.
        manualChunks: id => /\/node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react-runtime' : undefined,
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
})
