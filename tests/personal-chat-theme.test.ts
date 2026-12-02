import {describe, expect, it} from 'vitest';
import {createServer} from '../apps/server/src/server';
import {chatThemePresets} from '../packages/shared/src/index';
import {chatThemeStyle} from '../apps/web/src/chat-theme';
import {commandSchema} from '../apps/server/src/protocol';
import type {SocialData} from '../apps/server/src/store';

describe('personal chat themes', () => {
  it('defines separate light and dark palettes and contrast-safe custom text', () => {
    expect(chatThemePresets).toHaveLength(8);
    for (const preset of chatThemePresets) {
      const style = chatThemeStyle({preset});
      expect(style['--chat-dark-in-bg']).not.toBe(style['--chat-light-in-bg']);
      expect(style['--chat-dark-out-bg']).not.toBe(style['--chat-light-out-bg']);
    }
    const style = chatThemeStyle({preset:'bimasa', incoming:'#FFFFFF', outgoing:'#000000'});
    expect(style['--chat-dark-in-text']).toBe('#000000');
    expect(style['--chat-dark-out-text']).toBe('#FFFFFF');
  });

  it('persists validated themes for the owner only', async () => {
    const friends: SocialData['friends'] = {};
    const app = await createServer({secret:'theme-test-secret', database:{
      load:async () => ({friends}), save:async () => {}, close:async () => {},
    }});
    try {
      const guest = async () => {
        const response = await app.inject({method:'POST', url:'/api/guest', payload:{adult:true}});
        return {id:response.json().profile.id, cookie:response.cookies[0]!.name + '=' + response.cookies[0]!.value};
      };
      const [a, b] = [await guest(), await guest()];
      friends[a.id] = [b.id];
      friends[b.id] = [a.id];
      const headers = {cookie:a.cookie};
      const save = (theme: unknown) => app.inject({method:'POST', url:'/api/profile/chat-theme', headers, payload:theme as object});
      expect((await save({preset:'ocean', incoming:'url(https://example.org/img)'})).statusCode).toBe(400);
      expect((await save({preset:'missing'})).statusCode).toBe(400);
      expect((await save({preset:'ocean', customCss:'body {}'})).statusCode).toBe(400);
      const theme = {preset:'ocean', incoming:'#225588', pattern:'dots'};
      expect((await save(theme)).statusCode).toBe(200);
      expect((await app.inject({url:'/api/session', headers})).json().profile.chatTheme).toEqual(theme);
      expect((await app.inject({url:'/api/session', headers:{cookie:b.cookie}})).json().profile.chatTheme).toBeUndefined();
      expect((await app.inject({url:'/api/profile/' + a.id, headers:{cookie:b.cookie}})).json().chatTheme).toBeUndefined();
      expect(commandSchema.safeParse({type:'social.notification.read', notification:'invalid'}).success).toBe(false);
    } finally {
      await app.close();
    }
  });
});
