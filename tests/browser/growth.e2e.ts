import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { expect, test } from '@playwright/test';
import { addRenkPlayer, confirmAge, planMove, renkBoard, room, type Player } from './helpers';

test('an existing join link retains the room through guest onboarding and refresh', async ({ browser, baseURL }) => {
  const host = await addRenkPlayer(browser, baseURL!, 'Invite Host');
  const guest = await browser.newContext();
  try {
    await host.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
    expect(await host.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })).toEqual({ok:true});
    const table = room(host.wire.view);
    await expect(host.page.locator('.room-code')).toBeHidden();
    await host.page.getByText('Room code', {exact:true}).click();
    await expect(host.page.locator('.room-code')).toHaveText(table.code!);
    await expect(host.page.getByRole('link', { name:'Invite on WhatsApp' })).toHaveCount(0);
    const link = new URL('/', baseURL!);
    link.search = new URLSearchParams({join:table.code!, room:table.id}).toString();

    await guest.addInitScript(() => localStorage.setItem('bimasa.language', 'en'));
    const recipient = await guest.newPage();
    await recipient.goto(baseURL!);
    await expect(recipient.getByRole('button', {name:'Play now',exact:true})).toBeVisible();
    await expect(recipient.getByRole('button', {name:'Challenge a friend'})).toHaveCount(0);
    await expect(recipient.getByRole('button', {name:'Join with a code'})).toBeHidden();
    await recipient.getByRole('link', {name:'Tables',exact:true}).filter({visible:true}).click();
    await expect(recipient.locator('#canli-masalar').getByRole('button', {name:'Join with a code'})).toBeVisible();
    await recipient.goto(baseURL! + '?join=invalid');
    await expect(recipient.getByText('This invitation link is invalid.')).toBeVisible();
    await recipient.goto(link.href);
    await confirmAge(recipient);
    const join = recipient.getByRole('dialog', { name:'Join with a code' });
    await expect(join.getByLabel('Room code')).toHaveValue(table.code!);
    await recipient.reload();
    await expect(join.getByLabel('Room code')).toHaveValue(table.code!);
    await join.getByRole('button', { name:'Join with a code' }).click();
    await expect(recipient.getByRole('heading', { name:'Waiting for players' })).toBeVisible();
    await host.wire.wait(view => view.room?.players.length === 2);
    expect(new URL(recipient.url()).searchParams.has('join')).toBe(false);
    await recipient.reload();
    await expect(recipient.getByRole('heading', { name:'Waiting for players' })).toBeVisible();
    expect(host.wire.view.room?.players).toHaveLength(2);
  } finally {
    host.wire.close();
    await host.context.close();
    await guest.close();
  }
});

test('table reactions and the shareable result use real multiplayer data', async ({ browser, baseURL }, info) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Share Host', 'Share Guest']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
    }
    const [a, b] = peers;
    expect(await a.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })).toEqual({ok:true});
    const table = room(a.wire.view);
    expect(await b.wire.command({ type:'room.join', code:table.code!, inviteRoom:table.id })).toEqual({ok:true});
    expect(await a.wire.command({ type:'room.start' })).toEqual({ok:true});
    for (const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    await a.wire.wait(view => view.room?.board?.kind === 'renk');
    const react = a.page.getByRole('button', { name:'Send a reaction', exact:true });
    await react.click();
    await a.page.getByRole('button', { name:'Send 👏 reaction' }).click();
    await expect(b.page.locator('.moment-reaction-bubble')).toHaveText('👏');
    await a.page.getByRole('button', { name:'Send 👏 reaction' }).press('Escape');
    await expect(react).toBeFocused();
    const nextMoveAt = new Map<Player, number>();
    for (let step = 0; step < 500 && !renkBoard(a.wire.view).result; step++) {
      const frame = renkBoard(a.wire.view);
      const actor = peers.find(peer => peer.wire.view.profile.id === (frame.vulnerable ?? frame.turn))!;
      const board = renkBoard(await actor.wire.wait(view => view.room?.board?.version === frame.version));
      const wait = (nextMoveAt.get(actor) ?? 0) - performance.now();
      if (wait > 0) await delay(wait);
      // Respect the same per-player socket command budget as a real visitor.
      nextMoveAt.set(actor, performance.now() + 125);
      expect(await actor.wire.command({
        type:'game.action', roomId:table.id, version:board.version, actionId:randomUUID(), action:planMove(board),
      })).toEqual({ok:true});
      await a.wire.wait(view => (view.room?.board?.version ?? 0) > frame.version);
    }
    const winnerId = renkBoard(a.wire.view).result!.winners[0];
    const winner = peers.find(peer => peer.wire.view.profile.id === winnerId)!;
    const {page} = winner;
    await expect(page.getByRole('heading', {name:new RegExp(winner.wire.view.profile.nickname)})).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'canShare', { configurable:true, value:() => document.body.dataset.testShareMode !== 'link' });
      Object.defineProperty(navigator, 'share', { configurable:true, value:async (data: ShareData) => {
        document.body.dataset.testShared = data.files?.[0]?.type ?? data.url;
      } });
    });
    await page.getByRole('button', { name:'More table actions' }).click();
    await page.getByRole('dialog', { name:'More table actions' }).getByRole('button', { name:'Share result' }).click();
    const panel = page.getByRole('dialog', { name:'Share result' });
    await expect(panel.getByRole('img', { name:/BiMasa · UNO/ })).toHaveAccessibleName(new RegExp(winner.wire.view.profile.nickname));
    const download = page.waitForEvent('download');
    await panel.getByRole('link', { name:'Download image' }).click();
    const bytes = await readFile((await (await download).path())!);
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
    const intent = new URL((await panel.getByRole('link', { name:'Open X composer' }).getAttribute('href'))!);
    expect(intent.origin).toBe('https://x.com');
    expect(intent.searchParams.get('url')).toBe(baseURL + '/');
    expect(intent.searchParams.get('text')).toContain(winner.wire.view.profile.nickname);
    expect(intent.href).not.toContain(table.code!);
    const share = panel.getByRole('button', { name:'Share from device' });
    await share.click();
    await expect(page.locator('body')).toHaveAttribute('data-test-shared', 'image/png');
    await page.evaluate(() => { document.body.dataset.testShareMode = 'link'; });
    await share.click();
    await expect(page.locator('body')).toHaveAttribute('data-test-shared', baseURL + '/');
    await page.screenshot({ path:info.outputPath('result-share.png'), animations:'disabled' });
  } finally {
    for (const {context, wire} of peers) { wire.close(); await context.close() }
  }
});
