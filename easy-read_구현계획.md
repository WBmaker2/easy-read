# 📖 EasyRead (`easy-read`) — 통합학급·기초학력·느린학습자용 학습지·지문 3단계 난이도 변환기 구현 계획서

> [!NOTE]
> **프로젝트 개요**: Google AI Studio 무료 API 키(BYOK)와 **`gemini-3.5-flash-lite`** 모델의 **PDF·이미지·`.hwpx` 멀티모달 문서 파싱, 교육적 어휘·문장 수준 변환, `Code Execution` 가독성 정량 검증**을 결합하여, 일반 교과서 지문·수업 학습지·안내문을 핵심 성취기준은 유지하면서 **Level 1(기본 구조화) · Level 2(쉬운 읽기) · Level 3(기초 힌트·보기 비계형)** 3단계 맞춤형 활동지로 동시 변환하고, **교실 낙인 방지(Anti-Stigma) 외관 통일 `.hwpx` 3종 및 교사용 개별화 지도(IEP) 팁**을 제공하는 **Vite + React + TypeScript 기반 통합교육 지원 웹앱**입니다.
>
> * **영어 프로젝트명**: `EasyRead`
> * **권장 프로젝트 폴더명**: `easy-read`

> [!IMPORTANT]
> **통합학급 '낙인 방지(Anti-Stigma)' 및 읽기 약자 타이포그래피 설계 원칙**
> * 교실에서 느린학습자·기초학력 지원 학생·특수교육대상자에게 보충 학습지를 배부할 때 상단에 `"기초반 / 쉬운 버전"`이라고 적혀 있으면 학생이 위축되는 낙인 효과가 발생합니다.
> * 본 앱은 **Level 1 · Level 2 · Level 3 활동지 모두 상단 제목, 학년·반·이름 표, 전체 외관 레이아웃을 동일하게 통일**하고, 교사만 배부 시 알아볼 수 있는 아주 작은 하단·우측 모서리 기호(`●` / `◐` / `○`)만 표시하는 **낙인 방지 디자인**을 기본 적용합니다.
> * 또한 Level 2·3 `.hwpx` 및 A4 인쇄물에는 난독·저문해 학생의 시지각 부담을 줄이기 위해 **고딕 계열(맑은 고딕/Pretendard) 13~14pt, 줄간격 180~200%, 1문장 1정보 단문화, 넓은 필기 빈칸 표**를 자동 적용합니다.

---

## 1. 기획 목표 및 수업 현장 해결 가치

* **대상 사용자**: 통합학급 담임교사, 기초학력 전담교사, 특수교사, 다문화 한국어 학급(KSL) 교사
* **해결하는 현장 Pain Point**:
  1. **수준별 학습지 재구성 시간 부족**: 한 교실 안에 읽기 유창성 격차가 큰 학생들이 함께 수업할 때, 매 차시 일반 학습지(PDF/`.hwpx`)를 쉬운 어휘와 짧은 문장, 힌트·보기 형태로 새로 타이핑하기가 현실적으로 불가능.
  2. **핵심 성취기준 누락 위험**: 무조건 글자 수만 줄이면 교과 핵심 개념이 빠져버리므로, **성취기준 핵심 용어는 보존하되 일상어 괄호 풀이 + 어휘 상자 + 단계별 비계(Scaffolding)**를 체계적으로 붙여야 함.
  3. **가독성 개선의 객관적 확인 부족**: 변환 후 실제로 문장이 얼마나 짧아지고 어려운 한자어가 얼마나 줄었는지 정량 지표로 확인하고, 통합학급 교사가 수업 중 1분 만에 쓸 수 있는 **구두 발문·개별 지도(IEP) 팁**까지 함께 필요함.

---

## 2. 시스템 아키텍처 및 기술 스택 (Vite + React + TypeScript)

```mermaid
flowchart TD
    subgraph Client["🖥️ easy-read (Vite + React + TypeScript BYOK SPA)"]
        Input["📥 원본 수업 자료 입력<br/>PDF · 학습지 사진 · HWPX · 텍스트 붙여넣기 + 학년/교과/지원 옵션"]
        HwpxIn["🧩 로컬 HWPX 텍스트 추출기<br/>(JSZip + section*.xml 문단·표 구조 추출)"]
        ReadStat["📏 로컬 가독성 정량 분석기 (readabilityMetrics.ts)<br/>평균 어절 수 · 긴 문장(≥20어절) 비율 · 어려운 어휘 감소율 계산"]
        Studio["✏️ 3단계 비교 편집 스튜디오<br/>원문 ↔ Level 1(기본) · Level 2(쉬운읽기) · Level 3(기초힌트형) 나란히 편집"]
        Guide["🧑‍🏫 교사용 개별화 지도(IEP) 팁 & 발문 카드<br/>핵심 어휘 사전 · 구두 지원 발문 · 단계별 평가 기준"]
        Export["📦 낙인 방지 출력 엔진<br/>외관 통일 .hwpx 3종 · 일괄 ZIP · A4 인쇄/PDF (KaTeX 수식 지원)"]
        DB[("💾 IndexedDB & localStorage<br/>API 키 · 변환 학습지 라이브러리 · 학급별 맞춤 가독성 프리셋")]
    end

    subgraph Gemini["⚡ Gemini 3.5 Flash-Lite 3단계 난이도 변환 파이프라인"]
        S1["Stage 1: 원본 구조 & 난이도 병목 진단<br/>PDF/이미지/텍스트 입력 · thinking: minimal · JSON Schema<br/>성취기준 · 어려운 한자어/추상어 · 긴 복문 목록 추출"]
        S2["Stage 2: 3단계 맞춤 활동지 동시 변환<br/>response_format: JSON Schema · thinking: medium<br/>Level 1(구조화) · Level 2(쉬운읽기+어휘박스) · Level 3(보기·빈칸 비계)"]
        S3["Stage 3: 가독성 교차 검증 & 교사 지도 팁 생성<br/>tools: code_execution · thinking: medium<br/>문장 길이·복문 감소 검산 · 통합학급 1분 개별 지도 가이드"]
    end

    Input -->|"HWPX"| HwpxIn --> S1
    Input -->|"PDF / 이미지 / 텍스트"| S1
    S1 -->|"진단 JSON"| S2 -->|"3단계 활동지 JSON"| S3
    S2 --> ReadStat
    S3 --> Studio
    ReadStat --> Studio
    S3 --> Guide
    Studio --> Export
    Studio <--> DB
```

### 핵심 기술 스택

| 영역 | 기술 / 라이브러리 | 선정 이유 |
| :--- | :--- | :--- |
| **프레임워크 / 빌드** | **Vite 6 + React 19 + TypeScript** | 3단계 실시간 비교 편집기, 엄격한 블록 스키마 관리, GitHub Pages 정적 배포 |
| **스타일링 / 수식** | **Tailwind CSS v4** + `lucide-react` + **`katex`** | 읽기 약자 친화 고대비 타이포그래피, 수학·과학 수식 선명 렌더링, A4 인쇄 분리 |
| **Gemini API 연동** | **`@google/genai` (최신 Interactions API)** | `gemini-3.5-flash-lite` `document`(PDF)·`image` 입력, `code_execution`, `response_format` JSON |
| **양방향 `.hwpx` 엔진** | **`jszip`** + 커스텀 **OWPML(KS X 6101) 파서 & 빌더** | 기존 학습지 `.hwpx` 읽기(입력) + 낙인 방지 3단계 `.hwpx` 및 일괄 `.zip` 생성(출력) |
| **스키마 / 저장** | **Zod** + **`idb` (IndexedDB)** | 3단계 블록 구조 런타임 검증 및 변환한 학습지 차시별 라이브러리 로컬 보관 |
| **테스트** | **Vitest** + **Playwright** | 가독성 어절·복문 계산기, 낙인 방지 표기 검증, HWPX 양방향 파서/빌더 검증 |

---

## 3. `gemini-3.5-flash-lite` 3단계 난이도 변환 파이프라인

> [!IMPORTANT]
> **교육적 정확성(성취기준 보존) & API 최적화 원칙**
> * **성취기준 핵심 용어 보존 규칙**: 교과 핵심 용어(예: `광합성`, `삼권분립`, `최대공약수`)를 삭제하지 않고 그대로 유지하되, Level 2에서는 옆에 쉬운 괄호 풀이와 **어휘 도우미 상자**를 제공하고, Level 3에서는 **핵심어 밑줄·보기 카드·단계별 빈칸 비계**로 접근 장벽만 낮춥니다.
> * **멀티모달 원문 직입력**: PDF는 `{ type: "document", data, mime_type: "application/pdf" }`, 교과서·학습지 촬영 사진은 Canvas 리사이징(긴 변 1600px) 후 `{ type: "image", data, mime_type: "image/jpeg" }`로 직접 전달합니다.
> * **구형 파라미터 제거**: `temperature`, `top_p`, `top_k`를 제거하고 `generation_config.thinking_level`만 단계별로 제어합니다.

### 3.1. 단계별 API 호출 시퀀스

```mermaid
sequenceDiagram
    autonumber
    actor Teacher as 통합학급·기초학력 교사
    participant App as easy-read 앱
    participant S1 as Stage 1: 원문 구조·어휘 진단<br/>(minimal + JSON)
    participant S2 as Stage 2: 3단계 활동지 변환<br/>(medium + JSON)
    participant S3 as Stage 3: 가독성 검산 & IEP 팁<br/>(code_execution + medium)

    Teacher->>App: 원본 학습지(PDF/사진/HWPX/텍스트) 업로드 + 학년·교과·지원 프로필 선택
    App->>App: HWPX인 경우 로컬 문단·표 추출 / 사진인 경우 1600px 압축
    App->>S1: 원본 자료 전달 → 제목·지문·문항·어려운 어휘·긴 복문 진단
    S1-->>App: 원문 구조 및 난이도 병목 JSON
    App->>S2: 진단 결과 + 3단계 변환 규칙(1문장 1정보, 성취기준 보존, 비계 문항)
    S2-->>App: Level 1(기본) · Level 2(쉬운읽기) · Level 3(기초힌트형) 통합 JSON
    App->>App: readabilityMetrics.ts 로컬 어절 수 · 긴 문장 비율 즉시 계산
    App->>S3: 원문 vs 3단계 텍스트 + code_execution 정량 검증 & 교사 지도 팁 요청
    S3-->>App: 가독성 개선 리포트 + 통합학급 1분 개별 지도 팁 · 구두 발문 가이드 JSON
    App-->>Teacher: 3단계 나란히 비교 편집 스튜디오 & 낙인 방지 .hwpx 3종/ZIP 활성화
```

### 3.2. 핵심 Interactions API 요청 코드 스니펫

```typescript
// Stage 1: 원본 학습지 구조 및 어휘·문장 난이도 진단 (thinking_level: minimal)
const stage1Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: [
    {
      type: "text",
      text: `교과/학년: ${config.subject} (${config.grade})
첨부된 원본 수업 자료(학습지/지문)를 분석해 JSON으로 추출해줘.
1. documentTitle과 핵심 성취기준 키워드(preservedTerms: 절대 삭제하면 안 되는 교과 핵심 용어)
2. 원본 지문 문단 및 문항(번호, 발문, 조건, 표/자료)
3. 읽기 약자·느린학습자에게 어려운 한자어·추상어 목록(difficultTerms)과 20어절 이상의 긴 복문(longSentences)`,
    },
    sourceInputBlock, // { type: "document" | "image" | "text", ... }
  ],
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: sourceDiagnosisJsonSchema,
  },
  generation_config: { thinking_level: "minimal" },
});
```

```typescript
// Stage 2: Level 1·2·3 낙인 방지 3단계 활동지 동시 변환 (thinking_level: medium)
const stage2Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: `원본 진단 데이터:
${JSON.stringify(stage1Diagnosis)}

교사 지원 옵션: ${JSON.stringify(config.supportProfile)}
아래 규칙에 따라 동일한 학습 목표를 공유하는 3단계 활동지를 JSON으로 생성해줘.
- 공통 규칙 (낙인 방지): 3개 레벨 모두 documentTitle을 원본과 똑같이 유지하고, "쉬운 버전/기초반" 같은 표현을 절대 넣지 말 것.
- Level 1 (기본 구조화): 원문 어휘 유지, 문단 분리 및 핵심어 **강조**, 문항 번호 명확화.
- Level 2 (쉬운 읽기 - Easy Read): 어려운 한자어를 일상 쉬운 한국어로 풀고, 1문장 1정보(12~15어절 이하)로 단문화. 핵심 어휘 도우미 상자(glossaryBox) 추가. 문항에 '생각 열기 힌트' 1줄 추가.
- Level 3 (기초 힌트형 - 비계 지원): Level 2의 쉬운 문장 + 서술형 문항을 '보기에서 골라 빈칸 채우기' 또는 '2단계 쪼개기 질문(예: 1단계 먼저 찾기 → 2단계 한 문장으로 쓰기)'으로 비계(Scaffolding)화.`,
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: threeLevelWorksheetsJsonSchema,
  },
  generation_config: { thinking_level: "medium" },
});
```

---

## 4. 핵심 데이터 모델 및 가독성 정량 분석기 (`readabilityMetrics.ts`)

| 데이터 모델 | 주요 필드 | 역할 |
| :--- | :--- | :--- |
| **`SourceDiagnosis`** | `documentTitle`, `preservedTerms[]`, `passages[]`, `questions[]`, `difficultTerms[]`, `longSentences[]` | Stage 1 원문 구조 및 어휘 난이도 진단 결과 |
| **`AdaptedWorksheetLevel`** | `level`(`1` \| `2` \| `3`), `discreteMarker`(`"●"` \| `"◐"` \| `"○"`), `documentTitle`(3종 동일!), `glossaryBox[]`(`term`, `easyMeaning`, `example`), `passages[]`(`text`, `boldKeywords[]`), `questions[]`(`no`, `prompt`, `wordBank[]?`, `stepHints[]`, `answerLines`) | 각 난이도별 활동지 렌더링 및 `.hwpx` 출력 모델 |
| **`ReadabilityComparison`** | `avgWordsPerSentence`, `longSentenceRatio`, `difficultTermCount`, `reductionRatePct` | 원문 vs Level 1·2·3 정량 가독성 개선 지표 |
| **`TeacherIepGuide`** | `oneMinutePrepTips[]`, `oralScaffoldingPrompts[]`, `checkPoints[]`, `recommendedFontSizePt` | 통합학급 교사용 1분 개별 지도 가이드 |

---

## 5. 낙인 방지 `.hwpx` 3단계 활동지 & 일괄 ZIP 출력 엔진

`easyReadHwpxBuilder.ts`는 `JSZip` + OWPML(KS X 6101) 규격으로 **외관이 통일된 학생용 활동지 `.hwpx` 3종**을 생성합니다.

* **`mimetype` 무압축(`STORE`) 최우선 기록**, A4 세로 여백, XML 특수문자 이스케이프, 수식(`katex` → `<hp:equation>`/유니코드 폴백) 준수.
* **낙인 방지 외관 통일 규칙**:
  * 상단 제목 배너 및 `학년 / 반 / 번호 / 이름` 기입 표(`<hp:tbl>`)는 Level 1·2·3가 100% 동일한 디자인과 제목을 사용합니다.
  * 우측 하단 꼬리말 또는 이름표 끝 모서리에만 8pt 연회색 미세 기호(`●`: 기본 / `◐`: 쉬운 읽기 / `○`: 기초 힌트형)를 표시해 교사만 배부 시 구분합니다.
* **읽기 약자 맞춤 `header.xml` 스타일 자동 적용**:
  * **Level 1**: 본문 `11pt`, 줄간격 `160%`
  * **Level 2**: 본문 `13pt` 맑은 고딕, 줄간격 `185%`, 어휘 도우미 연노랑 음영 상자(`<hp:tbl>`)
  * **Level 3**: 본문 `14pt` 맑은 고딕, 줄간격 `200%`, 보기 단어 카드 박스 + 넓은 손글씨 필기 빈칸(`<hp:tbl>` 최소 높이 확대)
* **일괄 다운로드 옵션**: `[📄 Level 1 .hwpx]` · `[📄 Level 2 .hwpx]` · `[📄 Level 3 .hwpx]` · `[📦 3단계 전체 + 교사 지도안 일괄 ZIP]` · `[🖨️ A4 인쇄/PDF]`

---

## 6. UI/UX 화면 구성 명세 및 프로젝트 디렉토리 구조 (`easy-read/`)

### 화면 레이아웃
* **Step 1 — 원본 수업 자료 입력 & 지원 프로필 설정**: PDF/사진/`.hwpx`/텍스트 드롭존, 학년·교과, 지원 프로필 체크박스(`1문장 1정보`, `어휘 도우미 상자`, `보기 단어 카드`, `큰 글꼴 14pt`, `낙인 방지 미세기호 모드 ON`)
* **Step 2 — 3단계 비교 편집 스튜디오**:
  * 상단 **가독성 개선 KPI 바**: `평균 문장 길이 23.4어절 → 10.8어절 (-54%)` · `긴 복문 7개 → 0개` · `핵심 성취기준 용어 100% 보존`
  * 좌우 분할 비교 뷰: 좌측 `원문 + 어려운 어휘 하이라이트` ↔ 우측 `Level 1 / Level 2 / Level 3 탭 전환 + 인라인 문장·보기 수정 + A4 실제 인쇄 프리뷰`
  * 우측 접이식 드로어: **통합학급 교사용 1분 개별 지도 팁 & 구두 발문 카드**

### 프로젝트 디렉토리 구조

```text
easy-read/
├── index.html
├── package.json                        # react, vite, tailwindcss, @google/genai, zod, jszip, katex, idb, lucide-react, vitest
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── types/
    │   └── easyRead.ts                 # SupportProfile, SourceDiagnosis, AdaptedWorksheetLevel, ReadabilityComparison, TeacherIepGuide
    ├── schemas/
    │   └── easyReadSchemas.ts          # Stage 1~3 JSON Schema & Zod 검증기
    ├── services/
    │   ├── parsers/
    │   │   ├── hwpxTextExtractor.ts    # 기존 학습지 .hwpx 문단·표 구조 추출기
    │   │   └── imageResizer.ts         # 학습지 촬영 사진 EXIF 보정 & 1600px 압축
    │   ├── metrics/
    │   │   └── readabilityMetrics.ts   # 어절 수, 긴 문장 비율, 핵심 용어 보존율 결정론적 계산
    │   ├── gemini/
    │   │   ├── geminiClient.ts         # @google/genai 래퍼, 429 순차 폴백
    │   │   └── easyReadPipeline.ts     # Stage 1 진단 → Stage 2 3단계 변환 → Stage 3 검산·IEP 팁
    │   ├── hwpx/
    │   │   ├── easyReadHwpxBuilder.ts  # 낙인 방지 3단계 .hwpx & 일괄 ZIP 빌더 (mimetype STORE)
    │   │   ├── mathToHwpxConverter.ts  # 수식 <hp:equation> / 유니코드 폴백 변환기
    │   │   ├── xmlEscape.ts
    │   │   └── templates/              # containerXml.ts, contentHpf.ts, headerXml.ts(레벨별 폰트/줄간격), worksheetSectionXml.ts
    │   └── storage/
    │       └── worksheetLibraryDb.ts   # IndexedDB 변환 학습지 차시별 라이브러리 보관
    ├── hooks/
    │   └── useEasyReadStudio.ts
    ├── components/
    │   ├── SourceInputPanel.tsx        # PDF/사진/HWPX/텍스트 업로드 + 지원 프로필 토글
    │   ├── ReadabilityKpiBar.tsx       # 원문 vs 3단계 가독성 개선 수치 바
    │   ├── SplitCompareEditor.tsx      # 원문 ↔ Level 1·2·3 나란히 비교·인라인 편집기
    │   ├── TeacherIepDrawer.tsx        # 통합학급 1분 개별 지도 팁 & 구두 발문 카드
    │   └── ExportWorksheetMenu.tsx     # 낙인 방지 .hwpx 3종 / 일괄 ZIP / A4 인쇄
    └── __tests__/
        ├── readabilityMetrics.test.ts  # 어절 수·긴 문장 비율·핵심 용어 100% 보존 검증 테스트
        ├── hwpxTextExtractor.test.ts   # 원본 .hwpx 학습지 추출 테스트
        └── easyReadHwpxBuilder.test.ts # 3단계 제목 통일(낙인 방지), 레벨별 폰트/줄간격, mimetype STORE 검증
```

---

## 7. 단계별 개발 로드맵 및 검증 체크리스트

```mermaid
flowchart LR
    P1["Phase 1<br/>다중 포맷 입력(PDF/사진/HWPX) &<br/>가독성 정량 분석기"] --> P2["Phase 2<br/>Stage 1·2 원문 진단 &<br/>3단계 난이도 변환"]
    P2 --> P3["Phase 3<br/>Stage 3 가독성 검산 &<br/>교사 IEP 팁 드로어"]
    P3 --> P4["Phase 4<br/>낙인 방지 3단계 .hwpx &<br/>일괄 ZIP · A4 인쇄"]
    P4 --> P5["Phase 5<br/>Vitest/Playwright 검증 &<br/>배포"]
```

* **자동화 검증 (`npx vitest run` / Playwright)**:
  * `readabilityMetrics`: 원문 대비 Level 2·3의 평균 어절 수가 감소하고 `preservedTerms`(성취기준 핵심 용어)가 100% 유지되는지 검증.
  * `easyReadHwpxBuilder`: Level 1·2·3 `.hwpx` 3종 파일의 상단 제목 텍스트가 100% 동일하며 `"기초반"/"쉬운 버전"` 문자열이 포함되지 않음(낙인 방지 단언), `header.xml` 폰트 크기(11pt/13pt/14pt) 및 `mimetype` STORE 규격 검증.
* **수동 실사용 검증**: 실제 초등 5학년 사회/과학 교과서 지문 PDF와 중등 국어 학습지 `.hwpx`를 투입해 ① 어려운 한자어가 자연스러운 일상어로 풀리고 1문장 1정보 단문화가 잘 지켜졌는지, ② Level 3의 보기 단어 카드와 빈칸 비계가 실제 수업에 바로 쓸 수 있는 수준인지, ③ 한컴 한글에서 3종 `.hwpx`를 나란히 인쇄했을 때 외관이 통일되고 가독성이 뛰어난지 확인.
