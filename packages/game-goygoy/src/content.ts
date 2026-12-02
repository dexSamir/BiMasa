import type {GoygoyMeme, GoygoyText} from '../../shared/src/index'
import globalManifest from './global-meme-manifest.json'
import turkeyManifest from './turkey-meme-manifest.json'
import {memeScenes} from './meme-scenes'
import {situationPacks} from './situations'

type ContentStatus = 'approved' | 'disabled'
type Situation = {id: string; text: GoygoyText; pack: string; version: number; status: ContentStatus; locales: readonly string[]}
const manifests = {global: globalManifest, turkey: turkeyManifest}
export type GoygoyDeck = keyof typeof manifests | 'mixed'
const locales = ['tr', 'en'] as const
function packCards(pack: keyof typeof manifests) {
  return manifests[pack].map(card => ({
    ...card, pack, version: 2,
    asset: `/goygoy/memes/${pack}/${card.localFilename}`,
    caption: {tr: card.title, en: card.title},
  }))
}
const globalCards = packCards('global')
const turkeyCards = packCards('turkey')
export const memeCatalog = [...globalCards, ...turkeyCards]
const deckIds = {
  global: globalCards.map(card => card.id),
  turkey: turkeyCards.map(card => card.id),
  mixed: memeCatalog.map(card => card.id),
}
export function approvedMemes(deck: GoygoyDeck = 'mixed'): readonly string[] {
  return deckIds[deck]
}

export const situationCatalog: readonly Situation[] = Object.entries(situationPacks).flatMap(([pack, rows]) =>
  rows.map(row => {
    const [id, tr, en] = row.split('|')
    if (!id || !tr || !en) throw new Error(`Invalid Goygoy situation in ${pack}: ${row}`)
    return {id, pack, text:{tr,en}, version:1, status:'approved', locales}
  }))

export const approvedSituations = situationCatalog.filter(item => item.status === 'approved').map(item => item.id)
// Legacy IDs are still present in persisted hands and match results.
const memesById = new Map<string, GoygoyMeme>()
for (const [id,,,,tr,en] of Object.values(memeScenes).flat()) {
  memesById.set(id, {id, asset:`/goygoy/v1/${id}.svg`, caption:{tr,en}})
}
for (const {id, asset, caption} of memeCatalog) memesById.set(id, {id, asset, caption})
const situationsById = new Map(situationCatalog.map(({id, text}) => [id, {id, text}]))
export function meme(id: string) {
  const item = memesById.get(id)
  if (!item) throw new Error(`Unknown Goygoy meme: ${id}`)
  return item
}

export function situation(id: string) {
  const item = situationsById.get(id)
  if (!item) throw new Error(`Unknown Goygoy situation: ${id}`)
  return item
}
