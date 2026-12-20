import katex from 'katex';
import type { ReactNode } from 'react';
import { parseInlineSegments } from '../services/hwpx/mathToHwpxConverter';

interface MathTextProps {
  text: string;
  /** Optional list of difficult terms to highlight in soft peach (used in source panel) */
  highlightDifficultTerms?: string[];
  /** Optional list of curriculum preserved terms to highlight in sage-green */
  highlightPreservedTerms?: string[];
  className?: string;
}

function renderLatexHtml(latex: string): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      strict: 'ignore',
    });
  } catch {
    return latex;
  }
}

function applyTermHighlights(
  plain: string,
  difficultTerms: string[],
  preservedTerms: string[],
  keyPrefix: string,
): ReactNode[] {
  const tokens: Array<{ term: string; kind: 'difficult' | 'preserved' }> = [
    ...preservedTerms.filter(Boolean).map((t) => ({ term: t, kind: 'preserved' as const })),
    ...difficultTerms.filter(Boolean).map((t) => ({ term: t, kind: 'difficult' as const })),
  ].sort((a, b) => b.term.length - a.term.length);

  if (tokens.length === 0) return [plain];

  const escaped = tokens.map((t) => t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = plain.split(re);

  return parts.map((part, idx) => {
    const matched = tokens.find((t) => t.term === part);
    if (!matched) return part;
    if (matched.kind === 'preserved') {
      return (
        <mark
          key={`${keyPrefix}-p-${idx}`}
          className="rounded bg-[#ECFDF5] px-1 py-0.5 font-semibold text-[#065F46] ring-1 ring-[#A7F3D0]"
          title="성취기준 보존 핵심 용어"
        >
          {part}
        </mark>
      );
    }
    return (
      <mark
        key={`${keyPrefix}-d-${idx}`}
        className="rounded bg-[#FFF1EB] px-1 py-0.5 text-[#B44214] underline decoration-[#FDBA74] decoration-2 underline-offset-2"
        title="어려운 어휘 (순화 대상)"
      >
        {part}
      </mark>
    );
  });
}

export function MathText({
  text,
  highlightDifficultTerms = [],
  highlightPreservedTerms = [],
  className,
}: MathTextProps) {
  const segments = parseInlineSegments(text);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'math') {
          return (
            <span
              key={`m-${idx}`}
              className="mx-0.5 inline-block align-baseline"
              dangerouslySetInnerHTML={{ __html: renderLatexHtml(seg.value) }}
            />
          );
        }
        if (seg.type === 'bold') {
          return (
            <strong
              key={`b-${idx}`}
              className="font-bold text-[#0F172A] underline decoration-[#99F6E4] decoration-2 underline-offset-2"
            >
              {seg.value}
            </strong>
          );
        }
        if (highlightDifficultTerms.length > 0 || highlightPreservedTerms.length > 0) {
          return (
            <span key={`t-${idx}`}>
              {applyTermHighlights(
                seg.value,
                highlightDifficultTerms,
                highlightPreservedTerms,
                `t-${idx}`,
              )}
            </span>
          );
        }
        return <span key={`t-${idx}`}>{seg.value}</span>;
      })}
    </span>
  );
}
