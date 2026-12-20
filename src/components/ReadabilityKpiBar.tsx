import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { ReadabilityComparison, WorksheetLevelNumber } from '../types/easyRead';

interface ReadabilityKpiBarProps {
  readability: ReadabilityComparison;
  activeLevel: WorksheetLevelNumber;
  antiStigmaMode: boolean;
}

export function ReadabilityKpiBar({
  readability,
  activeLevel,
  antiStigmaMode,
}: ReadabilityKpiBarProps) {
  const { source, levels } = readability;
  const active = levels[activeLevel];
  const avgDiffPct =
    source.avgWordsPerSentence > 0
      ? Math.round(
          ((source.avgWordsPerSentence - active.avgWordsPerSentence) /
            source.avgWordsPerSentence) *
            100,
        )
      : 0;

  return (
    <div className="no-print border-b border-[#E6E2DA] bg-white px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3">
        {/* Metric 1: Avg sentence length */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3.5 py-2">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">
              평균 문장 길이 ({active.label})
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-[#1F2421] tabular-nums">
              <span className="text-[#787F7B] line-through decoration-[#CBD5E1]">
                {source.avgWordsPerSentence}어절
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1F5E5B]" />
              <span className="text-[#1F5E5B]">{active.avgWordsPerSentence}어절</span>
              {avgDiffPct > 0 && (
                <span className="rounded bg-[#EAF3F2] px-1.5 py-0.5 text-[11px] font-bold text-[#1F5E5B]">
                  -{avgDiffPct}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Metric 2: Long sentences (>= 20 words) */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3.5 py-2">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">긴 복문 (20어절 이상)</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-[#1F2421] tabular-nums">
              <span className="text-[#787F7B]">{source.longSentenceCount}개</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1F5E5B]" />
              <span
                className={
                  active.longSentenceCount === 0 ? 'text-[#065F46]' : 'text-[#B44214]'
                }
              >
                {active.longSentenceCount}개
              </span>
            </div>
          </div>
        </div>

        {/* Metric 3: Difficult terms reduction */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3.5 py-2">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">어려운 어휘 감소율</div>
            <div className="mt-0.5 text-sm font-bold text-[#1F2421] tabular-nums">
              {source.difficultTermCount}개 → {active.difficultTermCount}개{' '}
              <span className="rounded bg-[#FFF1EB] px-1.5 py-0.5 text-[11px] font-bold text-[#B44214]">
                -{active.difficultTermReductionPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Metric 4: Curriculum terms preservation */}
        <div className="flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2">
          <CheckCircle2 className="h-4 w-4 text-[#065F46]" />
          <div>
            <div className="text-[10px] font-semibold text-[#065F46]">
              성취기준 핵심 용어 보존
            </div>
            <div className="text-sm font-bold text-[#065F46] tabular-nums">
              {active.preservedTermRatePct}% ({active.preservedTermsFound}/{active.preservedTermsTotal})
            </div>
          </div>
        </div>

        {/* Anti-stigma live status pill */}
        <div className="ml-auto hidden items-center gap-1.5 rounded-full border border-[#E6E2DA] bg-white px-3 py-1.5 text-xs font-medium text-[#565E5A] xl:flex">
          <ShieldCheck className="h-4 w-4 text-[#1F5E5B]" />
          {antiStigmaMode ? (
            <span>
              낙인 방지 ON · 기호만 표시 (<span className="font-mono text-[#1F2421]">● ◐ ○</span>)
            </span>
          ) : (
            <span>낙인 방지 미세기호 꺼짐</span>
          )}
        </div>
      </div>
    </div>
  );
}
