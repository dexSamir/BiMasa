import type { Message } from "./model";
import type { Config } from "./modes";
export const topics = [
  ["Hangi dünyayı keşfedelim?", "Okyanusun dibi", "Uzak bir gezegen"],
  ["Birlikte ne tasarlayalım?", "Uçan bir şehir", "Konuşan bir orman"],
  ["Bir hikâye nerede başlasın?", "Son vapurda", "Eski bir kitapçıda"],
  ["Hangi icat günlük hayatı kolaylaştırır?"],
  ["Bir kitaba yeni bir son yazsan ne değişirdi?"],
  ["Üç İz · Birlikte tahmin et"],
];
export const puzzleIndex = topics.length - 1;
export type Summary = {
  duo?: boolean;
  partner?: string;
  subject?: string;
  names: string[];
  id: string;
  name: string;
  members: string[];
  present: string[];
  status: string;
  invited: boolean;
  when?: number;
};
export type Living = Summary & {
  pending: string[];
  owner: string;
  messages: Message[];
  memory: number[];
  results: string[];
  topic?: {
    puzzle?: {
      clues: string[];
      options: string[];
      misses: number[];
      solved?: string;
    };
    index: number;
    counts: number[];
    mine?: number;
    id: string;
  };
  proposal?: {
    id: string;
    by: string;
    game: number;
    config: Config;
    expires: number;
    ready: number;
    mine: boolean;
  };
  playing?: { names: string[]; round: number };
};
