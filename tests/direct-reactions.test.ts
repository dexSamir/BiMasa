import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SocialRooms } from '../apps/server/src/social';
import { Store } from '../apps/server/src/store';
import { commandSchema } from '../apps/server/src/protocol';

function setup() {
  const store = new Store();
  const rooms = new SocialRooms(store, () => 10_000, undefined, {});
  const [alice, bob, outsider] = Array.from({length:3}, () => randomUUID());
  for (const id of [alice, bob, outsider]) {
    store.data.profiles[id] = {id, nickname:id, avatar:'cat', language:'en'};
    rooms.connect(id);
  }
  store.data.friends[alice] = [bob];
  store.data.friends[bob] = [alice];
  rooms.command(alice, {type:'dm.send', player:bob, text:'Hello there'});
  const message = rooms.direct(alice, bob)[0];
  return {store, rooms, alice, bob, outsider, message};
}

describe('direct message reactions', () => {
  it('toggles per-person reactions without duplicates and preserves them across reload', () => {
    const {store, rooms, alice, bob, message} = setup();
    rooms.command(alice, {type:'dm.react', player:bob, message:message.id, reaction:'👏'});
    rooms.command(bob, {type:'dm.react', player:alice, message:message.id, reaction:'👏'});
    expect(message.reactions['👏']).toEqual([alice,bob]);
    rooms.command(alice, {type:'dm.react', player:bob, message:message.id, reaction:'👏'});
    expect(message.reactions['👏']).toEqual([bob]);
    const restored = new SocialRooms(new Store(undefined, structuredClone(store.data)), () => 10_000, undefined, {});
    expect(restored.direct(alice,bob)[0].reactions).toEqual({'👏':[bob]});
  });

  it('rejects outsiders, blocked peers and messages outside visible history', () => {
    const {rooms, alice, bob, outsider, message} = setup();
    expect(() => rooms.command(outsider, {type:'dm.react', player:alice, message:message.id, reaction:'💚'})).toThrow('friend_required');
    expect(() => rooms.command(alice, {type:'dm.react', player:bob, message:randomUUID(), reaction:'💚'})).toThrow('message_not_found');
    rooms.command(alice, {type:'dm.hide', player:bob});
    expect(() => rooms.command(alice, {type:'dm.react', player:bob, message:message.id, reaction:'💚'})).toThrow('message_not_found');
    rooms.command(bob, {type:'social.block', player:alice});
    expect(() => rooms.command(bob, {type:'dm.react', player:alice, message:message.id, reaction:'💚'})).toThrow('friend_required');
    expect(message.reactions).toEqual({});
  });

  it('validates the supported reaction set at the command boundary', () => {
    const {alice, message} = setup();
    expect(commandSchema.safeParse({type:'dm.react', player:alice, message:message.id, reaction:'✨'}).success).toBe(true);
    expect(commandSchema.safeParse({type:'dm.react', player:alice, message:message.id, reaction:'arbitrary'}).success).toBe(false);
  });
});
