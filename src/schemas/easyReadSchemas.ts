import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/*                                Zod Schemas                                 */
/* -------------------------------------------------------------------------- */

export const sourceQuestionSchema = z.object({
  no: z.string(),
  prompt: z.string(),
  conditions: z.string().optional().default(''),
  hasTableOrData: z.boolean().optional().default(false),
});

export const difficultTermSchema = z.object({
  term: z.string(),
  reason: z.string(),
  easySuggestion: z.string(),
});

export const sourceDiagnosisSchema = z.object({
  documentTitle: z.string().min(1),
  learningObjective: z.string().default(''),
  preservedTerms: z.array(z.string()).default([]),
  passages: z.array(z.string()).default([]),
  questions: z.array(sourceQuestionSchema).default([]),
  difficultTerms: z.array(difficultTermSchema).default([]),
  longSentences: z.array(z.string()).default([]),
});

export const glossaryEntrySchema = z.object({
  term: z.string(),
  easyMeaning: z.string(),
  example: z.string().default(''),
});

export const adaptedPassageSchema = z.object({
  id: z.string().optional(),
  heading: z.string().optional(),
  text: z.string(),
  boldKeywords: z.array(z.string()).default([]),
});

export const adaptedQuestionSchema = z.object({
  id: z.string().optional(),
  no: z.string(),
  prompt: z.string(),
  wordBank: z.array(z.string()).optional(),
  stepHints: z.array(z.string()).default([]),
  answerLines: z.number().int().min(1).max(10).default(2),
});

export const rawAdaptedLevelSchema = z.object({
  glossaryBox: z.array(glossaryEntrySchema).default([]),
  passages: z.array(adaptedPassageSchema).default([]),
  questions: z.array(adaptedQuestionSchema).default([]),
});

export const threeLevelGenerationSchema = z.object({
  documentTitle: z.string().min(1),
  learningObjective: z.string().default(''),
  level1: rawAdaptedLevelSchema,
  level2: rawAdaptedLevelSchema,
  level3: rawAdaptedLevelSchema,
});

export const teacherIepGuideSchema = z.object({
  oneMinutePrepTips: z.array(z.string()).default([]),
  oralScaffoldingPrompts: z.array(z.string()).default([]),
  checkPoints: z.array(z.string()).default([]),
  recommendedFontSizePt: z.number().min(11).max(18).default(14),
  verificationSummary: z.string().default(''),
});

/* -------------------------------------------------------------------------- */
/*                  JSON Schemas for Gemini Interactions API                  */
/* -------------------------------------------------------------------------- */

export const sourceDiagnosisJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    documentTitle: { type: 'string', description: '원본 활동지 또는 지문의 제목' },
    learningObjective: { type: 'string', description: '핵심 학습 목표 한 문장' },
    preservedTerms: {
      type: 'array',
      items: { type: 'string' },
      description: '성취기준과 직결되어 절대 삭제하면 안 되는 교과 핵심 용어 목록',
    },
    passages: {
      type: 'array',
      items: { type: 'string' },
      description: '원본 지문을 문단 단위로 정리한 배열',
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'string' },
          prompt: { type: 'string' },
          conditions: { type: 'string' },
          hasTableOrData: { type: 'boolean' },
        },
        required: ['no', 'prompt'],
      },
    },
    difficultTerms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          reason: { type: 'string' },
          easySuggestion: { type: 'string' },
        },
        required: ['term', 'reason', 'easySuggestion'],
      },
      description: '느린학습자·기초학력 학생에게 어려운 한자어·추상어 목록',
    },
    longSentences: {
      type: 'array',
      items: { type: 'string' },
      description: '20어절 이상이거나 수식어가 겹친 긴 복문 목록',
    },
  },
  required: [
    'documentTitle',
    'learningObjective',
    'preservedTerms',
    'passages',
    'questions',
    'difficultTerms',
    'longSentences',
  ],
};

const adaptedLevelJsonSchema = {
  type: 'object',
  properties: {
    glossaryBox: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          easyMeaning: { type: 'string' },
          example: { type: 'string' },
        },
        required: ['term', 'easyMeaning', 'example'],
      },
    },
    passages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          text: { type: 'string' },
          boldKeywords: { type: 'array', items: { type: 'string' } },
        },
        required: ['text', 'boldKeywords'],
      },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'string' },
          prompt: { type: 'string' },
          wordBank: { type: 'array', items: { type: 'string' } },
          stepHints: { type: 'array', items: { type: 'string' } },
          answerLines: { type: 'integer' },
        },
        required: ['no', 'prompt', 'stepHints', 'answerLines'],
      },
    },
  },
  required: ['glossaryBox', 'passages', 'questions'],
};

export const threeLevelWorksheetsJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    documentTitle: {
      type: 'string',
      description: '3개 레벨 공통 제목 (기초반·쉬운 버전 등 낙인 표현 절대 금지)',
    },
    learningObjective: { type: 'string' },
    level1: adaptedLevelJsonSchema,
    level2: adaptedLevelJsonSchema,
    level3: adaptedLevelJsonSchema,
  },
  required: ['documentTitle', 'learningObjective', 'level1', 'level2', 'level3'],
};

export const teacherIepGuideJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    oneMinutePrepTips: {
      type: 'array',
      items: { type: 'string' },
      description: '수업 직전 1분 안에 적용할 수 있는 통합학급 운영·배부 팁 3~4개',
    },
    oralScaffoldingPrompts: {
      type: 'array',
      items: { type: 'string' },
      description: '학생 곁에서 교사가 바로 건넬 수 있는 구체적 구두 발문 예시 3~5개',
    },
    checkPoints: {
      type: 'array',
      items: { type: 'string' },
      description: '수준별 핵심 성취기준 도달 확인 포인트 3~4개',
    },
    recommendedFontSizePt: {
      type: 'integer',
      description: '읽기 지원 학생 권장 글꼴 크기(pt)',
    },
    verificationSummary: {
      type: 'string',
      description: 'Python Code Execution 검산 결과 요약 (문장 길이·복문 감소·핵심 용어 보존 확인)',
    },
  },
  required: [
    'oneMinutePrepTips',
    'oralScaffoldingPrompts',
    'checkPoints',
    'recommendedFontSizePt',
    'verificationSummary',
  ],
};
