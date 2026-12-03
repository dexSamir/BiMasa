import {describe, expect, it} from 'vitest';
import {avatars, avatarCategories} from '../packages/shared/src/index';
import {avatarIllustrations} from '../apps/web/src/avatar-illustrations';
import {randomizeAvatar} from '../apps/web/src/avatar-editor';

describe('avatar customization', () => {
  it('preserves every avatar identifier with a distinct silhouette', () => {
    expect(avatars).toHaveLength(64);
    expect(new Set(avatars).size).toBe(64);
    expect(avatarCategories.starters).toEqual(['fox', 'panda', 'owl', 'cat', 'bear', 'rabbit']);
    expect(Object.keys(avatarIllustrations).sort()).toEqual([...avatars].sort());
    expect(new Set(Object.values(avatarIllustrations).map(avatar => avatar.shape)).size).toBe(64);
  });

  it('randomizes only selected unlocked fields and preserves the input', () => {
    const current = {avatar:'fox', avatarStyle:{background:'ocean', expression:'wink'}} as const;
    const randomized = randomizeAvatar(current, ['avatar', 'background', 'expression'], ['background'], () => 0);
    expect(randomized.avatar).not.toBe('fox');
    expect(randomized.avatarStyle.background).toBe('ocean');
    expect(randomized.avatarStyle.expression).not.toBe('wink');
    expect(current.avatarStyle.expression).toBe('wink');
    expect(randomizeAvatar(current, ['expression'], ['expression'], () => 0)).toEqual(current);
  });
});
