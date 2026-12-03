import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {approvedAssets,playableMemes,memeCatalog} from '../packages/game-goygoy/src/content'
import {imageDifferenceHash,imageHashDistance} from '../packages/game-goygoy/src/image-fingerprint'
import {validatePublicGoygoyAssets} from '../packages/game-goygoy/src/validate-public-assets'

validatePublicGoygoyAssets('apps/web/public')
const approved=new Set(approvedAssets.map(card=>card.id))
const playable=new Set(playableMemes())
const browser=await chromium.launch()
try {
  const page=await browser.newPage()
  const seen:{id:string;hash:string;sha:string}[]=[]
  let nearDuplicates=0
  for(const card of memeCatalog) {
    const base=approved.has(card.id) ? 'apps/web/public/goygoy' : 'packages/game-goygoy/review'
    const bytes=readFileSync(`${base}/memes/${card.pack}/${card.localFilename}`)
    const pixels=await page.evaluate(async source=>{
      const image=new Image();image.src=source;await image.decode()
      const canvas=document.createElement('canvas');canvas.width=9;canvas.height=8
      const context=canvas.getContext('2d')!
      context.drawImage(image,0,0,9,8)
      return [...context.getImageData(0,0,9,8).data]
    },`data:image/${card.localFilename.endsWith('.webp') ? 'webp':'jpeg'};base64,${bytes.toString('base64')}`)
    const hash=imageDifferenceHash(pixels),sha=createHash('sha256').update(bytes).digest('hex')
    if ('sha256' in card && card.sha256 !== sha) throw Error(`Image checksum mismatch: ${card.id}`)
    if ('differenceHash' in card && card.differenceHash !== hash) throw Error(`Image fingerprint mismatch: ${card.id}`)
    for(const other of seen) {
      const distance=imageHashDistance(hash,other.hash)
      if(sha===other.sha || distance<=4) {
        nearDuplicates++
        const label=`${other.id} / ${card.id}: ${sha===other.sha ? 'identical bytes':`near-identical (${distance}/64)`}`
        if(playable.has(card.id)||playable.has(other.id)) throw Error(`Duplicate playable images: ${label}`)
        console.warn(`Review-only duplicate candidate: ${label}`)
      }
    }
    seen.push({id:card.id,hash,sha})
  }
  console.info(`Validated ${seen.length} local images; ${approved.size} rights-documented (${playableMemes().length} playable reactions); ${nearDuplicates} review candidates require visual comparison.`)
} finally {await browser.close()}
