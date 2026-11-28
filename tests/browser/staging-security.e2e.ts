import {resolve} from 'node:path';
import {expect, test} from '@playwright/test';
import {createServer} from '../../apps/server/src/server';
import {createModeratorCredential} from '../../apps/server/src/moderation';

const secret = 'independent browser fixture, synthetic session secret';
const invite = 'independent synthetic staging invitation fixture';

test('the invited guest can delete their local account and loses the session', async ({page}) => {
  const app = await createServer({secret,betaInvite:invite});
  const origin = await app.listen({host:'127.0.0.1',port:0});
  try {
    const guest = () => page.request.post(origin + '/api/guest',{data:{adult:true}});
    expect((await guest()).status()).toBe(403);
    const admission = await page.request.post(origin + '/api/beta/access',{data:{invite}});
    expect(admission.ok()).toBe(true);
    expect((await guest()).ok()).toBe(true);
    const identity = await (await page.request.get(origin + '/api/session')).json();
    expect(identity.profile.id).toBeTruthy();
    const deletion = await page.request.post(origin + '/api/account/delete',{data:{confirm:true}});
    expect(deletion.ok()).toBe(true);
    expect((await (await page.request.get(origin + '/api/session')).json()).profile).toBeNull();
  } finally {
    await app.close();
  }
});

test('the moderation dashboard revokes its own session and requires login again', async ({page}) => {
  const password = 'independent browser fixture moderator password';
  const credential = await createModeratorCredential(password);
  const app = await createServer({secret, webRoot:resolve('apps/web/public'),
    moderatorAccounts:[{id:'stage-admin',name:'Staging fixture moderator',role:'admin',credential}]});
  const origin = await app.listen({host:'127.0.0.1',port:0});
  try {
    await page.goto(origin + '/moderation.html');
    await page.locator('#identity').fill('stage-admin');
    await page.locator('#password').fill(password);
    await page.locator('#access button').click();
    await expect(page.locator('#logout')).toBeVisible();
    await page.locator('#sessions summary').click();
    await page.locator('#session-list button').click();
    await expect(page.locator('#access')).toBeVisible();
    expect((await page.request.get(origin + '/api/mod/reports')).status()).toBe(401);
  } finally {
    await app.close();
  }
});
