import { expect, test } from '@playwright/test';
import { addRenkPlayer, room, type Player } from './helpers';

test('table conversations show only eligible live previews and preserve the mobile draft', async ({ browser, baseURL }) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Bubble Host', 'Bubble Guest']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
    }
    const [host, guest] = peers;
    expect(await host.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })).toEqual({ok:true});
    const table = room(host.wire.view);
    expect(await guest.wire.command({ type:'room.join', code:table.code!, inviteRoom:table.id })).toEqual({ok:true});
    const author = host.wire.view.profile.id;
    const preview = guest.page.locator(`[data-speech-author="${author}"]`);
    const transcript = guest.page.getByRole('log', {name:'Chat'});
    await expect(guest.page.getByRole('heading', { name:'Waiting for players' })).toBeVisible();
    expect(await host.wire.command({ type:'chat.send', text:'Good to see you!' })).toEqual({ok:true});
    await expect(preview).toBeVisible();
    await expect(preview).toHaveText('Good to see you!');
    await expect(transcript.getByText('Good to see you!')).toBeVisible();
    await expect(transcript.locator('.dm-receipt')).toHaveCount(0);
    await expect.poll(async () => (await host.wire.command({ type:'chat.send', text:'Ready for the next game?' })).ok).toBe(true);
    await expect(preview).toHaveText('Ready for the next game?');
    await expect(transcript.getByText('Good to see you!')).toBeVisible();

    expect(await guest.wire.command({ type:'social.mute', player:author })).toEqual({ok:true});
    await expect(preview).toHaveCount(0);
    await expect(transcript.getByText('Ready for the next game?')).toHaveCount(0);
    expect(await guest.wire.command({ type:'social.mute', player:author })).toEqual({ok:true});
    await expect(transcript.getByText('Ready for the next game?')).toBeVisible();
    await expect(preview).toHaveCount(0);

    await guest.page.reload();
    await expect(transcript.getByText('Ready for the next game?')).toBeVisible();
    await expect(preview).toHaveCount(0);

    await guest.page.getByRole('button', {name:'Chat settings'}).click();
    await guest.page.getByRole('checkbox', {name:'Speech bubbles at the table'}).uncheck();
    await guest.page.reload();
    await guest.page.getByRole('button', {name:'Chat settings'}).click();
    await expect(guest.page.getByRole('checkbox', {name:'Speech bubbles at the table'})).not.toBeChecked();
    expect(await host.wire.command({ type:'chat.send', text:'Still here?' })).toEqual({ok:true});
    await expect(transcript.getByText('Still here?')).toBeVisible();
    await expect(preview).toHaveCount(0);

    await guest.page.getByRole('checkbox', {name:'Speech bubbles at the table'}).check();
    expect(await host.wire.command({ type:'room.start' })).toEqual({ok:true});
    for (const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    await guest.page.setViewportSize({width:390,height:844});
    await expect(guest.page.getByRole('heading', {name:'Your hand'})).toBeVisible();
    await guest.page.getByRole('button', {name:'Close chat', exact:true}).click();
    const composer = guest.page.getByRole('textbox', {name:'Write a message'});
    await expect(composer).toBeVisible();
    await composer.fill('I am still writing');
    await expect.poll(async () => (await host.wire.command({ type:'chat.send', text:'Let’s play!' })).ok).toBe(true);
    await expect(preview).toBeVisible();
    expect(await preview.evaluate(element => {
      const bubble = element.getBoundingClientRect();
      return [...document.querySelectorAll('.table-center, .card-hand, .avatar-clock')].every(target => {
        const box = target.getBoundingClientRect();
        return bubble.right <= box.left || bubble.left >= box.right || bubble.bottom <= box.top || bubble.top >= box.bottom;
      });
    })).toBe(true);

    await guest.page.setViewportSize({width:844,height:390});
    await guest.page.getByRole('button', {name:'Open chat', exact:true}).click();
    await expect(composer).toHaveValue('I am still writing');
    await expect(preview).toHaveCount(0, {timeout:8500});
  } finally {
    for (const {context, wire} of peers) { wire.close(); await context.close(); }
  }
});
