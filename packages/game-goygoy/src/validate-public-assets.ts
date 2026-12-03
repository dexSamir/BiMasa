import {createHash} from 'node:crypto'
import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {approvedAssets, memeCatalog} from './content'

export function validatePublicGoygoyAssets(publicDirectory: string) {
  const directory = join(publicDirectory, 'goygoy/memes')
  const expected = new Map<string, string>()
  const hashes = new Set<string>()
  const ids = new Set<string>()
  const sources = new Set<string>()
  for (const approval of approvedAssets) {
    const card = memeCatalog.find(item => item.id === approval.id)
    if (!card || ids.has(card.id) || sources.has(card.sourceUrl) || hashes.has(approval.sha256) ||
        !/^[a-f0-9]{64}$/.test(approval.sha256) || !approval.rightsUrl.startsWith('https://') ||
        !approval.license.trim() || !approval.credit.trim()) {
      throw new Error(`Invalid Goygoy image approval: ${approval.id}`)
    }
    ids.add(card.id)
    sources.add(card.sourceUrl)
    hashes.add(approval.sha256)
    expected.set(join(directory, card.pack, card.localFilename), approval.sha256)
  }
  if (existsSync(directory)) {
    for (const pack of readdirSync(directory, {withFileTypes:true})) {
      if (!pack.isDirectory() || !['global', 'turkey'].includes(pack.name)) {
        throw new Error(`Unexpected public Goygoy asset directory: ${pack.name}`)
      }
      for (const file of readdirSync(join(directory, pack.name), {withFileTypes:true})) {
        const path = join(directory, pack.name, file.name)
        const hash = expected.get(path)
        if (!file.isFile() || !hash || createHash('sha256').update(readFileSync(path)).digest('hex') !== hash) {
          throw new Error(`Goygoy image lacks a matching approval: ${pack.name}/${file.name}`)
        }
        expected.delete(path)
      }
    }
  }
  if (expected.size) throw new Error(`Missing approved Goygoy images: ${[...expected.keys()].join(', ')}`)
}
