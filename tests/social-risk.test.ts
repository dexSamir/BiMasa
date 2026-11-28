import {describe, expect, it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';

describe('risk-based social restriction', () => {
  it('requires two distinct recent suspensions for the same player and accepts verified linking', () => {
    const time = Date.now();
    const store = new Store();
    const rooms = new SocialRooms(store, () => time, 60_000, {});
    rooms.riskVerification = true;
    const player = randomUUID();
    const unrelated = randomUUID();
    for (const id of [player, unrelated]) {
      store.data.profiles[id] = {id, nickname: 'Guest', avatar: 'owl', language: 'tr'};
      rooms.command(id, {type:'room.create',game:'renk',mode:'duel',language:'tr',chat:true});
    }
    const sanction = {report:randomUUID(),player,action:'suspend',time:time-1000};
    store.data.moderationActions.push(sanction, {...sanction});
    expect(() => rooms.command(player, {type:'chat.typing'})).not.toThrow();
    store.data.moderationActions.push({...sanction,report:randomUUID()});
    expect(() => rooms.command(player, {type:'chat.typing'})).toThrow('social_verification_required');
    expect(() => rooms.command(unrelated, {type:'chat.typing'})).not.toThrow();
    store.data.verifiedSocialProfiles = {[player]:true};
    expect(() => rooms.command(player, {type:'chat.typing'})).not.toThrow();
  });
});
