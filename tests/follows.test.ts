import {describe, expect, it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';

function setup() {
  const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()] as const;
  const now = () => 1_700_000_000_000;
  const store = new Store();
  const rooms = new SocialRooms(store, now, 60_000, {});
  for (const id of [a, b, c]) {
    store.data.profiles[id] = {id, nickname:'Guest', avatar:'owl', language:'tr'};
  }
  store.data.profiles[a]!.recentAllowed = true;
  store.data.profiles[b]!.recentAllowed = true;
  store.data.recent[a] = [b];
  return {a, b, c, store, rooms, now};
}

describe('following', () => {
  it('delivers a durable deduplicated notice and allows follow back without friendship', () => {
    const {a, b, store, rooms, now} = setup();
    rooms.command(a, {type:'social.follow', player:b});
    rooms.command(a, {type:'social.follow', player:b});
    rooms.command(a, {type:'social.unfollow', player:b});
    rooms.command(a, {type:'social.follow', player:b});
    const recovered = new SocialRooms(new Store(undefined, structuredClone(store.data)), now, 60_000, {});
    const notices = recovered.session(b).followNotifications ?? [];
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({follower:{id:a}, following:false, read:false, time:now()});
    expect(recovered.profileView(b, a)).toMatchObject({relationship:{following:false}});
    recovered.command(b, {type:'social.follow', player:a});
    recovered.command(b, {type:'social.notification.read', notification:notices[0]!.id});
    expect(recovered.session(b).followNotifications?.[0]).toMatchObject({following:true, read:true});
    expect(recovered.session(a).friends).toEqual([]);
    expect(recovered.session(b).requests).toEqual([]);
    expect(() => recovered.direct(a, b)).toThrow('friend_required');
    expect(recovered.followingProfiles(a).map(player => player.id)).toEqual([b]);
    recovered.command(a, {type:'social.unfollow', player:b});
    expect(recovered.followingProfiles(a)).toEqual([]);
  });

  it('rejects self-follows and unreachable targets and removes relationships on block', () => {
    const {a, b, c, rooms, store} = setup();
    expect(() => rooms.command(a, {type:'social.follow', player:a})).toThrow('player_not_found');
    expect(() => rooms.command(a, {type:'social.follow', player:c})).toThrow('player_not_found');
    store.data.profiles[b]!.recentAllowed = false;
    expect(() => rooms.command(a, {type:'social.follow', player:b})).toThrow('player_not_found');
    store.data.profiles[b]!.recentAllowed = true;
    store.data.profileDetails = {[a]:{
      bio:'A shared table bio', interests:[], preferredLanguages:[], favorites:[], tone:'forest', share:true, showFollowCounts:true,
    }};
    rooms.command(a, {type:'social.follow', player:b});
    expect(rooms.profileView(b, a)).toMatchObject({followCounts:{followers:0, following:1}});
    expect(rooms.profileView(b, a).details).toBeUndefined();
    rooms.command(b, {type:'social.follow', player:a});
    expect(rooms.profileView(a, b).followCounts).toBeUndefined();
    rooms.command(b, {type:'social.block', player:a});
    expect(rooms.session(b).followNotifications ?? []).toEqual([]);
    expect(rooms.session(a).followNotifications ?? []).toEqual([]);
    expect(() => rooms.profileView(b, a)).toThrow('player_not_found');
    expect(() => rooms.command(a, {type:'social.follow', player:b})).toThrow('player_not_found');
  });
});
