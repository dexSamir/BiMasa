import {createHash} from 'node:crypto'
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {describe, expect, it} from 'vitest'
import {goygoyCardsNeeded} from '../../shared/src'
import {goygoy} from './index'
import {approvedAssets, approvedMemes, approvedSituations, meme, memeCatalog, memeDeckCatalog, legacyMemeCatalog, playableMemes, situationCatalog} from './content'
import {validatePublicGoygoyAssets} from './validate-public-assets'
import {memeScenes} from './meme-scenes'

describe('Goygoy playable content', () => {
  it('validates both existing image manifests and detects byte duplicates', () => {
    const approvals = new Set(approvedAssets.map(card => card.id))
    const ids = new Set<string>()
    const hashes = new Set<string>()
    for (const pack of ['global', 'turkey'] as const) {
      const directory = `packages/game-goygoy/review/memes/${pack}`
      const cards = memeCatalog.filter(card => card.pack === pack)
      expect(cards.length).toBeGreaterThanOrEqual(27)
      expect(readdirSync(directory).sort()).toEqual(cards.filter(card => !approvals.has(card.id)).map(card => card.localFilename).sort())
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
        expect([2,3]).toContain(card.version)
        expect(meme(card.id).caption.tr).toBe(card.title)
        const path = approvals.has(card.id) ? `apps/web/public/goygoy/memes/${pack}/${card.localFilename}`
          : `${directory}/${card.localFilename}`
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
    expect(ids.size).toBeGreaterThanOrEqual(8 * (7 + 7 - 1))
  })

  it('keeps permission records separate from the full gameplay catalog', () => {
    expect(approvedMemes().every(id => approvedAssets.some(card => card.id === id))).toBe(true)
    expect(approvedMemes()).not.toEqual(expect.arrayContaining(['mona-lisa','the-scream','kaplumbaga-terbiyecisi']))
    const required = goygoyCardsNeeded(3, 'quick')
    const state = goygoy.start({players:['a','b','c'],length:'quick',teams:false},max => max - 1)
    expect([...state.deck,...Object.values(state.hands).flat()]).toHaveLength(required)
    expect(goygoy.deckSize).toBeGreaterThanOrEqual(500)
    expect(memeDeckCatalog.filter(card=>card.pack==='turkey')).toHaveLength(300)
    expect(memeDeckCatalog.filter(card=>card.pack==='global')).toHaveLength(200)
    expect(() => validatePublicGoygoyAssets('apps/web/public')).not.toThrow()
  })

  it('rejects files that are accidentally copied into the public deck', () => {
    const root = mkdtempSync(join(tmpdir(),'bimasa-deck-'))
    try {
      const directory = join(root,'goygoy/memes/global')
      mkdirSync(directory,{recursive:true})
      writeFileSync(join(directory,'unapproved.webp'),'unapproved')
      expect(() => validatePublicGoygoyAssets(root)).toThrow('lacks a matching approval')
    } finally {
      rmSync(root,{recursive:true,force:true})
    }
  })

  it('resolves legacy saved cards without dealing them to new matches', () => {
    const active = new Set(playableMemes('mixed'))
    for(const card of legacyMemeCatalog) {
      expect(active.has(card.id)).toBe(false)
      expect(meme(card.id).asset).toBe(card.asset)
    }
    for (const [id,,,,tr,en] of Object.values(memeScenes).flat()) {
      expect(active.has(id)).toBe(false)
      expect(meme(id)).toEqual({id, asset:`/goygoy/v1/${id}.svg`, caption:{tr,en}})
    }
  })

  it('retains the bilingual situation catalog', () => {
    expect(approvedSituations.length).toBeGreaterThanOrEqual(500)
    expect(new Set(approvedSituations).size).toBe(approvedSituations.length)
    const revised = situationCatalog.filter(card => card.version === 2)
    expect(revised.length).toBeGreaterThan(0)
    for (const card of revised) {
      const original = card.id.replace(/-v2$/, '')
      expect(approvedSituations).not.toContain(original)
      expect(situationCatalog.find(item => item.id === original)?.status).toBe('disabled')
      expect(card.text.az).toBeTruthy()
    }
    for (const card of situationCatalog) {
      expect(card.text.tr).toBeTruthy()
      expect(card.text.en).toBeTruthy()
    }
  })
})
