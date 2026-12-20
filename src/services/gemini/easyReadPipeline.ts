import {
  rawAdaptedLevelSchema,
  singleLevelFixJsonSchema,
  singleQuestionRegenJsonSchema,
  singleQuestionRegenSchema,
  sourceDiagnosisJsonSchema,
  sourceDiagnosisSchema,
  teacherIepGuideJsonSchema,
  teacherIepGuideSchema,
  threeLevelGenerationSchema,
  threeLevelWorksheetsJsonSchema,
} from '../../schemas/easyReadSchemas';
import {
  BILINGUAL_LANG_OPTIONS,
  LEVEL_MARKER_MAP,
  type AdaptedQuestion,
  type AdaptedWorksheetLevel,
  type EasyReadProject,
  type PipelineConfig,
  type SourceDiagnosis,
  type SourceInputPayload,
  type WorksheetLevelNumber,
} from '../../types/easyRead';
import { compareReadability } from '../metrics/readabilityMetrics';
import { auditAndSanitizeWorksheet, cleanStigmaText } from '../quality/antiStigmaGuard';
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  runStructuredInteractionWithMeta,
  type GeminiInputBlock,
} from './geminiClient';

export type PipelineStageId = 'stage1' | 'stage2' | 'stage2_fix' | 'stage3' | 'done';

export interface PipelineProgress {
  stage: PipelineStageId;
  percent: number;
  label: string;
  detail?: string;
}

export function stripStigmaLabels(text: string): string {
  return cleanStigmaText(text).text;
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
  } else if (payload.kind === 'image') {
    if (payload.images && payload.images.length > 0) {
      payload.images.forEach((img, idx) => {
        blocks.push({ type: 'text', text: `[첨부 학습지 페이지 ${idx + 1}/${payload.images!.length}]` });
        blocks.push({
          type: 'image',
          data: img.base64Data,
          mime_type: img.mimeType || 'image/jpeg',
        });
      });
    } else if (payload.base64Data) {
      blocks.push({
        type: 'image',
        data: payload.base64Data,
        mime_type: payload.mimeType || 'image/jpeg',
      });
    }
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
    glossaryBox: Array<{
      term: string;
      easyMeaning: string;
      example: string;
      translatedTerm?: string;
      translatedMeaning?: string;
    }>;
    passages: Array<{
      id?: string;
      heading?: string;
      text: string;
      boldKeywords: string[];
      table?: { caption?: string; headers: string[]; rows: string[][] };
    }>;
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

  const built: AdaptedWorksheetLevel = {
    level,
    discreteMarker: LEVEL_MARKER_MAP[level],
    documentTitle: commonTitle,
    learningObjective,
    fontSizePt,
    lineSpacingPct,
    glossaryBox: level === 1 ? [] : raw.glossaryBox.map((g) => ({ ...g })),
    passages: raw.passages.map((p, idx) => ({
      id: p.id || `l${level}-p${idx + 1}`,
      heading: p.heading,
      text: p.text.trim(),
      boldKeywords: p.boldKeywords,
      table: p.table && p.table.headers.length > 0 ? p.table : undefined,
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

  return auditAndSanitizeWorksheet(built, commonTitle).cleanWorksheet;
}

export interface RunEasyReadPipelineParams {
  apiKey: string;
  model?: string;
  source: SourceInputPayload;
  config: PipelineConfig;
  /** Optional cached Stage 1 diagnosis to resume Stage 2/3 without re-calling Stage 1 after 429 */
  cachedDiagnosis?: SourceDiagnosis;
  onDiagnosisComplete?: (diagnosis: SourceDiagnosis) => void;
  signal?: AbortSignal;
  onProgress?: (progress: PipelineProgress) => void;
}

/**
 * Full 3-stage `gemini-3.5-flash-lite` pipeline with:
 * - Stage 1 checkpoint resume support
 * - Multi-page image input
 * - Table preservation & KSL bilingual glossary support
 * - Automatic retry guard if any curriculum preservedTerm is dropped
 * - Stage 3 Python code_execution verification + Answer Keys + Rubric + Observation Drafts
 */
export async function runEasyReadPipeline(
  params: RunEasyReadPipelineParams,
): Promise<EasyReadProject> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    source,
    config,
    cachedDiagnosis,
    onDiagnosisComplete,
    signal,
    onProgress,
  } = params;

  const client = createGeminiClient(apiKey);

  // Stage 1: Diagnosis (skipped if resumed from checkpoint)
  let diagnosis: SourceDiagnosis;
  if (cachedDiagnosis) {
    diagnosis = cachedDiagnosis;
    onProgress?.({
      stage: 'stage1',
      percent: 32,
      label: 'Stage 1 · 이전 진단 체크포인트에서 이어하기',
      detail: `핵심 용어 ${diagnosis.preservedTerms.length}개 진단 결과 재사용`,
    });
  } else {
    onProgress?.({
      stage: 'stage1',
      percent: 16,
      label: 'Stage 1 · 원문 구조 및 난이도 병목 진단 중',
      detail: '성취기준 핵심 용어, 어려운 한자어, 20어절 이상 긴 복문을 추출합니다.',
    });

    const stage1Prompt = `교과/학년: ${config.subject} (${config.grade})
교사 요청 메모: ${config.teacherNote.trim() || '없음'}

첨부된 원본 수업 자료(학습지/지문 — 여러 장이면 순서대로 합쳐서)를 분석해 JSON으로 추출해줘.
1. documentTitle: 원본 활동지/지문 제목 (학생에게 보여줄 중립적이고 자연스러운 제목)
2. learningObjective: 이 학습지의 핵심 학습 목표 1문장
3. preservedTerms: 성취기준과 직결되어 절대 삭제하면 안 되는 교과 핵심 용어 목록 (3~8개)
4. passages: 원본 지문 문단 배열 (표가 있다면 마크다운 표 | 열1 | 열2 | 형식으로 보존, 수식은 $...$ LaTeX)
5. questions: 문항 배열 (번호, 발문, 조건, 표/자료 포함 여부)
6. difficultTerms: 느린학습자·기초학력 학생에게 어려운 한자어·추상어·전문어 목록 (reason, easySuggestion 포함)
7. longSentences: 20어절 이상이거나 수식어가 겹친 긴 복문 목록`;

    const stage1Result = await runStructuredInteractionWithMeta({
      client,
      model,
      input: buildSourceInputBlocks(source, stage1Prompt),
      systemInstruction:
        '당신은 한국 초·중·고 통합학급 및 기초학력·느린학습자 문해력 전문가입니다. 원본 학습지의 성취기준 핵심 용어, 표 구조, 읽기 난이도 병목을 정확하게 진단하세요.',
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

    diagnosis = stage1Result.data;
    onDiagnosisComplete?.(diagnosis);
  }

  // Stage 2: Simultaneous 3-level generation
  const bilingualLang = config.supportProfile.bilingualGlossaryLang;
  const bilingualMeta = BILINGUAL_LANG_OPTIONS.find((l) => l.code === bilingualLang);
  const bilingualInstruction =
    bilingualLang !== 'none'
      ? `\n[다문화(KSL) 어휘 도우미 병기 규칙]\n- Level 2 및 Level 3의 glossaryBox 각 항목마다 translatedTerm(${bilingualMeta?.label} 번역 용어)와 translatedMeaning(${bilingualMeta?.label} 짧은 뜻풀이)을 반드시 채울 것.`
      : '';

  onProgress?.({
    stage: 'stage2',
    percent: 48,
    label: 'Stage 2 · 낙인 방지 3단계 활동지 동시 변환 중',
    detail: 'Level 1(기본) · Level 2(쉬운 읽기) · Level 3(기초 힌트형)을 생성합니다.',
  });

  const stage2Prompt = `원본 진단 데이터:
${JSON.stringify(diagnosis, null, 2)}

교과/학년: ${config.subject} (${config.grade})
교사 지원 옵션: ${JSON.stringify(config.supportProfile)}
교사 메모: ${config.teacherNote.trim() || '없음'}

아래 규칙을 엄격히 지켜 동일한 학습 목표를 공유하는 3단계 활동지를 JSON으로 생성해줘.

[공통 규칙 — 낙인 방지 & 성취기준 보존 & 표 유지]
- documentTitle은 원본과 똑같이 유지하고, 제목·목표·어휘상자·본문·문항·보기·힌트 어디에도 "기초반", "쉬운 버전", "느린학습자용", "저수준", "보충반" 같은 표현을 절대 넣지 말 것.
- preservedTerms(${diagnosis.preservedTerms.join(', ')})는 3개 레벨 모두에서 절대 삭제하지 말고 반드시 포함할 것.
- 원본에 비교표/자료표가 있다면 문단 객체의 table({ caption, headers, rows }) 필드로 구조화해 유지할 것. Level 3에서는 표의 핵심 칸 중 1~2개를 (      ) 빈칸으로 비계화 가능.
- 핵심어는 boldKeywords 배열과 본문 내 **강조** 표기로 선명하게 표시할 것.
- 수학·과학 수식이 있다면 $...$ LaTeX 문법을 그대로 유지할 것.
${bilingualInstruction}

[Level 1 — 기본 구조화]
- 원문 어휘 유지, 문단 분리 및 핵심어 **강조**, glossaryBox는 빈 배열([]).

[Level 2 — 쉬운 읽기 (Easy Read)]
- 어려운 한자어·추상어를 일상 쉬운 한국어로 풀고, preservedTerms 옆에 쉬운 괄호 풀이 추가.
- ${config.supportProfile.oneSentenceOneIdea ? '1문장 1정보 원칙: 모든 문장을 12~15어절 이하의 짧은 단문으로 나눌 것.' : '문장 구조를 단순하게 다듬을 것.'}
- ${config.supportProfile.includeGlossaryBox ? 'glossaryBox에 핵심 용어 3~6개를 term, easyMeaning, example로 정리.' : 'glossaryBox는 빈 배열([]).'}
- 각 문항 stepHints에 '생각 열기 힌트' 1줄 추가.

[Level 3 — 기초 힌트형 (비계 지원)]
- 10~13어절 이하의 매우 명료한 단문.
- glossaryBox 포함(일상 예문).
- ${config.supportProfile.includeWordBank ? '서술형/핵심 개념 문항에 wordBank(보기 카드 3~5개) + 빈칸 채우기 비계 제공.' : '필요한 문항에만 간단한 보기 제공.'}
- 모든 문항 stepHints에 '1단계 → 2단계' 쪼개기 질문 비계 제공, answerLines는 2~4.`;

  const stage2Result = await runStructuredInteractionWithMeta({
    client,
    model,
    input: stage2Prompt,
    systemInstruction:
      '당신은 유니버설 학습 설계(UDL)와 한국어 쉬운 읽기(Easy-Read) 자료 개발 전문가입니다. 낙인 방지 원칙, 성취기준 보존 원칙, 표 구조 보존 원칙을 철저히 지키세요.',
    jsonSchema: threeLevelWorksheetsJsonSchema,
    zodSchema: threeLevelGenerationSchema,
    thinkingLevel: 'medium',
    signal,
    onStatus: (detail) =>
      onProgress?.({
        stage: 'stage2',
        percent: 58,
        label: 'Stage 2 · 낙인 방지 3단계 활동지 동시 변환 중',
        detail,
      }),
  });

  const rawLevels = stage2Result.data;
  const safeTitle =
    stripStigmaLabels(rawLevels.documentTitle) || stripStigmaLabels(diagnosis.documentTitle);
  const safeObjective = stripStigmaLabels(rawLevels.learningObjective || diagnosis.learningObjective);

  const worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel> = {
    1: normalizeWorksheetLevel(1, safeTitle, safeObjective, rawLevels.level1, config.supportProfile.largeFont14pt),
    2: normalizeWorksheetLevel(2, safeTitle, safeObjective, rawLevels.level2, config.supportProfile.largeFont14pt),
    3: normalizeWorksheetLevel(3, safeTitle, safeObjective, rawLevels.level3, config.supportProfile.largeFont14pt),
  };

  // Automatic Retry Guard if any preservedTerm was accidentally dropped
  const sourceRawText =
    source.rawText.trim() ||
    [...diagnosis.passages, ...diagnosis.questions.map((q) => q.prompt)].join('\n');
  let readability = compareReadability(diagnosis, sourceRawText, worksheets);

  for (const lvl of [1, 2, 3] as WorksheetLevelNumber[]) {
    const missing = readability.levels[lvl].missingPreservedTerms;
    if (missing.length === 0) continue;

    onProgress?.({
      stage: 'stage2_fix',
      percent: 68 + lvl * 2,
      label: `핵심 용어 자동 보정 중 (Level ${lvl})`,
      detail: `누락된 성취기준 용어(${missing.join(', ')})를 자연스럽게 복원합니다.`,
    });

    try {
      const fixRes = await runStructuredInteractionWithMeta({
        client,
        model,
        input: `아래 Level ${lvl} 활동지 JSON에서 누락된 필수 성취기준 용어 [${missing.join(', ')}]를 학습 목표를 해치지 않도록 본문 또는 어휘 도우미 상자에 자연스럽게 포함시켜 전체 레벨 JSON을 반환해줘. 나머지 문장 길이와 낙인 방지 규칙은 그대로 유지해.\n\n${JSON.stringify(
          {
            glossaryBox: worksheets[lvl].glossaryBox,
            passages: worksheets[lvl].passages,
            questions: worksheets[lvl].questions,
          },
        )}`,
        jsonSchema: singleLevelFixJsonSchema,
        zodSchema: rawAdaptedLevelSchema,
        thinkingLevel: 'low',
        signal,
      });
      worksheets[lvl] = normalizeWorksheetLevel(
        lvl,
        safeTitle,
        safeObjective,
        fixRes.data,
        config.supportProfile.largeFont14pt,
      );
    } catch {
      // Non-fatal: keep original level and expose honest preservation metric
    }
  }

  readability = compareReadability(diagnosis, sourceRawText, worksheets);

  // Stage 3: Code Execution cross-check + IEP Tips + Answer Keys + Rubric + Observation Drafts
  onProgress?.({
    stage: 'stage3',
    percent: 82,
    label: 'Stage 3 · 가독성 검산 & 교사용 정답·루브릭·IEP 팁 생성 중',
    detail: 'Python Code Execution으로 수치를 검산하고 정답표·루브릭·관찰 메모 초안을 만듭니다.',
  });

  const stage3Prompt = `원문 및 3단계 변환 결과의 가독성 지표를 Python Code Execution으로 검산하고, 교사용 종합 지도 자료를 JSON으로 작성해줘.

[교과/학년]: ${config.subject} (${config.grade})
[보존 필수 핵심 용어]: ${JSON.stringify(diagnosis.preservedTerms)}
[로컬 계측]: ${JSON.stringify({
    sourceAvgWords: readability.source.avgWordsPerSentence,
    l2AvgWords: readability.levels[2].avgWordsPerSentence,
    l3AvgWords: readability.levels[3].avgWordsPerSentence,
    l2ConnectorCount: readability.levels[2].connectorCount,
    l2PreservedRatePct: readability.levels[2].preservedTermRatePct,
  })}

[Level 1 문항]: ${JSON.stringify(worksheets[1].questions)}
[Level 2 문항]: ${JSON.stringify(worksheets[2].questions)}
[Level 3 문항]: ${JSON.stringify(worksheets[3].questions)}
[원문 지문]: ${diagnosis.passages.join(' ')}
[Level 2 지문]: ${worksheets[2].passages.map((p) => p.text).join(' ')}
[Level 3 지문]: ${worksheets[3].passages.map((p) => p.text).join(' ')}

1. Python으로 원문·Level 2·Level 3의 문장 수, 평균 어절 수, 20어절 이상 긴 문장 수, 핵심 용어 포함 여부를 실제 계산해 확인해줘.
2. oneMinutePrepTips: 배부 시 미세 기호(●/◐/○) 활용법 포함 3~4개.
3. oralScaffoldingPrompts: 학생 책상 곁 구두 발문 4개.
4. checkPoints: 수준별 관찰 포인트 3개.
5. recommendedFontSizePt: 권장 글꼴 크기(13 또는 14).
6. verificationSummary: 검산 결과 2~3문장 요약.
7. answerKeys: 각 문항 번호별 level1Answer, level2Answer, level3Answer 모범 답안.
8. rubricRows: 과정중심평가 루브릭 2~3행 (criterion, high, mid, support).
9. observationDrafts: 생활기록부·과정중심평가용 긍정적 관찰 메모 초안 2~3문장.`;

  const stage3Result = await runStructuredInteractionWithMeta({
    client,
    model,
    input: stage3Prompt,
    systemInstruction:
      '당신은 통합학급 특수교사·과정중심평가 전문가이자 교육 데이터 분석가입니다. Python 코드 실행으로 수치를 검산하고, 교사가 바로 복사해 쓸 수 있는 정확한 정답표·루브릭·관찰 메모를 반환하세요.',
    jsonSchema: teacherIepGuideJsonSchema,
    zodSchema: teacherIepGuideSchema,
    thinkingLevel: 'medium',
    enableCodeExecution: true,
    signal,
    onStatus: (detail) =>
      onProgress?.({
        stage: 'stage3',
        percent: 90,
        label: 'Stage 3 · 가독성 검산 & 교사용 정답·루브릭·IEP 팁 생성 중',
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

/**
 * Regenerates a single question (e.g. "더 쉽게 다시 쓰기" or "보기 카드 추가") without re-running the whole worksheet.
 */
export async function regenerateSingleQuestion(params: {
  apiKey: string;
  model?: string;
  level: WorksheetLevelNumber;
  question: AdaptedQuestion;
  mode: 'easier' | 'add_wordbank';
  preservedTerms: string[];
  passageContext: string;
  grade: string;
  subject: string;
}): Promise<AdaptedQuestion> {
  const client = createGeminiClient(params.apiKey);
  const modePrompt =
    params.mode === 'add_wordbank'
      ? "이 문항을 '보기 카드(wordBank: 정답과 매력적 오답 3~5개)'가 포함된 빈칸 채우기형으로 비계화하고, stepHints에 1단계→2단계 안내를 작성해줘."
      : '이 문항의 발문을 더 짧은 단문(10~13어절 이하)과 쉬운 일상어로 다듬고, 학생이 바로 시작할 수 있는 힌트를 보강해줘.';

  const res = await runStructuredInteractionWithMeta({
    client,
    model: params.model || DEFAULT_GEMINI_MODEL,
    input: `교과/학년: ${params.subject} (${params.grade}), 레벨: Level ${params.level}
보존 핵심 용어: ${params.preservedTerms.join(', ')}
참고 지문: ${params.passageContext.slice(0, 1200)}
현재 문항: ${JSON.stringify(params.question)}

요청: ${modePrompt}
낙인 표현(기초반, 쉬운 버전 등)은 절대 넣지 말 것.`,
    jsonSchema: singleQuestionRegenJsonSchema,
    zodSchema: singleQuestionRegenSchema,
    thinkingLevel: 'low',
  });

  return {
    ...params.question,
    prompt: stripStigmaLabels(res.data.prompt),
    wordBank: res.data.wordBank?.map((w) => stripStigmaLabels(w)).filter(Boolean),
    stepHints: res.data.stepHints.map((h) => stripStigmaLabels(h)).filter(Boolean),
    answerLines: res.data.answerLines,
  };
}
