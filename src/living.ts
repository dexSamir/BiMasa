import type { Message } from "./model";
import type { Config } from "./modes";
import type { Prompt } from "./prompts";
export type Summary = {
  duo?: boolean;
  partner?: string;
  promptText?: string;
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
  memory: string[];
  results: string[];
  prompt?: {
    id: string;
    card: Prompt;
    counts: number[];
    mine?: number;
  };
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
    ready: number;
    mine: boolean;
  };
  playing?: { names: string[]; round: number };
};
