import { describe, expect, it } from 'vitest';
import { languages } from '@bimasa/shared';
import { prompts } from './prompts';

describe('BiMasa icebreakers', () => {
  it('provides exactly the stable IDs accepted by the room protocol', () => {
    expect(prompts.map(({ id }) => id)).toEqual(Array.from({ length: 158 }, (_, id) => id));
  });

  it('covers all nine conversation categories with comparable variety', () => {
    const counts = new Map<string, number>();
    for (const { category } of prompts) counts.set(category, (counts.get(category) ?? 0) + 1);
    expect([...counts.keys()].sort()).toEqual([
      'deep', 'fun', 'gaming', 'hypothetical', 'movies', 'music',
      'preferences', 'random', 'would-you-rather',
    ]);
    for (const count of counts.values()) expect(count).toBeGreaterThanOrEqual(16);
  });

  it.each(languages)('offers a unique complete %s question for every ID', (language) => {
    const questions = prompts.map(({ text }) => text[language].trim());
    expect(questions.every((question) => question.length > 15 && question.endsWith('?'))).toBe(true);
    expect(new Set(questions.map((question) => question.toLocaleLowerCase(language))).size).toBe(prompts.length);
  });
});
