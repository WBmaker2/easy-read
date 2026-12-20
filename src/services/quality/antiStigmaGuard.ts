import {
  FORBIDDEN_STIGMA_WORDS,
  type AdaptedWorksheetLevel,
  type WorksheetLevelNumber,
} from '../../types/easyRead';

export interface StigmaFinding {
  level: WorksheetLevelNumber;
  field: string;
  word: string;
}

export interface AntiStigmaAuditResult {
  cleanWorksheet: AdaptedWorksheetLevel;
  findings: StigmaFinding[];
}

export function cleanStigmaText(text: string): { text: string; matchedWords: string[] } {
  const matchedWords: string[] = [];
  let out = text;

  for (const word of FORBIDDEN_STIGMA_WORDS) {
    if (out.includes(word)) {
      matchedWords.push(word);
      // Remove bracketed/parenthesized stigma tag cleanly first, e.g. "(기초반)", "[쉬운 버전]"
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wrappedRe = new RegExp(`\\s*[\\(\\[<]\\s*${escaped}\\s*[\\)\\]>]\\s*`, 'g');
      out = out.replace(wrappedRe, ' ');
      out = out.split(word).join('');
    }
  }

  // Clean dangling empty wrappers, duplicate spaces, or orphaned leading punctuation
  out = out
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/<\s*>/g, '')
    .replace(/^\s*[-·:•]\s*(?=[가-힣a-zA-Z0-9])/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { text: out, matchedWords };
}

/**
 * Audits and sanitizes EVERY student-facing field of an AdaptedWorksheetLevel:
 * title, learningObjective, glossaryBox, passages (incl. table cells), and questions (incl. wordBank, stepHints).
 */
export function auditAndSanitizeWorksheet(
  worksheet: AdaptedWorksheetLevel,
  enforcedCommonTitle?: string,
): AntiStigmaAuditResult {
  const findings: StigmaFinding[] = [];
  const level = worksheet.level;

  const check = (value: string, field: string): string => {
    const res = cleanStigmaText(value);
    for (const word of res.matchedWords) {
      findings.push({ level, field, word });
    }
    return res.text;
  };

  const titleInput = enforcedCommonTitle ?? worksheet.documentTitle;
  const documentTitle = check(titleInput, 'documentTitle');
  const learningObjective = check(worksheet.learningObjective, 'learningObjective');

  const glossaryBox = worksheet.glossaryBox.map((g, i) => ({
    ...g,
    term: check(g.term, `glossaryBox[${i}].term`),
    easyMeaning: check(g.easyMeaning, `glossaryBox[${i}].easyMeaning`),
    example: check(g.example, `glossaryBox[${i}].example`),
  }));

  const passages = worksheet.passages.map((p, i) => ({
    ...p,
    heading: p.heading ? check(p.heading, `passages[${i}].heading`) : undefined,
    text: check(p.text, `passages[${i}].text`),
    table: p.table
      ? {
          caption: p.table.caption ? check(p.table.caption, `passages[${i}].table.caption`) : undefined,
          headers: p.table.headers.map((h, hi) => check(h, `passages[${i}].table.headers[${hi}]`)),
          rows: p.table.rows.map((row, ri) =>
            row.map((cell, ci) => check(cell, `passages[${i}].table.rows[${ri}][${ci}]`)),
          ),
        }
      : undefined,
  }));

  const questions = worksheet.questions.map((q, i) => ({
    ...q,
    prompt: check(q.prompt, `questions[${i}].prompt`),
    wordBank: q.wordBank?.map((w, wi) => check(w, `questions[${i}].wordBank[${wi}]`)),
    stepHints: q.stepHints.map((h, hi) => check(h, `questions[${i}].stepHints[${hi}]`)),
  }));

  return {
    cleanWorksheet: {
      ...worksheet,
      documentTitle,
      learningObjective,
      glossaryBox,
      passages,
      questions,
    },
    findings,
  };
}

/**
 * Pure audit helper (non-mutating check) to report whether all 3 student levels
 * share an identical title and contain zero forbidden stigma words.
 */
export function auditAllLevelsAntiStigma(
  worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel>,
): { isCompliant: boolean; titlesMatch: boolean; findings: StigmaFinding[] } {
  const titles = [
    worksheets[1].documentTitle.trim(),
    worksheets[2].documentTitle.trim(),
    worksheets[3].documentTitle.trim(),
  ];
  const titlesMatch = titles[0] === titles[1] && titles[1] === titles[2];
  const findings = [
    ...auditAndSanitizeWorksheet(worksheets[1]).findings,
    ...auditAndSanitizeWorksheet(worksheets[2]).findings,
    ...auditAndSanitizeWorksheet(worksheets[3]).findings,
  ];
  return {
    isCompliant: titlesMatch && findings.length === 0,
    titlesMatch,
    findings,
  };
}
