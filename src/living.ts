import type { Message } from "./model";
import type { Config } from "./modes";
export type Summary = {
  visibility: "private" | "public";
  theme: import("./tableThemes").Theme;
  capacity: number;
  saved: boolean;
  duo?: boolean;
  partner?: string;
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
  continuation?: { expires?: number; mine?: boolean };
  repeatable?: boolean;
  pending: string[];
  owner: string;
  messages: Message[];
  authors?: Record<string,{name:string;avatar:number}>;
  results: string[];
  puzzle?: {
    id: string;
    clues: string[];
    options: string[];
    misses: number[];
    solved?: string;
  };
  proposal?: {
    id: string;
    by: string;
    game: number;
    config: Config;
    expires: number;
    bots?: number;
    ready: number;
    mine: boolean;
  };
  playing?: {
    names: string[];
    round: number;
    match: string;
    attempt: number;
    view?: ReturnType<typeof import("../spectator").watch>;
  };
};
