import { jokes, prompts } from "../pieces";
export type GoygoyDeck = "family";
export const playableMemes = (_?: GoygoyDeck) => jokes.map((_, i) => String(i));
export const approvedSituations = prompts.map((_, i) => String(i));
const local = (tr: string) => ({ tr, az: tr, en: tr });
export const meme = (id: string) => ({
  id,
  asset: "",
  caption: local(jokes[+id]),
});
export const situation = (id: string) => ({ id, text: local(prompts[+id]) });
