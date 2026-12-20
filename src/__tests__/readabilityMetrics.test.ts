import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import {
  compareReadability,
  countWords,
  splitKoreanSentences,
} from '../services/metrics/readabilityMetrics';

describe('readabilityMetrics', () => {
  it('splits Korean sentences and counts 어절 accurately', () => {
    const sample =
      '식물은 잎에서 스스로 양분을 만듭니다. **광합성**에는 햇빛과 $H_2O$가 필요합니다!';
    const sentences = splitKoreanSentences(sample);
    expect(sentences).toHaveLength(2);
    expect(countWords(sentences[0])).toBe(5);
    expect(countWords(sentences[1])).toBe(4);
  });

  it('shows reduced sentence length and 100% preserved curriculum terms across all demo projects', () => {
    for (const project of DEMO_PROJECTS) {
      const { source, levels } = project.readability;
      expect(source.avgWordsPerSentence).toBeGreaterThan(0);

      // Level 2 & Level 3 should drastically shorten sentences compared to source
      expect(levels[2].avgWordsPerSentence).toBeLessThan(source.avgWordsPerSentence);
      expect(levels[3].avgWordsPerSentence).toBeLessThan(source.avgWordsPerSentence);

      // Long sentences (>= 20 words) eliminated in Level 2 & Level 3
      expect(levels[2].longSentenceCount).toBe(0);
      expect(levels[3].longSentenceCount).toBe(0);

      // Core achievement-standard terms 100% preserved across all 3 levels
      expect(levels[1].preservedTermRatePct).toBe(100);
      expect(levels[2].preservedTermRatePct).toBe(100);
      expect(levels[3].preservedTermRatePct).toBe(100);
      expect(levels[2].missingPreservedTerms).toEqual([]);
      expect(levels[3].missingPreservedTerms).toEqual([]);
    }
  });

  it('flags missing preserved terms honestly when removed', () => {
    const science = DEMO_PROJECTS[0];
    const modifiedWorksheets = {
      ...science.worksheets,
      2: {
        ...science.worksheets[2],
        glossaryBox: [],
        passages: [{ id: 'p1', text: '식물은 햇빛을 받아 밥을 만듭니다.', boldKeywords: [] }],
        questions: [{ id: 'q1', no: '1', prompt: '식물이 자라는 곳을 써 보세요.', stepHints: [], answerLines: 2 }],
      },
    };
    const cmp = compareReadability(science.diagnosis, science.sourceRawText, modifiedWorksheets);
    expect(cmp.levels[2].preservedTermRatePct).toBeLessThan(100);
    expect(cmp.levels[2].missingPreservedTerms).toContain('광합성');
  });

  it('counts complex Korean connective expressions and table text cleanly', () => {
    const science = DEMO_PROJECTS[0];
    expect(science.readability.source.connectorCount).toBeGreaterThan(
      science.readability.levels[3].connectorCount,
    );
    const social = DEMO_PROJECTS[1];
    expect(social.readability.levels[1].totalWords).toBeGreaterThan(0);
    expect(social.readability.levels[2].preservedTermRatePct).toBe(100);
  });
});
