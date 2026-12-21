import { readFileSync, renameSync, writeFileSync } from "node:fs";

// Frozen v3 positions. The live card bank may be edited or rearranged.
const legacyTitles = [
  "Hangi dünyayı keşfedelim?",
  "Birlikte ne tasarlayalım?",
  "Bir hikâye nerede başlasın?",
  "Hangi icat günlük hayatı kolaylaştırır?",
  "Bir kitaba yeni bir son yazsan ne değişirdi?",
  "Üç İz · Birlikte tahmin et",
];

export const storageVersion = 4;

export function writeSnapshot(file: string, snapshot: unknown) {
  writeFileSync(file + ".tmp", JSON.stringify(snapshot), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}

export function loadSnapshot(file: string) {
  const state = JSON.parse(readFileSync(file, "utf8"));
  if (state.version !== 3 && state.version !== storageVersion)
    throw Error("Family storage version");
  if (!(state.until > Date.now())) return;
  if (state.version === 3) {
    for (const space of state.spaces) {
      space.memory = space.memory.map((index: number) => {
        if (!Number.isInteger(index) || !legacyTitles[index])
          throw Error("Invalid v3 memory entry");
        return legacyTitles[index];
      });
    }
    state.version = storageVersion;
    writeSnapshot(file, state);
  }
  return state;
}
