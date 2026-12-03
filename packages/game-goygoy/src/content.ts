import {stagingCards} from './staging'
import type {GoygoyMeme, GoygoyText} from '../../shared/src/index'
import globalManifest from './global-meme-manifest.json'
import turkeyManifest from './turkey-meme-manifest.json'
import memeApprovals from './meme-approvals.json'
import {memeScenes} from './meme-scenes'
import {situationRevisions} from './situation-revisions'
import {situationPacks} from './situations'
import {partySituationPacks} from './party-situations'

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
type MemeApproval = {id: string; sha256: string; rightsUrl: string; license: string; credit: string}
export const approvedAssets: readonly MemeApproval[] = memeApprovals
// Retain these IDs/assets for saved matches; unrelated artworks are not reaction cards.
const archiveOnly = new Set(['mona-lisa', 'the-scream', 'kaplumbaga-terbiyecisi'])
export const memeDeckCatalog = memeCatalog.filter(card => !archiveOnly.has(card.id))
const approvalsById = new Map(approvedAssets.map(approval => [approval.id, approval]))
// Gameplay membership is independent of the source/permission records below.
export function playableMemes(deck: GoygoyDeck = 'mixed'): readonly string[] {
  return memeDeckCatalog.filter(card => deck === 'mixed' || card.pack === deck).map(card => card.id)
}

export function approvedMemes(deck: GoygoyDeck = 'mixed'): readonly string[] {
  return memeDeckCatalog.filter(card => approvalsById.has(card.id) && (deck === 'mixed' || card.pack === deck))
    .map(card => card.id)
}

const legacySituations: readonly Situation[] = Object.entries(situationPacks).flatMap(([pack, rows]) =>
  rows.flatMap(row => {
    const [id, tr, en] = row.split('|')
    if (!id || !tr || !en) throw new Error(`Invalid Goygoy situation in ${pack}: ${row}`)
    const revision = situationRevisions[id]
    const original: Situation = {id, pack, text:{tr,en}, version:1, status:'disabled', locales}
    if (!revision) return [original]
    return [original, {id:`${id}-v2`, pack, text:{tr:revision[0], en:revision[1], az:revision[2]},
      version:2, status:'disabled', locales:['tr','en','az']}]
  }))

// Retired v1/v2 wording remains resolvable for snapshots; new deals use originals below.
export const situationCatalog: readonly Situation[] = [...legacySituations,
  ...Object.entries(partySituationPacks).flatMap(([pack, rows]) => rows.map((row,index): Situation => {
    const [tr,en,az] = row.split('|')
    if (!tr || !en || !az) throw new Error(`Invalid Goygoy party situation: ${pack}/${index + 1}`)
    return {id:`${pack}-party-${index + 1}`,pack,text:{tr,en,az},version:3,status:'approved',locales:['tr','en','az']}
  })),
]

export const approvedSituations = situationCatalog.filter(item => item.status === 'approved').map(item => item.id)
// Legacy IDs are still present in persisted hands and match results.
const memesById = new Map<string, GoygoyMeme>()
for (const [id,,,,tr,en] of Object.values(memeScenes).flat()) {
  memesById.set(id, {id, asset:`/goygoy/v1/${id}.svg`, caption:{tr,en}})
}
for (const {id, asset, caption} of memeCatalog) {
  const approval = approvalsById.get(id)
  memesById.set(id, {id, asset, caption, ...(approval && {credit:{text:`${approval.credit} · ${approval.license}`, url:approval.rightsUrl}})})
}
for (const card of stagingCards) memesById.set(card.id, card)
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
