import { Edit3, Eye, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  LEVEL_TEACHER_LABELS,
  type AdaptedPassage,
  type AdaptedQuestion,
  type AdaptedWorksheetLevel,
  type EasyReadProject,
  type GlossaryEntry,
  type WorksheetLevelNumber,
} from '../types/easyRead';
import { MathText } from './MathText';

interface WorksheetA4SheetProps {
  worksheet: AdaptedWorksheetLevel;
  commonTitle: string;
  antiStigmaMode: boolean;
  className?: string;
}

/**
 * Reusable pixel-accurate A4 handout view used in BOTH the on-screen preview
 * and the `@media print` output so printed sheets match exported `.hwpx` files.
 */
export function WorksheetA4Sheet({
  worksheet,
  commonTitle,
  antiStigmaMode,
  className = '',
}: WorksheetA4SheetProps) {
  const fontSizeStyle = {
    fontSize: `${worksheet.fontSizePt}pt`,
    lineHeight: worksheet.lineSpacingPct / 100,
  };
  const answerMinHeightPx =
    worksheet.level === 3 ? 42 : worksheet.level === 2 ? 34 : 28;

  return (
    <article
      className={`a4-sheet relative mx-auto flex flex-col justify-between p-8 sm:p-10 ${className}`}
      style={{ fontFamily: '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif' }}
    >
      <div>
        {/* 1. Anti-Stigma Identical Title Banner */}
        <header className="border-y-2 border-[#1F5E5B] bg-[#F2F7F6] px-5 py-4 text-center">
          <h1 className="text-[16pt] font-bold tracking-tight text-[#1F2421]">
            {commonTitle}
          </h1>
        </header>

        {/* 2. Anti-Stigma Identical Student Info Table */}
        <table className="mt-2.5 w-full border-collapse border border-[#94A3B8] text-[10pt]">
          <tbody>
            <tr>
              <th className="w-[10%] border border-[#94A3B8] bg-[#F8FAFC] py-1.5 font-semibold text-[#334155]">
                학년
              </th>
              <td className="w-[13%] border border-[#94A3B8] bg-white py-1.5" />
              <th className="w-[8%] border border-[#94A3B8] bg-[#F8FAFC] py-1.5 font-semibold text-[#334155]">
                반
              </th>
              <td className="w-[12%] border border-[#94A3B8] bg-white py-1.5" />
              <th className="w-[10%] border border-[#94A3B8] bg-[#F8FAFC] py-1.5 font-semibold text-[#334155]">
                번호
              </th>
              <td className="w-[12%] border border-[#94A3B8] bg-white py-1.5" />
              <th className="w-[10%] border border-[#94A3B8] bg-[#F8FAFC] py-1.5 font-semibold text-[#334155]">
                이름
              </th>
              <td className="w-[25%] border border-[#94A3B8] bg-white py-1.5" />
            </tr>
          </tbody>
        </table>

        {/* 3. Learning Objective */}
        {worksheet.learningObjective && (
          <div className="mt-3 border-l-4 border-[#64748B] bg-[#F8FAFC] px-4 py-2 text-[10.5pt] text-[#334155]">
            <strong className="mr-2 font-bold text-[#1F2421]">오늘의 학습 목표</strong>
            <MathText text={worksheet.learningObjective} />
          </div>
        )}

        {/* 4. Glossary Box (Level 2 & 3) */}
        {worksheet.glossaryBox.length > 0 && (
          <section className="mt-5">
            <h2 className="mb-1.5 text-[11.5pt] font-bold text-[#92400E]">핵심 어휘 도우미</h2>
            <table className="w-full border-collapse border border-[#FCD34D] bg-[#FFFBEB] text-[10.5pt]">
              <tbody>
                {worksheet.glossaryBox.map((entry, idx) => (
                  <tr key={`${entry.term}-${idx}`} className="border-b border-[#FDE68A] last:border-b-0">
                    <th className="w-[24%] border-r border-[#FDE68A] border-l-4 border-l-[#D97706] px-3 py-2 text-center font-bold text-[#92400E]">
                      {entry.term}
                    </th>
                    <td className="px-3.5 py-2 text-[#1F2421]">
                      <div className="font-medium">
                        <MathText text={entry.easyMeaning} />
                      </div>
                      {entry.example && (
                        <div className="mt-0.5 text-[9.5pt] text-[#565E5A]">
                          예) <MathText text={entry.example} />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* 5. Passages */}
        <section className="mt-6">
          <h2 className="mb-3 text-[12pt] font-bold text-[#1F5E5B]">■ 함께 읽어 보기</h2>
          <div className="space-y-4" style={fontSizeStyle}>
            {worksheet.passages.map((passage) => (
              <div key={passage.id}>
                {passage.heading && (
                  <h3 className="mb-1 font-bold text-[#1F2421]">
                    <MathText text={passage.heading} />
                  </h3>
                )}
                {passage.text
                  .split(/\n+/)
                  .filter(Boolean)
                  .map((para, pIdx) => (
                    <p key={pIdx} className="text-[#1F2421]">
                      <MathText text={para} />
                    </p>
                  ))}
              </div>
            ))}
          </div>
        </section>

        {/* 6. Questions */}
        <section className="mt-7">
          <h2 className="mb-3 text-[12pt] font-bold text-[#1F5E5B]">■ 생각 다지기 활동</h2>
          <div className="space-y-6" style={fontSizeStyle}>
            {worksheet.questions.map((q) => (
              <div key={q.id} className="break-inside-avoid">
                <div className="flex gap-2 font-semibold text-[#1F2421]">
                  <span className="shrink-0">{q.no}.</span>
                  <div className="flex-1 space-y-1">
                    {q.prompt
                      .split(/\n+/)
                      .filter(Boolean)
                      .map((line, lIdx) => (
                        <p key={lIdx} className={lIdx > 0 ? 'font-normal' : ''}>
                          <MathText text={line} />
                        </p>
                      ))}
                  </div>
                </div>

                {/* Word Bank Cards (Level 3) */}
                {q.wordBank && q.wordBank.length > 0 && (
                  <div className="mt-2.5 rounded-md border border-[#1F5E5B] bg-[#F0FDFA] px-4 py-3 text-center">
                    <div className="mb-1.5 text-[9.5pt] font-bold text-[#115E59]">&lt; 보 기 &gt;</div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {q.wordBank.map((chip, cIdx) => (
                        <span
                          key={cIdx}
                          className="rounded border border-[#1F5E5B]/40 bg-white px-3 py-1 text-[10.5pt] font-bold text-[#115E59]"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step hints */}
                {q.stepHints.length > 0 && (
                  <div className="mt-2 border-l-4 border-[#64748B] bg-[#F8FAFC] px-3.5 py-2 text-[10pt] text-[#475569]">
                    {q.stepHints.map((hint, hIdx) => (
                      <div key={hIdx}>
                        • <MathText text={hint} />
                      </div>
                    ))}
                  </div>
                )}

                {/* Generous handwriting answer box */}
                <div
                  className="mt-2.5 w-full rounded-xs border border-[#94A3B8] bg-white"
                  style={{ minHeight: `${Math.max(1, q.answerLines) * answerMinHeightPx}px` }}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 7. Footer — Subtle 8pt light gray teacher marker ONLY */}
      <footer className="mt-8 flex items-center justify-end gap-3 border-t border-[#E6E2DA] pt-3 text-[9pt] text-[#64748B]">
        <span>- 1 -</span>
        {antiStigmaMode && (
          <span
            className="select-none text-[8pt] text-[#CBD5E1]"
            title="교사용 배부 구분 기호"
          >
            {worksheet.discreteMarker}
          </span>
        )}
      </footer>
    </article>
  );
}

interface SplitCompareEditorProps {
  project: EasyReadProject;
  activeLevel: WorksheetLevelNumber;
  onSelectLevel: (level: WorksheetLevelNumber) => void;
  onUpdateCommonTitle: (title: string) => void;
  onUpdateCommonObjective: (objective: string) => void;
  onUpdatePassage: (level: WorksheetLevelNumber, idx: number, patch: Partial<AdaptedPassage>) => void;
  onUpdateGlossary: (level: WorksheetLevelNumber, idx: number, patch: Partial<GlossaryEntry>) => void;
  onAddGlossary: (level: WorksheetLevelNumber) => void;
  onRemoveGlossary: (level: WorksheetLevelNumber, idx: number) => void;
  onUpdateQuestion: (level: WorksheetLevelNumber, idx: number, patch: Partial<AdaptedQuestion>) => void;
}

export function SplitCompareEditor({
  project,
  activeLevel,
  onSelectLevel,
  onUpdateCommonTitle,
  onUpdateCommonObjective,
  onUpdatePassage,
  onUpdateGlossary,
  onAddGlossary,
  onRemoveGlossary,
  onUpdateQuestion,
}: SplitCompareEditorProps) {
  const [rightMode, setRightMode] = useState<'edit' | 'preview'>('preview');
  const activeWs = project.worksheets[activeLevel];
  const commonTitle = project.worksheets[1].documentTitle || project.diagnosis.documentTitle;
  const difficultList = project.diagnosis.difficultTerms.map((d) => d.term);

  return (
    <div className="no-print grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12 lg:overflow-hidden">
      {/* Left Column: Original Source + Difficult Terms & Preserved Terms */}
      <section className="flex min-h-0 flex-col border-b border-[#E6E2DA] bg-[#FAF9F6] lg:col-span-5 lg:border-b-0 lg:border-r lg:overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-white px-4 py-3">
          <div>
            <h2 className="text-xs font-bold text-[#1F2421]">원본 지문 · 난이도 병목 진단</h2>
            <p className="text-[11px] text-[#565E5A]">
              평균 {project.readability.source.avgWordsPerSentence}어절 · 긴 복문{' '}
              {project.readability.source.longSentenceCount}개
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px]">
            <span className="rounded bg-[#FFF1EB] px-1.5 py-0.5 font-medium text-[#B44214]">
              어려운 어휘
            </span>
            <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-medium text-[#065F46]">
              보존 핵심어
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div>
            <div className="text-[11px] font-bold text-[#565E5A]">원문 제목</div>
            <div className="mt-1 text-base font-bold text-[#1F2421]">
              {project.diagnosis.documentTitle}
            </div>
          </div>

          <div className="space-y-3 text-sm leading-7 text-[#2A302D]">
            {project.diagnosis.passages.map((p, idx) => (
              <p key={idx} className="rounded-xl border border-[#E6E2DA] bg-white p-4">
                <MathText
                  text={p}
                  highlightDifficultTerms={difficultList}
                  highlightPreservedTerms={project.diagnosis.preservedTerms}
                />
              </p>
            ))}
          </div>

          {/* Original questions */}
          {project.diagnosis.questions.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-[#565E5A]">원본 문항</div>
              {project.diagnosis.questions.map((q, idx) => (
                <div key={idx} className="rounded-xl border border-[#E6E2DA] bg-white p-3.5 text-sm">
                  <span className="mr-1.5 font-bold text-[#1F5E5B]">{q.no}.</span>
                  <MathText
                    text={q.prompt}
                    highlightDifficultTerms={difficultList}
                    highlightPreservedTerms={project.diagnosis.preservedTerms}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Difficult term table */}
          {project.diagnosis.difficultTerms.length > 0 && (
            <div className="rounded-xl border border-[#FDBA74]/60 bg-[#FFF7F3] p-4">
              <div className="mb-2 text-xs font-bold text-[#B44214]">
                진단된 어려운 어휘 ({project.diagnosis.difficultTerms.length}개)
              </div>
              <div className="space-y-1.5 text-xs">
                {project.diagnosis.difficultTerms.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 ring-1 ring-[#FED7AA]"
                  >
                    <span className="font-bold text-[#B44214]">{d.term}</span>
                    <span className="text-[#565E5A]">→ {d.easySuggestion}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Right Column: Level 1/2/3 Tabs + Edit / A4 Preview */}
      <section className="flex min-h-0 flex-col bg-[#F1EFE9] lg:col-span-7 lg:overflow-hidden">
        {/* Level Switcher & View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2DA] bg-white px-4 py-2.5">
          <div className="flex items-center gap-1" role="tablist" aria-label="활동지 난이도 선택">
            {([1, 2, 3] as WorksheetLevelNumber[]).map((lvl) => {
              const info = LEVEL_TEACHER_LABELS[lvl];
              const isSelected = activeLevel === lvl;
              const styleActive =
                lvl === 1
                  ? 'border-[#334155] bg-[#F1F5F9] text-[#1E293B]'
                  : lvl === 2
                    ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#1F5E5B] bg-[#CCFBF1] text-[#115E59]';
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectLevel(lvl)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    isSelected
                      ? styleActive
                      : 'border-[#E6E2DA] bg-white text-[#565E5A] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <span className="font-mono">{info.badge}</span>
                  <span>{info.short}</span>
                  <span className="hidden 2xl:inline font-medium opacity-80">{info.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center rounded-lg border border-[#E6E2DA] bg-[#FAF9F6] p-0.5">
            <button
              type="button"
              onClick={() => setRightMode('preview')}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                rightMode === 'preview'
                  ? 'bg-white text-[#1F2421] shadow-xs'
                  : 'text-[#565E5A] hover:text-[#1F2421]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> A4 미리보기
            </button>
            <button
              type="button"
              onClick={() => setRightMode('edit')}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                rightMode === 'edit'
                  ? 'bg-white text-[#1F2421] shadow-xs'
                  : 'text-[#565E5A] hover:text-[#1F2421]'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" /> 문장 편집
            </button>
          </div>
        </div>

        {/* Spec strip */}
        <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-[#FAF9F6] px-4 py-1.5 text-[11px] text-[#565E5A]">
          <span>
            현재 출력 규격: <strong className="text-[#1F2421]">{LEVEL_TEACHER_LABELS[activeLevel].spec}</strong>
          </span>
          <span className="hidden sm:inline">
            굵은 강조(<code className="rounded bg-white px-1">**단어**</code>) · 수식(
            <code className="rounded bg-white px-1">$2^3$</code>) 지원
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {rightMode === 'preview' ? (
            <WorksheetA4Sheet
              worksheet={activeWs}
              commonTitle={commonTitle}
              antiStigmaMode={project.config.supportProfile.antiStigmaMode}
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xs sm:p-6">
              {/* Shared Title & Objective */}
              <div className="rounded-xl border border-[#1F5E5B]/25 bg-[#EAF3F2]/40 p-4">
                <div className="mb-2 text-[11px] font-bold text-[#1F5E5B]">
                  공통 제목 · 학습 목표 (낙인 방지: Level 1·2·3 동시 반영)
                </div>
                <input
                  type="text"
                  value={commonTitle}
                  onChange={(e) => onUpdateCommonTitle(e.target.value)}
                  aria-label="공통 제목"
                  className="w-full rounded-lg border border-[#D6D1C7] bg-white px-3 py-2 text-sm font-bold text-[#1F2421] focus:border-[#1F5E5B] focus:outline-none"
                />
                <input
                  type="text"
                  value={activeWs.learningObjective}
                  onChange={(e) => onUpdateCommonObjective(e.target.value)}
                  aria-label="공통 학습 목표"
                  placeholder="오늘의 학습 목표"
                  className="mt-2 w-full rounded-lg border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs text-[#334155] focus:border-[#1F5E5B] focus:outline-none"
                />
              </div>

              {/* Glossary editor */}
              {(activeLevel !== 1 || activeWs.glossaryBox.length > 0) && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#92400E]">핵심 어휘 도우미 상자</h3>
                    <button
                      type="button"
                      onClick={() => onAddGlossary(activeLevel)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#FCD34D] bg-[#FFFBEB] px-2 py-1 text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                    >
                      <Plus className="h-3 w-3" /> 어휘 추가
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activeWs.glossaryBox.map((entry, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/60 p-2.5"
                      >
                        <input
                          type="text"
                          value={entry.term}
                          onChange={(e) =>
                            onUpdateGlossary(activeLevel, idx, { term: e.target.value })
                          }
                          placeholder="용어"
                          className="col-span-3 rounded border border-[#FCD34D] bg-white px-2 py-1.5 text-xs font-bold text-[#92400E]"
                        />
                        <input
                          type="text"
                          value={entry.easyMeaning}
                          onChange={(e) =>
                            onUpdateGlossary(activeLevel, idx, { easyMeaning: e.target.value })
                          }
                          placeholder="쉬운 말 풀이"
                          className="col-span-4 rounded border border-[#FCD34D] bg-white px-2 py-1.5 text-xs text-[#1F2421]"
                        />
                        <input
                          type="text"
                          value={entry.example}
                          onChange={(e) =>
                            onUpdateGlossary(activeLevel, idx, { example: e.target.value })
                          }
                          placeholder="예문"
                          className="col-span-4 rounded border border-[#FCD34D] bg-white px-2 py-1.5 text-xs text-[#565E5A]"
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveGlossary(activeLevel, idx)}
                          className="col-span-1 flex items-center justify-center self-center rounded p-1.5 text-[#B44214] hover:bg-[#FEE2E2]"
                          aria-label="어휘 삭제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Passages editor */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#1F5E5B]">지문 문단 편집</h3>
                {activeWs.passages.map((p, idx) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5"
                  >
                    <input
                      type="text"
                      value={p.heading ?? ''}
                      onChange={(e) =>
                        onUpdatePassage(activeLevel, idx, { heading: e.target.value })
                      }
                      placeholder="소제목 (선택)"
                      className="mb-2 w-full rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1F2421]"
                    />
                    <textarea
                      rows={4}
                      value={p.text}
                      onChange={(e) =>
                        onUpdatePassage(activeLevel, idx, { text: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#D6D1C7] bg-white px-3 py-2 text-sm leading-relaxed text-[#1F2421] focus:border-[#1F5E5B] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Questions editor */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#1F5E5B]">문항 · 보기 카드 · 힌트 편집</h3>
                {activeWs.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="space-y-2.5 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1F2421]">문항 {q.no}</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#565E5A]">
                        필기 칸 줄 수
                        <input
                          type="number"
                          min={1}
                          max={8}
                          value={q.answerLines}
                          onChange={(e) =>
                            onUpdateQuestion(activeLevel, idx, {
                              answerLines: Math.max(1, Math.min(8, Number(e.target.value) || 2)),
                            })
                          }
                          className="w-14 rounded border border-[#D6D1C7] bg-white px-1.5 py-0.5 text-center text-xs"
                        />
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={q.prompt}
                      onChange={(e) =>
                        onUpdateQuestion(activeLevel, idx, { prompt: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#D6D1C7] bg-white px-3 py-2 text-sm leading-relaxed text-[#1F2421]"
                    />
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#115E59]">
                        보기 단어 카드 (쉼표로 구분)
                      </label>
                      <input
                        type="text"
                        value={(q.wordBank ?? []).join(', ')}
                        onChange={(e) => {
                          const list = e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          onUpdateQuestion(activeLevel, idx, {
                            wordBank: list.length > 0 ? list : undefined,
                          });
                        }}
                        placeholder="예) 엽록체, 햇빛, 물, 이산화탄소"
                        className="w-full rounded-lg border border-[#99F6E4] bg-white px-2.5 py-1.5 text-xs text-[#1F2421]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#565E5A]">
                        생각 열기 / 단계별 힌트 (줄바꿈으로 구분)
                      </label>
                      <textarea
                        rows={2}
                        value={q.stepHints.join('\n')}
                        onChange={(e) =>
                          onUpdateQuestion(activeLevel, idx, {
                            stepHints: e.target.value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
