import type { OkeyWinningHand, Tile } from "../../shared/src/index";
import {
  effectiveFace,
  isOkey,
  jokerFace,
  publicTile,
  tileColors,
  type JokerFace,
  type NumberedTile,
  type PhysicalTile,
} from "./tiles";

export type WinningKind = "melds" | "pairs";

const ranks = 13;
const faceCount = 4 * ranks;
const faceIndex = (face: JokerFace): number =>
  tileColors.indexOf(face.color) * ranks + face.number - 1;

function groupsContainingEachFace(circular = false): number[][][] {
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
    if (circular) {
      for (let start = 0; start < ranks; start++) {
        for (let size = 3; size <= ranks; size++) add(Array.from({length:size}, (_, offset) => base + (start + offset) % ranks));
      }
      continue;
    }
    for (let lowest = 1; lowest <= 11; lowest++) {
      const run: number[] = [base + lowest - 1, base + lowest];
      for (let highest = lowest + 2; highest <= 13; highest++) {
        run.push(base + highest - 1);
        add([...run]);
      }
    }
    for (let lowest = 2; lowest <= 12; lowest++) {
      const highAce = Array.from(
        { length: 14 - lowest },
        (_, offset) => base + lowest + offset - 1,
      );
      add([...highAce, base]);
    }
  }

  return groups;
}

const meldsByFace = groupsContainingEachFace();
const circularMelds = groupsContainingEachFace(true);

type Suggestion = { tiles: number[]; mask: number };
type GroupPlan = {
  groups: Suggestion[];
  complete: number;
  paired: number;
  lengthScore: number;
};

export function suggestOkeyGroups(
  tiles: readonly Tile[],
  joker: JokerFace,
  circular = false,
): Tile[][] {
  const meldPatterns = [...new Set((circular ? circularMelds : meldsByFace).flat())];
  const faces = tiles.map((tile) =>
    tile.joker
      ? -1
      : faceIndex(
          tile.color === null
            ? joker
            : { color: tile.color, number: tile.number! },
        ),
  );
  const byFace = Array.from({ length: faceCount }, (_, face) =>
    faces.flatMap((value, index) => (value === face ? [index] : [])),
  );
  const wild = faces.flatMap((face, index) => (face < 0 ? [index] : []));
  const candidates = new Map<number, Suggestion>();
  function add(tiles: number[], mask: number) {
    if (!candidates.has(mask)) candidates.set(mask, { tiles, mask });
  }

  for (const pattern of meldPatterns) {
    if (pattern.filter((face) => !byFace[face]!.length).length > wild.length)
      continue;
    const matching = pattern.map((face) => [...byFace[face]!, ...wild]);
    function assign(offset: number, chosen: number[], mask: number) {
      if (offset === matching.length) {
        add(chosen, mask);
        return;
      }
      for (const index of matching[offset]!) {
        const bit = 1 << index;
        if (!(mask & bit)) assign(offset + 1, [...chosen, index], mask | bit);
      }
    }
    assign(0, [], 0);
  }

  for (const [first, face] of faces.entries()) {
    for (let second = first + 1; second < faces.length; second++) {
      const other = faces[second]!;
      const sameRank = face % ranks === other % ranks;
      const sameColor = Math.floor(face / ranks) === Math.floor(other / ranks);
      const distance = Math.abs(face - other);
      if (
        face < 0 ||
        other < 0 ||
        sameRank ||
        (sameColor && (distance === 1 || distance === 12))
      ) {
        add(
          distance === 12 && sameColor && face < other
            ? [second, first]
            : [first, second],
          (1 << first) | (1 << second),
        );
      }
    }
  }

  const anchored = tiles.map((_, index) =>
    [...candidates.values()].filter(
      (candidate) => candidate.mask & (1 << index),
    ),
  );
  const memo = new Map<number, GroupPlan>([
    [0, { groups: [], complete: 0, paired: 0, lengthScore: 0 }],
  ]);
  function plan(available: number): GroupPlan {
    const cached = memo.get(available);
    if (cached) return cached;
    const anchor = available & -available;
    let best = plan(available ^ anchor);
    for (const candidate of anchored[31 - Math.clz32(anchor)]!) {
      if ((candidate.mask & available) !== candidate.mask) continue;
      const rest = plan(available ^ candidate.mask);
      const size = candidate.tiles.length;
      const complete = rest.complete + (size >= 3 ? size : 0);
      const paired = rest.paired + (size === 2 ? size : 0);
      const lengthScore = rest.lengthScore + size * size;
      const improvement =
        complete - best.complete ||
        paired - best.paired ||
        lengthScore - best.lengthScore;
      if (improvement > 0)
        best = {
          groups: [candidate, ...rest.groups],
          complete,
          paired,
          lengthScore,
        };
    }
    memo.set(available, best);
    return best;
  }

  return [...plan((1 << tiles.length) - 1).groups]
    .sort((a, b) => b.tiles.length - a.tiles.length)
    .map((group) => group.tiles.map((index) => tiles[index]!));
}

function partitionIntoMelds(
  counts: number[],
  wildcards: number,
  size: number,
  circular: boolean,
): number[][] | null {
  const failed = new Set<string>();

  function search(remaining: number, wild: number): number[][] | null {
    if (remaining === 0) return [];
    if (remaining < 3) return null;

    // A legal rack has at most two wildcards, so every meld uses a physical face.
    const anchor = counts.findIndex((count) => count > 0);
    if (anchor < 0) return null;

    const key = `${wild}:${counts.join("")}`;
    if (failed.has(key)) return null;

    for (const meld of (circular ? circularMelds : meldsByFace)[anchor]!) {
      if (
        meld.length > remaining ||
        (remaining > meld.length && remaining - meld.length < 3)
      )
        continue;

      // A natural tile can trade places with a wildcard standing for the same face.
      const natural = meld.filter((face) => counts[face]! > 0);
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

export function groupOkeyHand(
  tiles: readonly PhysicalTile[],
  indicator: NumberedTile,
  circular = false,
): Pick<OkeyWinningHand, "kind" | "groups"> | null {
  if (
    tiles.length !== 14 ||
    new Set(tiles.map((tile) => tile.id)).size !== tiles.length
  )
    return null;
  const joker = jokerFace(indicator);
  const counts = Array<number>(faceCount).fill(0);
  const wildcards: PhysicalTile[] = [];
  const physical = Array.from(
    { length: faceCount },
    () => [] as PhysicalTile[],
  );
  for (const tile of tiles) {
    if (isOkey(tile, joker)) wildcards.push(tile);
    else {
      const face = faceIndex(effectiveFace(tile, joker));
      counts[face]!++;
      physical[face]!.push(tile);
    }
  }
  if (wildcards.length > 2 || counts.some((count) => count > 2)) return null;

  const unpaired = counts.reduce((sum, count) => sum + (count % 2), 0);
  const pairs =
    wildcards.length >= unpaired && (wildcards.length - unpaired) % 2 === 0;
  const groups = pairs
    ? counts.flatMap((count, face) => (count ? [[face, face]] : []))
    : partitionIntoMelds(counts, wildcards.length, tiles.length, circular);
  if (!groups) return null;
  if (pairs && wildcards.length > unpaired) {
    const face = counts.findIndex((count) => count === 0);
    groups.push([face, face]);
  }

  return {
    kind: pairs ? "pairs" : "melds",
    groups: groups.map((group) => ({
      kind: pairs
        ? "pair"
        : group.every((face) => face % ranks === group[0]! % ranks)
          ? "set"
          : "run",
      tiles: group.map((face) => {
        const tile = physical[face]!.shift() ?? wildcards.shift()!;
        return {
          tile: publicTile(tile, joker),
          as: {
            color: tileColors[Math.floor(face / ranks)]!,
            number: (face % ranks) + 1,
          },
        };
      }),
    })),
  };
}

export function validateOkeyHand(
  tiles: readonly PhysicalTile[],
  indicator: NumberedTile,
  circular = false,
): WinningKind | null {
  return groupOkeyHand(tiles, indicator, circular)?.kind ?? null;
}
