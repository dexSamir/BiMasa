import type { OkeyWinningHand } from '../../shared/src/index';
import { effectiveFace, isOkey, jokerFace, publicTile, tileColors, type JokerFace, type NumberedTile, type PhysicalTile } from './tiles';

export type WinningKind = 'melds' | 'pairs';

const ranks = 13;
const faceCount = 4 * ranks;
const faceIndex = (face: JokerFace): number => tileColors.indexOf(face.color) * ranks + face.number - 1;

function groupsContainingEachFace(): number[][][] {
  const groups: number[][][] = Array.from({ length: faceCount }, () => []);
  const add = (faces: number[]) => {
    for (const face of faces) groups[face]!.push(faces);
  };

  for (let rank = 0; rank < ranks; rank++) {
    const set = tileColors.map((_, index) => index * ranks + rank);
    add(set);
    for (let excluded = 0; excluded < set.length; excluded++) {
      add(set.filter((_, index) => index !== excluded));
    }
  }

  for (let color = 0; color < tileColors.length; color++) {
    const base = color * ranks;
    for (let lowest = 1; lowest <= 11; lowest++) {
      const run: number[] = [base + lowest - 1, base + lowest];
      for (let highest = lowest + 2; highest <= 13; highest++) {
        run.push(base + highest - 1);
        add([...run]);
      }
    }
    for (let lowest = 2; lowest <= 12; lowest++) {
      const highAce = Array.from({ length: 14 - lowest }, (_, offset) => base + lowest + offset - 1);
      add([...highAce, base]);
    }
  }

  return groups;
}

const meldsByFace = groupsContainingEachFace();

function partitionIntoMelds(counts: number[], wildcards: number, size: number): number[][] | null {
  const failed = new Set<string>();

  function search(remaining: number, wild: number): number[][] | null {
    if (remaining === 0) return [];
    if (remaining < 3) return null;

    // A legal rack has at most two wildcards, so every meld uses a physical face.
    const anchor = counts.findIndex(count => count > 0);
    if (anchor < 0) return null;

    const key = `${wild}:${counts.join('')}`;
    if (failed.has(key)) return null;

    for (const meld of meldsByFace[anchor]!) {
      if (meld.length > remaining || (remaining > meld.length && remaining - meld.length < 3)) continue;

      // A natural tile can trade places with a wildcard standing for the same face.
      const natural = meld.filter(face => counts[face]! > 0);
      const needed = meld.length - natural.length;
      if (needed > wild) continue;

      for (const face of natural) counts[face]!--;
      const found = search(remaining - meld.length, wild - needed);
      for (const face of natural) counts[face]!++;
      if (found) return [meld, ...found];
    }

    failed.add(key);
    return null;
  }

  return search(size, wildcards);
}

export function groupOkeyHand(tiles: readonly PhysicalTile[], indicator: NumberedTile): Pick<OkeyWinningHand, 'kind' | 'groups'> | null {
  if (tiles.length !== 14 || new Set(tiles.map(tile => tile.id)).size !== tiles.length) return null;
  const joker = jokerFace(indicator);
  const counts = Array<number>(faceCount).fill(0);
  const wildcards: PhysicalTile[] = [];
  const physical = Array.from({ length: faceCount }, () => [] as PhysicalTile[]);
  for (const tile of tiles) {
    if (isOkey(tile, joker)) wildcards.push(tile);
    else {
      const face = faceIndex(effectiveFace(tile, joker));
      counts[face]!++;
      physical[face]!.push(tile);
    }
  }
  if (wildcards.length > 2 || counts.some(count => count > 2)) return null;

  const unpaired = counts.reduce((sum, count) => sum + count % 2, 0);
  const pairs = wildcards.length >= unpaired && (wildcards.length - unpaired) % 2 === 0;
  const groups = pairs
    ? counts.flatMap((count, face) => count ? [[face, face]] : [])
    : partitionIntoMelds(counts, wildcards.length, tiles.length);
  if (!groups) return null;
  if (pairs && wildcards.length > unpaired) {
    const face = counts.findIndex(count => count === 0);
    groups.push([face, face]);
  }

  return {
    kind: pairs ? 'pairs' : 'melds',
    groups: groups.map(group => ({
      kind: pairs ? 'pair' : group.every(face => face % ranks === group[0]! % ranks) ? 'set' : 'run',
      tiles: group.map(face => {
        const tile = physical[face]!.shift() ?? wildcards.shift()!;
        return {
          tile: publicTile(tile, joker),
          as: {color: tileColors[Math.floor(face / ranks)]!, number: face % ranks + 1},
        };
      }),
    })),
  };
}

export function validateOkeyHand(tiles: readonly PhysicalTile[], indicator: NumberedTile): WinningKind | null {
  return groupOkeyHand(tiles, indicator)?.kind ?? null;
}
