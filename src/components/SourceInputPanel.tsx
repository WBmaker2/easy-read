import {
  AlertCircle,
  BookOpen,
  FileImage,
  FileText,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import type { PipelineProgress } from '../services/gemini/easyReadPipeline';
import { extractTextFromHwpx } from '../services/parsers/hwpxTextExtractor';
import { fileToBase64, resizeImageForGemini } from '../services/parsers/imageResizer';
import type {
  PipelineConfig,
  SchoolGradeOption,
  SourceInputPayload,
  SubjectOption,
  SupportProfile,
} from '../types/easyRead';

const GRADES: SchoolGradeOption[] = [
  '초등 1~2학년',
  '초등 3~4학년',
  '초등 5~6학년',
  '중학교 1~3학년',
  '고등학교',
];

const SUBJECTS: SubjectOption[] = ['국어', '사회', '과학', '수학', '도덕', '영어', '기타'];

const PROFILE_OPTIONS: Array<{
  key: keyof SupportProfile;
  title: string;
  desc: string;
}> = [
  {
    key: 'oneSentenceOneIdea',
    title: '1문장 1정보 단문화',
    desc: '긴 복문을 12~15어절 이하의 짧은 문장으로 분리합니다.',
  },
  {
    key: 'includeGlossaryBox',
    title: '어휘 도우미 상자',
    desc: 'Level 2·3에 연노랑 핵심 용어 풀이 표를 자동 추가합니다.',
  },
  {
    key: 'includeWordBank',
    title: '보기 단어 카드 비계',
    desc: 'Level 3 서술형 문항을 보기·빈칸 채우기로 전환합니다.',
  },
  {
    key: 'largeFont14pt',
    title: '큰 글꼴 14pt 적용',
    desc: 'Level 3 .hwpx 및 A4 인쇄 시 14pt · 줄간격 200%를 적용합니다.',
  },
  {
    key: 'antiStigmaMode',
    title: '낙인 방지 미세기호 모드',
    desc: '제목·이름표를 100% 통일하고 우측 하단 기호(●/◐/○)만 표시합니다.',
  },
];

interface SourceInputPanelProps {
  config: PipelineConfig;
  source: SourceInputPayload;
  hasApiKey: boolean;
  isRunning: boolean;
  progress: PipelineProgress | null;
  errorMessage: string | null;
  onChangeConfig: (next: PipelineConfig) => void;
  onToggleProfile: (patch: Partial<SupportProfile>) => void;
  onChangeSource: (next: SourceInputPayload) => void;
  onRunTransform: () => void;
  onCancelTransform: () => void;
  onOpenApiKeyModal: () => void;
  onOpenDemo: (demoId: string) => void;
}

export function SourceInputPanel({
  config,
  source,
  hasApiKey,
  isRunning,
  progress,
  errorMessage,
  onChangeConfig,
  onToggleProfile,
  onChangeSource,
  onRunTransform,
  onCancelTransform,
  onOpenApiKeyModal,
  onOpenDemo,
}: SourceInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setParseStatus(null);
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.hwpx')) {
        setParseStatus('HWPX 문단·표 구조를 로컬에서 추출 중...');
        const buf = await file.arrayBuffer();
        const extracted = await extractTextFromHwpx(buf);
        onChangeSource({
          kind: 'hwpx',
          fileName: file.name,
          rawText: extracted.text,
          extractionMeta: {
            paragraphCount: extracted.paragraphCount,
            tableCount: extracted.tableCount,
            sectionCount: extracted.sectionCount,
          },
        });
        setParseStatus(
          `추출 완료: 문단 ${extracted.paragraphCount}개 · 표 ${extracted.tableCount}개`,
        );
      } else if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
        setParseStatus('PDF 문서를 Gemini 멀티모달 입력으로 준비 중...');
        const base64Data = await fileToBase64(file);
        onChangeSource({
          kind: 'pdf',
          fileName: file.name,
          rawText: '',
          base64Data,
          mimeType: 'application/pdf',
        });
        setParseStatus(`PDF 첨부 완료 (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
      } else if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lower)) {
        setParseStatus('사진을 1600px로 압축해 선명도를 최적화 중...');
        const resized = await resizeImageForGemini(file, 1600, 0.85);
        onChangeSource({
          kind: 'image',
          fileName: file.name,
          rawText: '',
          base64Data: resized.base64Data,
          mimeType: resized.mimeType,
          previewUrl: resized.previewUrl,
        });
        setParseStatus(`사진 준비 완료 (${resized.width}×${resized.height}px)`);
      } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const text = await file.text();
        onChangeSource({
          kind: 'text',
          fileName: file.name,
          rawText: text,
        });
        setParseStatus(`텍스트 파일 불러오기 완료 (${text.length.toLocaleString()}자)`);
      } else {
        setParseStatus('지원 형식: PDF, 학습지 사진(JPG/PNG/WEBP), .hwpx, .txt');
      }
    } catch (err) {
      setParseStatus(
        err instanceof Error ? `파일 처리 오류: ${err.message}` : '파일을 읽을 수 없습니다.',
      );
    }
  };

  const clearAttachedFile = () => {
    setParseStatus(null);
    onChangeSource({ kind: 'text', rawText: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Compact Editorial Intro */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#E6E2DA] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF3F2] px-3 py-1 text-xs font-semibold text-[#1F5E5B]">
            <ShieldCheck className="h-3.5 w-3.5" />
            통합학급 낙인 방지(Anti-Stigma) 3단계 변환
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1F2421] sm:text-3xl">
            하나의 교과서 지문으로, 모두에게 똑같이 존중받는 3종 활동지
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#565E5A]">
            성취기준 핵심 용어는 그대로 보존하면서 Level 1(기본) · Level 2(쉬운 읽기) · Level 3(보기·빈칸 비계)를 동시에 만듭니다. 제목과 이름표는 100% 동일하게 유지되고, 교사용 미세 기호(<span className="font-mono text-[#1F2421]">● ◐ ○</span>)만 표시됩니다.
          </p>
        </div>
      </div>

      {/* Main 2-column Input Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Source Input */}
        <section className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1F2421]">1. 원본 수업 자료 입력</h2>
              {(source.fileName || source.rawText) && (
                <button
                  type="button"
                  onClick={clearAttachedFile}
                  className="text-xs font-medium text-[#565E5A] hover:text-[#B91C1C]"
                >
                  초기화
                </button>
              )}
            </div>

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className={`relative rounded-xl border-2 border-dashed p-6 text-center transition ${
                isDragging
                  ? 'border-[#1F5E5B] bg-[#EAF3F2]/60'
                  : 'border-[#D6D1C7] bg-[#FAF9F6] hover:border-[#1F5E5B]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.hwpx,.png,.jpg,.jpeg,.webp,.txt,.md"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />

              {source.kind === 'pdf' && source.fileName ? (
                <div className="flex items-center justify-between rounded-lg border border-[#E6E2DA] bg-white px-4 py-3 text-left">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#1F2421]">{source.fileName}</p>
                      <p className="text-xs text-[#565E5A]">PDF 멀티모달 직입력 준비됨</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachedFile}
                    className="rounded-lg p-1.5 text-[#565E5A] hover:bg-[#F3F1EC]"
                    aria-label="파일 제거"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : source.kind === 'image' && source.previewUrl ? (
                <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E6E2DA] bg-white p-3 text-left">
                  <div className="flex items-center gap-3">
                    <img
                      src={source.previewUrl}
                      alt="학습지 미리보기"
                      className="h-16 w-16 rounded-md border border-[#E6E2DA] object-cover"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#1F2421]">{source.fileName}</p>
                      <p className="text-xs text-[#565E5A]">
                        EXIF 방향 보정 및 1600px JPEG 압축 완료
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachedFile}
                    className="rounded-lg p-1.5 text-[#565E5A] hover:bg-[#F3F1EC]"
                    aria-label="이미지 제거"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#1F5E5B] shadow-xs ring-1 ring-[#E6E2DA]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-[#1F2421]">
                    PDF · 학습지 사진 · .hwpx 파일을 끌어다 놓거나{' '}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[#1F5E5B] underline underline-offset-2"
                    >
                      파일 선택
                    </button>
                  </p>
                  <p className="mt-1 text-xs text-[#565E5A]">
                    기존 한글(.hwpx) 학습지는 브라우저에서 문단·표 구조를 바로 추출합니다.
                  </p>
                </div>
              )}

              {parseStatus && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#1F5E5B] ring-1 ring-[#D6D1C7]">
                  <FileImage className="h-3.5 w-3.5" />
                  {parseStatus}
                </p>
              )}
            </div>

            {/* Direct text paste area */}
            {(source.kind === 'text' || source.kind === 'hwpx') && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="source-raw-text" className="text-xs font-semibold text-[#565E5A]">
                    {source.kind === 'hwpx'
                      ? `HWPX 추출 본문 (${source.fileName}) — 수정 가능`
                      : '또는 교과서 지문·학습지 내용을 직접 붙여넣기'}
                  </label>
                  <span className="text-[11px] text-[#858B87] tabular-nums">
                    {source.rawText.length.toLocaleString()}자
                  </span>
                </div>
                <textarea
                  id="source-raw-text"
                  rows={8}
                  value={source.rawText}
                  onChange={(e) =>
                    onChangeSource({
                      ...source,
                      rawText: e.target.value,
                    })
                  }
                  placeholder="예) 식물은 동물과 달리 스스로 이동하여 먹이를 구할 수 없기 때문에 잎의 세포 속에 있는 엽록체에서 태양의 빛에너지와 뿌리에서 흡수한 물, 이산화탄소를 이용하여 양분을 합성하는 광합성을 수행한다..."
                  className="w-full rounded-xl border border-[#D6D1C7] bg-white px-3.5 py-3 text-sm leading-relaxed text-[#1F2421] placeholder:text-[#9CA39E] focus:border-[#1F5E5B] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Instant Built-in Classroom Samples */}
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#1F5E5B]" />
              <h2 className="text-sm font-bold text-[#1F2421]">
                API 키 없이 바로 체험하는 수업 샘플 3종
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {DEMO_PROJECTS.map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => onOpenDemo(demo.id)}
                  className="group flex flex-col items-start rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5 text-left transition hover:border-[#1F5E5B] hover:bg-[#EAF3F2]/50"
                >
                  <span className="text-[11px] font-semibold text-[#1F5E5B]">
                    {demo.config.grade} · {demo.config.subject}
                  </span>
                  <span className="mt-1 line-clamp-2 text-xs font-bold text-[#1F2421] group-hover:text-[#1F5E5B]">
                    {demo.diagnosis.documentTitle}
                  </span>
                  <span className="mt-2 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#565E5A] ring-1 ring-[#E6E2DA] tabular-nums">
                    {demo.readability.source.avgWordsPerSentence} →{' '}
                    {demo.readability.levels[2].avgWordsPerSentence}어절
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Config & Support Profile */}
        <section className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xs sm:p-6">
            <h2 className="mb-4 text-sm font-bold text-[#1F2421]">2. 학년·교과 및 지원 프로필</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="grade-select" className="mb-1 block text-xs font-semibold text-[#565E5A]">
                  대상 학년
                </label>
                <select
                  id="grade-select"
                  value={config.grade}
                  onChange={(e) =>
                    onChangeConfig({ ...config, grade: e.target.value as SchoolGradeOption })
                  }
                  className="w-full rounded-xl border border-[#D6D1C7] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F5E5B] focus:bg-white focus:outline-none"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="subject-select" className="mb-1 block text-xs font-semibold text-[#565E5A]">
                  교과
                </label>
                <select
                  id="subject-select"
                  value={config.subject}
                  onChange={(e) =>
                    onChangeConfig({ ...config, subject: e.target.value as SubjectOption })
                  }
                  className="w-full rounded-xl border border-[#D6D1C7] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F5E5B] focus:bg-white focus:outline-none"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <div className="text-xs font-semibold text-[#565E5A]">읽기 약자 맞춤 지원 옵션</div>
              {PROFILE_OPTIONS.map((opt) => {
                const checked = config.supportProfile[opt.key];
                return (
                  <label
                    key={opt.key}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                      checked
                        ? 'border-[#1F5E5B]/60 bg-[#EAF3F2]/45'
                        : 'border-[#E6E2DA] bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => onToggleProfile({ [opt.key]: e.target.checked })}
                      className="mt-0.5 h-4 w-4 accent-[#1F5E5B]"
                    />
                    <div className="flex-1">
                      <div className="text-xs font-bold text-[#1F2421]">{opt.title}</div>
                      <div className="text-[11px] leading-snug text-[#565E5A]">{opt.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-4">
              <label htmlFor="teacher-note" className="mb-1 block text-xs font-semibold text-[#565E5A]">
                교사 맞춤 요청 (선택)
              </label>
              <input
                id="teacher-note"
                type="text"
                value={config.teacherNote}
                onChange={(e) => onChangeConfig({ ...config, teacherNote: e.target.value })}
                placeholder="예) 다문화 학생을 위해 조사 사용을 단순하게 다듬어 주세요."
                className="w-full rounded-xl border border-[#D6D1C7] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1F2421] focus:border-[#1F5E5B] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-xs text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {errorMessage === 'NEEDS_API_KEY' ? (
                  <div className="flex-1">
                    <p className="font-semibold">Gemini API 키가 필요합니다.</p>
                    <p className="mt-0.5">
                      무료 Google AI Studio 키를 입력하거나 왼쪽 샘플 3종으로 먼저 체험해 보세요.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenApiKeyModal}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#991B1B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#7F1D1D]"
                    >
                      <KeyRound className="h-3 w-3" /> API 키 설정 열기
                    </button>
                  </div>
                ) : (
                  <span>{errorMessage}</span>
                )}
              </div>
            )}

            {/* Progress Card while running */}
            {isRunning && progress && (
              <div className="mt-4 rounded-xl border border-[#1F5E5B]/30 bg-[#EAF3F2]/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1F5E5B]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{progress.label}</span>
                  </div>
                  <span className="text-xs font-bold text-[#1F5E5B] tabular-nums">
                    {progress.percent}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#1F5E5B] transition-all duration-300"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                {progress.detail && (
                  <p className="mt-2 text-[11px] text-[#335C59]">{progress.detail}</p>
                )}
              </div>
            )}

            {/* Primary CTA */}
            <div className="mt-5 flex gap-2">
              {isRunning ? (
                <button
                  type="button"
                  onClick={onCancelTransform}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#D6D1C7] bg-white px-4 py-3 text-sm font-bold text-[#1F2421] hover:bg-[#F3F1EC]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  변환 중단
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRunTransform}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1F5E5B] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#174946]"
                >
                  <Sparkles className="h-4 w-4" />
                  3단계 맞춤 활동지 변환하기
                </button>
              )}
            </div>

            {!hasApiKey && (
              <p className="mt-2.5 text-center text-[11px] text-[#565E5A]">
                <button
                  type="button"
                  onClick={onOpenApiKeyModal}
                  className="font-semibold text-[#1F5E5B] underline underline-offset-2"
                >
                  API 키 입력하기
                </button>{' '}
                · 키 없이도 아래 3단계 샘플 체험 및 .hwpx 출력이 가능합니다.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
