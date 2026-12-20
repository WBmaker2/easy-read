import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { auditAllLevelsAntiStigma } from '../services/quality/antiStigmaGuard';
import type { EasyReadProject, WorksheetLevelNumber } from '../types/easyRead';

interface ReadabilityKpiBarProps {
  project: EasyReadProject;
  activeLevel: WorksheetLevelNumber;
}

export function ReadabilityKpiBar({ project, activeLevel }: ReadabilityKpiBarProps) {
  const [showChart, setShowChart] = useState(false);
  const { readability, worksheets, config } = project;
  const { source, levels } = readability;
  const active = levels[activeLevel];
  const audit = auditAllLevelsAntiStigma(worksheets);

  const avgDiffPct =
    source.avgWordsPerSentence > 0
      ? Math.round(
          ((source.avgWordsPerSentence - active.avgWordsPerSentence) /
            source.avgWordsPerSentence) *
            100,
        )
      : 0;

  const allSeries = [source, levels[1], levels[2], levels[3]];
  const maxAvg = Math.max(1, ...allSeries.map((m) => m.avgWordsPerSentence));

  return (
    <div className="no-print relative border-b border-[#E6E2DA] bg-white px-4 py-2.5 sm:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2.5">
        {/* Metric 1: Avg sentence length */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-1.5">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">
              평균 문장 길이 ({active.label})
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#1F2421] tabular-nums sm:text-sm">
              <span className="text-[#787F7B] line-through decoration-[#CBD5E1]">
                {source.avgWordsPerSentence}어절
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1F5E5B]" />
              <span className="text-[#1F5E5B]">{active.avgWordsPerSentence}어절</span>
              {avgDiffPct > 0 && (
                <span className="rounded bg-[#EAF3F2] px-1.5 py-0.5 text-[10px] font-bold text-[#1F5E5B]">
                  -{avgDiffPct}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Metric 2: Long sentences */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-1.5">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">긴 복문 (20+)</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#1F2421] tabular-nums sm:text-sm">
              <span className="text-[#787F7B]">{source.longSentenceCount}개</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1F5E5B]" />
              <span className={active.longSentenceCount === 0 ? 'text-[#065F46]' : 'text-[#B44214]'}>
                {active.longSentenceCount}개
              </span>
            </div>
          </div>
        </div>

        {/* Metric 3: Complex connector density */}
        <div className="hidden items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-1.5 md:flex">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">복문 접속어</div>
            <div className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[#1F2421] tabular-nums sm:text-sm">
              <span className="text-[#787F7B]">{source.connectorCount}회</span>
              <ArrowRight className="h-3 w-3 text-[#1F5E5B]" />
              <span className="text-[#1F5E5B]">{active.connectorCount}회</span>
            </div>
          </div>
        </div>

        {/* Metric 4: Difficult terms reduction */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-1.5">
          <div>
            <div className="text-[10px] font-semibold text-[#565E5A]">어려운 어휘</div>
            <div className="mt-0.5 text-xs font-bold text-[#1F2421] tabular-nums sm:text-sm">
              {source.difficultTermCount}→{active.difficultTermCount}개{' '}
              <span className="rounded bg-[#FFF1EB] px-1.5 py-0.5 text-[10px] font-bold text-[#B44214]">
                -{active.difficultTermReductionPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Metric 5: Preserved terms */}
        <div
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 ${
            active.preservedTermRatePct === 100
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]'
          }`}
        >
          {active.preservedTermRatePct === 100 ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <div>
            <div className="text-[10px] font-semibold">성취기준 핵심 용어</div>
            <div className="text-xs font-bold tabular-nums sm:text-sm">
              {active.preservedTermRatePct}% ({active.preservedTermsFound}/{active.preservedTermsTotal})
            </div>
          </div>
        </div>

        {/* 4-Way Comparison Bar Toggle */}
        <button
          type="button"
          onClick={() => setShowChart((s) => !s)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
            showChart
              ? 'border-[#1F5E5B] bg-[#EAF3F2] text-[#1F5E5B]'
              : 'border-[#E6E2DA] bg-white text-[#565E5A] hover:bg-[#FAF9F6]'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          3단계 비교 그래프
        </button>

        {/* Anti-stigma full-field audit badge */}
        <div
          className={`ml-auto hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold xl:flex ${
            audit.isCompliant
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {audit.isCompliant
            ? `낙인 표현 0건 검증됨 ${config.supportProfile.antiStigmaMode ? '(● ◐ ○)' : ''}`
            : `낙인 표현 ${audit.findings.length}건 감지`}
        </div>
      </div>

      {/* Expandable 4-Way Horizontal Bar Chart */}
      {showChart && (
        <div className="mx-auto mt-2.5 max-w-[1600px] rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5">
          <div className="mb-2 text-[11px] font-bold text-[#1F2421]">
            원문 vs Level 1·2·3 평균 문장 길이 비교 (어절/문장, 짧을수록 읽기 부담 감소)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {allSeries.map((m) => {
              const widthPct = Math.max(8, Math.round((m.avgWordsPerSentence / maxAvg) * 100));
              const barColor =
                m.level === 3
                  ? 'bg-[#1F5E5B]'
                  : m.level === 2
                    ? 'bg-[#D97706]'
                    : m.level === 1
                      ? 'bg-[#475569]'
                      : 'bg-[#94A3B8]';
              return (
                <div key={m.label} className="rounded-lg border border-[#E6E2DA] bg-white p-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#1F2421]">
                    <span>{m.label}</span>
                    <span className="tabular-nums">{m.avgWordsPerSentence}어절</span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#F1EFE9]">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#565E5A] tabular-nums">
                    <span>긴 문장 {m.longSentenceCount}개</span>
                    <span>접속어 {m.connectorCount}회</span>
                    <span>핵심어 {m.preservedTermRatePct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
