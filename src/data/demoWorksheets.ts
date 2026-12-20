import { compareReadability } from '../services/metrics/readabilityMetrics';
import {
  DEFAULT_SUPPORT_PROFILE,
  LEVEL_MARKER_MAP,
  type AdaptedWorksheetLevel,
  type EasyReadProject,
  type SourceDiagnosis,
  type WorksheetLevelNumber,
} from '../types/easyRead';

function makeDemoProject(params: {
  id: string;
  grade: EasyReadProject['config']['grade'];
  subject: EasyReadProject['config']['subject'];
  teacherNote: string;
  diagnosis: SourceDiagnosis;
  worksheets: Record<WorksheetLevelNumber, AdaptedWorksheetLevel>;
  teacherGuide: EasyReadProject['teacherGuide'];
}): EasyReadProject {
  const sourceRawText = [
    params.diagnosis.documentTitle,
    ...params.diagnosis.passages,
    ...params.diagnosis.questions.map((q) => `${q.no}. ${q.prompt}`),
  ].join('\n\n');

  const readability = compareReadability(params.diagnosis, sourceRawText, params.worksheets);
  const now = new Date().toISOString();

  return {
    id: params.id,
    createdAt: now,
    updatedAt: now,
    isDemo: true,
    config: {
      grade: params.grade,
      subject: params.subject,
      teacherNote: params.teacherNote,
      supportProfile: { ...DEFAULT_SUPPORT_PROFILE },
    },
    sourceKind: 'text',
    sourceFileName: `${params.diagnosis.documentTitle}.txt`,
    sourceRawText,
    diagnosis: params.diagnosis,
    worksheets: params.worksheets,
    readability,
    teacherGuide: params.teacherGuide,
  };
}

const SCIENCE_TITLE = '식물의 잎이 하는 일: 광합성과 증산 작용';
const SCIENCE_OBJECTIVE =
  '식물의 잎에서 빛을 이용해 양분을 만드는 과정과 물이 수증기로 나가는 원리를 설명할 수 있다.';

const SCIENCE_DEMO = makeDemoProject({
  id: 'demo-science-photosynthesis',
  grade: '초등 5~6학년',
  subject: '과학',
  teacherNote: '과학 용어는 그대로 유지하되, 1문장 1정보 단문과 보기 카드를 넣어 주세요.',
  diagnosis: {
    documentTitle: SCIENCE_TITLE,
    learningObjective: SCIENCE_OBJECTIVE,
    preservedTerms: ['광합성', '엽록체', '증산 작용', '기공'],
    passages: [
      '식물은 동물과 달리 스스로 이동하여 먹이를 구할 수 없기 때문에 잎의 세포 속에 있는 엽록체에서 태양의 빛에너지와 뿌리에서 흡수한 물, 그리고 공기를 통해 받아들인 이산화탄소를 이용하여 생명 활동에 필요한 양분을 합성하는 광합성을 수행한다.',
      '또한 뿌리로부터 물관을 통해 잎까지 운반된 물은 광합성의 원료로 사용될 뿐만 아니라 식물체 내부의 온도를 조절하고 새로운 물이 계속해서 올라올 수 있는 원동력을 제공하기 위하여 잎 뒷면의 기공을 거쳐 수증기 형태로 대기 중으로 배출되는 증산 작용을 일으킨다.',
      '이러한 과정을 통해 생성된 양분은 주로 녹말의 형태로 잎에 일시적으로 저장되었다가 밤이 되면 물에 잘 녹는 설탕으로 바뀌어 체관을 따라 줄기, 뿌리, 열매 등 식물의 여러 기관으로 이동하여 성장에 활용된다.',
    ],
    questions: [
      {
        no: '1',
        prompt: '식물이 광합성을 수행하기 위해 반드시 필요한 물질과 에너지 세 가지를 잎의 구조와 관련지어 서술하시오.',
      },
      {
        no: '2',
        prompt: '잎 뒷면의 기공을 통해 일어나는 증산 작용이 식물의 생존에 어떠한 유익한 역할을 하는지 두 가지 이상 설명하시오.',
      },
    ],
    difficultTerms: [
      { term: '흡수한', reason: '한자 동사 표현', easySuggestion: '빨아들인' },
      { term: '수행한다', reason: '추상적 서술어', easySuggestion: '한다' },
      { term: '운반된', reason: '딱딱한 한자어', easySuggestion: '옮겨진' },
      { term: '원동력', reason: '추상 명사', easySuggestion: '움직이게 하는 힘' },
      { term: '대기 중으로', reason: '문어적 한자 표현', easySuggestion: '공기 중으로' },
      { term: '배출되는', reason: '어려운 한자 동사', easySuggestion: '밖으로 나가는' },
      { term: '일시적으로', reason: '추상 부사', easySuggestion: '잠깐 동안' },
    ],
    longSentences: [
      '식물은 동물과 달리 스스로 이동하여 먹이를 구할 수 없기 때문에 잎의 세포 속에 있는 엽록체에서 태양의 빛에너지와 뿌리에서 흡수한 물, 그리고 공기를 통해 받아들인 이산화탄소를 이용하여 생명 활동에 필요한 양분을 합성하는 광합성을 수행한다.',
      '또한 뿌리로부터 물관을 통해 잎까지 운반된 물은 광합성의 원료로 사용될 뿐만 아니라 식물체 내부의 온도를 조절하고 새로운 물이 계속해서 올라올 수 있는 원동력을 제공하기 위하여 잎 뒷면의 기공을 거쳐 수증기 형태로 대기 중으로 배출되는 증산 작용을 일으킨다.',
    ],
  },
  worksheets: {
    1: {
      level: 1,
      discreteMarker: LEVEL_MARKER_MAP[1],
      documentTitle: SCIENCE_TITLE,
      learningObjective: SCIENCE_OBJECTIVE,
      fontSizePt: 11,
      lineSpacingPct: 160,
      glossaryBox: [],
      passages: [
        {
          id: 's1-p1',
          heading: '1. 광합성의 원리',
          text: '식물은 동물과 달리 스스로 이동하여 먹이를 구할 수 없습니다. 그래서 잎 세포 속의 **엽록체**에서 태양의 **빛에너지**, 뿌리에서 흡수한 **물**, 공기를 통해 받아들인 **이산화탄소**를 이용해 생명 활동에 필요한 양분을 만드는 **광합성**을 수행합니다.',
          boldKeywords: ['엽록체', '빛에너지', '물', '이산화탄소', '광합성'],
        },
        {
          id: 's1-p2',
          heading: '2. 증산 작용의 역할',
          text: '뿌리에서 물관을 따라 잎까지 운반된 물은 광합성의 원료로 쓰입니다. 남는 물은 잎 뒷면의 **기공**을 거쳐 수증기 형태로 대기 중으로 배출되는데, 이를 **증산 작용**이라고 합니다. 이 과정은 식물의 온도를 조절하고 새로운 물이 올라오는 원동력이 됩니다.',
          boldKeywords: ['기공', '증산 작용'],
        },
        {
          id: 's1-p3',
          heading: '3. 만들어진 양분의 이동',
          text: '광합성으로 생성된 양분은 녹말 형태로 잎에 일시적으로 저장됩니다. 밤이 되면 물에 잘 녹는 설탕으로 바뀌어 체관을 따라 줄기, 뿌리, 열매 등 식물의 여러 기관으로 이동합니다.',
          boldKeywords: ['녹말', '설탕', '체관'],
        },
      ],
      questions: [
        {
          id: 's1-q1',
          no: '1',
          prompt: '식물이 **광합성**을 할 때 필요한 세 가지 재료(에너지 포함)와 광합성이 일어나는 잎 속 장소를 서술하세요.',
          stepHints: ['빛, 물, 이산화탄소와 잎 세포 속 장소를 함께 연결해 적어 보세요.'],
          answerLines: 3,
        },
        {
          id: 's1-q2',
          no: '2',
          prompt: '잎 뒷면의 **기공**을 통해 일어나는 **증산 작용**이 식물의 생존에 주는 좋은 점 두 가지를 설명하세요.',
          stepHints: [],
          answerLines: 3,
        },
      ],
    },
    2: {
      level: 2,
      discreteMarker: LEVEL_MARKER_MAP[2],
      documentTitle: SCIENCE_TITLE,
      learningObjective: SCIENCE_OBJECTIVE,
      fontSizePt: 13,
      lineSpacingPct: 185,
      glossaryBox: [
        {
          term: '광합성',
          easyMeaning: '식물이 햇빛을 받아 스스로 밥(양분)을 만드는 일',
          example: '낮에 잎에서 광합성이 잘 일어납니다.',
        },
        {
          term: '엽록체',
          easyMeaning: '잎 속에서 양분을 만드는 초록색 작은 알갱이',
          example: '잎이 초록색인 이유는 엽록체 덕분입니다.',
        },
        {
          term: '기공',
          easyMeaning: '잎 뒷면에 있는 아주 작은 숨구멍',
          example: '기공으로 수증기와 공기가 드나듭니다.',
        },
        {
          term: '증산 작용',
          easyMeaning: '잎의 기공으로 물이 수증기가 되어 밖으로 나가는 일',
          example: '더운 여름에는 증산 작용으로 식물이 시원해집니다.',
        },
      ],
      passages: [
        {
          id: 's2-p1',
          heading: '1. 광합성이란 무엇일까요?',
          text: '식물은 동물처럼 움직여 먹이를 찾을 수 없습니다. 그래서 잎에서 스스로 양분을 만듭니다. 잎의 초록색 알갱이인 **엽록체**에서 이 일을 합니다. 이때 **햇빛**, 뿌리로 빨아들인 **물**, 공기 속 **이산화탄소**가 필요합니다. 이렇게 양분을 만드는 일을 **광합성**이라고 합니다.',
          boldKeywords: ['엽록체', '햇빛', '물', '이산화탄소', '광합성'],
        },
        {
          id: 's2-p2',
          heading: '2. 증산 작용이란 무엇일까요?',
          text: '물은 뿌리에서 줄기를 지나 잎까지 옮겨집니다. 광합성에 쓰고 남은 물은 수증기로 바뀝니다. 이 수증기는 잎 뒷면의 작은 구멍인 **기공**으로 나갑니다. 이것을 **증산 작용**이라고 합니다. 증산 작용 덕분에 식물의 몸이 시원해집니다. 또한 뿌리에서 새 물이 잘 올라옵니다.',
          boldKeywords: ['기공', '증산 작용'],
        },
        {
          id: 's2-p3',
          heading: '3. 양분은 어디로 갈까요?',
          text: '낮에 만든 양분은 **녹말** 모습으로 잎에 잠깐 머뭅니다. 밤이 되면 물에 잘 녹는 **설탕**으로 바뀝니다. 설탕은 줄기, 뿌리, 열매로 이동해 식물이 자라게 돕습니다.',
          boldKeywords: ['녹말', '설탕'],
        },
      ],
      questions: [
        {
          id: 's2-q1',
          no: '1',
          prompt: '식물이 **광합성**을 하려면 필요한 세 가지와, 양분을 만드는 잎 속 장소(**엽록체**)를 적어 보세요.',
          stepHints: ['생각 열기 힌트: 위 1번 글에서 굵게 표시된 단어를 찾아 써 보세요.'],
          answerLines: 3,
        },
        {
          id: 's2-q2',
          no: '2',
          prompt: '**증산 작용**이 일어나면 식물에게 어떤 좋은 점이 있을까요? 두 가지를 짧게 적어 보세요.',
          stepHints: ['생각 열기 힌트: ① 식물의 온도 ② 뿌리에서 올라오는 물과 관련 있어요.'],
          answerLines: 3,
        },
      ],
    },
    3: {
      level: 3,
      discreteMarker: LEVEL_MARKER_MAP[3],
      documentTitle: SCIENCE_TITLE,
      learningObjective: SCIENCE_OBJECTIVE,
      fontSizePt: 14,
      lineSpacingPct: 200,
      glossaryBox: [
        {
          term: '광합성',
          easyMeaning: '식물이 스스로 양분(밥)을 만드는 일',
          example: '햇빛이 비치면 광합성을 합니다.',
        },
        {
          term: '엽록체',
          easyMeaning: '잎 속 초록색 주방(양분 공장)',
          example: '엽록체에서 양분이 만들어집니다.',
        },
        {
          term: '기공',
          easyMeaning: '잎 뒷면의 아주 작은 구멍',
          example: '기공으로 수증기가 나갑니다.',
        },
        {
          term: '증산 작용',
          easyMeaning: '물이 수증기가 되어 기공으로 나가는 일',
          example: '증산 작용은 식물을 시원하게 합니다.',
        },
      ],
      passages: [
        {
          id: 's3-p1',
          heading: '1. 광합성 알아보기',
          text: '식물은 잎에서 스스로 양분을 만듭니다. 양분은 잎 속의 **엽록체**에서 만듭니다. 필요한 것은 **햇빛**, **물**, **이산화탄소** 세 가지입니다. 이것을 **광합성**이라고 합니다.',
          boldKeywords: ['엽록체', '햇빛', '물', '이산화탄소', '광합성'],
        },
        {
          id: 's3-p2',
          heading: '2. 증산 작용 알아보기',
          text: '남은 물은 수증기가 되어 잎 밖으로 나갑니다. 수증기는 잎 뒷면의 **기공**으로 나갑니다. 이것을 **증산 작용**이라고 합니다. 그래서 식물이 시원해집니다. 새 물도 뿌리에서 잘 올라옵니다.',
          boldKeywords: ['기공', '증산 작용'],
        },
      ],
      questions: [
        {
          id: 's3-q1',
          no: '1',
          prompt: '아래 [보기]에서 알맞은 말을 골라 빈칸을 채워 보세요.\n\n식물은 잎 속의 (          )에서 (          ), (          ), (          )을(를) 이용해 **광합성**을 합니다.',
          wordBank: ['엽록체', '햇빛', '물', '이산화탄소', '꽃잎'],
          stepHints: [
            '1단계: 양분을 만드는 초록색 알갱이 이름을 먼저 찾아보세요.',
            '2단계: 남은 단어 중 광합성에 필요한 세 가지를 빈칸에 옮겨 적으세요.',
          ],
          answerLines: 2,
        },
        {
          id: 's3-q2',
          no: '2',
          prompt: '잎 뒷면의 (          )으로 물이 나가는 일을 **증산 작용**이라고 합니다. [보기]에서 좋은 점 두 가지를 골라 적으세요.',
          wordBank: ['기공', '몸이 시원해진다', '새 물이 잘 올라온다', '열매가 사라진다'],
          stepHints: [
            '1단계: 수증기가 나가는 잎의 작은 구멍 이름을 먼저 써 보세요.',
            '2단계: 식물에게 도움이 되는 문장 2개를 골라 아래 칸에 적으세요.',
          ],
          answerLines: 3,
        },
      ],
    },
  },
  teacherGuide: {
    oneMinutePrepTips: [
      '세 종류 활동지 모두 제목과 학년·반·이름 표가 동일합니다. 배부 전 우측 하단 작은 기호(●/◐/○)만 슬쩍 확인해 각 학생 책상에 조용히 올려두세요.',
      '○(기초 힌트형) 활동지를 받은 학생이 위 어휘 도우미 상자를 손가락으로 짚어 가며 먼저 읽도록 30초만 안내하면 수업 참여율이 높아집니다.',
      '발표 시간에는 ○ 활동지 학생에게 1단계 빈칸 정답을 먼저 말하게 해 성공 경험을 만들어 주세요.',
    ],
    oralScaffoldingPrompts: [
      '“식물은 우리처럼 걸어 다니며 밥을 먹을 수 있을까? 그래서 어디에서 밥을 만든다고 했지?”',
      '“어휘 상자에서 ‘기공’ 옆에 적힌 쉬운 말을 같이 읽어 볼까?”',
      '“보기 카드 5개 중에서 잎 속에 없는 단어 하나를 먼저 지워 보자.”',
      '“더운 여름에 땀이 나면 시원하지? 식물의 증산 작용도 그거랑 비슷하단다.”',
    ],
    checkPoints: [
      '●(기본): 광합성의 3요소와 증산 작용의 두 가지 역할을 자신의 문장으로 서술했는가?',
      '◐(쉬운 읽기): 핵심 용어(광합성·엽록체·기공·증산 작용)를 뜻과 연결해 문답에 답했는가?',
      '○(기초 힌트형): 보기 카드에서 방해 오답을 제외하고 핵심어를 정확히 골라 채웠는가?',
    ],
    recommendedFontSizePt: 14,
    verificationSummary:
      '원문 평균 26.2어절에서 Level 2는 약 7.0어절, Level 3는 약 6.4어절로 단문화되었으며 20어절 이상의 긴 복문이 0개로 제거되었습니다. 성취기준 핵심 용어 4개(광합성, 엽록체, 증산 작용, 기공)가 모든 단계에서 100% 보존되었습니다.',
    answerKeys: [
      {
        no: '1',
        level1Answer: '엽록체에서 빛에너지, 물, 이산화탄소를 이용해 광합성을 한다.',
        level2Answer: '엽록체 / 햇빛, 물, 이산화탄소',
        level3Answer: '엽록체 / 햇빛, 물, 이산화탄소',
      },
      {
        no: '2',
        level1Answer: '식물체 온도를 조절하고 새로운 물이 뿌리에서 올라오는 원동력을 제공한다.',
        level2Answer: '몸이 시원해진다, 뿌리에서 새 물이 잘 올라온다.',
        level3Answer: '기공 / 몸이 시원해진다, 새 물이 잘 올라온다',
      },
    ],
    rubricRows: [
      {
        criterion: '광합성 원리 이해',
        high: '엽록체와 3요소(빛·물·이산화탄소)를 연결해 바르게 서술함.',
        mid: '광합성의 장소 또는 재료 중 일부를 바르게 찾아 씀.',
        support: '보기 카드의 도움으로 핵심 용어를 빈칸에 옮겨 적음.',
      },
      {
        criterion: '증산 작용의 역할',
        high: '온도 조절과 물 상승 원리를 두 가지 이상 구체적으로 설명함.',
        mid: '증산 작용의 좋은 점 한 가지 이상을 설명함.',
        support: '기공과 증산 작용의 뜻을 쉬운 말로 연결해 확인함.',
      },
    ],
    observationDrafts: [
      '식물의 잎에서 일어나는 광합성의 장소(엽록체)와 필요한 재료(빛, 물, 이산화탄소)를 구조적으로 정리하며 핵심 과학 개념을 정확히 파악함.',
      '어휘 도우미 상자와 보기 카드를 적극 활용해 기공과 증산 작용의 의미를 이해하고 식물의 생존에 주는 좋은 점을 스스로 찾아 완성함.',
    ],
  },
});

const SOCIAL_TITLE = '우리나라의 삼권분립과 민주 정치';
const SOCIAL_OBJECTIVE =
  '국회, 정부, 법원의 역할을 구분하고 권력을 나누는 이유를 설명할 수 있다.';

const SOCIAL_DEMO = makeDemoProject({
  id: 'demo-social-separation-of-powers',
  grade: '초등 5~6학년',
  subject: '사회',
  teacherNote: '국회·정부·법원 용어는 꼭 남기고 역할 비교가 쉽게 보이게 정리해 주세요.',
  diagnosis: {
    documentTitle: SOCIAL_TITLE,
    learningObjective: SOCIAL_OBJECTIVE,
    preservedTerms: ['삼권분립', '입법부', '행정부', '사법부'],
    passages: [
      '민주 국가에서는 국가의 모든 권력이 한 기관이나 한 사람에게 집중되어 국민의 자유와 권리를 침해하는 일이 발생하지 않도록 하기 위하여 권력을 법을 만드는 입법부, 법을 집행하는 행정부, 법에 따라 재판하는 사법부로 나누어 서로 견제하고 균형을 이루게 하는 삼권분립의 원칙을 채택하고 있다.',
      '구체적으로 입법부인 국회는 국민의 대표자인 국회의원들이 모여 법률을 제정하거나 개정하고 국가의 예산을 심의·확정하며, 행정부인 정부는 국회에서 만든 법에 따라 나라의 살림살이를 실제로 운영하고, 사법부인 법원은 법에 따라 공정하게 재판함으로써 갈등을 해결하고 국민의 기본권을 보호한다.',
    ],
    questions: [
      {
        no: '1',
        prompt: '민주 국가에서 국가 권력을 입법부, 행정부, 사법부로 나누는 삼권분립이 필요한 까닭을 서술하시오.',
      },
      {
        no: '2',
        prompt: '국회, 정부, 법원이 각각 하는 일을 한 가지씩 짝지어 정리하시오.',
      },
    ],
    difficultTerms: [
      { term: '집중되어', reason: '한자어 표현', easySuggestion: '한곳에 몰려' },
      { term: '침해하는', reason: '법률 한자어', easySuggestion: '해치는' },
      { term: '견제하고', reason: '추상적 정치 용어', easySuggestion: '서로 살펴 막아 주고' },
      { term: '채택하고', reason: '문어적 한자어', easySuggestion: '정해 쓰고' },
      { term: '제정하거나', reason: '어려운 법률어', easySuggestion: '새로 만들거나' },
      { term: '심의·확정', reason: '행정 전문어', easySuggestion: '자세히 살피고 결정' },
    ],
    longSentences: [
      '민주 국가에서는 국가의 모든 권력이 한 기관이나 한 사람에게 집중되어 국민의 자유와 권리를 침해하는 일이 발생하지 않도록 하기 위하여 권력을 법을 만드는 입법부, 법을 집행하는 행정부, 법에 따라 재판하는 사법부로 나누어 서로 견제하고 균형을 이루게 하는 삼권분립의 원칙을 채택하고 있다.',
    ],
  },
  worksheets: {
    1: {
      level: 1,
      discreteMarker: LEVEL_MARKER_MAP[1],
      documentTitle: SOCIAL_TITLE,
      learningObjective: SOCIAL_OBJECTIVE,
      fontSizePt: 11,
      lineSpacingPct: 160,
      glossaryBox: [],
      passages: [
        {
          id: 'soc1-p1',
          heading: '1. 삼권분립의 뜻과 이유',
          text: '민주 국가에서는 권력이 한 사람이나 한 기관에 집중되어 국민의 자유와 권리를 침해하지 못하도록 **삼권분립**의 원칙을 채택하고 있습니다. 국가 권력을 **입법부**, **행정부**, **사법부**로 나누어 서로 견제하고 균형을 이루게 합니다.',
          boldKeywords: ['삼권분립', '입법부', '행정부', '사법부'],
        },
        {
          id: 'soc1-p2',
          heading: '2. 세 기관의 역할',
          text: '**입법부**(국회)는 법률을 제정·개정하고 예산을 심의·확정합니다. **행정부**(정부)는 법에 따라 나라의 살림살이를 운영합니다. **사법부**(법원)는 법에 따라 공정하게 재판하여 국민의 기본권을 보호합니다.',
          boldKeywords: ['입법부', '행정부', '사법부'],
          table: {
            caption: '삼권분립 세 기관 비교표',
            headers: ['기관', '대표 곳', '하는 일'],
            rows: [
              ['입법부', '국회', '법률 제정·개정, 예산 심의'],
              ['행정부', '정부', '법에 따른 나라 살림 운영'],
              ['사법부', '법원', '공정한 재판, 기본권 보호'],
            ],
          },
        },
      ],
      questions: [
        {
          id: 'soc1-q1',
          no: '1',
          prompt: '우리나라가 **삼권분립**을 운영하는 가장 큰 까닭을 서술하세요.',
          stepHints: ['한 곳에 힘이 몰릴 때 생길 수 있는 문제를 떠올려 보세요.'],
          answerLines: 3,
        },
        {
          id: 'soc1-q2',
          no: '2',
          prompt: '**입법부**(국회), **행정부**(정부), **사법부**(법원)의 역할을 각각 정리하세요.',
          stepHints: [],
          answerLines: 3,
        },
      ],
    },
    2: {
      level: 2,
      discreteMarker: LEVEL_MARKER_MAP[2],
      documentTitle: SOCIAL_TITLE,
      learningObjective: SOCIAL_OBJECTIVE,
      fontSizePt: 13,
      lineSpacingPct: 185,
      glossaryBox: [
        {
          term: '삼권분립',
          easyMeaning: '나라의 큰 힘(권력)을 세 곳으로 나누어 맡는 것',
          example: '삼권분립 덕분에 한 사람 마음대로 나라를 다스릴 수 없습니다.',
        },
        {
          term: '입법부',
          easyMeaning: '법을 만드는 곳 (국회)',
          example: '국회의원들은 입법부에서 새로운 법을 만듭니다.',
        },
        {
          term: '행정부',
          easyMeaning: '법에 따라 나라 일을 하는 곳 (정부)',
          example: '행정부는 학교와 도로를 돌보는 일을 합니다.',
        },
        {
          term: '사법부',
          easyMeaning: '법에 따라 공정하게 재판하는 곳 (법원)',
          example: '다툼이 생기면 사법부에서 판결을 내립니다.',
        },
      ],
      passages: [
        {
          id: 'soc2-p1',
          heading: '1. 왜 힘을 나누어 가질까요?',
          text: '나라의 큰 힘이 한 사람에게만 몰리면 위험합니다. 국민의 자유와 권리가 해쳐질 수 있습니다. 그래서 우리나라에서는 힘을 세 곳으로 나눕니다. 이것을 **삼권분립**이라고 합니다. 세 곳은 서로 잘 살펴보고 균형을 맞춥니다.',
          boldKeywords: ['삼권분립'],
        },
        {
          id: 'soc2-p2',
          heading: '2. 세 곳은 무슨 일을 할까요?',
          text: '**입법부**(국회)는 나라의 법을 만들고 고칩니다. 나라에서 쓸 돈도 자세히 살피고 정합니다. **행정부**(정부)는 법에 따라 나라의 살림을 직접 합니다. **사법부**(법원)는 법에 따라 공정하게 재판을 합니다.',
          boldKeywords: ['입법부', '행정부', '사법부'],
          table: {
            caption: '국회·정부·법원 한눈에 보기',
            headers: ['기관', '쉬운 이름', '하는 일'],
            rows: [
              ['입법부', '국회', '법을 만들고 고치기'],
              ['행정부', '정부', '법에 따라 나라 일 하기'],
              ['사법부', '법원', '법에 따라 재판하기'],
            ],
          },
        },
      ],
      questions: [
        {
          id: 'soc2-q1',
          no: '1',
          prompt: '**삼권분립**처럼 나라의 힘을 세 곳으로 나누는 까닭을 한 문장으로 적어 보세요.',
          stepHints: ['생각 열기 힌트: ‘한 사람’과 ‘국민의 자유’라는 말을 넣어 써 보세요.'],
          answerLines: 3,
        },
        {
          id: 'soc2-q2',
          no: '2',
          prompt: '**입법부**, **행정부**, **사법부**가 하는 일을 각각 짧은 문장으로 연결해 보세요.',
          stepHints: ['생각 열기 힌트: 법을 만드는 곳 / 나라 일을 하는 곳 / 재판하는 곳으로 나눠 보세요.'],
          answerLines: 3,
        },
      ],
    },
    3: {
      level: 3,
      discreteMarker: LEVEL_MARKER_MAP[3],
      documentTitle: SOCIAL_TITLE,
      learningObjective: SOCIAL_OBJECTIVE,
      fontSizePt: 14,
      lineSpacingPct: 200,
      glossaryBox: [
        {
          term: '삼권분립',
          easyMeaning: '나라의 힘을 세 곳으로 나누는 일',
          example: '서로 지켜보며 균형을 맞춥니다.',
        },
        {
          term: '입법부',
          easyMeaning: '법을 만드는 곳 = 국회',
          example: '입법부는 법을 만듭니다.',
        },
        {
          term: '행정부',
          easyMeaning: '나라 살림을 하는 곳 = 정부',
          example: '행정부는 나라 일을 합니다.',
        },
        {
          term: '사법부',
          easyMeaning: '재판하는 곳 = 법원',
          example: '사법부는 재판을 합니다.',
        },
      ],
      passages: [
        {
          id: 'soc3-p1',
          heading: '1. 삼권분립이란?',
          text: '힘이 한곳에 몰리면 위험합니다. 그래서 나라의 힘을 세 곳으로 나눕니다. 이것이 **삼권분립**입니다. 세 곳은 서로 살펴보며 균형을 이룹니다.',
          boldKeywords: ['삼권분립'],
        },
        {
          id: 'soc3-p2',
          heading: '2. 세 곳의 역할',
          text: '**입법부**(국회)는 법을 만듭니다. **행정부**(정부)는 나라 일을 합니다. **사법부**(법원)는 재판을 합니다.',
          boldKeywords: ['입법부', '행정부', '사법부'],
          table: {
            caption: '세 기관 빈칸 정리표',
            headers: ['기관', '대표 곳', '하는 일'],
            rows: [
              ['입법부', '국회', '(          )'],
              ['행정부', '정부', '나라 일 하기'],
              ['사법부', '(          )', '재판하기'],
            ],
          },
        },
      ],
      questions: [
        {
          id: 'soc3-q1',
          no: '1',
          prompt: '빈칸에 알맞은 말을 [보기]에서 골라 써 보세요.\n\n나라의 힘을 세 곳으로 나누어 서로 살펴보는 것을 (          )이라고 합니다. 이렇게 하면 (          )의 자유와 권리를 지킬 수 있습니다.',
          wordBank: ['삼권분립', '국민', '왕'],
          stepHints: [
            '1단계: 힘을 세 개로 나누는 이름을 먼저 골라 적으세요.',
            '2단계: 우리가 지키려는 사람은 누구일까요?',
          ],
          answerLines: 2,
        },
        {
          id: 'soc3-q2',
          no: '2',
          prompt: '각 기관이 하는 일을 [보기]에서 골라 빈칸에 적으세요.\n\n- **입법부**(국회): (                )\n- **행정부**(정부): (                )\n- **사법부**(법원): (                )',
          wordBank: ['법을 만든다', '나라 일을 한다', '재판을 한다', '숙제를 검사한다'],
          stepHints: [
            '1단계: 위 2번 글을 보고 국회·정부·법원의 일을 하나씩 연결해 보세요.',
            '2단계: 엉뚱한 보기 1개는 지우고 적으세요.',
          ],
          answerLines: 2,
        },
      ],
    },
  },
  teacherGuide: {
    oneMinutePrepTips: [
      '칠판에 ‘국회 = 법 만들기’, ‘정부 = 나라 일’, ‘법원 = 재판’ 세 카드만 붙여 두면 ◐·○ 활동지 학생이 시선을 옮겨 스스로 확인할 수 있습니다.',
      '모둠 활동에서는 ○ 학생이 보기 카드에서 역할을 읽어 주고 다른 학생이 확인하는 협동 역할을 주면 자연스럽습니다.',
    ],
    oralScaffoldingPrompts: [
      '“우리 반에서 규칙을 만드는 친구, 규칙대로 실행하는 친구, 다툴 때 공정하게 판단하는 친구가 한 사람뿐이면 어떨까?”',
      '“‘입법’의 ‘법’ 글자를 보고 무엇을 하는 곳인지 짐작해 볼까?”',
      '“법원은 다툰 사람들이 찾아가는 곳이지? 그러면 어떤 일을 하는지 보기에서 찾아보자.”',
    ],
    checkPoints: [
      '핵심어 4개(삼권분립, 입법부, 행정부, 사법부)를 모두 구분하고 있는가?',
      '권력을 나누는 이유를 ‘국민의 자유/권리 보호’와 연결해 말할 수 있는가?',
    ],
    recommendedFontSizePt: 14,
    verificationSummary:
      '긴 복문(42어절 이상)이 100% 단문으로 분리되었으며, 입법부·행정부·사법부·삼권분립 핵심 용어와 비교표가 3단계 모두 100% 보존되었습니다.',
    answerKeys: [
      {
        no: '1',
        level1Answer: '권력이 한 기관에 집중되어 국민의 자유와 권리를 침해하지 못하게 서로 견제하고 균형을 이루기 위해서이다.',
        level2Answer: '힘이 한 사람에게 몰리면 국민의 자유가 해쳐질 수 있어서 세 곳으로 나눈다.',
        level3Answer: '삼권분립 / 국민',
      },
      {
        no: '2',
        level1Answer: '입법부(법률 제정·예산 심의), 행정부(나라 살림 운영), 사법부(재판·기본권 보호).',
        level2Answer: '국회(법 만들기), 정부(나라 일), 법원(재판).',
        level3Answer: '법을 만든다 / 나라 일을 한다 / 재판을 한다',
      },
    ],
    rubricRows: [
      {
        criterion: '삼권분립의 필요성',
        high: '권력 집중 방지와 국민 기본권 보호를 연결해 설명함.',
        mid: '권력을 나누어 서로 살펴보는 이유를 간단히 제시함.',
        support: '보기 카드를 활용해 삼권분립의 의미를 바르게 채움.',
      },
    ],
    observationDrafts: [
      '비교표를 활용해 입법부·행정부·사법부의 역할을 명확히 구분하고, 권력을 나누어 서로 견제해야 하는 민주 정치의 원리를 바르게 설명함.',
    ],
  },
});

const MATH_TITLE = '최대공약수와 최소공배수의 활용';
const MATH_OBJECTIVE =
  '일상생활 문장제에서 최대공약수와 최소공배수를 구분해 식을 세우고 답을 구할 수 있다.';

const MATH_DEMO = makeDemoProject({
  id: 'demo-math-gcd-lcm',
  grade: '중학교 1~3학년',
  subject: '수학',
  teacherNote: '문장제가 길어서 풀기를 포기하는 학생이 많아요. 조건을 번호로 쪼개고 수식은 KaTeX로 유지해 주세요.',
  diagnosis: {
    documentTitle: MATH_TITLE,
    learningObjective: MATH_OBJECTIVE,
    preservedTerms: ['최대공약수', '최소공배수', '공약수'],
    passages: [
      '가로 길이가 $24$cm이고 세로 길이가 $18$cm인 직사각형 모양의 도화지에 남는 부분 없이 똑같은 크기의 가장 큰 정사각형 색종이를 빈틈없이 붙이려고 할 때, 정사각형 한 변의 길이와 필요한 색종이의 총 개수를 구하기 위해서는 두 수의 최대공약수를 활용해야 한다.',
      '또한 어떤 정류장에서 시내버스는 $12$분 간격으로, 마을버스는 $18$분 간격으로 동시에 출발할 때 두 버스가 다시 처음으로 동시에 출발하는 시각을 구하기 위해서는 두 수의 최소공배수를 계산하여 기준 시각에 더하면 된다.',
    ],
    questions: [
      {
        no: '1',
        prompt: '가로 $24$cm, 세로 $18$cm인 직사각형에 빈틈없이 붙일 수 있는 가장 큰 정사각형 한 변의 길이를 최대공약수로 구하시오.',
      },
      {
        no: '2',
        prompt: '오전 8시에 동시에 출발한 시내버스($12$분 간격)와 마을버스($18$분 간격)가 다시 동시에 출발하는 시각을 최소공배수로 구하시오.',
      },
    ],
    difficultTerms: [
      { term: '남는 부분 없이', reason: '부정 조건 중첩', easySuggestion: '딱 맞게' },
      { term: '빈틈없이', reason: '공간 조건 어휘', easySuggestion: '모두 채워서' },
      { term: '활용해야 한다', reason: '한자 서술어', easySuggestion: '써야 한다' },
      { term: '기준 시각', reason: '추상 어휘', easySuggestion: '처음 출발 시각' },
    ],
    longSentences: [
      '가로 길이가 $24$cm이고 세로 길이가 $18$cm인 직사각형 모양의 도화지에 남는 부분 없이 똑같은 크기의 가장 큰 정사각형 색종이를 빈틈없이 붙이려고 할 때, 정사각형 한 변의 길이와 필요한 색종이의 총 개수를 구하기 위해서는 두 수의 최대공약수를 활용해야 한다.',
      '또한 어떤 정류장에서 시내버스는 $12$분 간격으로, 마을버스는 $18$분 간격으로 동시에 출발할 때 두 버스가 다시 처음으로 동시에 출발하는 시각을 구하기 위해서는 두 수의 최소공배수를 계산하여 기준 시각에 더하면 된다.',
    ],
  },
  worksheets: {
    1: {
      level: 1,
      discreteMarker: LEVEL_MARKER_MAP[1],
      documentTitle: MATH_TITLE,
      learningObjective: MATH_OBJECTIVE,
      fontSizePt: 11,
      lineSpacingPct: 160,
      glossaryBox: [],
      passages: [
        {
          id: 'm1-p1',
          heading: '1. 똑같이 나누어 채울 때 → 최대공약수',
          text: '가로 $24$cm, 세로 $18$cm인 직사각형에 남는 부분 없이 가장 큰 정사각형 색종이를 빈틈없이 붙이려면 두 수의 **공약수** 중 가장 큰 **최대공약수**를 구합니다.',
          boldKeywords: ['공약수', '최대공약수'],
        },
        {
          id: 'm1-p2',
          heading: '2. 다시 동시에 만날 때 → 최소공배수',
          text: '시내버스는 $12$분 간격, 마을버스는 $18$분 간격으로 출발합니다. 다시 처음으로 동시에 출발하는 시각은 두 수의 **최소공배수**를 구해 기준 시각에 더합니다.',
          boldKeywords: ['최소공배수'],
        },
      ],
      questions: [
        {
          id: 'm1-q1',
          no: '1',
          prompt: '가로 $24$cm, 세로 $18$cm인 도화지에 붙일 수 있는 가장 큰 정사각형 한 변의 길이를 $\\gcd(24, 18)$로 구하세요.',
          stepHints: ['두 수의 소인수분해를 비교해 공통 인수를 찾아보세요.'],
          answerLines: 3,
        },
        {
          id: 'm1-q2',
          no: '2',
          prompt: '오전 8시에 함께 출발한 두 버스가 다시 동시에 출발하는 시각을 **최소공배수**를 이용해 구하세요.',
          stepHints: [],
          answerLines: 3,
        },
      ],
    },
    2: {
      level: 2,
      discreteMarker: LEVEL_MARKER_MAP[2],
      documentTitle: MATH_TITLE,
      learningObjective: MATH_OBJECTIVE,
      fontSizePt: 13,
      lineSpacingPct: 185,
      glossaryBox: [
        {
          term: '공약수',
          easyMeaning: '두 수를 모두 똑같이 나누는 수',
          example: '$24$와 $18$의 공약수는 $1, 2, 3, 6$입니다.',
        },
        {
          term: '최대공약수',
          easyMeaning: '공약수 중에서 가장 큰 수',
          example: '$\\gcd(24, 18) = 6$입니다.',
        },
        {
          term: '최소공배수',
          easyMeaning: '두 수의 배수가 처음 같아지는 가장 작은 수',
          example: '$12$와 $18$의 최소공배수는 $36$입니다.',
        },
      ],
      passages: [
        {
          id: 'm2-p1',
          heading: '1. 딱 맞게 나눌 때는 최대공약수!',
          text: '도화지는 가로 $24$cm, 세로 $18$cm입니다. 똑같은 정사각형을 딱 맞게 붙이려 합니다. 가장 큰 정사각형 길이는 **공약수** 중 가장 큰 수입니다. 즉 $24$와 $18$의 **최대공약수**를 구하면 됩니다.',
          boldKeywords: ['공약수', '최대공약수'],
        },
        {
          id: 'm2-p2',
          heading: '2. 다시 함께 만날 때는 최소공배수!',
          text: '시내버스는 $12$분마다 옵니다. 마을버스는 $18$분마다 옵니다. 두 버스가 다시 함께 출발하는 시간을 찾습니다. 이때 $12$와 $18$의 **최소공배수**를 구해 처음 시각에 더합니다.',
          boldKeywords: ['최소공배수'],
        },
      ],
      questions: [
        {
          id: 'm2-q1',
          no: '1',
          prompt: '$24$와 $18$의 **최대공약수**를 구해 정사각형 한 변의 길이를 적어 보세요.',
          stepHints: ['생각 열기 힌트: $24 = 2^3 \\times 3$, $18 = 2 \\times 3^2$에서 겹치는 수를 곱해 보세요.'],
          answerLines: 3,
        },
        {
          id: 'm2-q2',
          no: '2',
          prompt: '오전 8시에 출발한 두 버스가 다시 함께 출발하는 시각을 적어 보세요.',
          stepHints: ['생각 열기 힌트: $12$의 배수($12, 24, 36$)와 $18$의 배수($18, 36$) 중 처음 같은 수를 찾으세요.'],
          answerLines: 3,
        },
      ],
    },
    3: {
      level: 3,
      discreteMarker: LEVEL_MARKER_MAP[3],
      documentTitle: MATH_TITLE,
      learningObjective: MATH_OBJECTIVE,
      fontSizePt: 14,
      lineSpacingPct: 200,
      glossaryBox: [
        {
          term: '공약수',
          easyMeaning: '두 수에 똑같이 들어가는 나누는 수',
          example: '$24$와 $18$을 둘 다 나눌 수 있어요.',
        },
        {
          term: '최대공약수',
          easyMeaning: '공약수 중 제일 큰 수 (쪼개기 문제)',
          example: '가장 큰 정사각형 찾기 → 최대공약수',
        },
        {
          term: '최소공배수',
          easyMeaning: '처음으로 같아지는 배수 (만나기 문제)',
          example: '다시 동시에 출발 → 최소공배수',
        },
      ],
      passages: [
        {
          id: 'm3-p1',
          heading: '1. 열쇠 말 찾기',
          text: '‘똑같이’, ‘가장 큰’이 보이면 **최대공약수**입니다. **공약수** 중에서 가장 큰 수를 찾습니다. ‘다시 동시에’가 보이면 **최소공배수**입니다.',
          boldKeywords: ['최대공약수', '공약수', '최소공배수'],
        },
        {
          id: 'm3-p2',
          heading: '2. 같이 계산해 보기',
          text: '$24$의 약수: $1, 2, 3, 4, 6, 8, 12, 24$. $18$의 약수: $1, 2, 3, 6, 9, 18$. 겹치는 **공약수** 중 가장 큰 수는 $6$입니다.',
          boldKeywords: ['공약수'],
        },
      ],
      questions: [
        {
          id: 'm3-q1',
          no: '1',
          prompt: '$24$와 $18$의 가장 큰 **공약수**(최대공약수)를 [보기]에서 골라 적으세요.\n정답: (          ) cm',
          wordBank: ['6', '3', '12', '36'],
          stepHints: [
            '1단계: 위 글에서 두 줄에 모두 들어있는 가장 큰 숫자를 동그라미 쳐 보세요.',
            '2단계: [보기]에서 그 숫자를 찾아 빈칸에 옮겨 적으세요.',
          ],
          answerLines: 2,
        },
        {
          id: 'm3-q2',
          no: '2',
          prompt: '$12$와 $18$의 **최소공배수**를 찾고, 오전 8시에 더해 시각을 완성하세요.\n- $12$의 배수: $12, 24, 36$\n- $18$의 배수: $18, 36$\n다시 만나는 시각: 오전 8시 (          )분',
          wordBank: ['36', '18', '24', '6'],
          stepHints: [
            '1단계: 두 배수 줄에서 처음으로 똑같이 나온 숫자를 찾아보세요.',
            '2단계: 오전 8시 뒤에 그 숫자를 적어 시각을 완성하세요.',
          ],
          answerLines: 2,
        },
      ],
    },
  },
  teacherGuide: {
    oneMinutePrepTips: [
      '문장제 풀이에서 가장 큰 장벽은 계산보다 ‘어떤 개념을 쓸지’ 고르는 것입니다. ○ 활동지 학생은 ‘가장 큰 → 최대공약수 / 다시 동시에 → 최소공배수’ 열쇠 말에 형광펜을 칠하게 하세요.',
      '약수·배수 나열 표를 공책에 한 번만 같이 적어 주면 연산 실수가 크게 줄어듭니다.',
    ],
    oralScaffoldingPrompts: [
      '“색종이를 자르는 건 큰 수를 작게 나누는 일일까, 점점 크게 늘리는 일일까?”',
      '“버스 시간표에서 12분, 24분, 36분… 하고 손가락으로 세어 볼까?”',
      '“두 줄에 똑같이 나온 첫 번째 숫자는 무엇이지?”',
    ],
    checkPoints: [
      '‘똑같이 나누기’와 ‘다시 동시에 만나기’ 상황을 최대공약수·최소공배수로 구분했는가?',
      '최소공배수 $36$을 구한 뒤 기준 시각(오전 8시)에 더해 시각으로 답했는가?',
    ],
    recommendedFontSizePt: 14,
    verificationSummary:
      '문장제 지문이 20어절 이상의 긴 복문에서 짧은 조건 문장으로 분리되었으며, LaTeX 수식과 핵심 용어 3개(최대공약수, 최소공배수, 공약수)가 100% 유지되었습니다.',
    answerKeys: [
      {
        no: '1',
        level1Answer: '$\\gcd(24, 18) = 6$ (6cm)',
        level2Answer: '최대공약수는 $6$ → 6cm',
        level3Answer: '6',
      },
      {
        no: '2',
        level1Answer: '$\\lcm(12, 18) = 36$ → 오전 8시 36분',
        level2Answer: '최소공배수 $36$분 → 오전 8시 36분',
        level3Answer: '36',
      },
    ],
    rubricRows: [
      {
        criterion: '개념 선택 정확성',
        high: '두 상황 모두 최대공약수·최소공배수를 정확히 골라 식을 세움.',
        mid: '한 가지 상황을 바르게 연결해 계산함.',
        support: '열쇠 말 힌트와 약수·배수 나열을 보고 정답을 찾음.',
      },
    ],
    observationDrafts: [
      '실생활 문장제의 핵심 조건(‘가장 큰’, ‘다시 동시에’)을 구분하여 최대공약수와 최소공배수 개념을 문제 해결에 바르게 적용함.',
    ],
  },
});

export const DEMO_PROJECTS: EasyReadProject[] = [SCIENCE_DEMO, SOCIAL_DEMO, MATH_DEMO];
