export type WorksheetLevelNumber = 1 | 2 | 3;

export type DiscreteMarker = '●' | '◐' | '○';

export type SourceInputKind = 'text' | 'pdf' | 'image' | 'hwpx';

export type BilingualGlossaryLang = 'none' | 'en' | 'vi' | 'zh' | 'ru' | 'mn';

export type BilingualOutputMode = 'inline' | 'separate_card';

export type SchoolGradeOption =
  | '초등 1~2학년'
  | '초등 3~4학년'
  | '초등 5~6학년'
  | '중학교 1~3학년'
  | '고등학교';

export type SubjectOption =
  | '국어'
  | '사회'
  | '과학'
  | '수학'
  | '도덕'
  | '영어'
  | '기타';

export interface SupportProfile {
  oneSentenceOneIdea: boolean;
  includeGlossaryBox: boolean;
  includeWordBank: boolean;
  largeFont14pt: boolean;
  antiStigmaMode: boolean;
  bilingualGlossaryLang: BilingualGlossaryLang;
  bilingualOutputMode: BilingualOutputMode;
  showVisualScaffolding?: boolean;
}

export interface PipelineConfig {
  grade: SchoolGradeOption;
  subject: SubjectOption;
  teacherNote: string;
  supportProfile: SupportProfile;
}

export interface SourceImageItem {
  id: string;
  fileName: string;
  base64Data: string;
  mimeType: string;
  previewUrl: string;
  width: number;
  height: number;
}

export interface SourceInputPayload {
  kind: SourceInputKind;
  fileName?: string;
  rawText: string;
  /** base64 encoded PDF data (without data: prefix) */
  base64Data?: string;
  mimeType?: string;
  /** Single image preview fallback */
  previewUrl?: string;
  /** Multi-page worksheet photo queue (up to 5 recommended) */
  images?: SourceImageItem[];
  fileSizeBytes?: number;
  extractionMeta?: {
    paragraphCount: number;
    tableCount: number;
    sectionCount: number;
  };
}

export interface SourceQuestion {
  no: string;
  prompt: string;
  conditions?: string;
  hasTableOrData?: boolean;
}

export interface DifficultTermItem {
  term: string;
  reason: string;
  easySuggestion: string;
}

export interface SourceDiagnosis {
  documentTitle: string;
  learningObjective: string;
  preservedTerms: string[];
  passages: string[];
  questions: SourceQuestion[];
  difficultTerms: DifficultTermItem[];
  longSentences: string[];
}

export interface GlossaryEntry {
  term: string;
  easyMeaning: string;
  example: string;
  translatedTerm?: string;
  translatedMeaning?: string;
}

export interface AdaptedTableBlock {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface AdaptedPassage {
  id: string;
  heading?: string;
  text: string;
  boldKeywords: string[];
  table?: AdaptedTableBlock;
}

export interface AdaptedQuestion {
  id: string;
  no: string;
  prompt: string;
  /** Level 3 (or 2 optional) word bank chips */
  wordBank?: string[];
  /** Scaffolding step hints (e.g. Level 2 1-line hint, Level 3 2-step breakdown) */
  stepHints: string[];
  /** Blank lines reserved for student handwriting in A4 / HWPX */
  answerLines: number;
}

export interface AdaptedWorksheetLevel {
  level: WorksheetLevelNumber;
  discreteMarker: DiscreteMarker;
  /** MUST be identical across all 3 levels for Anti-Stigma compliance */
  documentTitle: string;
  learningObjective: string;
  fontSizePt: 11 | 13 | 14;
  lineSpacingPct: 160 | 185 | 200;
  glossaryBox: GlossaryEntry[];
  passages: AdaptedPassage[];
  questions: AdaptedQuestion[];
}

export interface LevelReadabilityMetrics {
  label: string;
  level?: WorksheetLevelNumber;
  sentenceCount: number;
  totalWords: number;
  avgWordsPerSentence: number;
  longSentenceCount: number;
  longSentenceRatioPct: number;
  connectorCount: number;
  connectorDensityPer100Words: number;
  difficultTermCount: number;
  difficultTermReductionPct: number;
  preservedTermsFound: number;
  preservedTermsTotal: number;
  preservedTermRatePct: number;
  missingPreservedTerms: string[];
}

export interface ReadabilityComparison {
  source: LevelReadabilityMetrics;
  levels: Record<WorksheetLevelNumber, LevelReadabilityMetrics>;
  bestReductionPct: number;
  summaryHeadline: string;
}

export interface LevelAnswerKeyItem {
  no: string;
  level1Answer: string;
  level2Answer: string;
  level3Answer: string;
}

export interface RubricRow {
  criterion: string;
  high: string;
  mid: string;
  support: string;
}

export interface TeacherIepGuide {
  oneMinutePrepTips: string[];
  oralScaffoldingPrompts: string[];
  checkPoints: string[];
  recommendedFontSizePt: number;
  verificationSummary: string;
  codeExecutionReport?: string;
  answerKeys?: LevelAnswerKeyItem[];
  rubricRows?: RubricRow[];
  observationDrafts?: string[];
}

export interface EasyReadProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  config: PipelineConfig;
  sourceKind: SourceInputKind;
  sourceFileName?: string;
  sourceRawText: string;
  diagnosis: SourceDiagnosis;
  worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel>;
  readability: ReadabilityComparison;
  teacherGuide: TeacherIepGuide;
}

export const BILINGUAL_LANG_OPTIONS: Array<{
  code: BilingualGlossaryLang;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'none', label: '사용 안 함', nativeLabel: '한국어 전용' },
  { code: 'en', label: '영어', nativeLabel: 'English' },
  { code: 'vi', label: '베트남어', nativeLabel: 'Tiếng Việt' },
  { code: 'zh', label: '중국어(간체)', nativeLabel: '中文' },
  { code: 'ru', label: '러시아어', nativeLabel: 'Русский' },
  { code: 'mn', label: '몽골어', nativeLabel: 'Монгол' },
];

export const DEFAULT_SUPPORT_PROFILE: SupportProfile = {
  oneSentenceOneIdea: true,
  includeGlossaryBox: true,
  includeWordBank: true,
  largeFont14pt: true,
  antiStigmaMode: true,
  bilingualGlossaryLang: 'none',
  bilingualOutputMode: 'separate_card',
  showVisualScaffolding: true,
};

export const LEVEL_MARKER_MAP: Record<WorksheetLevelNumber, DiscreteMarker> = {
  1: '●',
  2: '◐',
  3: '○',
};

/** Teacher-facing internal labels ONLY — never emitted into student .hwpx or printouts */
export const LEVEL_TEACHER_LABELS: Record<
  WorksheetLevelNumber,
  { short: string; title: string; badge: string; spec: string }
> = {
  1: {
    short: 'Level 1',
    title: '기본 구조화',
    badge: '●',
    spec: '11pt · 줄간격 160%',
  },
  2: {
    short: 'Level 2',
    title: '쉬운 읽기',
    badge: '◐',
    spec: '13pt · 줄간격 185% · 어휘 상자',
  },
  3: {
    short: 'Level 3',
    title: '기초 힌트형',
    badge: '○',
    spec: '14pt · 줄간격 200% · 보기 카드',
  },
};

export const FORBIDDEN_STIGMA_WORDS = [
  '기초반',
  '쉬운 버전',
  '쉬운버전',
  '저수준',
  '하위반',
  '느린학습자용',
  '특수반',
  '부진아',
  '보충반',
  '열등',
  'Easy 버전',
];
