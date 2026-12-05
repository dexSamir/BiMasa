import { expect, test } from '@playwright/test';
import { addRenkPlayer, type Player } from './helpers';

for (const viewport of [{width:1280,height:900}, {width:390,height:844}]) {
  test(`persisted follow notices are immediately actionable at ${viewport.width}px`, async ({browser,baseURL}) => {
    const peers:Player[]=[];
    try {
      for (const name of ['Follow Sender','Follow Recipient']) {
        const peer=await addRenkPlayer(browser,baseURL!,name);
        peers.push(peer);
        await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
      }
      const [sender,recipient]=peers as [Player,Player];
      expect(await sender.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
      expect(await recipient.wire.command({type:'room.join',code:sender.wire.view.room!.code!})).toEqual({ok:true});
      expect(await sender.wire.command({type:'social.follow',player:recipient.wire.view.profile.id})).toEqual({ok:true});
      await recipient.wire.wait(view=>view.followNotifications?.length===1);
      await recipient.page.setViewportSize(viewport);
      await recipient.page.reload();
      await recipient.page.getByRole('button',{name:'Friends · 1 unread update',exact:true}).filter({visible:true}).click();
      const inbox=recipient.page.getByRole('region',{name:'Follow notifications',exact:true});
      await expect(inbox).toBeVisible();
      await expect(inbox.getByRole('listitem')).toHaveCount(1);
      await expect(inbox).toContainText('Follow Sender started following you.');
      await inbox.getByRole('button',{name:'Follow back',exact:true}).click();
      await recipient.wire.wait(view=>view.followNotifications?.[0]?.read===true && view.followNotifications[0].following);
      await expect(inbox.getByRole('button',{name:'Follow back',exact:true})).toHaveCount(0);
      expect(recipient.wire.view.friends).toEqual([]);
      // The following list retains a single, independently operable disclosure.
      await recipient.page.getByText('Following',{exact:true}).click();
      await expect(recipient.page.getByRole('button',{name:'Follow Sender',exact:true})).toBeVisible();
    } finally {
      for (const {wire,context} of peers) {wire.close();await context.close();}
    }
  });
}
