import {randomUUID} from 'node:crypto';
import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {addRenkPlayer, fitsViewport, planMove, renkBoard, room, type Player} from './helpers';
import type {ActivityView} from '../../packages/shared/src';

test('verified results feed Daily Table and mutual rankings while spectators can only watch by consent', async ({browser, baseURL}, info) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Daily Host', 'Daily Friend', 'Daily Watcher']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', {name:'Take a seat'}).getByRole('button', {name:'Close'}).click();
    }
    const [host, guest, watcher] = peers;
    const hostId = host.wire.view.profile.id;
    const guestId = guest.wire.view.profile.id;
    const watcherId = watcher.wire.view.profile.id;
    const profileDialog = (peer: Player) => peer.page.getByRole('dialog', {name:'Profile'});
    const consent = (peer: Player) => peer.page.getByRole('button', {name:'Allow friends to watch the table'});
    const openProfile = async (peer: Player) => {
      await peer.page.getByRole('button', {name:/· Profile$/}).click();
      await expect(profileDialog(peer).getByRole('checkbox', {name:/Share profile/})).toBeVisible();
    };
    const closeProfile = (peer: Player) => profileDialog(peer).getByRole('button', {name:'Close', exact:true}).click();
    const save = (peer: Player) => profileDialog(peer).getByRole('button', {name:'Save', exact:true}).click();
    for (const peer of [host, guest]) {
      await openProfile(peer);
      await profileDialog(peer).getByRole('checkbox', {name:/Share profile/}).check();
      await profileDialog(peer).getByRole('checkbox', {name:'Join the weekly friends ranking'}).check();
      await save(peer);
      await expect(profileDialog(peer)).toHaveCount(0);
    }
    const getActivity = async (peer: Player) => (await (await peer.page.request.get('/api/activity')).json()) as ActivityView;
    expect((await getActivity(host)).weekly).toMatchObject({enabled:true, rows:[]});
    expect(await host.wire.command({type:'room.create', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true});
    const code = room(host.wire.view).code!;
    expect(await watcher.wire.command({type:'room.join', code})).toEqual({ok:true});
    expect(await host.wire.command({type:'friend.request', player:watcherId})).toEqual({ok:true});
    expect(await watcher.wire.command({type:'friend.accept', player:hostId})).toEqual({ok:true});
    expect(await watcher.wire.command({type:'room.leave'})).toEqual({ok:true});
    expect(await guest.wire.command({type:'room.join', code})).toEqual({ok:true});
    expect(await host.wire.command({type:'friend.request', player:guestId})).toEqual({ok:true});
    expect(await guest.wire.command({type:'friend.accept', player:hostId})).toEqual({ok:true});
    await host.wire.command({type:'room.start'});
    for (const peer of [host, guest]) await peer.wire.command({type:'room.ready'});
    await host.wire.wait(({room}) => room?.status === 'playing');
    const url = '/api/watch/' + hostId;
    expect((await watcher.page.request.get(url)).status()).toBe(404);
    await consent(host).click();
    await expect(consent(host)).toHaveAttribute('aria-pressed','true');
    expect((await watcher.page.request.get(url)).status()).toBe(404);
    await consent(guest).click();
    await expect(consent(guest)).toHaveAttribute('aria-pressed','true');
    const publicView = await (await watcher.page.request.get(url)).json();
    expect(Object.keys(publicView.board)).toEqual(['top']);
    expect(JSON.stringify(publicView)).not.toContain(renkBoard(host.wire.view).hand[0]!.id);
    expect((await guest.page.request.get(url)).status()).toBe(404);
    expect(await watcher.wire.command({type:'game.action', roomId:room(host.wire.view).id,
      version:renkBoard(host.wire.view).version, actionId:randomUUID(), action:{type:'draw'}})).toEqual({ok:false,error:'no_room'});

    await watcher.page.getByRole('button', {name:'Friends', exact:true}).filter({visible:true}).click();
    await watcher.page.getByRole('button', {name:/Daily Host.*Online/}).click();
    const watch = profileDialog(watcher).getByRole('button', {name:'Watch the table'});
    await watch.click();
    await expect(profileDialog(watcher).getByText('Face-up card')).toBeVisible();
    await profileDialog(watcher).screenshot({path:info.outputPath('friend-spectator.png'), animations:'disabled'});
    await consent(guest).click();
    await expect(profileDialog(watcher).getByText('This table is unavailable to watch.')).toBeVisible();
    await expect(profileDialog(watcher).getByText('Face-up card')).toHaveCount(0);
    await closeProfile(watcher);

    for (let step = 0; step < 150; step++) {
      const board = renkBoard(host.wire.view);
      if (board.result) break;
      const actor = (board.vulnerable ?? board.turn) === hostId ? host : guest;
      const frame = renkBoard(await actor.wire.wait(view => view.room?.board?.version === board.version));
      expect(await actor.wire.command({type:'game.action',roomId:room(actor.wire.view).id,
        version:frame.version, actionId:randomUUID(), action:planMove(frame)})).toEqual({ok:true});
      await host.wire.wait(view => (view.room?.board?.version ?? 0) > frame.version);
    }
    expect(renkBoard(host.wire.view).result).toBeTruthy();
    expect((await getActivity(watcher)).weekly).toMatchObject({enabled:false, rows:[]});
    const done = await getActivity(host);
    expect(done.daily.completed).toBe(done.daily.task !== 'okey');
    expect(done.weekly.rows.map(({player}) => player.id).sort()).toEqual([hostId, guestId].sort());

    for (const peer of [host, guest]) expect(await peer.wire.command({type:'room.leave'})).toEqual({ok:true});
    await host.page.setViewportSize({width:390,height:844});
    const daily = host.page.getByRole('region', {name:'Daily Table'});
    await expect(daily).toBeVisible();
    if (done.daily.completed) await expect(daily.getByText('Completed', {exact:true})).toBeVisible();
    await daily.getByText('This week among friends').click();
    await expect(daily.getByText(/Daily Host/)).toBeVisible();
    await expect(daily.getByText(/Daily Friend/)).toBeVisible();
    for (const width of [320, 375, 390, 768, 1024, 1440]) {
      await host.page.setViewportSize({width,height:844});
      await fitsViewport(host.page);
      await expect(daily.getByText(/Daily Host/)).toBeVisible();
    }
    await host.page.setViewportSize({width:390,height:844});
    const audit = () => new AxeBuilder({page:host.page}).include('.daily-table').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect((await audit()).violations.map(({id}) => id)).toEqual([]);
    await host.page.getByRole('button', {name:'Switch to light theme'}).click();
    expect((await audit()).violations.map(({id}) => id)).toEqual([]);
    await host.page.getByRole('button', {name:'Switch to dark theme'}).click();
    await host.page.getByRole('combobox', {name:'Language'}).selectOption('tr');
    await expect(host.page.getByRole('region', {name:'Günün Masası'})).toBeVisible();
    await host.page.getByRole('region', {name:'Günün Masası'}).screenshot({path:info.outputPath('daily-table-and-weekly-friends.png'), animations:'disabled'});
    await host.page.getByRole('combobox', {name:'Dil'}).selectOption('en');
    await openProfile(host);
    await profileDialog(host).getByText('Recent match activity').click();
    await expect(profileDialog(host).getByText('Matches with friends')).toBeVisible();
    await profileDialog(host).getByRole('checkbox', {name:'Join the weekly friends ranking'}).uncheck();
    await save(host);
    await expect(daily.getByText(/To join, share your profile/)).toBeVisible();
    expect((await getActivity(guest)).weekly.rows.map(({player}) => player.id)).toEqual([guestId]);
  } finally {
    for (const peer of peers) { peer.wire.close(); await peer.context.close(); }
  }
});
