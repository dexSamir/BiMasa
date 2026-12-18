import { jokes, prompts } from "../pieces";
export type GoygoyDeck = "family";
const stamps = Array.from("☕🥯🚐🍲🪙🥿⛴🥧📱📦📅🎬📷💻⏳🎮📺🗺🧊🍿⏰🐈👏📊");
export const library = jokes.map((caption, i) => ({
  id: String(i),
  caption,
  source: "BiMasa Family",
  rights: "project-original",
  approved: true,
  category:
    i < 106
      ? "Klasik tepki"
      : i < 114
        ? "Türkiye · Günlük hayat"
        : i < 122
          ? "Dijital hayat"
          : "Ortak mizah",
  stamp: stamps[i - 106],
}));
export const playableMemes = (_?: GoygoyDeck) =>
  library.filter((m) => m.approved).map((m) => m.id);
export const approvedSituations = prompts.map((_, i) => String(i));
const local = (tr: string) => ({ tr, az: tr, en: tr });
export const meme = (id: string) => ({
  id,
  asset: "",
  caption: local(jokes[+id]),
});
export const situation = (id: string) => ({ id, text: local(prompts[+id]) });
