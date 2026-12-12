import {randomUUID} from 'node:crypto';
import {renk} from '../packages/game-renk/src';
import {ordinaryRenkStart} from './renk-fixture';
import {createGoygoy} from '../packages/game-goygoy/src';
import {approvedMemes} from '../packages/game-goygoy/src/content';
import {goygoyFixture} from './goygoy-fixture';
import {createModeratorCredential} from '../apps/server/src/moderation';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { io } from 'socket.io-client';
import { createServer, type ServerOptions } from '../apps/server/src/server';
import type { Ack, Command, DirectNotice, DirectView, SessionView } from '../packages/shared/src';

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  for (const dispose of cleanup.splice(0).reverse()) await dispose();
});

async function fixture(options: Partial<ServerOptions> = {}, ordinaryOpening = false) {
  if(ordinaryOpening) {
    const start=vi.spyOn(renk,'start').mockImplementation(ordinaryRenkStart);
    cleanup.push(()=>{start.mockRestore();});
  }
  const app = await createServer({ secret: 'test-only-secret-with-at-least-32-characters', goygoyGame:goygoyFixture, ...options });
  cleanup.push(() => app.close());
  const url = await app.listen({ port: 0, host: '127.0.0.1' });
  async function guest(cookie?: string) {
    const response = await app.inject({method: 'POST', url: '/api/guest', headers: cookie ? {cookie} : {}, payload: {adult: true}});
    expect(response.statusCode).toBe(200);
    return { cookie: response.cookies[0] ? `bimasa_session=${response.cookies[0].value}` : cookie!, profile: response.json().profile };
  }
  async function connect(cookie?: string) {
    const client = io(url, {transports: ['websocket'], extraHeaders: cookie ? {cookie} : {}, forceNew: true});
    cleanup.push(() => { client.disconnect(); });
    let state: SessionView | undefined;
    const initialized = new Promise<void>((resolve, reject) => {
      client.on('session', (view: SessionView) => {state = view; resolve();});
      client.on('connect_error', reject);
    });
    await initialized;
    return {
      send: (command: Command): Promise<Ack> => new Promise(resolve => client.emit('command', command, resolve)),
      view: () => state!,
      client,
    };
  }
  return { app, guest, connect };
}

describe('guest identity and table membership', () => {
  it('records a landing visit without creating an identity and rejects cross-origin writes', async () => {
    const {app} = await fixture();
    const result = await app.inject({method:'POST', url:'/api/visit', payload:{returning:false}});
    expect(result.statusCode).toBe(204);
    expect(result.cookies).toHaveLength(0);
    expect((await app.inject({method:'POST',url:'/api/visit',headers:{origin:'https://example.com'},payload:{returning:true}})).statusCode).toBe(403);
  });

  it('requires adult confirmation and rejects unauthenticated sockets', async () => {
    const {app, connect} = await fixture();
    expect((await app.inject({method:'POST',url:'/api/guest',payload:{adult:false}})).statusCode).toBe(400);
    await expect(connect()).rejects.toThrow();
  });

  it('deduplicates presence across tabs, and reload restores identity', async () => {
    const {guest, connect} = await fixture();
    const first = await guest();
    const refreshed = await guest(first.cookie);
    expect(refreshed.profile.id).toBe(first.profile.id);
    const one = await connect(first.cookie);
    await connect(first.cookie);
    expect(one.view().online).toBe(1);
  });

  it('forms a single ready table for repeated queue requests and restores it on reconnect', async () => {
    const {guest, connect} = await fixture();
    const first = await guest();
    const a = await connect(first.cookie);
    const b = await connect((await guest()).cookie);
    const command = {type:'queue.join',game:'renk',mode:'duel',chat:true,language:'tr'} as const;
    expect(await a.send(command)).toEqual({ok:true});
    expect(await a.send(command)).toEqual({ok:true});
    expect(await b.send(command)).toEqual({ok:true});
    await expect.poll(() => a.view().room?.status).toBe('ready');
    expect(a.view().room?.players).toHaveLength(2);
    a.client.disconnect();
    const rejoined = await connect(first.cookie);
    expect(rejoined.view().room?.id).toBe(a.view().room?.id);
  });

  it('binds invitation links to the intended room and enforces expiry, capacity and privacy', async () => {
    let now = Date.now();
    const {guest, connect} = await fixture({now:() => now});
    const host = await connect((await guest()).cookie);
    const invitedAccount = await guest();
    const invited = await connect(invitedAccount.cookie);
    const other = await connect((await guest()).cookie);
    expect(await host.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    let table = host.view().room!;
    const valid = {type:'room.join',code:table.code!,inviteRoom:table.id} as const;
    expect(await invited.send({...valid,inviteRoom:'00000000-0000-4000-8000-000000000001'}))
      .toEqual({ok:false,error:'invite_unavailable'});
    expect(await invited.send(valid)).toEqual({ok:true});
    expect(await invited.send(valid)).toEqual({ok:true});
    expect(await other.send(valid)).toEqual({ok:false,error:'room_full'});
    expect(await host.send({type:'room.start'})).toEqual({ok:true});
    expect(await other.send(valid)).toEqual({ok:false,error:'invite_started'});
    invited.client.disconnect();
    const reconnected = await connect(invitedAccount.cookie);
    expect(reconnected.view().room?.id).toBe(table.id);
    expect(await reconnected.send(valid)).toEqual({ok:true});

    await host.send({type:'room.leave'});
    await reconnected.send({type:'room.leave'});
    expect(await other.send(valid)).toEqual({ok:false,error:'invite_unavailable'});
    expect(await host.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    table = host.view().room!;
    now += 30 * 60_000 + 1;
    expect(await other.send({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:false,error:'invite_unavailable'});
  });

  it('joins private rooms by code and transfers ownership when the host leaves', async () => {
    const {guest, connect} = await fixture();
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    await a.send({type:'room.create',game:'okey',mode:'classic',chat:false,language:'az'});
    const room = a.view().room!;
    expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
    await b.send({type:'room.join',code:room.code!});
    await a.send({type:'room.leave'});
    await expect.poll(() => b.view().room?.host).toBe(b.view().profile.id);
  });
});

describe('multiplayer privacy and social consent', () => {
  it('authenticates all four participants and sends each only their own Renk hand', async () => {
    const { guest, connect } = await fixture();
    const clients: Awaited<ReturnType<typeof connect>>[] = [];
    for (let index = 0; index < 4; index++) clients.push(await connect((await guest()).cookie));
    const [a, b, c, d] = clients;
    for (const player of clients) {
      expect(await player.send({ type: 'queue.join', game: 'renk', mode: 'classic', chat: true, language: 'tr' })).toEqual({ ok: true });
    }
    for (const player of clients) expect(await player.send({ type: 'room.ready' })).toEqual({ ok: true });
    await expect.poll(() => clients.map(client => client.view().room?.board?.kind)).toEqual(['renk','renk','renk','renk']);
    await expect.poll(() => new Set(clients.map(client => client.view().room?.board?.version)).size).toBe(1);
    const cards = clients.flatMap(player => player.view().room!.board!.hand.map(item => item.id));
    expect(new Set(cards).size).toBe(cards.length);
    expect(cards.length).toBeGreaterThanOrEqual(28);
    for (const player of [a, b, c, d]) {
      expect(player.view().room?.board).not.toHaveProperty('hands');
      expect(Array.isArray(player.view().room?.board?.stock)).toBe(false);
    }
    const board = a.view().room!.board!;
    const turn = clients.find(player => player.view().profile.id === board.turn)!;
    const outsider = await connect((await guest()).cookie);
    const actionId = '00000000-0000-4000-8000-000000000001';
    expect(await outsider.send({ type:'game.action', roomId:a.view().room!.id, actionId, version:board.version, action:{type:'draw'} })).toEqual({ok:false,error:'no_room'});
    await expect.poll(() => turn.view().room?.board?.version).toBe(board.version);
    const action = turn.view().room?.board?.legal.includes('chooseColor') ? {type: 'chooseColor', color: 'green'} as const : {type:'draw'} as const;
    const command = {type:'game.action', roomId:a.view().room!.id, actionId, version:board.version, action} as const;
    turn.client.emit('command', command, () => { /* Drop the first receipt at the caller. */ });
    await expect.poll(() => turn.view().room?.board?.version).toBeGreaterThan(command.version);
    const version = turn.view().room!.board!.version;
    expect(await turn.send(command)).toEqual({ok:true});
    expect(turn.view().room!.board!.version).toBe(version);
    expect(await turn.send({...command, roomId:'00000000-0000-4000-8000-000000000099'})).toEqual({ok:false,error:'stale_state'});
  });

  it('delivers room text, requires mutual friend consent and prevents communication after a block', async () => {
    const { guest, connect } = await fixture();
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    const alice = a.view().profile.id;
    const bob = b.view().profile.id;
    await a.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'tr'});
    await b.send({type:'room.join',code:a.view().room!.code!});
    expect(await b.send({type:'chat.send',text:'https://example.com'})).toEqual({ok:false,error:'message_links'});
    expect(await b.send({type:'chat.send',text:'Herkese selam!'})).toEqual({ok:true});
    await expect.poll(() => a.view().room?.messages[0]?.text).toBe('Herkese selam!');
    expect(await a.send({type:'dm.send',player:bob,text:'Merhaba!'})).toEqual({ok:false,error:'friend_required'});
    expect(await b.send({type:'friend.accept',player:alice})).toEqual({ok:false,error:'request_not_found'});
    expect(await a.send({type:'friend.request',player:bob})).toEqual({ok:true});
    expect(await b.send({type:'friend.accept',player:alice})).toEqual({ok:true});
    await expect.poll(() => a.view().friends[0]?.id).toBe(bob);
    let aliceDirect: DirectView | undefined;
    let bobDirect: DirectView | undefined;
    a.client.on('dm', (value: DirectView) => { aliceDirect = value; });
    b.client.on('dm', (value: DirectView) => { bobDirect = value; });
    expect(await a.send({type:'dm.send',player:bob,text:'Merhaba!'})).toEqual({ok:true});
    await expect.poll(() => bobDirect?.messages.length).toBe(1);
    const messageId = bobDirect!.messages[0].id;
    expect(await b.send({type:'dm.react',player:alice,message:messageId,reaction:'💚'})).toEqual({ok:true});
    await expect.poll(() => aliceDirect?.messages[0].reactions['💚']).toEqual([bob]);
    await expect.poll(() => bobDirect?.messages[0].reactions['💚']).toEqual([bob]);
    expect(await a.send({type:'social.report',player:bob,reason:'other',message:a.view().room!.messages[0].id})).toEqual({ok:true});
    expect(await a.send({type:'social.block',player:bob})).toEqual({ok:true});
    expect(await b.send({type:'dm.send',player:alice,text:'Merhaba!'})).toEqual({ok:false,error:'friend_required'});
    expect(await b.send({type:'dm.react',player:alice,message:messageId,reaction:'💚'})).toEqual({ok:false,error:'friend_required'});
    expect(a.view().room?.messages).toHaveLength(0);
    expect(a.view().room?.hiddenMessageAuthors).toEqual([bob]);
  });

  it('delivers ephemeral table reactions without rewriting the durable runtime snapshot', async () => {
    let writes = 0;
    const {guest, connect} = await fixture({database:{
      load:async () => undefined, save:async () => {writes++;}, close:async () => {},
    }});
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    await a.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'});
    await b.send({type:'room.join',code:a.view().room!.code!});
    const reaction = {type:'social.react',player:b.view().profile.id,reaction:'👏'} as const;
    const before = writes;
    expect(await a.send(reaction)).toEqual({ok:true});
    await expect.poll(() => b.view().room?.socialMoments?.reactions[0]?.reaction).toBe('👏');
    expect(await a.send(reaction)).toEqual({ok:false,error:'rate_limit'});
    expect(writes).toBe(before);
  });

  it('isolates direct notifications and synchronizes explicit message cursors across tabs and reconnects', async () => {
    let now = Date.now();
    const {guest, connect, app} = await fixture({now: () => now});
    const a = await connect((await guest()).cookie);
    const account = await guest();
    const b = await connect(account.cookie);
    const tab = await connect(account.cookie);
    const bystander = await connect((await guest()).cookie);
    const from = a.view().profile.id;
    const to = b.view().profile.id;
    const bNotices: DirectNotice[] = [];
    const tabNotices: DirectNotice[] = [];
    const unrelated: Array<DirectNotice | DirectView> = [];
    b.client.on('dmNotice', notice => bNotices.push(notice));
    tab.client.on('dmNotice', notice => tabNotices.push(notice));
    bystander.client.on('dmNotice', notice => unrelated.push(notice));
    bystander.client.on('dm', view => unrelated.push(view));
    await a.send({type:'room.create',game:'renk',mode:'classic',chat:true,language:'en'});
    const code = a.view().room!.code!;
    await b.send({type:'room.join',code});
    await bystander.send({type:'room.join',code});
    await a.send({type:'friend.request',player:to});
    await b.send({type:'friend.accept',player:from});

    expect(await a.send({type:'dm.send',player:to,text:'Private first message'})).toEqual({ok:true});
    await expect.poll(() => bNotices.length).toBe(1);
    await expect.poll(() => tabNotices).toEqual(bNotices);
    now += 600;
    expect(await a.send({type:'dm.send',player:to,text:'Private second message'})).toEqual({ok:true});
    await expect.poll(() => bNotices.length).toBe(2);
    expect(await b.send({type:'dm.read',player:from,message:bNotices[0]!.id})).toEqual({ok:true});
    await expect.poll(() => tab.view().unread[from]).toBe(1);
    expect(await tab.send({type:'dm.read',player:from,message:bNotices[0]!.id})).toEqual({ok:true});
    expect(b.view().unread[from]).toBe(1);
    expect(await tab.send({type:'dm.read',player:from,message:bNotices[1]!.id})).toEqual({ok:true});
    await expect.poll(() => b.view().unread[from]).toBe(0);

    expect(await b.send({type:'dm.mute',player:from,muted:true})).toEqual({ok:true});
    now += 600;
    expect(await a.send({type:'dm.send',player:to,text:'Muted but still unread'})).toEqual({ok:true});
    await expect.poll(() => b.view().unread[from]).toBe(1);
    expect(bNotices).toHaveLength(2);
    expect(tabNotices).toHaveLength(2);
    expect(unrelated).toEqual([]);

    b.client.disconnect();
    tab.client.disconnect();
    now += 600;
    expect(await a.send({type:'dm.send',player:to,text:'Sent while offline'})).toEqual({ok:true});
    const recovered = await connect(account.cookie);
    expect(recovered.view().unread[from]).toBe(2);
    expect(recovered.view().mutedDirect).toContain(from);
    const history = await app.inject({url:`/api/dm/${from}`,headers:{cookie:account.cookie}});
    expect(history.json().messages.at(-1).text).toBe('Sent while offline');
    expect(await recovered.send({type:'social.block',player:from})).toEqual({ok:true});
    expect(await a.send({type:'dm.send',player:to,text:'Blocked message'})).toEqual({ok:false,error:'friend_required'});
  });
});

describe('recovery and moderation', () => {
  it('protects report evidence and removes suspended players from their current table', async () => {
    const password = 'synthetic-room-moderator-password';
    const credential = await createModeratorCredential(password);
    const {app, guest, connect} = await fixture({moderatorAccounts:[{id:'reviewer',name:'Reviewer',role:'reviewer',credential}]});
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    const bob = b.view().profile.id;
    await a.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'tr'});
    await b.send({type:'room.join',code:a.view().room!.code!});
    await b.send({type:'chat.send',text:'Bildirilen mesaj'});
    await expect.poll(() => a.view().room?.messages[0]?.text).toBe('Bildirilen mesaj');
    await a.send({type:'social.report',player:bob,reason:'harassment',message:a.view().room!.messages[0].id});
    expect((await app.inject({method:'GET',url:'/api/mod/reports'})).statusCode).toBe(401);
    const login = await app.inject({method:'POST',url:'/api/mod/login',payload:{id:'reviewer',password}});
    expect(login.statusCode).toBe(200);
    const headers = {cookie:login.cookies[0].name + '=' + login.cookies[0].value};
    const result = await app.inject({method:'GET',url:'/api/mod/reports',headers});
    expect(result.statusCode).toBe(200);
    const [report] = result.json().reports;
    expect(report.evidence).toBeUndefined();
    const evidence = await app.inject({url:'/api/mod/reports/' + report.id,headers});
    expect(evidence.json().evidence.text).toBe('Bildirilen mesaj');
    await app.inject({method:'POST',url:'/api/mod/action',headers,payload:{report:report.id,action:'suspend',hours:24,note:'Verified synthetic report'}});
    await expect.poll(() => a.view().room?.players).toHaveLength(1);
    expect(await b.send({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'tr'})).toEqual({ok:false,error:'suspended'});
  });

  it('lets a current member report a retained message after the sender leaves', async () => {
    const {guest, connect} = await fixture();
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    const bob = b.view().profile.id;
    await a.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'tr'});
    await b.send({type:'room.join',code:a.view().room!.code!});
    await b.send({type:'chat.send',text:'Masada kalan mesaj'});
    await b.send({type:'room.leave'});
    await expect.poll(() => a.view().room?.players).toHaveLength(1);
    const [message] = a.view().room!.messages;
    expect(await a.send({type:'social.report',player:bob,reason:'other',message:message.id})).toEqual({ok:true});
  });

  it('restores an Okey seat and physical rack from the durable snapshot', async () => {
    const {mkdtemp, rm} = await import('node:fs/promises');
    const {tmpdir} = await import('node:os');
    const {join} = await import('node:path');
    const directory = await mkdtemp(join(tmpdir(), 'bimasa-recovery-'));
    cleanup.push(() => rm(directory,{recursive:true,force:true}));
    const storePath = join(directory, 'state.json');
    const original = await fixture({storePath});
    const guest = await original.guest();
    const person = await original.connect(guest.cookie);
    expect(await person.send({type:'room.practice',game:'okey',mode:'classic',chat:false,language:'tr'})).toEqual({ok:true});
    const previous = person.view().room!;
    const hand = previous.board!.hand.map(tile => tile.id);
    person.client.disconnect();
    await original.app.close();
    const restarted = await fixture({storePath});
    const restored = await restarted.connect(guest.cookie);
    expect(restored.view().room?.id).toBe(previous.id);
    expect(restored.view().room?.board?.hand.map(tile => tile.id)).toEqual(hand);
    expect(restored.view().room?.board?.version).toBe(previous.board?.version);
    expect(restored.view().room?.players.filter(player => player.bot)).toHaveLength(3);
  });
});

describe('four-player Okey', () => {
  it('deals distinct private racks and lets the next player take only the live preceding discard', async () => {
    const {guest, connect} = await fixture();
    const clients: Awaited<ReturnType<typeof connect>>[] = [];
    for (let index = 0; index < 4; index++) clients.push(await connect((await guest()).cookie));
    for (const player of clients) {
      expect(await player.send({type:'queue.join',game:'okey',mode:'classic',chat:false,language:'tr'})).toEqual({ok:true});
    }
    for (const player of clients) expect(await player.send({type:'room.ready'})).toEqual({ok:true});
    await expect.poll(() => clients.map(client => client.view().room?.board?.kind)).toEqual(['okey','okey','okey','okey']);
    await expect.poll(() => new Set(clients.map(client => client.view().room?.board?.version)).size).toBe(1);
    const tiles = clients.flatMap(player => player.view().room!.board!.hand.map(tile => tile.id));
    expect(tiles).toHaveLength(57);
    expect(new Set(tiles).size).toBe(57);
    const initial = clients[0].view().room!.board!;
    const active = clients.find(player => player.view().profile.id === initial.turn)!;
    const actionId = '00000000-0000-4000-8000-000000000011';
    const discard = active.view().room!.board!.hand[0];
    expect(await active.send({type:'game.action',roomId:active.view().room!.id,actionId,version:initial.version,action:{type:'discard',id:discard.id}})).toEqual({ok:true});
    const after = active.view().room!.board!;
    const next = clients.find(player => player.view().profile.id === after.turn)!;
    const activeId = active.view().profile.id;
    await expect.poll(() => next.view().room?.board?.version).toBe(after.version);
    const nextBoard = next.view().room!.board!;
    expect(nextBoard.kind === 'okey' && nextBoard.takingFrom).toBe(activeId);
    expect(await next.send({type:'game.action',roomId:next.view().room!.id,actionId,version:nextBoard.version,action:{type:'take'}})).toEqual({ok:true});
    expect(next.view().room!.board!.hand.some(tile => tile.id === discard.id)).toBe(true);
    expect(next.view().room!.board!.stock).toBe(48);
    expect(await active.send({type:'chat.send',text:'Merhaba'})).toEqual({ok:false,error:'chat_disabled'});
  });
});

describe('interrupted table consent', () => {
  it.each([['okey','goygoy',4], ['goygoy','okey',3]] as const)('keeps the same table and chat while voters agree to wait for %s', async (game, other, capacity) => {
    const {guest, connect} = await fixture();
    const [host, friend, departing] = await Promise.all(Array.from({length:3}, async () => connect((await guest()).cookie)));
    expect(await host.send({type:'room.create',game:'renk',mode:'trio',chat:true,language:'tr'})).toEqual({ok:true});
    const {code, id} = host.view().room!;
    for (const client of [friend, departing]) expect(await client.send({type:'room.join',code:code!})).toEqual({ok:true});
    expect(await host.send({type:'room.start'})).toEqual({ok:true});
    for (const client of [host, friend, departing]) expect(await client.send({type:'room.ready'})).toEqual({ok:true});
    expect(await departing.send({type:'room.leave'})).toEqual({ok:true});
    await expect.poll(() => host.view().room?.status).toBe('aftergame');
    expect(await friend.send({type:'chat.send',text:'Birkaç el daha oynayalım'})).toEqual({ok:true});

    expect(await host.send({type:'room.switch',game})).toEqual({ok:true});
    await expect.poll(() => friend.view().room?.switchPollGame).toBe(game);
    const poll = friend.view().room!.switchPollUntil!;
    expect(await friend.send({type:'room.switch',game:other,poll})).toEqual({ok:false,error:'stale_state'});
    expect(await friend.send({type:'room.switch',game})).toEqual({ok:false,error:'stale_state'});
    expect(friend.view().room).toMatchObject({id,game:'renk',status:'aftergame',board:{result:{reason:'abandoned'}}});
    expect(await friend.send({type:'room.switch',game,poll})).toEqual({ok:true});
    expect(friend.view().room).toMatchObject({id,code,game,status:'waiting',capacity,deadline:null});
    expect(friend.view().room!.players.map(player => player.id)).toEqual([host.view().profile.id,friend.view().profile.id]);
    expect(friend.view().room!.messages).toHaveLength(1);
    expect(friend.view().room!.messages[0]?.text).toBe('Birkaç el daha oynayalım');
    expect(await host.send({type:'room.start'})).toEqual({ok:false,error:'need_players'});
    expect(await host.send({type:'chat.send',text:'Masada bekliyorum'})).toEqual({ok:true});
  });

  it('keeps the interrupted result and starts a fresh labeled casual deal only after a survivor votes', async () => {
    const {guest, connect} = await fixture();
    const a = await connect((await guest()).cookie);
    const b = await connect((await guest()).cookie);
    const config = {type:'queue.join',game:'renk',mode:'duel',chat:true,language:'tr'} as const;
    await a.send(config);
    await b.send(config);
    await expect.poll(() => a.view().room?.status).toBe('ready');
    await a.send({type:'room.ready'});
    await b.send({type:'room.ready'});
    await expect.poll(() => a.view().room?.status).toBe('playing');
    const roomId = a.view().room!.id;
    const version = a.view().room!.board!.version;
    await b.send({type:'room.leave'});
    await expect.poll(() => a.view().room?.board?.result?.reason).toBe('abandoned');
    expect(a.view().room?.players.some(player => player.bot)).toBe(false);
    expect(await a.send({type:'room.continue'})).toEqual({ok:true});
    expect(a.view().room).toMatchObject({id:roomId,status:'playing',casualRestart:true});
    expect(a.view().room?.players.filter(player => player.bot)).toHaveLength(1);
    expect(a.view().room!.board!.version).toBeGreaterThan(version);
  });
});

it('limits private room code attempts from a public guest socket', async () => {
  const {guest, connect} = await fixture();
  const player = await connect((await guest()).cookie);
  const command = {type:'room.join',code:'ABCDEF'} as const;
  for (let attempt = 0; attempt < 12; attempt++) expect(await player.send(command)).toEqual({ok:false,error:'room_not_found'});
  expect(await player.send(command)).toEqual({ok:false,error:'rate_limit'});
});

describe('shared question consent', () => {
  it('keeps a personal dismissal private and requires the host to clear the room prompt', async () => {
    const {guest, connect} = await fixture();
    const host = await connect((await guest()).cookie);
    const peer = await connect((await guest()).cookie);
    await host.send({type:'room.create',game:'renk',mode:'duel',chat:true,language:'tr'});
    await peer.send({type:'room.join',code:host.view().room!.code!});
    expect(await host.send({type:'prompt.choose',kind:'icebreaker',prompt:1})).toEqual({ok:true});
    await expect.poll(() => peer.view().room?.prompt).toBe(1);
    expect(await peer.send({type:'prompt.dismiss'})).toEqual({ok:true});
    expect(peer.view().room?.promptHidden).toBe(true);
    expect(host.view().room?.promptHidden).toBe(false);
    expect(await peer.send({type:'prompt.clear'})).toEqual({ok:false,error:'forbidden'});
    expect(await peer.send({type:'chat.send',text:'Güzel bir soru',prompt:1})).toEqual({ok:true});
    await expect.poll(() => host.view().room?.messages[0]?.prompt).toBe(1);
    expect(await host.send({type:'prompt.clear'})).toEqual({ok:true});
    await expect.poll(() => peer.view().room?.prompt).toBeNull();
  });
});

describe('authoritative reconnect clock', () => {
  it('projects a reservation deadline and keeps the current private hand while the seat is reserved', async () => {
    let time = Date.now();
    const {guest, connect} = await fixture({now:()=>time, grace:60_000, turnMs:5_000});
    const identities = [await guest(), await guest()];
    const clients = await Promise.all(identities.map(item => connect(item.cookie)));
    for (const client of clients) await client.send({type:'queue.join',game:'renk',mode:'duel',chat:false,language:'tr'});
    for (const client of clients) await client.send({type:'room.ready'});
    await expect.poll(() => clients.every(client=>client.view().room?.board?.kind==='renk')).toBe(true);
    const active = clients.findIndex(client => client.view().profile.id === client.view().room?.board?.turn);
    const previous = clients[active].view().room!.board!;
    const other = clients[1-active];
    clients[active].client.disconnect();
    await expect.poll(() => other.view().room?.players.find(seat=>seat.id===previous.turn)?.reconnectUntil).toBe(time+60_000);
    expect(other.view().room?.deadline).toBeNull();
    time += 5_100;
    await new Promise(resolve => setTimeout(resolve, 550));
    const resumed = await connect(identities[active].cookie);
    expect(resumed.view().room?.board?.hand).toEqual(previous.hand);
    expect(resumed.view().room?.board?.version).toBe(previous.version);
    expect(resumed.view().serverNow).toBe(time);
  });
});

describe('continuation roster changes', () => {
  it('requires new consent after a second departure changes the agreed roster', async () => {
    const {guest,connect} = await fixture();
    const clients: Awaited<ReturnType<typeof connect>>[] = [];
    for (let index = 0; index < 4; index++) clients.push(await connect((await guest()).cookie));
    for (const client of clients) await client.send({type:'queue.join',game:'renk',mode:'classic',chat:true,language:'tr'});
    for (const client of clients) await client.send({type:'room.ready'});
    await expect.poll(() => clients.every(client=>client.view().room?.status==='playing')).toBe(true);
    const [first, second, third, fourth] = clients;
    await fourth.send({type:'room.leave'});
    await expect.poll(() => first.view().room?.canContinue).toBe(true);
    expect(await first.send({type:'room.continue'})).toEqual({ok:true});
    await third.send({type:'room.leave'});
    await expect.poll(() => first.view().room?.players.length).toBe(2);
    expect(first.view().room?.rematch).toEqual([]);
    expect(await second.send({type:'room.continue'})).toEqual({ok:true});
    await expect.poll(() => first.view().room?.rematch.length).toBe(1);
    expect(first.view().room?.status).toBe('aftergame');
    expect(await first.send({type:'room.continue'})).toEqual({ok:true});
    expect(first.view().room?.players.filter(player=>player.bot)).toHaveLength(2);
  });
});

describe('durable game batches', () => {
  it('fails an uncommitted game action without publishing it or allowing a reconnect', async () => {
    let unavailable = false;
    const {app, guest, connect} = await fixture({
      database: {
        async load() { return undefined; },
        async save() { if (unavailable) throw new Error('controlled write failure'); },
        async close() {},
      },
      observe() { throw new Error('observer unavailable'); },
    },true);
    const a = await guest();
    const clients = [await connect(a.cookie), await connect((await guest()).cookie)];
    for (const client of clients) await client.send({type:'queue.join',game:'renk',mode:'duel',chat:false,language:'tr'});
    for (const client of clients) await client.send({type:'room.ready'});
    await expect.poll(() => clients.every(client => client.view().room?.board?.kind === 'renk')).toBe(true);
    const active = clients.find(client => client.view().room?.board?.turn === client.view().profile.id)!;
    const room = active.view().room!;
    const version = room.board!.version;
    expect(room.board!.legal).toContain('draw');
    unavailable = true;
    expect(await active.send({
      type: 'game.action', roomId: room.id, version,
      actionId: '00000000-0000-4000-8000-000000000095',
      action: {type: 'draw'},
    })).toEqual({ok: false, error: 'storage_unavailable'});
    expect(clients.map(client => client.view().room?.board?.version)).toEqual([version, version]);
    expect((await app.inject('/api/ready')).statusCode).toBe(503);
    await expect(connect(a.cookie)).rejects.toThrow('storage_unavailable');
  });

  it('keeps adjacent rooms private until their shared durable write succeeds', async () => {
    let blockNext = false;
    let release = () => {};
    let observeCommit = () => {};
    let savedPositions: Array<{id: string; version?: number}> = [];
    let writes = 0;
    const {app, guest, connect} = await fixture({database:{
      async load() { return undefined; },
      async close() {},
      async save(data) {
        writes++;
        if (blockNext) {
          blockNext = false;
          await new Promise<void>(resolve => {
            release = resolve;
            observeCommit();
          });
        }
        savedPositions = data.rooms.map(room => ({id:room.id,version:room.match?.version}));
      },
    }});
    const identities = [await guest(), await guest(), await guest(), await guest()];
    const clients: Awaited<ReturnType<typeof connect>>[] = [];
    for (const identity of identities) clients.push(await connect(identity.cookie));
    for (const client of clients) await client.send({type:'queue.join',game:'renk',mode:'duel',chat:false,language:'tr'});
    for (const client of clients) await client.send({type:'room.ready'});
    await expect.poll(() => clients.every(client=>client.view().room?.board?.kind==='renk')).toBe(true);
    const active = clients.filter(client=>client.view().room?.board?.turn===client.view().profile.id);
    expect(active).toHaveLength(2);
    const moves = active.map((client,index): Extract<Command,{type:'game.action'}> => {
      const room = client.view().room!;
      return {type:'game.action',roomId:room.id,version:room.board!.version,
        actionId:`00000000-0000-4000-8000-00000000009${index}`,
        action:room.board!.legal.includes('chooseColor') ? {type:'chooseColor',color:'green'} : room.board!.legal.includes('accept') ? {type:'accept'} : {type:'draw'},
      } as const;
    });

    const committing = new Promise<void>(resolve => {observeCommit = resolve;});
    blockNext = true;
    const profile = app.inject({method:'POST',url:'/api/profile',headers:{cookie:identities[0].cookie},
      payload:{nickname:'Test Oyuncu',avatar:'owl',language:'tr'}});
    await committing;
    let completed = 0;
    const acknowledgments = active.map((client,index) => client.send(moves[index]).then(result => { completed++; return result; }));
    try {
      await new Promise(resolve => setTimeout(resolve, 25));
      expect(completed).toBe(0);
      for (const [index,client] of active.entries()) expect(client.view().room?.board?.version).toBe(moves[index].version);
    } finally {
      release();
    }
    expect((await profile).statusCode).toBe(200);
    expect(await Promise.all(acknowledgments)).toEqual([{ok:true},{ok:true}]);
    for (const move of moves) expect(savedPositions.find(item=>item.id===move.roomId)?.version).toBe(move.version+1);
    const committedWrites = writes;
    expect(await active[0].send(moves[0])).toEqual({ok:true});
    expect(writes).toBe(committedWrites);
    expect(savedPositions.find(item=>item.id===moves[0].roomId)?.version).toBe(moves[0].version+1);
  });
});

describe('live matchmaking lobbies', () => {
  it.each([{ humans: 2, capacity: 6 }, { humans: 5, capacity: 6 }, { humans: 10, capacity: 10 }])(
    'starts with $humans humans in a $capacity-seat UNO lobby', async ({ humans, capacity }) => {
      const { guest, connect } = await fixture({},true);
      const players: Awaited<ReturnType<typeof connect>>[] = [];
      const options = { type: 'queue.join', game: 'renk', mode: 'classic', capacity, chat: false, language: 'tr' } as const;
      for (let index = 0; index < humans; index++) {
        const peer = await connect((await guest()).cookie);
        players.push(peer);
        expect(await peer.send(options)).toEqual({ ok: true });
        expect(await peer.send(options)).toEqual({ ok: true });
        await expect.poll(() => players[0]!.view().room?.players.length).toBe(index + 1);
      }
      const [host, guestPlayer] = players;
      expect(await guestPlayer!.send({ type: 'room.start' })).toEqual({ ok: false, error: 'host_only' });
      if (humans === capacity) {
        await expect.poll(() => host!.view().room?.status).toBe('ready');
        for (const peer of players) expect(await peer.send({ type: 'room.ready' })).toEqual({ ok: true });
      } else expect(await host!.send({ type: 'room.start' })).toEqual({ ok: true });
      await Promise.all(players.map(peer => expect.poll(() => peer.view().room?.status).toBe('playing')));
      for (const peer of players) {
        const current = peer.view().room!;
        expect(current.capacity).toBe(capacity);
        expect(Object.keys(current.board!.counts)).toHaveLength(humans);
        expect(current.players.every(seat => !seat.bot)).toBe(true);
        for (const other of players.filter(player => player !== peer)) {
          for (const item of other.view().room!.board!.hand) expect(JSON.stringify(current.board)).not.toContain(JSON.stringify(item.id));
        }
      }
      const current = host!.view().room!;
      const actor = players.find(peer => peer.view().profile.id === current.board!.turn)!;
      const live = actor.view().room!.board!;
      expect(live.legal).toContain('draw');
      const action = {type:'draw'} as const;
      expect(await actor.send({ type: 'game.action', roomId: current.id, version: live.version, actionId: crypto.randomUUID(), action })).toEqual({ ok: true });
      await expect.poll(() => host!.view().room!.board!.version).toBe(live.version + 1);
      const late = await connect((await guest()).cookie);
      expect(await late.send(options)).toEqual({ ok: true });
      expect(late.view().room?.id).not.toBe(current.id);
    },
  );

  it('hands control to a connected player and starts with explicit bots', async () => {
    const { guest, connect } = await fixture();
    const first = await guest();
    const host = await connect(first.cookie);
    const member = await connect((await guest()).cookie);
    const queue = { type: 'queue.join', game: 'renk', mode: 'classic', capacity: 4, chat: true, language: 'en' } as const;
    expect(await host.send(queue)).toEqual({ ok: true });
    expect(await member.send(queue)).toEqual({ ok: true });
    expect(await member.send({ type: 'room.bot.fill' })).toEqual({ ok: false, error: 'host_only' });
    expect(await host.send({ type: 'room.bot.add' })).toEqual({ ok: true });
    const bot = host.view().room!.players.find(seat => seat.bot)!;
    expect(await host.send({ type: 'room.bot.remove', bot: bot.id })).toEqual({ ok: true });
    expect(await host.send({ type: 'room.bot.remove', bot: member.view().profile.id })).toEqual({ ok: false, error: 'player_not_found' });
    host.client.disconnect();
    await expect.poll(() => member.view().room?.host).toBe(member.view().profile.id);
    const returned = await connect(first.cookie);
    expect(returned.view().room?.host).toBe(member.view().profile.id);
    expect(await member.send({ type: 'room.bot.fill' })).toEqual({ ok: true });
    expect(await member.send({ type: 'room.bot.add' })).toEqual({ ok: false, error: 'room_full' });
    expect(await member.send({ type: 'room.start' })).toEqual({ ok: true });
    expect(member.view().room?.players.filter(seat => seat.bot)).toHaveLength(2);
  });

  it('combines compatible waiting groups after the existing no-chat language window', async () => {
    let time = Date.now();
    const { guest, connect } = await fixture({ now: () => time });
    const players: Awaited<ReturnType<typeof connect>>[] = [];
    for (const language of ['tr', 'tr', 'en', 'en'] as const) {
      const peer = await connect((await guest()).cookie);
      players.push(peer);
      expect(await peer.send({ type: 'queue.join', game: 'renk', mode: 'classic', chat: false, language })).toEqual({ ok: true });
    }
    const earlier = players[0]!.view().room!.id;
    expect(players[3]!.view().room?.id).not.toBe(earlier);
    time += 26_000;
    await Promise.all(players.map(peer => expect.poll(() => peer.view().room?.id).toBe(earlier)));
    expect(players[0]!.view().room?.status).toBe('ready');
  });

  it('requires four actual Okey seats', async () => {
    const { guest, connect } = await fixture();
    const host = await connect((await guest()).cookie);
    expect(await host.send({ type: 'queue.join', game: 'okey', mode: 'classic', capacity: 6, chat: false, language: 'tr' })).toEqual({ ok: false, error: 'game_mode' });
    expect(await host.send({ type: 'queue.join', game: 'okey', mode: 'classic', chat: false, language: 'tr' })).toEqual({ ok: true });
    expect(await host.send({ type: 'room.start' })).toEqual({ ok: false, error: 'need_players' });
    expect(await host.send({ type: 'room.bot.fill' })).toEqual({ ok: true });
    expect(await host.send({ type: 'room.start' })).toEqual({ ok: true });
    expect(host.view().room?.board?.kind).toBe('okey');
    expect(host.view().room?.players.filter(seat => seat.bot)).toHaveLength(3);
  });
});

it('keeps an opted-in practice search separate and only joins a real available table on request', async () => {
  const {app, guest, connect} = await fixture();
  const a = await connect((await guest()).cookie);
  const b = await connect((await guest()).cookie);
  const host = await connect((await guest()).cookie);
  const options = {game:'renk', mode:'duel', chat:true, language:'tr', length:'standard'} as const;
  await host.send({type:'room.create', ...options});
  await a.send({type:'queue.join', ...options});
  const presence = await app.inject('/api/presence');
  expect(presence.json().tables).toEqual([{id:a.view().room!.id, game:'renk', capacity:2, hostName:a.view().profile.nickname, humans:1, openSeats:1, status:'waiting'}]);
  expect(await a.send({type:'queue.practice', keepSearching:true})).toEqual({ok:true});
  const practice = a.view().room!;
  expect(practice.practice).toBe(true);
  expect(practice.players.filter(player => player.bot)).toHaveLength(1);
  expect(a.view().practiceSearch).toEqual({available:false});
  expect((await app.inject('/api/presence')).json()).toEqual({online:3, tables:[], goygoyDeckSize:goygoyFixture.deckSize});
  expect(await a.send({type:'queue.resume'})).toEqual({ok:false,error:'match_unavailable'});
  expect(await b.send({type:'queue.join', ...options})).toEqual({ok:true});
  await expect.poll(() => a.view().practiceSearch?.available).toBe(true);
  expect(a.view().room?.id).toBe(practice.id);
  expect(await a.send({type:'queue.resume'})).toEqual({ok:true});
  expect(a.view().room?.id).toBe(b.view().room?.id);
  expect(a.view().room?.status).toBe('ready');
  expect(a.view().room?.players.every(player => !player.bot)).toBe(true);
  expect(a.view().practiceSearch).toBeUndefined();
  expect(await a.send({type:'queue.resume'})).toEqual({ok:false,error:'match_unavailable'});
  expect(host.view().room?.code).toBeTruthy();
});

it('clears a continued practice search on cancellation without dropping the practice hand', async () => {
  const {guest, connect} = await fixture();
  const player = await connect((await guest()).cookie);
  const options = {game:'renk', mode:'duel', chat:false, language:'tr'} as const;
  await player.send({type:'queue.join', ...options});
  await player.send({type:'queue.practice', keepSearching:true});
  const practice = player.view().room!.id;
  expect(await player.send({type:'queue.cancel'})).toEqual({ok:true});
  expect(player.view().practiceSearch).toBeUndefined();
  expect(player.view().room?.id).toBe(practice);
  await player.send({type:'room.leave'});
  await player.send({type:'queue.join', ...options});
  await player.send({type:'queue.cancel'});
  expect(player.view().room).toBeNull();
});

it('delivers friend search notices only with mutual consent and revokes delivery after a block', async () => {
  let now = Date.now();
  const {guest, connect} = await fixture({now:() => now});
  const a = await connect((await guest()).cookie);
  const b = await connect((await guest()).cookie);
  const unrelated = await connect((await guest()).cookie);
  const aId = a.view().profile.id;
  const bId = b.view().profile.id;
  const notices: unknown[] = [];
  const unrelatedNotices: unknown[] = [];
  b.client.on('friendActivity', notice => notices.push(notice));
  unrelated.client.on('friendActivity', notice => unrelatedNotices.push(notice));
  await a.send({type:'room.create', game:'renk', mode:'duel', chat:true, language:'tr'});
  await b.send({type:'room.join', code:a.view().room!.code!});
  expect(await a.send({type:'friend.request', player:bId})).toEqual({ok:true});
  expect(await b.send({type:'friend.accept', player:aId})).toEqual({ok:true});
  await a.send({type:'room.leave'});
  await b.send({type:'room.leave'});
  const find = {type:'queue.join', game:'renk', mode:'duel', chat:true, language:'tr'} as const;
  expect(await a.send({type:'friend.activity', enabled:true})).toEqual({ok:true});
  expect(await unrelated.send({type:'friend.activity', enabled:true})).toEqual({ok:true});
  await a.send(find);
  expect(notices).toHaveLength(0);
  await a.send({type:'queue.cancel'});
  expect(await b.send({type:'friend.activity', enabled:true})).toEqual({ok:true});
  expect(b.view().friendActivityEnabled).toBe(true);
  await a.send(find);
  await expect.poll(() => notices.length).toBe(1);
  expect(notices[0]).toEqual({player:aId, game:'renk', expires:expect.any(Number)});
  expect(unrelatedNotices).toHaveLength(0);
  await a.send({type:'queue.cancel'});
  await a.send(find);
  expect(notices).toHaveLength(1);
  await a.send({type:'queue.cancel'});
  await b.send({type:'friend.activity', enabled:false});
  expect(b.view().friendActivityEnabled).toBe(false);
  now += 301_000;
  await a.send(find);
  expect(notices).toHaveLength(1);
  await a.send({type:'queue.cancel'});
  await b.send({type:'friend.activity', enabled:true});
  await b.send({type:'social.block', player:aId});
  expect(await a.send({type:'friend.invite', player:bId})).toEqual({ok:false,error:'friend_required'});
  await a.send(find);
  expect(notices).toHaveLength(1);
});

it('offers a real matching group when both players opted to search from practice', async () => {
  const {guest, connect} = await fixture();
  const a = await connect((await guest()).cookie);
  const b = await connect((await guest()).cookie);
  const options = {game:'renk', mode:'duel', chat:false, language:'tr'} as const;
  await a.send({type:'queue.join', ...options});
  await a.send({type:'queue.practice', keepSearching:true});
  await b.send({type:'queue.join', ...options});
  await b.send({type:'queue.practice', keepSearching:true});
  await expect.poll(() => a.view().practiceSearch?.available).toBe(true);
  expect(b.view().practiceSearch?.available).toBe(true);
  expect(await b.send({type:'queue.resume'})).toEqual({ok:true});
  expect(b.view().room?.status).toBe('waiting');
  expect(await a.send({type:'queue.resume'})).toEqual({ok:true});
  expect(a.view().room?.id).toBe(b.view().room?.id);
  expect(a.view().room?.status).toBe('ready');
});

it('preserves the per-address guest signup limit', async () => {
  const {app} = await fixture();
  const register = (remoteAddress: string) => app.inject({method:'POST', url:'/api/guest', remoteAddress, payload:{adult:true}});
  for (let count = 0; count < 15; count++) expect((await register('192.0.2.1')).statusCode).toBe(200);
  expect((await register('192.0.2.1')).statusCode).toBe(429);
  expect((await register('192.0.2.2')).statusCode).toBe(200);
});

it('admits exactly one concurrent challenger and projects only availability to eligible link holders', async () => {
  let now = Date.now();
  const {app, guest, connect} = await fixture({now:() => now});
  const hostAccount = await guest();
  const host = await connect(hostAccount.cookie);
  const accounts = await Promise.all([guest(), guest()]);
  const players = await Promise.all(accounts.map(account => connect(account.cookie)));
  const create = {type:'room.challenge', game:'renk', mode:'duel', chat:true, language:'en'} as const;
  expect(await host.send(create)).toEqual({ok:true});
  let table = host.view().room!;
  const preview = (cookie?: string) => app.inject({
    method:'POST', url:'/api/challenge/preview', headers:cookie ? {cookie} : {},
    payload:{code:table.code, roomId:table.id},
  });
  expect((await preview()).statusCode).toBe(401);
  const visible = await preview(accounts[0]!.cookie);
  expect(visible.headers['cache-control']).toBe('no-store');
  expect(visible.json()).toEqual({game:'renk', openSeats:1});
  const accept = () => ({ type:'room.join', code:table.code!, inviteRoom:table.id, directChallenge:true } as const);
  const results = await Promise.all(players.map(player => player.send(accept())));
  expect(results.filter(result => result.ok)).toHaveLength(1);
  expect(results.filter(result => !result.ok)).toEqual([{ok:false,error:'room_full'}]);
  const winner = results.findIndex(result => result.ok);
  const loser = 1 - winner;
  expect(await players[winner]!.send(accept())).toEqual({ok:true});
  expect(host.view().room?.players).toHaveLength(2);
  expect((await preview(accounts[loser]!.cookie)).json()).toEqual({error:'room_full'});
  expect(await host.send({type:'social.block', player:accounts[winner]!.profile.id})).toEqual({ok:true});
  expect(await players[winner]!.send({type:'room.leave'})).toEqual({ok:true});
  expect((await preview(accounts[winner]!.cookie)).json()).toEqual({error:'invite_unavailable'});

  host.client.disconnect();
  await expect.poll(() => players[loser]!.view().online).toBe(2);
  expect((await preview(accounts[loser]!.cookie)).json()).toEqual({error:'challengeHostAway'});
  const restored = await connect(hostAccount.cookie);
  expect(await restored.send({type:'room.leave'})).toEqual({ok:true});
  expect((await preview(accounts[loser]!.cookie)).json()).toEqual({error:'invite_unavailable'});
  expect(await restored.send(create)).toEqual({ok:true});
  table = restored.view().room!;
  now += 30 * 60_000 + 1;
  expect((await preview(accounts[loser]!.cookie)).json()).toEqual({error:'invite_unavailable'});
  expect(await players[loser]!.send(accept())).toEqual({ok:false,error:'invite_unavailable'});
});

it('keeps beginner timing table-wide and requires explicit consent before switching to standard search', async () => {
  let now = Date.now();
  const {guest, connect} = await fixture({now:() => now});
  const [beginner, standard, partner] = await Promise.all(Array.from({length:3}, async () => connect((await guest()).cookie)));
  const queue = {type:'queue.join', game:'renk', mode:'duel', chat:false, language:'en'} as const;
  expect(await beginner!.send({...queue, beginner:true})).toEqual({ok:true});
  expect(await standard!.send(queue)).toEqual({ok:true});
  const beginnerId = beginner!.view().room!.id;
  expect(beginnerId).not.toBe(standard!.view().room?.id);
  expect(await beginner!.send({type:'queue.standard'})).toEqual({ok:false,error:'match_unavailable'});
  now += 26_000;
  expect(await partner!.send({...queue, beginner:true})).toEqual({ok:true});
  for (const player of [beginner!, partner!]) expect(await player.send({type:'room.ready'})).toEqual({ok:true});
  await expect.poll(() => beginner!.view().room?.status).toBe('playing');
  for (const player of [beginner!, partner!]) {
    expect(player.view().room).toMatchObject({id:beginnerId, beginner:true, turnDurationMs:75_000, deadline:now + 75_000});
  }
  expect(await beginner!.send({type:'room.leave'})).toEqual({ok:true});
  expect(await beginner!.send({...queue, beginner:true})).toEqual({ok:true});
  now += 26_000;
  expect(beginner!.view().room!.id).not.toBe(standard!.view().room?.id);
  expect(await beginner!.send({type:'queue.standard'})).toEqual({ok:true});
  for (const player of [beginner!, standard!]) expect(await player.send({type:'room.ready'})).toEqual({ok:true});
  await expect.poll(() => beginner!.view().room?.status).toBe('playing');
  expect(beginner!.view().room).toMatchObject({turnDurationMs:45_000, deadline:now + 45_000});
  expect(beginner!.view().room?.beginner).toBeUndefined();
});

describe('public Goygoy rooms', () => {
  it('rejects matchmaking, private rooms and practice when the approved deck is too small', async () => {
    const game = createGoygoy(() => approvedMemes().slice(0, 4));
    const {app, guest, connect} = await fixture({goygoyGame:game});
    const identity = await guest();
    const client = await connect(identity.cookie);
    expect((await app.inject('/api/presence')).json().goygoyDeckSize).toBe(game.deckSize);
    for (const type of ['room.create', 'queue.join', 'room.practice'] as const) {
      expect(await client.send({type, game:'goygoy', mode:'trio', chat:true, language:'en', length:'quick'}))
        .toEqual({ok:false,error:'goygoy_deck'});
      expect(client.view().room).toBeFalsy();
      expect(client.view().queue).toBeFalsy();
    }
  });

  it('completes a three-guest match with simultaneous commands and restores the published result', async () => {
    let now = Date.now();
    let snapshot: import('../apps/server/src/store').SocialData | undefined;
    const database = {
      load: async () => snapshot && structuredClone(snapshot),
      save: async (data: NonNullable<typeof snapshot>) => {snapshot = structuredClone(data);},
      close: async () => {},
    };
    const first = await fixture({database, now:() => now});
    const identities = await Promise.all([first.guest(),first.guest(),first.guest()]);
    const clients = await Promise.all(identities.map(({cookie}) => first.connect(cookie)));
    const host = clients[0]!;
    const read = (client: typeof host) => {
      const board = client.view().room?.board;
      if (board?.kind !== 'goygoy') throw new Error('Expected a Goygoy board');
      return board;
    };
    const game = {type:'queue.join',game:'goygoy',mode:'trio',chat:true,language:'en',length:'quick'} as const;
    expect(await host.send({...game, capacity:2})).toEqual({ok:false,error:'game_mode'});
    for (const client of clients) expect(await client.send(game)).toEqual({ok:true});
    await expect.poll(() => host.view().room?.status).toBe('ready');
    const roomId = host.view().room!.id;
    for (const client of clients) expect(await client.send({type:'room.ready'})).toEqual({ok:true});
    await expect.poll(() => host.view().room?.status).toBe('playing');
    expect(await host.send({type:'chat.send',text:'Same table, same conversation.'})).toEqual({ok:true});
    const firstHand = read(host).hand.map(card => card.id);
    const firstSituation = read(host).situation.id;
    const firstDeadline = host.view().room!.deadline;
    host.client.disconnect();
    clients[0] = await first.connect(identities[0]!.cookie);
    expect(read(clients[0]!).hand.map(card => card.id)).toEqual(firstHand);
    expect(clients[0]!.view().room!.deadline).toBe(firstDeadline);
    expect(await clients[1]!.send({type:'goygoy.report',card:firstHand[0]!}))
      .toEqual({ok:false,error:'card_not_owned'});
    expect(await clients[0]!.send({type:'goygoy.report',card:firstHand[0]!})).toEqual({ok:true});
    expect(await clients[0]!.send({type:'goygoy.report',card:firstHand[0]!})).toEqual({ok:true});
    expect(snapshot?.reports).toMatchObject([{reason:'goygoy_content',contentId:firstHand[0]}]);

    const send = (client: typeof host, version: number, action: import('../packages/shared/src').GoygoyAction) =>
      client.send({type:'game.action',roomId,version,actionId:randomUUID(),action});
    for (let round = 1; round <= 3; round++) {
      for (const client of clients) await expect.poll(() => read(client)).toMatchObject({phase:'selection',round});
      const selectionVersion = read(clients[0]!).version;
      const cards = clients.map(client => read(client).hand[0]!.id);
      expect(await send(clients[1]!,selectionVersion,{type:'goygoy.submit',card:cards[0]!})).toEqual({ok:false,error:'card_not_owned'});
      const submitted = await Promise.all(clients.map((client,index) =>
        send(client,selectionVersion,{type:'goygoy.submit',card:cards[index]!})));
      expect(submitted).toEqual([{ok:true},{ok:true},{ok:true}]);
      for (const client of clients) await expect.poll(() => read(client).phase).toBe('voting');
      const votingVersion = read(clients[0]!).version;
      const view = read(clients[0]!);
      expect(view.entries.every(entry => !('owner' in entry))).toBe(true);
      expect(view.entries).toHaveLength(3);
      const own = view.entries.find(entry => !view.eligible.includes(entry.id))!;
      expect(await send(clients[0]!,votingVersion,{type:'goygoy.favorite',entry:own.id}))
        .toEqual({ok:false,error:'invalid_vote'});
      expect(await send(clients[0]!,selectionVersion,{type:'goygoy.favorite',entry:null}))
        .toEqual({ok:false,error:'stale_state'});
      const voted = await Promise.all(clients.map((client,index) => {
        const target = read(clients[(index + 1) % clients.length]!);
        const entry = target.entries.find(({id}) => !target.eligible.includes(id))!;
        return send(client,votingVersion,{type:'goygoy.favorite',entry:entry.id});
      }));
      expect(voted).toEqual([{ok:true},{ok:true},{ok:true}]);
      for (const client of clients) await expect.poll(() => read(client).phase).toBe('results');
      if (round < 3) {
        const resultVersion = read(clients[0]!).version;
        expect(await send(clients[0]!,resultVersion,{type:'goygoy.ready'})).toEqual({ok:true});
        const ready = await Promise.all(clients.map(client => send(client,resultVersion,{type:'goygoy.ready'})));
        expect(ready).toEqual([{ok:true},{ok:true},{ok:true}]);
      }
    }

    const result = read(clients[0]!).result!;
    expect(result.winners).toEqual(identities.map(({profile}) => profile.id));
    expect(Object.values(result.scores)).toEqual([3,3,3]);
    expect(snapshot?.statistics?.[identities[0]!.profile.id]?.goygoy).toEqual({played:1,wins:1});
    clients.forEach(client => client.client.disconnect());
    await first.app.close();
    now += 1000;
    const restarted = await fixture({database, now:() => now});
    const rejoined = await Promise.all(identities.map(({cookie}) => restarted.connect(cookie)));
    expect(rejoined[0]!.view().room).toMatchObject({id:roomId,status:'playing'});
    // Recovery must retain the final reveal, not bypass its minimum or readiness.
    const revealVersion=read(rejoined[0]!).version;
    expect(await rejoined[0]!.send({type:'game.action',roomId,version:revealVersion,actionId:randomUUID(),action:{type:'goygoy.ready'}})).toEqual({ok:false,error:'goygoy_phase'});
    now=rejoined[0]!.view().room!.resultReadyAt!;
    for(const client of rejoined) expect(await client.send({type:'game.action',roomId,version:revealVersion,actionId:randomUUID(),action:{type:'goygoy.ready'}})).toEqual({ok:true});
    for(const client of rejoined) await expect.poll(()=>client.view().room?.status).toBe('aftergame');
    expect(read(rejoined[0]!).result).toEqual(result);
    expect(snapshot?.statistics?.[identities[0]!.profile.id]?.goygoy).toEqual({played:1,wins:1});
    for (const client of rejoined) expect(await client.send({type:'room.rematch'})).toEqual({ok:true});
    await expect.poll(() => rejoined[0]!.view().room?.status).toBe('playing');
    expect(rejoined[0]!.view().room!.messages.map(message => message.text)).toContain('Same table, same conversation.');
    expect(read(rejoined[0]!).situation.id).not.toBe(firstSituation);
    const erased = identities[1]!;
    const deletion = await restarted.app.inject({method:'POST',url:'/api/account/delete',
      headers:{cookie:erased.cookie},payload:{confirm:true}});
    expect(deletion.statusCode).toBe(200);
    expect(snapshot?.rooms[0]?.completedResult?.players.find(seat => seat.id === erased.profile.id))
      .toEqual({id:erased.profile.id,nickname:'—',avatar:'owl'});
    expect(snapshot?.rooms[0]?.completedResult?.result).toEqual(result);
  });

  it('accepts a maximum-capacity practice table and advances timed-out rounds without an invented submission', async () => {
    let now = Date.now();
    const {guest,connect} = await fixture({now:() => now});
    const player = await connect((await guest()).cookie);
    const game = {type:'room.practice',game:'goygoy',mode:'classic',chat:false,language:'en',length:'extended'} as const;
    expect(await player.send({...game,capacity:9})).toEqual({ok:false,error:'game_mode'});
    expect(await player.send({...game,capacity:8})).toEqual({ok:true});
    expect(player.view().room).toMatchObject({practice:true, capacity:8, board:{phase:'selection',rounds:7}});
    expect(player.view().room?.players.filter(seat => seat.bot)).toHaveLength(7);
    now += 30_001;
    await expect.poll(() => player.view().room?.board).toMatchObject({phase:'results',scores:{[player.view().profile.id]:0}});
    expect(player.view().room?.board).toMatchObject({history:[{entries:[]}]});
    now += 45_001;
    await expect.poll(() => player.view().room?.board).toMatchObject({phase:'selection',round:2});
  });
});

it('commits private Çizgi checkpoints before ack, avoids writes for duplicates, and finalizes without a connected browser',async()=>{
 let now=Date.now(),writes=0,release:(()=>void)|undefined,entered:(()=>void)|undefined;
 let snapshot:import('../apps/server/src/store').SocialData|undefined;
 const {guest,connect}=await fixture({features:{cizgi:true},now:()=>now,database:{load:async()=>undefined,save:async data=>{writes++;if(entered){const ready=entered;entered=undefined;ready();await new Promise<void>(resolve=>{release=resolve})}snapshot=structuredClone(data)},close:async()=>{}}});
 const identities=await Promise.all([guest(),guest(),guest()]),clients=await Promise.all(identities.map(identity=>connect(identity.cookie)));
 const host=clients[0];
 await host.send({type:'room.create',game:'cizgi',mode:'classic',capacity:3,chat:true,language:'tr'});
 for(const peer of clients.slice(1))await peer.send({type:'room.join',code:host.view().room!.code!});
 await host.send({type:'room.start'});for(const peer of clients)await peer.send({type:'room.ready'});
 await expect.poll(()=>host.view().room?.board?.kind).toBe('cizgi');
 const room=host.view().room!,draft:Command={type:'cizgi.draft',roomId:room.id,matchId:room.rackKey!,revision:1,action:{type:'cizgi.text',step:0,text:'Private synthetic sentence'}};
 const committing=new Promise<void>(resolve=>{entered=resolve});let acknowledged=false;
 cleanup.push(()=>{entered=undefined;release?.()});
 const saving=host.send(draft).then(result=>{acknowledged=true;return result});await Promise.race([committing,saving.then(result=>{throw Error(`Checkpoint never entered persistence: ${JSON.stringify(result)}`)})]);
 expect(acknowledged).toBe(false);expect(JSON.stringify(clients[1].view())).not.toContain('Private synthetic sentence');
 release!();expect(await saving).toEqual({ok:true});
 expect(snapshot?.rooms[0].match?.state).toMatchObject({drafts:{[host.view().profile.id]:{revision:1}}});
 const before=writes;expect(await host.send(draft)).toEqual({ok:true});expect(writes).toBe(before);
 const id=host.view().profile.id;host.client.disconnect();now=room.deadline!;
 await expect.poll(()=>snapshot?.rooms[0].match?.state,{timeout:4000}).toMatchObject({step:1,chains:expect.arrayContaining([expect.objectContaining({entries:expect.arrayContaining([expect.objectContaining({player:id,text:'Private synthetic sentence',automatic:true})])})])});
 const restored=await connect(identities[0].cookie);expect(restored.view().room?.board).toMatchObject({autoSubmitted:{step:0,kind:'text'}});
});
