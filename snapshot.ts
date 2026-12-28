import { randomUUID } from "node:crypto";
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

export const storageVersion = 6;

export function writeSnapshot(file: string, snapshot: unknown) {
  writeFileSync(file + ".tmp", JSON.stringify(snapshot), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}

export function loadSnapshot(file: string) {
  const state = JSON.parse(readFileSync(file, "utf8"));
  if (![3, 4, 5, storageVersion].includes(state.version))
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
    state.version = 4;
  }
  if (state.version === 4) {
    for (const space of state.spaces) {
      Object.assign(space, {
        visibility: "private",
        theme: "oyun",
        capacity: space.duo ? 2 : 6,
        lastActive: 0,
        bans: [],
        savedBy: [],
      });
    }
    state.tableReports = [];
    state.version = 5;
  }
  // Retain saved history on disk, but never restore conversation cards.
  const oldLabels: Record<string, string> = {
    sohbet: "Sohbet", "film-dizi": "Film ve dizi", muzik: "Müzik",
    kitap: "Kitap", teknoloji: "Teknoloji", seyahat: "Seyahat",
    "gece-sohbeti": "Gece sohbeti", "yeni-tanisanlar": "Yeni tanışanlar",
    "mafya-gecesi": "Mafya gecesi",
  };
  state.spaces = state.spaces.filter((space: {
    theme: string; name: string; system?: boolean; members: string[]; prompt?: unknown;
    temporary?: boolean; savedBy?: string[]; bans?: string[];
  }) => {
    delete space.prompt;
    const title = /^(.+) Masası( #[1-9]\d*)?$/u.exec(space.name);
    const oldTitle = title && (space.system
      ? Object.values(oldLabels).includes(title[1])
      : title[1] === oldLabels[space.theme]);
    if (oldTitle) space.name = "Oyun Masası" + (title[2] ?? "");
    if (space.theme === "oyun") return true;
    if (space.system) {
      if (!space.members.length && !space.savedBy?.length && !space.bans?.length)
        return false;
      space.temporary = true;
      if (!oldTitle) space.name = "Oyun Masası";
    }
    space.theme = "oyun";
    return true;
  });
  let changed = state.version !== storageVersion;
  for (const guest of state.users ?? []) {
    if (guest.data && Object.hasOwn(guest.data, "adultDeclared")) {
      delete guest.data.adultDeclared;
      changed = true;
    }
  }
  if (state.version === 5) {
    for (const report of state.tableReports) report.id = randomUUID();
    for (const guest of state.users) {
      delete guest.data.rulesRead;
    }
    state.version = storageVersion;
  }
  if (changed) writeSnapshot(file, state);
  return state;
}
