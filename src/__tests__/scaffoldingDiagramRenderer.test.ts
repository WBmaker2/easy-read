import { describe, expect, it } from 'vitest';
import {
  buildConceptFlowSvg,
  buildStepFlowchartSvg,
} from '../services/visual/scaffoldingDiagramRenderer';

describe('scaffoldingDiagramRenderer', () => {
  it('builds a valid SVG flowchart from Level 3 step hints', () => {
    const svg = buildStepFlowchartSvg(
      ['1단계: 핵심 단어 찾기', '2단계: 보기에서 고르기 & <빈칸> 채우기'],
      { title: '풀이 단계 순서도' },
    );
    expect(svg).toContain('<svg');
    expect(svg).toContain('풀이 단계 순서도');
    expect(svg).toContain('1단계');
    expect(svg).toContain('2단계');
    // XML escaping check
    expect(svg).toContain('&amp;');
    expect(svg).toContain('&lt;빈칸&gt;');
  });

  it('builds a concept flow SVG from preserved curriculum terms', () => {
    const svg = buildConceptFlowSvg(['광합성', '엽록체', '증산 작용', '기공']);
    expect(svg).toContain('<svg');
    expect(svg).toContain('핵심 개념 흐름');
    expect(svg).toContain('광합성');
    expect(svg).toContain('기공');
  });

  it('returns empty string when fewer than 2 concept terms exist', () => {
    expect(buildConceptFlowSvg(['하나만'])).toBe('');
    expect(buildStepFlowchartSvg([])).toBe('');
  });
});
