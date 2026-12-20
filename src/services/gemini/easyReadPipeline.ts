import {
  sourceDiagnosisJsonSchema,
  sourceDiagnosisSchema,
  teacherIepGuideJsonSchema,
  teacherIepGuideSchema,
  threeLevelGenerationSchema,
  threeLevelWorksheetsJsonSchema,
} from '../../schemas/easyReadSchemas';
import {
  FORBIDDEN_STIGMA_WORDS,
  LEVEL_MARKER_MAP,
  type AdaptedWorksheetLevel,
  type EasyReadProject,
  type PipelineConfig,
  type SourceInputPayload,
  type WorksheetLevelNumber,
} from '../../types/easyRead';
import { compareReadability } from '../metrics/readabilityMetrics';
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  runStructuredInteractionWithMeta,
  type GeminiInputBlock,
} from './geminiClient';

export type PipelineStageId = 'stage1' | 'stage2' | 'stage3' | 'done';

export interface PipelineProgress {
  stage: PipelineStageId;
  percent: number;
  label: string;
  detail?: string;
}

/** Ensures no stigma words sneak into student-facing titles or headings. */
export function stripStigmaLabels(text: string): string {
  let cleaned = text;
  for (const word of FORBIDDEN_STIGMA_WORDS) {
    cleaned = cleaned.split(word).join('');
  }
  return cleaned
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildSourceInputBlocks(
  payload: SourceInputPayload,
  promptText: string,
): GeminiInputBlock[] {
  const blocks: GeminiInputBlock[] = [{ type: 'text', text: promptText }];

  if (payload.kind === 'pdf' && payload.base64Data) {
    blocks.push({
      type: 'document',
      data: payload.base64Data,
      mime_type: 'application/pdf',
    });
  } else if (payload.kind === 'image' && payload.base64Data) {
    blocks.push({
      type: 'image',
      data: payload.base64Data,
      mime_type: payload.mimeType || 'image/jpeg',
    });
  } else {
    blocks.push({
      type: 'text',
      text: `[원본 수업 자료 텍스트]\n${payload.rawText}`,
    });
  }

  return blocks;
}

function normalizeWorksheetLevel(
  level: WorksheetLevelNumber,
  commonTitle: string,
  learningObjective: string,
  raw: {
    glossaryBox: Array<{ term: string; easyMeaning: string; example: string }>;
    passages: Array<{ id?: string; heading?: string; text: string; boldKeywords: string[] }>;
    questions: Array<{
      id?: string;
      no: string;
      prompt: string;
      wordBank?: string[];
      stepHints: string[];
      answerLines: number;
    }>;
  },
  largeFont14pt: boolean,
): AdaptedWorksheetLevel {
  const fontSizePt: 11 | 13 | 14 =
    level === 1 ? 11 : level === 2 ? 13 : largeFont14pt ? 14 : 13;
  const lineSpacingPct: 160 | 185 | 200 = level === 1 ? 160 : level === 2 ? 185 : 200;

  return {
    level,
    discreteMarker: LEVEL_MARKER_MAP[level],
    documentTitle: commonTitle,
    learningObjective,
    fontSizePt,
    lineSpacingPct,
    glossaryBox: level === 1 ? [] : raw.glossaryBox.map((g) => ({ ...g })),
    passages: raw.passages.map((p, idx) => ({
      id: p.id || `l${level}-p${idx + 1}`,
      heading: p.heading ? stripStigmaLabels(p.heading) : undefined,
      text: p.text.trim(),
      boldKeywords: p.boldKeywords,
    })),
    questions: raw.questions.map((q, idx) => ({
      id: q.id || `l${level}-q${idx + 1}`,
      no: q.no || String(idx + 1),
      prompt: q.prompt.trim(),
      wordBank: q.wordBank && q.wordBank.length > 0 ? q.wordBank : undefined,
      stepHints: q.stepHints.map((h) => h.trim()).filter(Boolean),
      answerLines: q.answerLines || (level === 3 ? 3 : 2),
    })),
  };
}

export interface RunEasyReadPipelineParams {
  apiKey: string;
  model?: string;
  source: SourceInputPayload;
  config: PipelineConfig;
  signal?: AbortSignal;
  onProgress?: (progress: PipelineProgress) => void;
}

/**
 * Full 3-stage `gemini-3.5-flash-lite` pipeline:
 * - Stage 1 (thinking: minimal): Document/Image/Text parsing & readability bottleneck diagnosis
 * - Stage 2 (thinking: medium): Simultaneous anti-stigma Level 1 / Level 2 / Level 3 generation
 * - Stage 3 (thinking: medium + code_execution): Quantitative verification & teacher IEP guide
 */
export async function runEasyReadPipeline(
  params: RunEasyReadPipelineParams,
): Promise<EasyReadProject> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    source,
    config,
    signal,
    onProgress,
  } = params;

  const client = createGeminiClient(apiKey);

  // Stage 1: Diagnosis
  onProgress?.({
    stage: 'stage1',
    percent: 18,
    label: 'Stage 1 · 원문 구조 및 난이도 병목 진단 중',
    detail: '성취기준 핵심 용어, 어려운 한자어, 20어절 이상 긴 복문을 추출합니다.',
  });

  const stage1Prompt = `교과/학년: ${config.subject} (${config.grade})
교사 요청 메모: ${config.teacherNote.trim() || '없음'}

첨부된 원본 수업 자료(학습지/지문)를 분석해 JSON으로 추출해줘.
1. documentTitle: 원본 활동지/지문 제목 (학생에게 보여줄 중립적이고 자연스러운 제목)
2. learningObjective: 이 학습지의 핵심 학습 목표 1문장
3. preservedTerms: 성취기준과 직결되어 절대 삭제하면 안 되는 교과 핵심 용어 목록 (3~8개)
4. passages: 원본 지문 문단 배열 (수학 수식은 가능하면 $...$ LaTeX로 표기)
5. questions: 문항 배열 (번호, 발문, 조건, 표/자료 포함 여부)
6. difficultTerms: 느린학습자·기초학력 학생에게 어려운 한자어·추상어·전문어 목록 (각각 reason, easySuggestion 포함)
7. longSentences: 20어절 이상이거나 수식어가 겹쳐 읽기 부담이 큰 긴 복문 목록`;

  const stage1Result = await runStructuredInteractionWithMeta({
    client,
    model,
    input: buildSourceInputBlocks(source, stage1Prompt),
    systemInstruction:
      '당신은 한국 초·중·고 통합학급 및 기초학력·느린학습자 문해력 전문가입니다. 원본 학습지의 성취기준 핵심 용어와 읽기 난이도 병목을 정확하게 진단하세요.',
    jsonSchema: sourceDiagnosisJsonSchema,
    zodSchema: sourceDiagnosisSchema,
    thinkingLevel: 'minimal',
    signal,
    onStatus: (detail) =>
      onProgress?.({
        stage: 'stage1',
        percent: 24,
        label: 'Stage 1 · 원문 구조 및 난이도 병목 진단 중',
        detail,
      }),
  });

  const diagnosis = stage1Result.data;

  // Stage 2: Simultaneous 3-level generation
  onProgress?.({
    stage: 'stage2',
    percent: 52,
    label: 'Stage 2 · 낙인 방지 3단계 활동지 동시 변환 중',
    detail: 'Level 1(기본) · Level 2(쉬운 읽기) · Level 3(기초 힌트형)을 생성합니다.',
  });

  const stage2Prompt = `원본 진단 데이터:
${JSON.stringify(diagnosis, null, 2)}

교과/학년: ${config.subject} (${config.grade})
교사 지원 옵션: ${JSON.stringify(config.supportProfile)}
교사 메모: ${config.teacherNote.trim() || '없음'}

아래 규칙을 엄격히 지켜 동일한 학습 목표를 공유하는 3단계 활동지를 JSON으로 생성해줘.

[공통 규칙 — 낙인 방지 & 성취기준 보존]
- documentTitle은 원본과 똑같이 유지하고, 3개 레벨 모두에 "기초반", "쉬운 버전", "느린학습자용", "저수준", "보충반" 같은 표현을 절대 넣지 말 것.
- preservedTerms(${diagnosis.preservedTerms.join(', ')})는 3개 레벨 모두에서 절대 삭제하지 말고 반드시 포함할 것.
- 핵심어는 boldKeywords 배열과 본문 내 **강조** 표기로 선명하게 표시할 것.
- 수학·과학 수식이 있다면 $...$ LaTeX 문법을 그대로 유지할 것.

[Level 1 — 기본 구조화]
- 원문 어휘를 유지하고 긴 문단만 읽기 쉽게 분리, 핵심어 **강조**.
- glossaryBox는 빈 배열([]).
- 문항 번호와 발문을 깔끔하게 정리하고 stepHints는 꼭 필요한 경우에만 0~1개.

[Level 2 — 쉬운 읽기 (Easy Read)]
- 어려운 한자어·추상어를 일상 쉬운 한국어로 풀어서 작성. preservedTerms는 유지하되 옆에 쉬운 괄호 풀이를 붙일 것(예: 광합성(식물이 빛으로 양분을 만드는 일)).
- ${config.supportProfile.oneSentenceOneIdea ? '반드시 1문장 1정보 원칙을 적용해 모든 문장을 12~15어절 이하의 짧은 단문으로 나눌 것.' : '문장 구조를 단순하게 다듬을 것.'}
- ${config.supportProfile.includeGlossaryBox ? '핵심 어휘 도우미 상자(glossaryBox)에 preservedTerms 및 어려운 용어 3~6개를 term, easyMeaning(쉬운 말 풀이), example(짧은 예문)으로 정리할 것.' : 'glossaryBox는 빈 배열([]).'}
- 각 문항에는 '생각 열기 힌트' 1줄을 stepHints에 추가할 것.

[Level 3 — 기초 힌트형 (비계 지원)]
- Level 2의 쉬운 단문을 바탕으로 더 명료하고 짧은 문장(10~13어절 이하)으로 정리.
- glossaryBox를 포함하고 예문을 학생 일상 경험과 가깝게 작성.
- ${config.supportProfile.includeWordBank ? "서술형/핵심 개념 문항에 반드시 '보기 카드'(wordBank: 정답과 매력적 오답을 섞은 3~5개 단어)를 제공해 빈칸 채우기 또는 골라 쓰기로 비계화할 것." : '필요한 문항에만 간단한 보기를 제공할 것.'}
- 모든 문항의 stepHints에 '1단계: 먼저 찾기 → 2단계: 한 문장으로 쓰기' 같은 2단계 쪼개기 질문 비계를 제공하고, answerLines를 2~4로 넉넉히 설정할 것.`;

  const stage2Result = await runStructuredInteractionWithMeta({
    client,
    model,
    input: stage2Prompt,
    systemInstruction:
      '당신은 유니버설 학습 설계(UDL)와 한국어 쉬운 읽기(Easy-Read) 자료 개발 전문가입니다. 학생의 자존감을 보호하는 낙인 방지 원칙과 교과 성취기준 보존 원칙을 철저히 지켜 3단계 활동지를 작성하세요.',
    jsonSchema: threeLevelWorksheetsJsonSchema,
    zodSchema: threeLevelGenerationSchema,
    thinkingLevel: 'medium',
    signal,
    onStatus: (detail) =>
      onProgress?.({
        stage: 'stage2',
        percent: 62,
        label: 'Stage 2 · 낙인 방지 3단계 활동지 동시 변환 중',
        detail,
      }),
  });

  const rawLevels = stage2Result.data;
  const safeTitle =
    stripStigmaLabels(rawLevels.documentTitle) || stripStigmaLabels(diagnosis.documentTitle);
  const safeObjective = rawLevels.learningObjective || diagnosis.learningObjective;

  const worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel> = {
    1: normalizeWorksheetLevel(
      1,
      safeTitle,
      safeObjective,
      rawLevels.level1,
      config.supportProfile.largeFont14pt,
    ),
    2: normalizeWorksheetLevel(
      2,
      safeTitle,
      safeObjective,
      rawLevels.level2,
      config.supportProfile.largeFont14pt,
    ),
    3: normalizeWorksheetLevel(
      3,
      safeTitle,
      safeObjective,
      rawLevels.level3,
      config.supportProfile.largeFont14pt,
    ),
  };

  // Local deterministic readability metrics
  const sourceRawText =
    source.rawText.trim() ||
    [...diagnosis.passages, ...diagnosis.questions.map((q) => q.prompt)].join('\n');
  const readability = compareReadability(diagnosis, sourceRawText, worksheets);

  // Stage 3: Quantitative cross-check via Code Execution + Teacher IEP Guide
  onProgress?.({
    stage: 'stage3',
    percent: 84,
    label: 'Stage 3 · 가독성 정량 검산 & 교사 IEP 지도 팁 생성 중',
    detail: 'Python Code Execution으로 문장 길이·보존율을 검산하고 구두 발문 카드를 만듭니다.',
  });

  const stage3Prompt = `원문 및 3단계 변환 결과의 가독성 지표를 Python Code Execution으로 직접 계산·교차 검산하고, 통합학급 교사가 수업 중 1분 만에 활용할 수 있는 개별화 지도(IEP) 팁을 JSON으로 작성해줘.

[교과/학년]: ${config.subject} (${config.grade})
[보존 필수 핵심 용어]: ${JSON.stringify(diagnosis.preservedTerms)}
[로컬 예비 계측 결과]: ${JSON.stringify({
    sourceAvgWords: readability.source.avgWordsPerSentence,
    l1AvgWords: readability.levels[1].avgWordsPerSentence,
    l2AvgWords: readability.levels[2].avgWordsPerSentence,
    l3AvgWords: readability.levels[3].avgWordsPerSentence,
    l2PreservedRatePct: readability.levels[2].preservedTermRatePct,
    l3PreservedRatePct: readability.levels[3].preservedTermRatePct,
  })}

[원문 지문]: ${diagnosis.passages.join(' ')}
[Level 2 지문]: ${worksheets[2].passages.map((p) => p.text).join(' ')}
[Level 3 지문]: ${worksheets[3].passages.map((p) => p.text).join(' ')}

1. Python으로 원문·Level 2·Level 3의 문장 수, 평균 어절 수, 20어절 이상 긴 문장 수, 핵심 용어 포함 여부를 실제 계산해 확인해줘.
2. oneMinutePrepTips: 배부 시 낙인 방지 미세 기호(●/◐/○) 활용법 포함 3~4개.
3. oralScaffoldingPrompts: 교사가 학생 책상 곁에서 바로 물어볼 수 있는 따뜻한 구두 발문 4개.
4. checkPoints: 성취기준 도달 여부를 확인하는 수준별 관찰 포인트 3~4개.
5. recommendedFontSizePt: 읽기 약자 지원 권장 글꼴 크기 (보통 13 또는 14).
6. verificationSummary: 검산 결과를 2~3문장으로 명료하게 요약.`;

  const stage3Result = await runStructuredInteractionWithMeta({
    client,
    model,
    input: stage3Prompt,
    systemInstruction:
      '당신은 통합학급 특수교사·기초학력 코칭 전문가이자 교육 데이터 분석가입니다. 반드시 Python 코드 실행으로 문장 길이와 핵심 용어 포함 여부를 검산하고, 현장 교사가 바로 쓸 수 있는 따뜻한 지도 팁을 반환하세요.',
    jsonSchema: teacherIepGuideJsonSchema,
    zodSchema: teacherIepGuideSchema,
    thinkingLevel: 'medium',
    enableCodeExecution: true,
    signal,
    onStatus: (detail) =>
      onProgress?.({
        stage: 'stage3',
        percent: 90,
        label: 'Stage 3 · 가독성 정량 검산 & 교사 IEP 지도 팁 생성 중',
        detail,
      }),
  });

  const nowIso = new Date().toISOString();
  const project: EasyReadProject = {
    id: `er-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    config,
    sourceKind: source.kind,
    sourceFileName: source.fileName,
    sourceRawText,
    diagnosis,
    worksheets,
    readability,
    teacherGuide: {
      ...stage3Result.data,
      codeExecutionReport: stage3Result.codeExecutionNotes,
    },
  };

  onProgress?.({
    stage: 'done',
    percent: 100,
    label: '3단계 맞춤형 활동지 변환 완료!',
    detail: readability.summaryHeadline,
  });

  return project;
}
