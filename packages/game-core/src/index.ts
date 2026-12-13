import type { CizgiMode, CizgiScoreTarget, GameAction, GameView, Language, MatchLength, KelimeSettings, RarityTier } from '@bimasa/shared';

export type Random = (upperExclusive: number) => number;
export type GameConfig = { cizgiPace?:'relaxed'|'normal'|'quick'; cizgiMode?:CizgiMode; cizgiTarget?:CizgiScoreTarget; language?:Language; kelimeRarity?:Record<string,RarityTier>; goygoyMode?:'cards'|'writing'; capacity?:number; humans?:string[]; stacking?: boolean; circularSequences?: boolean; sevenZero?: boolean; players: string[]; length: MatchLength; teams: boolean; kelime?: KelimeSettings; recentQuestions?: readonly string[]; recentSituations?: readonly string[]; recentMemes?: readonly string[] };

export interface GamePlugin<State, View extends GameView> {
  readonly ruleVersion: string;
  start(config: GameConfig, random: Random): State;
  project(state: State, player: string, version: number): View;
  apply(state: State, player: string, action: GameAction, random: Random): State;
  next(state: State, random: Random): State;
  bot(state: State): GameAction | null;
  timeout(state: State): GameAction | null;
  expireDeclaration?(state: State, random: Random): State;
  joinRound?(state:State,players:string[],humans:string[]):State;
}

export class RuleError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'RuleError';
  }
}

export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = random(index + 1);
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}
