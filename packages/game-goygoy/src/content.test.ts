import {createHash} from 'node:crypto'
import {readFileSync, readdirSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {approvedMemes, approvedSituations, meme, memeCatalog, situationCatalog} from './content'
import {memeScenes} from './meme-scenes'

describe('Goygoy playable content', () => {
  it('validates both image manifests and keeps a full mixed deck', () => {
    const ids = new Set<string>()
    const hashes = new Set<string>()
    for (const pack of ['global', 'turkey'] as const) {
      const directory = `apps/web/public/goygoy/memes/${pack}`
      const cards = memeCatalog.filter(card => card.pack === pack)
      expect(cards.length).toBeGreaterThanOrEqual(27)
      expect(readdirSync(directory).sort()).toEqual(cards.map(card => card.localFilename).sort())
      expect(approvedMemes(pack)).toEqual(cards.map(card => card.id))
      for (const card of cards) {
        expect(card.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        expect(ids.has(card.id)).toBe(false)
        ids.add(card.id)
        expect(card.title).toBeTruthy()
        expect(card.sourceType).toBeTruthy()
        expect(card.sourceUrl).toMatch(/^https:\/\//)
        expect(card.attribution).toBeTruthy()
        expect(card.localeTags).toContain(pack === 'turkey' ? 'tr' : 'global')
        expect(card.categoryTags).toContain('reaction')
        expect(card.version).toBe(2)
        expect(meme(card.id).caption.tr).toBe(card.title)
        const path = `${directory}/${card.localFilename}`
        const bytes = readFileSync(path)
        const imageHeaders = {
          jpg: bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
          png: bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
          webp: bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
        }
        expect(card.localFilename, path).toMatch(/^[a-z0-9-]+\.(jpg|png|webp)$/)
        expect(imageHeaders[card.localFilename.split('.').at(-1) as keyof typeof imageHeaders], path).toBe(true)
        expect(bytes.length, path).toBeLessThan(200_000)
        const hash = createHash('sha256').update(bytes).digest('hex')
        expect(hashes.has(hash), path).toBe(false)
        hashes.add(hash)
      }
    }
    expect(approvedMemes('mixed')).toEqual([...ids])
    expect(ids.size).toBeGreaterThanOrEqual(8 * (7 + 7 - 1))
  })

  it('resolves legacy saved cards without dealing them to new matches', () => {
    const active = new Set(approvedMemes('mixed'))
    for (const [id,,,,tr,en] of Object.values(memeScenes).flat()) {
      expect(active.has(id)).toBe(false)
      expect(meme(id)).toEqual({id, asset:`/goygoy/v1/${id}.svg`, caption:{tr,en}})
    }
  })

  it('retains the bilingual situation catalog', () => {
    expect(approvedSituations.length).toBeGreaterThanOrEqual(500)
    expect(new Set(approvedSituations).size).toBe(approvedSituations.length)
    for (const card of situationCatalog) {
      expect(card.text.tr).toBeTruthy()
      expect(card.text.en).toBeTruthy()
    }
  })
})
