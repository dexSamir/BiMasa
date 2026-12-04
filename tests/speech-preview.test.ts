import { describe, expect, it } from 'vitest';
import { speechPreview, speechPreviewLimit } from '../apps/web/src/speech-preview';

describe('table speech preview', () => {
  it('retains short messages and limits only the displayed text', () => {
    expect(speechPreview('Merhaba 👋')).toBe('Merhaba 👋');
    const text = 'Esra dünyanın en güzel tatlı ve zeki kızı. Birlikte oyun oynamak çok güzel.';
    expect(speechPreview(text)).toBe('Esra dünyanın en güzel tatlı ve zeki kızı. Birli…');
    expect(text.endsWith('güzel.')).toBe(true);
    expect(speechPreviewLimit).toBe(48);
  });
  it('never splits emoji families, skin tones or combining characters', () => {
    for (const grapheme of ['👨‍👩‍👧‍👦','👍🏽','e\u0301','🇦🇿']) {
      expect(speechPreview(grapheme.repeat(50))).toBe(grapheme.repeat(48) + '…');
    }
  });
});

it('preserves accepted emoji families in stored chat while retaining moderation', async () => {
  const { cleanMessage } = await import('../apps/server/src/social');
  expect(cleanMessage('Merhaba 👨‍👩‍👧‍👦 ve 👩🏽‍💻')).toBe('Merhaba 👨‍👩‍👧‍👦 ve 👩🏽‍💻');
  expect(cleanMessage('hello\u202eworld')).toBe('hello world');
  expect(() => cleanMessage('www.example.com')).toThrow('message_links');
  expect(cleanMessage('fuck 👨‍👩‍👧‍👦')).toBe('••• 👨‍👩‍👧‍👦');
});
