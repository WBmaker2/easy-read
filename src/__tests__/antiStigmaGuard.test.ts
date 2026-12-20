import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import {
  auditAllLevelsAntiStigma,
  auditAndSanitizeWorksheet,
  cleanStigmaText,
} from '../services/quality/antiStigmaGuard';
import type { AdaptedWorksheetLevel } from '../types/easyRead';

describe('antiStigmaGuard', () => {
  it('removes wrapped and bare stigma tags cleanly without dangling brackets', () => {
    const res = cleanStigmaText('[쉬운 버전] 식물의 광합성 (기초반)');
    expect(res.text).toBe('식물의 광합성');
    expect(res.matchedWords).toContain('쉬운 버전');
    expect(res.matchedWords).toContain('기초반');
  });

  it('audits and sanitizes ALL student-facing fields including objective, glossary, table, wordBank, and hints', () => {
    const sample: AdaptedWorksheetLevel = JSON.parse(
      JSON.stringify(DEMO_PROJECTS[1].worksheets[3]),
    );
    sample.learningObjective = '삼권분립 이해하기 (기초반)';
    sample.glossaryBox[0].easyMeaning = '쉬운 버전 나라의 힘 나누기';
    sample.passages[1].table!.caption = '저수준 비교표';
    sample.passages[1].table!.rows[0][2] = '보충반 빈칸';
    sample.questions[0].wordBank = ['삼권분립', '특수반'];
    sample.questions[0].stepHints = ['(느린학습자용) 먼저 찾아보세요.'];

    const result = auditAndSanitizeWorksheet(sample, '우리나라의 삼권분립과 민주 정치');
    expect(result.findings.length).toBeGreaterThanOrEqual(5);
    expect(result.cleanWorksheet.learningObjective).toBe('삼권분립 이해하기');
    expect(result.cleanWorksheet.glossaryBox[0].easyMeaning).not.toContain('쉬운 버전');
    expect(result.cleanWorksheet.passages[1].table?.caption).not.toContain('저수준');
    expect(result.cleanWorksheet.passages[1].table?.rows[0][2]).not.toContain('보충반');
    expect(result.cleanWorksheet.questions[0].wordBank?.[1]).not.toContain('특수반');
    expect(result.cleanWorksheet.questions[0].stepHints[0]).not.toContain('느린학습자용');
  });

  it('confirms all 3 built-in demo projects are 100% compliant', () => {
    for (const demo of DEMO_PROJECTS) {
      const audit = auditAllLevelsAntiStigma(demo.worksheets);
      expect(audit.titlesMatch).toBe(true);
      expect(audit.findings).toEqual([]);
      expect(audit.isCompliant).toBe(true);
    }
  });
});
