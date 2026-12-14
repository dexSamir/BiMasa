import { expect, test } from '@playwright/test';
import { addRenkPlayer, fitsViewport, room, type Player } from './helpers';

test('follows, profile editing, and private themes work across devices', async ({browser, baseURL}) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Theme Host', 'Theme Guest']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', {name:'Take a seat'}).getByRole('button', {name:'Close'}).click();
    }
    const [host, guest] = peers as [Player, Player];
    const profileTrigger = host.page.getByRole('button', {name:'Theme Host · Profile'});
    const overview = host.page.locator('.full-profile');
    const profileEditor = host.page.getByRole('dialog', {name:'Edit profile'});
    await profileTrigger.click();
    await expect(overview.getByRole('heading', {name:'Game statistics'})).toBeVisible();
    await expect(overview.getByRole('textbox', {name:'Nickname'})).toHaveCount(0);
    await overview.getByRole('button', {name:'Edit profile'}).click();
    await expect(profileEditor.getByRole('textbox', {name:'Nickname'})).toBeVisible();
    for (const [width, height] of [[320,568], [360,760], [390,844], [430,932], [768,900], [844,390], [1024,900], [1440,900], [1920,1080]] as const) {
      await host.page.setViewportSize({width, height});
      await fitsViewport(host.page);
      expect(await profileEditor.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    }
    await expect(profileEditor.getByRole('button', {name:'Save',exact:true})).toBeDisabled();
    await host.page.setViewportSize({width:390, height:480});
    await profileEditor.getByRole('textbox',{name:'Nickname'}).focus();
    await expect(profileEditor.getByRole('button',{name:'Save',exact:true})).toBeInViewport();
    await profileEditor.getByRole('combobox', {name:'Character group'}).selectOption('space');
    await profileEditor.getByRole('radio', {name:'Star', exact:true}).check({force:true});
    await profileEditor.getByRole('button', {name:'Cancel', exact:true}).click();
    expect(await host.page.request.get('/api/session').then(response => response.json())).toMatchObject({
      profile:{avatar:host.wire.view.profile.avatar},
    });
    await overview.getByRole('button', {name:'Edit profile'}).click();
    await host.page.setViewportSize({width:1280,height:900});
    await profileEditor.getByLabel('Profile banner').selectOption('coast');
    await expect(profileEditor.locator('.profile-editor-preview .profile-identity')).toHaveAttribute('data-banner','coast');
    await expect(profileEditor.getByRole('status')).toContainText('Unsaved changes');
    await profileEditor.getByRole('combobox', {name:'Character group'}).selectOption('space');
    await profileEditor.getByRole('radio', {name:'Star', exact:true}).check({force:true});
    await profileEditor.getByText('Avatar appearance', {exact:true}).click();
    await profileEditor.getByRole('combobox', {name:'Expression', exact:true}).selectOption('wink');
    await profileEditor.getByRole('button', {name:'Save', exact:true}).click();
    await expect(profileEditor).toBeHidden();
    await host.wire.wait(view => view.profile.avatar === 'star' && view.profile.avatarStyle?.expression === 'wink');
    await expect(overview).toBeVisible();
    await host.page.getByRole('link',{name:'BiMasa · Home'}).click();

    expect(await host.wire.command({type:'room.create', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true});
    const current = room(host.wire.view);
    expect(await guest.wire.command({type:'room.join', code:current.code!, inviteRoom:current.id})).toEqual({ok:true});
    await host.page.getByRole('button', {name:/Player options · Theme Guest|Open Theme Guest’s profile/}).click();
    const peerProfile = host.page.getByRole('dialog', {name:/Theme Guest/});
    await expect(peerProfile).toHaveAttribute('data-anchored', 'true');
    await expect(peerProfile.getByRole('button', {name:'Edit avatar'})).toHaveCount(0);
    await peerProfile.getByRole('button', {name:'Follow', exact:true}).click();
    await expect(peerProfile.getByRole('button', {name:'Unfollow', exact:true})).toBeVisible();
    await peerProfile.getByRole('button', {name:'Close', exact:true}).click();
    await guest.wire.wait(view => view.followNotifications?.length === 1);
    expect(guest.wire.view.friends).toEqual([]);
    await expect(guest.page.getByRole('complementary', {name:'Follow notifications'})).toContainText('Theme Host started following you.');

    await guest.page.reload();
    await guest.page.getByRole('button', {name:'Friends · 1 unread update', exact:true}).first().click();
    await guest.page.getByText('Connections & notifications',{exact:true}).click();
    await expect(guest.page.getByRole('region', {name:'Follow notifications'})).toBeVisible();
    await guest.page.getByRole('button', {name:'Follow back', exact:true}).click();
    await guest.wire.wait(view => view.followNotifications?.[0]?.read === true && view.followNotifications[0].following);
    await guest.page.getByRole('button', {name:'Theme Host started following you.'}).click();
    const followerProfile = guest.page.getByRole('dialog', {name:'Profile', exact:true});
    await expect(followerProfile.getByText('Theme Host', {exact:true})).toBeVisible();
    await followerProfile.getByRole('button', {name:'Close'}).click();
    const friends = guest.page.getByRole('dialog', {name:'Friends',exact:true});
    if (!(await friends.isVisible())) await guest.page.locator('.site-nav').getByRole('button', {name:'Friends', exact:true}).click();
    const connections = friends.locator('details.social-secondary').filter({hasText:'Connections & notifications'});
    if (await connections.getAttribute('open') === null) await connections.getByText('Connections & notifications',{exact:true}).click();
    await connections.getByText('Following', {exact:true}).click();
    await expect(guest.page.getByRole('button', {name:'Theme Host', exact:true})).toBeVisible();
    await guest.page.getByRole('dialog', {name:'Friends'}).getByRole('button', {name:'Close', exact:true}).click();

    const savedThemes: string[] = [];
    host.page.on('request', request => {
      if (new URL(request.url()).pathname === '/api/profile/chat-theme') savedThemes.push(request.method());
    });
    const themeNames = ['BiMasa', 'Night', 'Lavender', 'Sunset', 'Ocean', 'Coffee', 'Cherry', 'Minimal'];
    const palettes: string[][] = [];
    const themeEditor = host.page.getByRole('dialog', {name:'Chat theme'});
    const logBackground = (peer: Player) => peer.page.getByRole('log', {name:'Chat'}).evaluate(log => getComputedStyle(log).backgroundColor);
    const untouched = await logBackground(guest);
    for (const mode of ['dark', 'light']) {
      if (mode === 'light') await host.page.getByRole('button', {name:'Switch to light theme'}).first().click();
      await host.page.getByRole('button', {name:'Chat theme', exact:true}).click();
      const colors: string[] = [];
      for (const name of themeNames) {
        await themeEditor.getByRole('radio', {name, exact:true}).check();
        colors.push(await themeEditor.locator('.chat-theme-preview').evaluate(preview => getComputedStyle(preview).backgroundColor));
      }
      expect(new Set(colors).size).toBe(8);
      palettes.push(colors);
      expect(savedThemes).toEqual([]);
      if (mode === 'dark') await themeEditor.getByRole('button', {name:'Cancel', exact:true}).click();
    }
    expect(palettes[0]).not.toEqual(palettes[1]);
    await themeEditor.getByRole('radio', {name:'Ocean', exact:true}).check();
    const currentUrl = host.page.url();
    await themeEditor.getByRole('button', {name:'Apply', exact:true}).click();
    await expect(themeEditor).toBeHidden();
    expect(host.page.url()).toBe(currentUrl);
    expect(savedThemes).toEqual(['POST']);
    expect(await logBackground(guest)).toBe(untouched);
    expect(await logBackground(host)).toBe(palettes[1]![4]);
    await host.page.reload();
    await expect.poll(() => logBackground(host)).toBe(palettes[1]![4]);
  } finally {
    for (const {context, wire} of peers) { wire.close(); await context.close(); }
  }
});
