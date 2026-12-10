import type {GameConfig} from '../packages/game-core/src';
import {renk} from '../packages/game-renk/src';

// Capture the real engine before a transport fixture temporarily spies on start.
const startRenk=renk.start;

export function ordinaryRenkStart(config:GameConfig) {
  // Seed 1 produces a numbered opening for the exercised 2/5/8/9/10-player tables.
  let seed=1;
  const state=startRenk(config,limit=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/2**32*limit);
  });
  if(state.pending || state.discards.at(-1)?.kind!=='number') {
    throw new Error('ordinary_renk_fixture_requires_numbered_opening');
  }
  return state;
}
