import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { gameDriver } from '../apps/server/src/game-room';
import { commandSchema } from '../apps/server/src/protocol';
import { SocialRooms } from '../apps/server/src/social';
import { Store } from '../apps/server/src/store';
import { createOkeyTiles, okey, type OkeyState } from '../packages/game-okey/src/index';
import type { NumberedTile } from '../packages/game-okey/src/tiles';
import { renk, type RenkState } from '../packages/game-renk/src/index';
import { challengeCategories, type GameAction, type ProfileDetails } from '../packages/shared/src/index';
import { challengeById, challenges } from '../packages/i18n/src/challenges';

function setup(options: {humans?: number; bot?: boolean; chat?: boolean; challenges?: boolean; okeyTeams?: boolean} = {}) {
  const {humans = 2, bot = false, chat = true, challenges = true, okeyTeams = false} = options;
  const store = new Store();
  let now = 10_000;
  const games = {renk: gameDriver(renk), okey: gameDriver(okey)};
  const rooms = new SocialRooms(store, () => now, undefined, games);
  const players = Array.from({length: humans}, () => randomUUID());
  const [host] = players;
  for (const [index, id] of players.entries()) {
    store.data.profiles[id] = {id, nickname: `Player ${index + 1}`, avatar: 'cat', language: 'tr'};
    rooms.connect(id);
  }
  rooms.command(host, {type:'room.create', game:okeyTeams ? 'okey' : 'renk', mode: okeyTeams ? 'teams' : humans + Number(bot) === 2 ? 'duel' : 'classic',
    capacity: humans + Number(bot), language:'tr', chat, challenges});
  const room = rooms.roomFor(host)!;
  for (const id of players.slice(1)) rooms.command(id, {type:'room.join', code:room.code!});
  if (bot) rooms.command(host, {type:'room.bot.add'});
  function start() {
    rooms.command(host, {type:'room.start'});
    for (const id of players) rooms.command(id, {type:'room.ready'});
    return room.match!;
  }
  function finish(winner: string = host) {
    const match = start();
    complete(match, winner);
  }
  function complete(match: NonNullable<typeof room.match>, winner: string) {
    const state = match.state as RenkState;
    const turn = state.players.indexOf(winner);
    const card = {id:'winner-card', kind:'number', color:'red', number:5} as const;
    match.state = {...state, turn, color:'red', drawn:null, pending:null,
      hands: state.hands.map((hand, index) => index === turn ? [card] : hand)} satisfies RenkState;
    if (rooms.members(room, winner)!.bot) {
      now += 1_000;
      rooms.tick(true);
    } else act(winner, {type:'play', id:card.id});
  }
  function act(id: string, action: GameAction) {
    rooms.command(id, {type:'game.action', roomId: room.id, version:room.match!.version, actionId:randomUUID(), action});
  }
  function restore() {
    const initial = structuredClone({...store.data, rooms:[room]});
    const restored = new SocialRooms(new Store(undefined, initial), () => now, undefined, games);
    for (const player of players) restored.connect(player);
    return restored;
  }
  return {players, room, rooms, store, start, finish, complete, act, restore, view:(id = host) => rooms.view(room, id),
    advance:(ms: number) => { now += ms; return rooms.tick(); }};
}

describe('social moments', () => {
  it('persists completed and dismissed prompts separately after history rotation and restart', () => {
    const {players:[host, guest], room, rooms, view, restore, advance} = setup();
    rooms.command(host, {type:'prompt.choose', kind:'icebreaker', prompt:150});
    rooms.command(host, {type:'chat.send', text:'My answer', prompt:150});
    rooms.command(guest, {type:'prompt.dismiss'});
    expect(view(host).promptHidden).toBe(true);
    expect(view(guest).promptHidden).toBe(true);
    expect(room.promptResponses).toEqual({[host]:{prompt:150,state:'completed'},[guest]:{prompt:150,state:'dismissed'}});
    room.messages = [];
    const resumed = restore();
    expect(resumed.session(host).room?.promptHidden).toBe(true);
    expect(resumed.session(guest).room?.promptHidden).toBe(true);
    advance(2_000);
    rooms.command(host, {type:'prompt.choose', kind:'icebreaker', prompt:151});
    expect(view(host).promptHidden).toBe(false);
    expect(view(guest).promptHidden).toBe(false);
  });

  it('suggests mutually public matching interests and filters target reactions through room mute', () => {
    const {players:[first, second], rooms, store, view, advance} = setup();
    const details: ProfileDetails = {bio:'', interests:['Bilim kurgu'], favorites:[], preferredLanguages:[], tone:'forest', share:true};
    store.data.profileDetails = {[first]:details, [second]:{...details, share:false}};
    expect(view().socialMoments).toMatchObject({targets:[second], reactions:[]});
    expect(view().socialMoments?.commonGround).toBeUndefined();
    store.data.profileDetails[second] = {...details, interests:['bilim KURGU']};
    expect(view().socialMoments?.commonGround).toEqual({player: second, kind:'interest', value:'Bilim kurgu'});
    rooms.command(first, {type:'social.react', player:second, reaction:'👏'});
    expect(view(second).socialMoments?.reactions).toMatchObject([{from:first, to:second, reaction:'👏'}]);
    expect(() => rooms.command(first, {type:'social.react', player:second, reaction:'😄'})).toThrow('rate_limit');
    rooms.command(second, {type:'social.mute', player:first});
    expect(view(second).socialMoments).toBeUndefined();
    expect(() => rooms.command(first, {type:'social.react', player:second, reaction:'😄'})).toThrow('player_not_found');
    rooms.command(second, {type:'social.mute', player:first});
    advance(5_000);
    expect(view(second).socialMoments?.reactions).toEqual([]);
  });

  it('keeps social prompts and directed reactions unavailable without a compatible human peer', () => {
    const {players:[first, second], rooms, view} = setup();
    const prompt = commandSchema.parse({type:'prompt.choose', kind:'icebreaker', prompt:150});
    rooms.command(first, prompt);
    expect(view(second).prompt).toBe(150);
    rooms.command(second, {type:'social.block', player:first});
    expect(view().socialMoments).toBeUndefined();
    expect(view(second).socialMoments).toBeUndefined();
    expect(view(second).prompt).toBeNull();
    expect(() => rooms.command(first, {type:'social.react', player:second, reaction:'😄'})).toThrow('player_not_found');
  });
});

describe('aftergame game switch polls', () => {
  it('retains the finished match and its roster after the winner leaves and another game begins', () => {
    const {players:[host, guest], rooms, finish, view} = setup();
    finish(host);
    const result = view().board?.result;
    rooms.command(host, {type:'room.leave'});
    expect(view(guest).players.map(player => player.id)).toEqual([guest]);
    expect(view(guest).completedResult).toMatchObject({game:'renk', result, players:[{id:host},{id:guest}]});
    rooms.command(guest, {type:'room.switch',game:'okey'});
    rooms.command(guest, {type:'room.bot.fill'});
    rooms.command(guest, {type:'room.start'});
    rooms.command(guest, {type:'room.ready'});
    expect(view(guest).board?.kind).toBe('okey');
    expect(view(guest).completedResult).toMatchObject({game:'renk', result, players:[{id:host},{id:guest}]});
  });

  it('keeps a social table active while participants continue messaging', () => {
    const {players:[host, guest], rooms, room, finish, view, advance} = setup();
    finish();
    expect(view().idleMinutes).toBe(30);
    advance(29 * 60_000);
    rooms.command(guest, {type:'chat.send',text:'Sohbete devam edelim'});
    advance(2 * 60_000);
    expect(rooms.roomFor(host)?.id).toBe(room.id);
    expect(view().messages.at(-1)?.text).toBe('Sohbete devam edelim');
    advance(28 * 60_000);
    expect(rooms.roomFor(host)).toBeUndefined();
  });

  it('keeps votes through reconnect, expires the poll and requires each current player to agree', () => {
    const {players:[host, guest], rooms, room, finish, view, advance, restore} = setup();
    finish();
    const propose = {type:'room.switch', game:'okey'} as const;
    rooms.command(host, propose);
    const poll = view().switchPollUntil!;
    expect(view(guest).switchVotes).toEqual({[host]:'okey'});
    rooms.command(guest, {...propose, stay:true, poll});
    rooms.command(guest, {...propose, stay:true, poll});
    expect(view().switchVotes).toEqual({[host]:'okey', [guest]:'renk'});
    expect(room.game).toBe('renk');
    expect(restore().session(guest).room?.switchVotes).toEqual(view().switchVotes);
    rooms.disconnect(guest);
    expect(() => rooms.command(host, {...propose, poll})).toThrow('rematch_unavailable');
    rooms.connect(guest);
    expect(view(guest).switchPollUntil).toBe(poll);
    advance(90_000);
    expect(view().switchPollUntil).toBeUndefined();
    expect(view().switchVotes).toEqual({});
    expect(() => rooms.command(guest, {...propose, poll})).toThrow('stale_state');
    rooms.command(host, propose);
    expect(view().switchPollUntil).not.toBe(poll);
    rooms.command(guest, {...propose, poll:view().switchPollUntil});
    expect(room.status).toBe('waiting');
    expect(room.game).toBe('okey');
    expect(room.capacity).toBe(4);
    expect(view().switchPollUntil).toBeUndefined();
  });
});

describe('verified aftergame challenges', () => {
  it('preserves the host setting when another player joins a public matchmaking lobby', () => {
    const store = new Store();
    const rooms = new SocialRooms(store, () => 10_000, undefined, {renk:gameDriver(renk)});
    const [host, guest] = [randomUUID(), randomUUID()];
    for (const [index, id] of [host, guest].entries()) {
      store.data.profiles[id] = {id, nickname:`Player ${index + 1}`, avatar:'cat', language:'tr'};
      rooms.connect(id);
    }
    const options = {type:'queue.join', game:'renk', mode:'duel', language:'tr', chat:true} as const;
    rooms.command(host, {...options, challenges:false});
    rooms.command(guest, {...options, challenges:true});
    expect(rooms.roomFor(host)).toBe(rooms.roomFor(guest));
    expect(rooms.session(host).room?.challenges).toBe(false);
    expect(() => rooms.command(guest, {type:'room.challenges', enabled:true})).toThrow('host_only');
    rooms.command(host, {type:'room.challenges', enabled:true});
    expect(rooms.session(guest).room?.challenges).toBe(true);
  });

  it('waits for independent consent and shares one moderated, attributed answer at a time', () => {
    const {players:[winner, partner], rooms, room, store, finish, view, advance} = setup();
    finish();
    const matchId = room.matchId!;
    const select = {type:'challenge.select', matchId, category:'get-to-know'} as const;
    expect(view().board?.result?.winners).toEqual([winner]);
    expect(view().aftergameChallenge).toMatchObject({stage:'available', canAnswer:false, optedIn:false});
    expect(() => rooms.command(winner, select)).toThrow('challenge_unavailable');
    rooms.command(winner, {type:'challenge.opt', matchId, participating:true});
    expect(view().aftergameChallenge?.controller).toBeUndefined();
    rooms.command(partner, {type:'challenge.opt', matchId, participating:true});
    expect(() => rooms.command(partner, select)).toThrow('forbidden');
    rooms.command(winner, select);
    expect(() => rooms.command(winner, select)).toThrow('challenge_unavailable');
    const original = view(partner).aftergameChallenge!;
    expect(original).toMatchObject({stage:'active', controller:winner, responder:partner, canAnswer:true});
    expect(view().aftergameChallenge).toMatchObject({stage:'active', promptId:original.promptId, canAnswer:false});
    rooms.command(partner, {type:'challenge.reroll', matchId, challengeId:original.challengeId!});
    const challenge = view(partner).aftergameChallenge!;
    expect(challenge.promptId).not.toBe(original.promptId);
    expect(challenge.challengeId).not.toBe(original.challengeId);
    const answer = {type:'challenge.answer', matchId, challengeId:challenge.challengeId!, text:'That was funny 😄'} as const;
    expect(() => rooms.command(partner, {...answer, challengeId:original.challengeId!})).toThrow('stale_state');
    expect(() => rooms.command(winner, answer)).toThrow('forbidden');
    expect(() => rooms.command(partner, {...answer, text:'https://example.com'})).toThrow('message_links');
    rooms.command(partner, answer);
    expect(() => rooms.command(partner, answer)).toThrow('challenge_unavailable');
    const message = view().messages.at(-1)!;
    expect(message).toMatchObject({author:{id:partner}, text:answer.text, challenge:{id:challenge.challengeId, promptId:challenge.promptId}});
    expect(view().aftergameChallenge).toMatchObject({stage:'shared', messageId:message.id, canAnswer:true});
    rooms.command(winner, {type:'chat.react', message:message.id, reaction:'👏'});
    rooms.command(winner, {type:'chat.send', text:'What made you choose that?', replyTo:message.id});
    advance(500);
    rooms.command(winner, {...answer, text:'I have my own answer.'});
    expect(view().messages.filter(item => item.challenge)).toHaveLength(2);
    expect(store.data.analytics.filter(event => event.match === matchId).map(event => event.name)).toEqual(expect.arrayContaining([
      'aftergame_challenge_eligible', 'aftergame_challenge_started', 'aftergame_challenge_answer_shared', 'aftergame_challenge_followup',
    ]));
    rooms.command(winner, {type:'room.rematch'});
    rooms.command(partner, {type:'room.rematch'});
    expect(view().aftergameChallenge).toBeUndefined();
    expect(view().messages.some(item => item.id === message.id)).toBe(true);
    expect(() => rooms.command(partner, answer)).toThrow('stale_state');
  });

  it('chooses a volunteer when a bot wins and dismisses the active question when either party withdraws', () => {
    const {players:[first, second, third], rooms, room, finish, view} = setup({humans:3, bot:true});
    finish(room.players.at(-1)!.id);
    const matchId = room.matchId!;
    for (const id of [first, second, third]) rooms.command(id, {type:'challenge.opt', matchId, participating:true, volunteer:id === third});
    expect(view().aftergameChallenge).toMatchObject({sharedTable:true, controller:first});
    rooms.command(first, {type:'challenge.select', matchId, category:'surprise'});
    const challengeId = view(third).aftergameChallenge!.challengeId!;
    expect(view(third).aftergameChallenge).toMatchObject({responder:third, canAnswer:true});
    rooms.command(third, {type:'social.mute', player:first});
    expect(view(second).aftergameChallenge).toMatchObject({stage:'skipped', canAnswer:false});
    expect(() => rooms.command(third, {type:'challenge.answer', matchId, challengeId, text:'Hello!'})).toThrow('challenge_unavailable');
    expect(view(second).messages).toEqual([]);
  });

  it('uses the verified Okey team result and restores the same prompt after reconnect', () => {
    const {players:[winner, loser, teammate, volunteer], rooms, room, start, act, view, restore} = setup({humans:4, okeyTeams:true, challenges:false});
    expect(() => rooms.command(loser, {type:'room.challenges', enabled:true})).toThrow('host_only');
    const setting = commandSchema.parse({type:'room.challenges', enabled:true});
    rooms.command(winner, setting);
    const match = start();
    const state = match.state as OkeyState;
    const tiles = createOkeyTiles();
    const isRedNumber = (tile: typeof tiles[number]): tile is NumberedTile => tile.color === 'red';
    const red = tiles.filter(isRedNumber);
    const indicator = red.find(tile => tile.number === 12)!;
    const discard = red.find(tile => tile.number === 9)!;
    const pairs = red.filter(tile => tile.number <= 7);
    match.state = {...state, turn:0, indicator, indicatorEligible:[], hands:{...state.hands, [winner]:[...pairs, discard]}} satisfies OkeyState;
    const matchId = room.matchId!;
    expect(() => rooms.command(winner, {type:'challenge.opt', matchId, participating:true})).toThrow('challenge_unavailable');
    act(winner, {type:'finish', id:discard.id});
    expect(view().board?.result?.winners).toEqual([winner, teammate]);
    expect(view().board?.kind === 'okey' && view().board?.result).toBeTruthy();
    for(const id of [winner,loser,teammate]) rooms.command(id,{type:'room.next'});
    expect(room.status).toBe('playing');
    expect(() => rooms.command(loser,{type:'challenge.opt',matchId,participating:true})).toThrow('challenge_unavailable');
    rooms.command(volunteer,{type:'room.next'});
    expect(room.status).toBe('aftergame');
    for (const id of [loser, teammate, volunteer]) {
      rooms.command(id, {type:'challenge.opt', matchId, participating:true, volunteer:id === volunteer});
    }
    const select = commandSchema.parse({type:'challenge.select', matchId, category:'thoughtful'});
    expect(() => rooms.command(winner, select)).toThrow('forbidden');
    rooms.command(teammate, select);
    const before = view(volunteer).aftergameChallenge!;
    expect(before).toMatchObject({stage:'active', controller:teammate, responder:volunteer});
    const restored = restore();
    expect(restored.session(volunteer).room?.aftergameChallenge).toEqual(before);
    restored.command(teammate, {type:'room.leave'});
    expect(restored.session(volunteer).room?.aftergameChallenge).toMatchObject({stage:'skipped'});
  });

  it('rotates eligible responders on a rematch and keeps local questions complete', () => {
    const {players:[winner, first, second], rooms, room, finish, complete, view} = setup({humans:3});
    const select = () => {
      const matchId = room.matchId!;
      for (const id of [winner, first, second]) rooms.command(id, {type:'challenge.opt', matchId, participating:true});
      rooms.command(winner, {type:'challenge.select', matchId, category:'fun'});
      return view().aftergameChallenge!;
    };
    finish();
    const initial = select();
    expect(initial.responder).toBe(first);
    for (const id of [winner, first, second]) rooms.command(id, {type:'room.rematch'});
    complete(room.match!, winner);
    const next = select();
    expect(next.responder).toBe(second);
    expect(next.promptId).not.toBe(initial.promptId);
    expect(new Set(challenges.map(challenge => challenge.id)).size).toBe(challenges.length);
    for (const category of challengeCategories) expect(challenges.filter(item => item.category === category).length).toBeGreaterThanOrEqual(4);
    for (const challenge of challenges) {
      expect(challengeById[challenge.id]).toBe(challenge);
      expect([challenge.text.tr, challenge.text.az, challenge.text.en].every(Boolean)).toBe(true);
    }
  });

  it('requires the room setting and chat and excludes abandoned matches', () => {
    const disabled = setup({challenges:false});
    disabled.finish();
    expect(disabled.view().aftergameChallenge).toBeUndefined();
    const playOnly = setup({chat:false});
    expect(() => playOnly.rooms.command(playOnly.players[0], {type:'room.challenges', enabled:true})).toThrow('chat_disabled');
    playOnly.finish();
    expect(playOnly.view().aftergameChallenge).toBeUndefined();
    const abandoned = setup({humans:3});
    abandoned.start();
    abandoned.rooms.command(abandoned.players[2], {type:'room.leave'});
    expect(abandoned.view().board?.result?.reason).toBe('abandoned');
    expect(abandoned.view().aftergameChallenge).toBeUndefined();
  });

  it('reveals a prediction only after both assigned players submit, including across a restore', () => {
    const {players:[winner, partner, spectator], rooms, room, finish, view, restore} = setup({humans:3});
    finish();
    const matchId = room.matchId!;
    for (const player of [winner, partner, spectator]) rooms.command(player, {type:'challenge.opt', matchId, participating:true});
    rooms.command(winner, commandSchema.parse({type:'challenge.select', matchId, category:'prediction'}));
    const challengeId = view().aftergameChallenge!.challengeId!;
    const answer = commandSchema.parse({type:'challenge.answer', matchId, challengeId, choice:1});
    expect(view(winner).aftergameChallenge).toMatchObject({stage:'active', canAnswer:true});
    expect(view(partner).aftergameChallenge).toMatchObject({stage:'active', canAnswer:true});
    expect(() => rooms.command(spectator, answer)).toThrow('forbidden');
    rooms.command(partner, answer);
    expect(view(winner).aftergameChallenge).toMatchObject({stage:'active', canAnswer:true});
    expect(view(partner).aftergameChallenge).toMatchObject({stage:'active', canAnswer:false, submitted:true});
    for (const player of [winner, partner, spectator]) {
      expect(view(player).aftergameChallenge?.reveal).toBeUndefined();
      expect(view(player).messages).toHaveLength(0);
    }
    const restarted = restore();
    restarted.command(winner, answer);
    expect(restarted.view(restarted.roomFor(winner)!, spectator).aftergameChallenge?.reveal).toEqual({guess:1, preference:1});
    expect(restarted.roomFor(winner)!.messages.map(message => message.author.id)).toEqual([winner, partner]);
    restarted.command(spectator, {type:'social.mute', player:partner});
    expect(restarted.session(spectator).room?.aftergameChallenge?.reveal).toBeUndefined();
    expect(restarted.session(spectator).room?.messages).toEqual([]);
  });

  it('lets several participants compare a dilemma and start another activity', () => {
    const {players, rooms, room, finish, view} = setup({humans:4});
    const [winner, first, second, spectator] = players;
    finish();
    const matchId = room.matchId!;
    for (const player of [winner, first, second]) rooms.command(player, {type:'challenge.opt', matchId, participating:true});
    rooms.command(winner, {type:'challenge.select', matchId, category:'dilemma'});
    const challengeId = view().aftergameChallenge!.challengeId!;
    const answer = {type:'challenge.answer', matchId, challengeId, choice:0} as const;
    expect(() => rooms.command(spectator, answer)).toThrow('forbidden');
    expect(() => rooms.command(first, {...answer, choice:8})).toThrow('invalid_payload');
    rooms.command(first, answer);
    rooms.command(second, {...answer, choice:1});
    rooms.command(winner, answer);
    expect(view().aftergameChallenge?.choiceCounts).toEqual([2, 1]);
    expect(view(spectator).aftergameChallenge?.choiceCounts).toBeUndefined();
    expect(view(spectator).messages.filter(message => message.challenge?.id === challengeId)).toHaveLength(3);
    rooms.command(winner, {type:'challenge.select', matchId, category:'dilemma', after:challengeId});
    expect(view().aftergameChallenge).toMatchObject({stage:'active', choiceCounts:[0, 0]});
    expect(view().aftergameChallenge?.challengeId).not.toEqual(challengeId);
  });

  it('shares a creative response, then requires an explicit three-emoji selection', () => {
    const {players:[winner, partner], rooms, room, finish, view, advance} = setup();
    finish();
    const matchId = room.matchId!;
    for (const player of [winner, partner]) rooms.command(player, {type:'challenge.opt', matchId, participating:true});
    room.challengeHistory = challenges.filter(prompt => prompt.id !== 'table-team-name').map(prompt => prompt.id);
    rooms.command(winner, {type:'challenge.select', matchId, category:'dare'});
    const creative = view().aftergameChallenge!;
    expect(creative.promptId).toBe('table-team-name');
    rooms.command(partner, {type:'challenge.answer', matchId, challengeId:creative.challengeId!, text:'The Lucky Foxes'});
    expect(view().messages.at(-1)?.text).toBe('The Lucky Foxes');
    room.challengeHistory = challenges.filter(prompt => prompt.id !== 'match-emojis').map(prompt => prompt.id);
    rooms.command(winner, {type:'challenge.select', matchId, category:'fun', after:creative.challengeId});
    const emoji = view().aftergameChallenge!;
    expect(emoji.promptId).toBe('match-emojis');
    expect(() => rooms.command(partner, {type:'challenge.answer', matchId, challengeId:emoji.challengeId!, text:'😀'})).toThrow('invalid_payload');
    advance(500);
    rooms.command(partner, {type:'challenge.answer', matchId, challengeId:emoji.challengeId!, emojis:['😂', '😮', '🎉']});
    expect(view().messages.at(-1)?.text).toBe('😂 😮 🎉');
  });

  it('lets either assigned participant skip without sharing a sealed prediction', () => {
    const {players:[winner, partner], rooms, room, finish, view} = setup();
    finish();
    const matchId = room.matchId!;
    for (const player of [winner, partner]) rooms.command(player, {type:'challenge.opt', matchId, participating:true});
    rooms.command(winner, {type:'challenge.select', matchId, category:'prediction'});
    const challengeId = view().aftergameChallenge!.challengeId!;
    rooms.command(partner, {type:'challenge.answer', matchId, challengeId, choice:0});
    rooms.command(winner, {type:'challenge.skip', matchId, challengeId});
    expect(view().aftergameChallenge).toMatchObject({stage:'skipped', canAnswer:false});
    expect(room.challengeMatch?.question).toBeUndefined();
    expect(view().messages).toHaveLength(0);
  });

  it('allows a player to withdraw while the other participant is disconnected', () => {
    const {players:[winner, partner], rooms, finish, room, view} = setup();
    finish();
    const matchId = room.matchId!;
    for (const id of [winner, partner]) rooms.command(id, {type:'challenge.opt', matchId, participating:true});
    rooms.command(winner, {type:'challenge.select', matchId, category:'fun'});
    rooms.disconnect(winner);
    rooms.command(partner, {type:'challenge.opt', matchId, participating:false});
    rooms.connect(winner);
    expect(view(partner).aftergameChallenge).toMatchObject({stage:'skipped', optedIn:false, canAnswer:false});
  });

  it('lets two opted-in tablemates start if the winner disconnects or leaves before picking', () => {
    const {players:[winner, first, second], rooms, room, finish, view} = setup({humans:3});
    finish();
    for (const id of [winner, first, second]) rooms.command(id, {type:'challenge.opt', matchId:room.matchId!, participating:true});
    expect(view(first).aftergameChallenge?.controller).toBe(winner);
    rooms.disconnect(winner);
    expect(view(first).aftergameChallenge?.controller).toBe(first);
    rooms.command(winner, {type:'room.leave'});
    expect(view(first).aftergameChallenge).toMatchObject({stage:'available', controller:first, canAnswer:false});
    rooms.command(first, {type:'challenge.select', matchId:room.matchId!, category:'get-to-know'});
    expect(view(second).aftergameChallenge).toMatchObject({stage:'active', responder:second, canAnswer:true});
  });
});
