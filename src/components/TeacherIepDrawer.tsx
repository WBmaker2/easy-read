import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  FileCheck2,
  GraduationCap,
  MessageSquareQuote,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { EasyReadProject } from '../types/easyRead';
import { MathText } from './MathText';

interface TeacherIepDrawerProps {
  isOpen: boolean;
  project: EasyReadProject;
  onClose: () => void;
}

export function TeacherIepDrawer({ isOpen, project, onClose }: TeacherIepDrawerProps) {
  const [tab, setTab] = useState<'tips' | 'rubric'>('tips');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { teacherGuide, diagnosis } = project;

  if (!isOpen) return null;

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      // ignore
    }
  };

  return (
    <aside
      className="no-print flex h-full w-full flex-col border-l border-[#E6E2DA] bg-[#FAF9F6] lg:w-[360px] lg:shrink-0 lg:overflow-hidden"
      aria-label="교사용 개별화 지도 팁"
    >
      <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-[#1F5E5B]" />
          <h2 className="text-sm font-bold text-[#1F2421]">교사용 IEP · 정답·루브릭</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[#565E5A] hover:bg-[#F3F1EC]"
          aria-label="지도 팁 패널 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tab switcher */}
      <div className="grid grid-cols-2 gap-1 border-b border-[#E6E2DA] bg-white px-3 py-2">
        <button
          type="button"
          onClick={() => setTab('tips')}
          className={`rounded-lg py-1.5 text-xs font-bold transition ${
            tab === 'tips'
              ? 'bg-[#EAF3F2] text-[#1F5E5B]'
              : 'text-[#565E5A] hover:bg-[#FAF9F6]'
          }`}
        >
          지도 팁 · 발문
        </button>
        <button
          type="button"
          onClick={() => setTab('rubric')}
          className={`rounded-lg py-1.5 text-xs font-bold transition ${
            tab === 'rubric'
              ? 'bg-[#EAF3F2] text-[#1F5E5B]'
              : 'text-[#565E5A] hover:bg-[#FAF9F6]'
          }`}
        >
          정답 · 루브릭 · 세특
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {tab === 'tips' ? (
          <>
            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="text-[11px] font-bold text-[#565E5A]">배부 시 미세 기호 안내 (교사 전용)</div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-xs">
                <div className="rounded-lg bg-[#F1F5F9] py-2">
                  <div className="font-mono text-sm font-bold text-[#334155]">●</div>
                  <div className="text-[10px] font-medium text-[#475569]">기본 (A)</div>
                </div>
                <div className="rounded-lg bg-[#FEF3C7] py-2">
                  <div className="font-mono text-sm font-bold text-[#92400E]">◐</div>
                  <div className="text-[10px] font-medium text-[#92400E]">쉬운읽기 (B)</div>
                </div>
                <div className="rounded-lg bg-[#CCFBF1] py-2">
                  <div className="font-mono text-sm font-bold text-[#115E59]">○</div>
                  <div className="text-[10px] font-medium text-[#115E59]">기초힌트 (C)</div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[#565E5A]">
                권장 글꼴 크기: <strong className="text-[#1F2421]">{teacherGuide.recommendedFontSizePt}pt</strong>
              </p>
            </section>

            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="text-[11px] font-bold text-[#565E5A]">보존한 성취기준 핵심 용어</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {diagnosis.preservedTerms.map((term) => (
                  <span
                    key={term}
                    className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-xs font-semibold text-[#065F46] ring-1 ring-[#A7F3D0]"
                  >
                    {term}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1F2421]">
                <Sparkles className="h-3.5 w-3.5 text-[#1F5E5B]" />
                수업 전 1분 준비 & 배부 팁
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-[#37413D]">
                {teacherGuide.oneMinutePrepTips.map((tip, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F5E5B]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1F2421]">
                <MessageSquareQuote className="h-3.5 w-3.5 text-[#1F5E5B]" />
                구두 비계 발문 카드
              </div>
              <div className="space-y-2">
                {teacherGuide.oralScaffoldingPrompts.map((prompt, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[#E6E2DA] bg-[#FAF9F6] p-2.5 text-xs leading-relaxed text-[#1F2421]"
                  >
                    <span>{prompt}</span>
                    <button
                      type="button"
                      onClick={() => void copyText(prompt, `p-${i}`)}
                      className="shrink-0 rounded p-1 text-[#565E5A] hover:bg-white hover:text-[#1F5E5B]"
                      title="발문 복사"
                    >
                      {copiedKey === `p-${i}` ? (
                        <Check className="h-3.5 w-3.5 text-[#065F46]" />
                      ) : (
                        <ClipboardCopy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1F2421]">
                <Code2 className="h-3.5 w-3.5 text-[#1F5E5B]" />
                가독성 교차 검산 요약
              </div>
              <p className="text-xs leading-relaxed text-[#565E5A]">
                {teacherGuide.verificationSummary}
              </p>
              {teacherGuide.codeExecutionReport && (
                <details className="mt-2.5">
                  <summary className="cursor-pointer text-[11px] font-semibold text-[#1F5E5B]">
                    Python Code Execution 실행 기록 보기
                  </summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-[#1F2421] p-2.5 text-[10px] leading-relaxed text-[#E6E2DA]">
                    {teacherGuide.codeExecutionReport}
                  </pre>
                </details>
              )}
            </section>
          </>
        ) : (
          <>
            {/* Answer Keys */}
            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1F2421]">
                <FileCheck2 className="h-3.5 w-3.5 text-[#1F5E5B]" />
                단계별 모범 답안
              </div>
              {teacherGuide.answerKeys && teacherGuide.answerKeys.length > 0 ? (
                <div className="space-y-2.5">
                  {teacherGuide.answerKeys.map((ak) => (
                    <div
                      key={ak.no}
                      className="rounded-lg border border-[#E6E2DA] bg-[#FAF9F6] p-2.5 text-xs"
                    >
                      <div className="mb-1.5 font-bold text-[#1F2421]">문항 {ak.no}</div>
                      <div className="space-y-1 text-[11px] leading-relaxed">
                        <div>
                          <span className="font-bold text-[#334155]">● L1:</span>{' '}
                          <MathText text={ak.level1Answer} />
                        </div>
                        <div>
                          <span className="font-bold text-[#92400E]">◐ L2:</span>{' '}
                          <MathText text={ak.level2Answer} />
                        </div>
                        <div>
                          <span className="font-bold text-[#115E59]">○ L3:</span>{' '}
                          <MathText text={ak.level3Answer} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#565E5A]">생성된 모범 답안이 없습니다.</p>
              )}
            </section>

            {/* Rubric */}
            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1F2421]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#065F46]" />
                과정중심평가 루브릭
              </div>
              {teacherGuide.rubricRows && teacherGuide.rubricRows.length > 0 ? (
                <div className="space-y-2.5">
                  {teacherGuide.rubricRows.map((rb, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#E6E2DA] bg-[#FAF9F6] p-2.5 text-[11px] leading-relaxed"
                    >
                      <div className="mb-1 text-xs font-bold text-[#1F5E5B]">{rb.criterion}</div>
                      <div>
                        <strong className="text-[#065F46]">잘함:</strong> {rb.high}
                      </div>
                      <div>
                        <strong className="text-[#92400E]">보통:</strong> {rb.mid}
                      </div>
                      <div>
                        <strong className="text-[#475569]">지원:</strong> {rb.support}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#565E5A]">등록된 루브릭이 없습니다.</p>
              )}
            </section>

            {/* Observation Drafts */}
            <section className="rounded-xl border border-[#E6E2DA] bg-white p-3.5">
              <div className="mb-2 text-xs font-bold text-[#1F2421]">
                세특 / 관찰 메모 초안 (클릭 복사)
              </div>
              {teacherGuide.observationDrafts && teacherGuide.observationDrafts.length > 0 ? (
                <div className="space-y-2">
                  {teacherGuide.observationDrafts.map((draft, i) => (
                    <div
                      key={i}
                      className="flex items-start justify-between gap-2 rounded-lg border border-[#E6E2DA] bg-[#FAF9F6] p-2.5 text-xs leading-relaxed text-[#1F2421]"
                    >
                      <span>{draft}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(draft, `o-${i}`)}
                        className="shrink-0 rounded p-1 text-[#565E5A] hover:bg-white hover:text-[#1F5E5B]"
                        title="관찰 메모 복사"
                      >
                        {copiedKey === `o-${i}` ? (
                          <Check className="h-3.5 w-3.5 text-[#065F46]" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#565E5A]">
                  {teacherGuide.checkPoints.join(' / ')}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
