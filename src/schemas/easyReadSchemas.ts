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
  translatedTerm: z.string().optional(),
  translatedMeaning: z.string().optional(),
});

export const adaptedTableBlockSchema = z.object({
  caption: z.string().optional(),
  headers: z.array(z.string()).default([]),
  rows: z.array(z.array(z.string())).default([]),
});

export const adaptedPassageSchema = z.object({
  id: z.string().optional(),
  heading: z.string().optional(),
  text: z.string(),
  boldKeywords: z.array(z.string()).default([]),
  table: adaptedTableBlockSchema.optional(),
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

export const levelAnswerKeyItemSchema = z.object({
  no: z.string(),
  level1Answer: z.string().default(''),
  level2Answer: z.string().default(''),
  level3Answer: z.string().default(''),
});

export const rubricRowSchema = z.object({
  criterion: z.string(),
  high: z.string().default(''),
  mid: z.string().default(''),
  support: z.string().default(''),
});

export const teacherIepGuideSchema = z.object({
  oneMinutePrepTips: z.array(z.string()).default([]),
  oralScaffoldingPrompts: z.array(z.string()).default([]),
  checkPoints: z.array(z.string()).default([]),
  recommendedFontSizePt: z.number().min(11).max(18).default(14),
  verificationSummary: z.string().default(''),
  answerKeys: z.array(levelAnswerKeyItemSchema).optional().default([]),
  rubricRows: z.array(rubricRowSchema).optional().default([]),
  observationDrafts: z.array(z.string()).optional().default([]),
});

export const singleQuestionRegenSchema = z.object({
  prompt: z.string().min(1),
  wordBank: z.array(z.string()).optional(),
  stepHints: z.array(z.string()).default([]),
  answerLines: z.number().int().min(1).max(10).default(2),
});

export const easyReadProjectFileSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  isDemo: z.boolean().optional(),
  config: z.object({
    grade: z.enum(['초등 1~2학년', '초등 3~4학년', '초등 5~6학년', '중학교 1~3학년', '고등학교']),
    subject: z.enum(['국어', '사회', '과학', '수학', '도덕', '영어', '기타']),
    teacherNote: z.string().default(''),
    supportProfile: z.object({
      oneSentenceOneIdea: z.boolean(),
      includeGlossaryBox: z.boolean(),
      includeWordBank: z.boolean(),
      largeFont14pt: z.boolean(),
      antiStigmaMode: z.boolean(),
      bilingualGlossaryLang: z.enum(['none', 'en', 'vi', 'zh', 'ru', 'mn']).optional().default('none'),
      bilingualOutputMode: z.enum(['inline', 'separate_card']).optional().default('separate_card'),
    }),
  }),
  sourceKind: z.enum(['text', 'pdf', 'image', 'hwpx']),
  sourceFileName: z.string().optional(),
  sourceRawText: z.string(),
  diagnosis: sourceDiagnosisSchema,
  worksheets: z.record(z.string(), z.any()),
  readability: z.any(),
  teacherGuide: teacherIepGuideSchema.passthrough(),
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
      description: '원본 지문을 문단 단위로 정리한 배열 (표는 마크다운 표 유지)',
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

const adaptedTableJsonSchema = {
  type: 'object',
  properties: {
    caption: { type: 'string' },
    headers: { type: 'array', items: { type: 'string' } },
    rows: {
      type: 'array',
      items: { type: 'array', items: { type: 'string' } },
    },
  },
  required: ['headers', 'rows'],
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
          translatedTerm: { type: 'string' },
          translatedMeaning: { type: 'string' },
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
          table: adaptedTableJsonSchema,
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

export const singleLevelFixJsonSchema: Record<string, unknown> = adaptedLevelJsonSchema;

export const singleQuestionRegenJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    prompt: { type: 'string' },
    wordBank: { type: 'array', items: { type: 'string' } },
    stepHints: { type: 'array', items: { type: 'string' } },
    answerLines: { type: 'integer' },
  },
  required: ['prompt', 'stepHints', 'answerLines'],
};

export const teacherIepGuideJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    oneMinutePrepTips: {
      type: 'array',
      items: { type: 'string' },
    },
    oralScaffoldingPrompts: {
      type: 'array',
      items: { type: 'string' },
    },
    checkPoints: {
      type: 'array',
      items: { type: 'string' },
    },
    recommendedFontSizePt: {
      type: 'integer',
    },
    verificationSummary: {
      type: 'string',
    },
    answerKeys: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'string' },
          level1Answer: { type: 'string' },
          level2Answer: { type: 'string' },
          level3Answer: { type: 'string' },
        },
        required: ['no', 'level1Answer', 'level2Answer', 'level3Answer'],
      },
    },
    rubricRows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          criterion: { type: 'string' },
          high: { type: 'string' },
          mid: { type: 'string' },
          support: { type: 'string' },
        },
        required: ['criterion', 'high', 'mid', 'support'],
      },
    },
    observationDrafts: {
      type: 'array',
      items: { type: 'string' },
      description: '성취기준 기반 생활기록부/과정중심평가 관찰 메모 초안 2~3개',
    },
  },
  required: [
    'oneMinutePrepTips',
    'oralScaffoldingPrompts',
    'checkPoints',
    'recommendedFontSizePt',
    'verificationSummary',
    'answerKeys',
    'rubricRows',
    'observationDrafts',
  ],
};
