import { physical, indicator } from "./src/original/numbers";
import { validateOkeyHand } from "./src/original/validator";
export const wins = (hand: number[], ind: number) =>
  !!validateOkeyHand(hand.map(physical), indicator(ind));
