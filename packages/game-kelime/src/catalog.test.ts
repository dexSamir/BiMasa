import { describe, expect, it } from 'vitest';
import { kelimeQuestions, activeKelimeQuestions, supportsKelimePlayers } from './catalog.js';

// Deliberately independent of the game matcher: malformed catalog entries must
// never depend on a permissive validator to appear unique.
const key = (value: string): string => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toLowerCase().trim().replace(/\s+/g, ' ');

describe('Kelime Savaşı editorial catalog', () => {
  it('selects everyday party topics while retaining legacy questions for snapshots', () => {
    expect(activeKelimeQuestions.length).toBeGreaterThanOrEqual(500);
    expect(activeKelimeQuestions.some(q => q.id === 'kimyasal-elementler')).toBe(false);
    expect(kelimeQuestions.some(q => q.id === 'kimyasal-elementler')).toBe(true);
    for (const id of ['ev-elektronigi', 'kafe-siparisleri', 'telefon-rehberi', 'okul-mekanlari', 'araba-parcalari', 'market-atistirmaliklari']) {
      expect(activeKelimeQuestions.some(q => q.id === id), id).toBe(true);
    }
    for (const difficulty of ['easy', 'medium', 'hard']) {
      expect(activeKelimeQuestions.filter(q => q.difficulty === difficulty).length).toBeGreaterThanOrEqual(25);
    }
  });
  it('has stable unique questions and real, distinct topics', () => {
    expect(kelimeQuestions.length).toBeGreaterThanOrEqual(75);
    expect(new Set(kelimeQuestions.map(({ id }) => id)).size).toBe(kelimeQuestions.length);
    expect(new Set(kelimeQuestions.map(({ text }) => key(text))).size).toBe(kelimeQuestions.length);
    expect(new Set(kelimeQuestions.map(({ category }) => category)).size).toBe(kelimeQuestions.length);
    for (const question of kelimeQuestions) {
      expect(question.id).toMatch(/^[a-z0-9-]+$/);
      expect(question.text.length).toBeGreaterThan(12);
      expect(question.text).not.toMatch(/\b(?:seviye|versiyon|bölüm)\s*\d/i);
      expect(question.sources.length).toBeGreaterThan(0);
    }
  });

  it('reserves at least 25 canonical answers for every ten-player question', () => {
    for (const question of kelimeQuestions.filter(q=>!q.theme || supportsKelimePlayers(q,10))) {
      expect(question.answers.length, question.id).toBeGreaterThanOrEqual(25);
    }
    for (const question of activeKelimeQuestions) {
      expect(supportsKelimePlayers(question,2),question.id).toBe(true);
      for(let players=2;players<=10;players++) {
        expect(supportsKelimePlayers(question,players),`${question.id}: ${players}`).toBe(question.answers.length >= (players===10?25:players*2+3));
      }
    }
    expect(activeKelimeQuestions.filter(q=>supportsKelimePlayers(q,10)).length).toBeGreaterThanOrEqual(350);
    // Repeated pools with a different prompt are not additional content.
    const pools = kelimeQuestions.map(({ answers }) => answers.map(({ text }) => key(text)).sort().join('|'));
    expect(new Set(pools).size).toBe(pools.length);
  });

  it('supports long matches in every difficulty without weakening answer pools', () => {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      expect(kelimeQuestions.filter((question) => question.difficulty === difficulty).length, difficulty).toBeGreaterThanOrEqual(25);
    }
  });

  it('covers the complete stated finite collections', () => {
    for (const [id, size] of [['turkiye-illeri', 81], ['kanto-pokemonlari', 151], ['kimyasal-elementler', 118], ['istanbul-ilceleri', 39]] as const) {
      expect(kelimeQuestions.find((question) => question.id === id)?.answers.length, id).toBe(size);
    }
  });

  it('maps every accepted spelling unambiguously to a single canonical answer', () => {
    const ids = new Set<string>();
    for (const question of kelimeQuestions) {
      const spellings = new Map<string, string>();
      for (const answer of question.answers) {
        expect(answer.id).toMatch(/^[a-z0-9-]+$/);
        expect(ids.has(answer.id), answer.id).toBe(false);
        ids.add(answer.id);
        expect(answer.text.trim(), answer.id).toBe(answer.text);
        expect(answer.text.length).toBeGreaterThan(0);
        for (const spelling of [answer.text, ...answer.aliases]) {
          const normalized = key(spelling);
          expect(normalized.length).toBeGreaterThan(0);
          expect(spellings.get(normalized) ?? answer.id, `${question.id}: ${spelling}`).toBe(answer.id);
          spellings.set(normalized, answer.id);
        }
      }
    }
  });

  it('keeps sampled flag characteristics factual and rejects lookalike assumptions',()=>{
    const answers=(id:string)=>kelimeQuestions.find(q=>q.id===id)!.answers.map(a=>a.text);
    expect(answers('party-yildizli-ulusal-bayraklar')).toContain('Türkiye');
    expect(answers('party-yildizli-ulusal-bayraklar')).not.toContain('Uruguay');
    expect(answers('party-hilalli-ulusal-bayraklar')).toContain('Nepal');
    expect(answers('party-kirmizili-bayraklar')).toContain('Japonya');
    expect(answers('party-kirmizili-bayraklar')).not.toContain('Pakistan');
    expect(answers('party-hacli-ulusal-bayraklar')).toContain('İsviçre');
    expect(answers('party-hayvanli-ulusal-bayraklar')).toContain('Bhutan');
  });
  it('curates social prompts, canonical club names and the explicit köprü alias', () => {
    expect(kelimeQuestions.find(({ id }) => id === 'sevgili-hitaplari')?.answers.some(({ text }) => text === 'Aşkım')).toBe(true);
    const clubs = kelimeQuestions.find(({ id }) => id === 'futbol-kulupleri')?.answers ?? [];
    expect(clubs.find(({ text }) => text === 'Galatasaray')?.aliases).toContain('GS');
    expect(clubs.find(({ text }) => text === 'Fenerbahçe')?.aliases).toContain('FB');
    const bridge = kelimeQuestions.flatMap(({ answers }) => answers).find(({ text }) => text === 'Köprü');
    expect(bridge?.aliases).toContain('korpu');
    expect(kelimeQuestions.some(({ id }) => id === 'gec-kalma-bahaneleri')).toBe(true);
    expect(kelimeQuestions.some(({ id }) => id === 'kafe-cumleleri')).toBe(true);
  });
});
