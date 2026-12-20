import type {
  AdaptedWorksheetLevel,
  LevelReadabilityMetrics,
  ReadabilityComparison,
  SourceDiagnosis,
  WorksheetLevelNumber,
} from '../../types/easyRead';

export const LONG_SENTENCE_THRESHOLD_WORDS = 20;

/**
 * Strips lightweight Markdown emphasis markers and inline LaTeX delimiters
 * so word-count metrics reflect actual student reading load.
 */
function stripFormatting(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/---+/g, ' ')
    .trim();
}

export function splitKoreanSentences(text: string): string[] {
  const cleaned = stripFormatting(text).replace(/\r?\n+/g, '\n');
  if (!cleaned) return [];

  const roughParts = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  // Filter out pure punctuation or standalone numbering like "1."
  return roughParts.filter((s) => /[가-힣a-zA-Z0-9]/.test(s) && !/^\d+\.$/.test(s));
}

export function countWords(sentence: string): number {
  const cleaned = stripFormatting(sentence);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function normalizeForMatch(text: string): string {
  return stripFormatting(text).replace(/\s+/g, '').toLowerCase();
}

/**
 * Counts how many difficult terms still appear in plain passage text
 * WITHOUT being explained in a glossary box or parenthetical gloss.
 * Note: Curriculum preserved terms are excluded from "unexplained difficult term" penalty
 * when they are intentionally preserved and supported by glossaryBox or easy gloss.
 */
function countRemainingDifficultTerms(
  fullText: string,
  difficultTerms: string[],
  preservedTerms: string[],
  glossaryTerms: string[],
): number {
  const normalizedText = normalizeForMatch(fullText);
  const preservedSet = new Set(preservedTerms.map((t) => normalizeForMatch(t)));
  const glossarySet = new Set(glossaryTerms.map((t) => normalizeForMatch(t)));

  let count = 0;
  const seen = new Set<string>();
  for (const term of difficultTerms) {
    const norm = normalizeForMatch(term);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    if (!normalizedText.includes(norm)) continue;
    // If a difficult term is a required curriculum term AND explained in glossaryBox, it's scaffolded.
    if (preservedSet.has(norm) && glossarySet.has(norm)) continue;
    // Also check if an inline parenthetical explanation immediately follows: 용어(쉬운 풀이)
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const glossPattern = new RegExp(`${escapedTerm}\\s*\\([^)]{2,}\\)`);
    if (glossPattern.test(fullText)) continue;
    count += 1;
  }
  return count;
}

export function calculateTextMetrics(params: {
  label: string;
  level?: WorksheetLevelNumber;
  passageText: string;
  questionText?: string;
  difficultTerms: string[];
  preservedTerms: string[];
  glossaryTerms?: string[];
  baselineDifficultCount?: number;
}): LevelReadabilityMetrics {
  const {
    label,
    level,
    passageText,
    questionText = '',
    difficultTerms,
    preservedTerms,
    glossaryTerms = [],
    baselineDifficultCount,
  } = params;

  const combinedText = [passageText, questionText].filter(Boolean).join('\n');
  const sentences = splitKoreanSentences(combinedText);
  const sentenceWordCounts = sentences.map(countWords);
  const totalWords = sentenceWordCounts.reduce((acc, n) => acc + n, 0);
  const sentenceCount = sentences.length;
  const avgWordsPerSentence =
    sentenceCount > 0 ? Math.round((totalWords / sentenceCount) * 10) / 10 : 0;

  const longSentenceCount = sentenceWordCounts.filter(
    (w) => w >= LONG_SENTENCE_THRESHOLD_WORDS,
  ).length;
  const longSentenceRatioPct =
    sentenceCount > 0 ? Math.round((longSentenceCount / sentenceCount) * 100) : 0;

  const difficultTermCount =
    level === undefined
      ? difficultTerms.filter((t) => normalizeForMatch(combinedText).includes(normalizeForMatch(t)))
          .length
      : countRemainingDifficultTerms(combinedText, difficultTerms, preservedTerms, glossaryTerms);

  const baseDiff =
    baselineDifficultCount !== undefined ? baselineDifficultCount : difficultTermCount;
  const difficultTermReductionPct =
    baseDiff > 0
      ? Math.max(0, Math.min(100, Math.round(((baseDiff - difficultTermCount) / baseDiff) * 100)))
      : 0;

  // Preserved curriculum terms can appear in passage, question prompt, or glossaryBox.
  const searchCorpus = normalizeForMatch(
    [combinedText, glossaryTerms.join(' ')].filter(Boolean).join(' '),
  );
  const uniquePreserved = Array.from(
    new Set(preservedTerms.map((t) => t.trim()).filter(Boolean)),
  );
  const missingPreservedTerms = uniquePreserved.filter(
    (term) => !searchCorpus.includes(normalizeForMatch(term)),
  );
  const preservedTermsTotal = uniquePreserved.length;
  const preservedTermsFound = preservedTermsTotal - missingPreservedTerms.length;
  const preservedTermRatePct =
    preservedTermsTotal > 0 ? Math.round((preservedTermsFound / preservedTermsTotal) * 100) : 100;

  return {
    label,
    level,
    sentenceCount,
    totalWords,
    avgWordsPerSentence,
    longSentenceCount,
    longSentenceRatioPct,
    difficultTermCount,
    difficultTermReductionPct,
    preservedTermsFound,
    preservedTermsTotal,
    preservedTermRatePct,
    missingPreservedTerms,
  };
}

export function compareReadability(
  diagnosis: SourceDiagnosis,
  sourceRawText: string,
  worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel>,
): ReadabilityComparison {
  const sourcePassageText =
    diagnosis.passages.length > 0 ? diagnosis.passages.join('\n') : sourceRawText;
  const sourceQuestionText = diagnosis.questions.map((q) => q.prompt).join('\n');
  const difficultTerms = diagnosis.difficultTerms.map((d) => d.term);
  const preservedTerms = diagnosis.preservedTerms;

  const source = calculateTextMetrics({
    label: '원문',
    passageText: sourcePassageText,
    questionText: sourceQuestionText,
    difficultTerms,
    preservedTerms,
  });

  const buildLevelMetric = (lvl: WorksheetLevelNumber, label: string): LevelReadabilityMetrics => {
    const ws = worksheets[lvl];
    const passageText = ws.passages.map((p) => p.text).join('\n');
    const questionText = ws.questions.map((q) => q.prompt).join('\n');
    const glossaryTerms = ws.glossaryBox.map((g) => g.term);
    return calculateTextMetrics({
      label,
      level: lvl,
      passageText,
      questionText,
      difficultTerms,
      preservedTerms,
      glossaryTerms,
      baselineDifficultCount: source.difficultTermCount,
    });
  };

  const levels: Record<WorksheetLevelNumber, LevelReadabilityMetrics> = {
    1: buildLevelMetric(1, 'Level 1'),
    2: buildLevelMetric(2, 'Level 2'),
    3: buildLevelMetric(3, 'Level 3'),
  };

  const level2Avg = levels[2].avgWordsPerSentence;
  const bestReductionPct =
    source.avgWordsPerSentence > 0
      ? Math.round(((source.avgWordsPerSentence - level2Avg) / source.avgWordsPerSentence) * 100)
      : 0;

  const summaryHeadline =
    source.avgWordsPerSentence > 0
      ? `평균 문장 길이 ${source.avgWordsPerSentence}어절 → ${level2Avg}어절 (${
          bestReductionPct >= 0 ? `-${bestReductionPct}%` : `+${Math.abs(bestReductionPct)}%`
        })`
      : '가독성 분석 완료';

  return {
    source,
    levels,
    bestReductionPct,
    summaryHeadline,
  };
}
