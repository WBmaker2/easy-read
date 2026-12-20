import JSZip from 'jszip';
import type { AdaptedWorksheetLevel, EasyReadProject, WorksheetLevelNumber } from '../../types/easyRead';
import { auditAndSanitizeWorksheet, cleanStigmaText } from '../quality/antiStigmaGuard';
import { MIMETYPE_CONTENT } from './templates/containerXml';
import { escapeXml } from './xmlEscape';

export interface WorksheetTemplatePlaceholder {
  token: string;
  label: string;
  description: string;
}

export const SUPPORTED_WORKSHEET_PLACEHOLDERS: WorksheetTemplatePlaceholder[] = [
  { token: '{{제목}}', label: '공통 제목', description: '낙인 방지 공통 학습지 제목' },
  { token: '{{학습목표}}', label: '학습 목표', description: '오늘의 학습 목표 1문장' },
  { token: '{{어휘도우미}}', label: '어휘 도우미', description: '핵심 용어 및 쉬운 말 풀이 목록' },
  { token: '{{본문}}', label: '지문 · 표', description: '단계별 지문 문단 및 표 내용' },
  { token: '{{문항}}', label: '활동 문항', description: '문항, 보기 카드, 단계별 힌트' },
  { token: '{{기호}}', label: '미세 기호', description: '교사 구분용 미세 기호(● / ◐ / ○)' },
];

export interface SchoolTemplatePatchResult {
  bytes: Uint8Array;
  mode: 'placeholder' | 'append';
  replacedTokens: string[];
}

function buildWorksheetTextValues(
  worksheet: AdaptedWorksheetLevel,
  commonTitle: string,
  antiStigmaMode: boolean,
): Record<string, string> {
  const glossaryText =
    worksheet.glossaryBox.length > 0
      ? worksheet.glossaryBox
          .map((g) => `• ${g.term}: ${g.easyMeaning}${g.example ? ` (예: ${g.example})` : ''}`)
          .join('\n')
      : '';

  const passageText = worksheet.passages
    .map((p) => {
      const blocks: string[] = [];
      if (p.heading) blocks.push(p.heading);
      blocks.push(p.text.replace(/\*\*/g, ''));
      if (p.table && p.table.headers.length > 0) {
        if (p.table.caption) blocks.push(`[표: ${p.table.caption}]`);
        blocks.push(p.table.headers.join(' | '));
        for (const r of p.table.rows) {
          blocks.push(r.join(' | '));
        }
      }
      return blocks.join('\n');
    })
    .join('\n\n');

  const questionText = worksheet.questions
    .map((q) => {
      const lines = [`${q.no}. ${q.prompt.replace(/\*\*/g, '')}`];
      if (q.wordBank && q.wordBank.length > 0) {
        lines.push(`<보기> ${q.wordBank.join(' / ')}`);
      }
      for (const h of q.stepHints) {
        lines.push(`  - ${h}`);
      }
      lines.push('');
      return lines.join('\n');
    })
    .join('\n');

  return {
    '{{제목}}': commonTitle,
    '{{학습목표}}': worksheet.learningObjective,
    '{{어휘도우미}}': glossaryText,
    '{{본문}}': passageText,
    '{{문항}}': questionText,
    '{{기호}}': antiStigmaMode ? worksheet.discreteMarker : '',
  };
}

/**
 * Replaces placeholders even when Hancom Hangul fragmented a token like `{{제목}}`
 * across multiple `<hp:t>` runs inside one `<hp:p>` paragraph.
 */
function replacePlaceholdersInXml(
  sectionXml: string,
  valueMap: Record<string, string>,
): { xml: string; replacedTokens: string[] } {
  const replaced = new Set<string>();
  let updated = sectionXml;

  // Pass 1: direct hit inside a single text node
  for (const [token, value] of Object.entries(valueMap)) {
    if (updated.includes(token)) {
      updated = updated.split(token).join(escapeXml(value));
      replaced.add(token);
    }
  }

  // Pass 2: coalesced fragmented runs per paragraph
  updated = updated.replace(
    /<(?:[a-zA-Z0-9_-]+:)?p\b[^>]*>[\s\S]*?<\/(?:[a-zA-Z0-9_-]+:)?p>/g,
    (paraXml) => {
      if (!paraXml.includes('{{') || !paraXml.includes('}}')) return paraXml;
      const tMatches = [
        ...paraXml.matchAll(
          /(<(?:[a-zA-Z0-9_-]+:)?t(?:\s[^>]*)?>)([\s\S]*?)(<\/(?:[a-zA-Z0-9_-]+:)?t>)/g,
        ),
      ];
      if (tMatches.length <= 1) return paraXml;

      let combined = tMatches.map((m) => m[2]).join('');
      let changed = false;
      for (const [token, value] of Object.entries(valueMap)) {
        if (combined.includes(token)) {
          combined = combined.split(token).join(escapeXml(value));
          replaced.add(token);
          changed = true;
        }
      }
      if (!changed) return paraXml;

      let idx = 0;
      return paraXml.replace(
        /(<(?:[a-zA-Z0-9_-]+:)?t(?:\s[^>]*)?>)([\s\S]*?)(<\/(?:[a-zA-Z0-9_-]+:)?t>)/g,
        (_full, openTag: string, _content: string, closeTag: string) => {
          const out = idx === 0 ? `${openTag}${combined}${closeTag}` : `${openTag}${closeTag}`;
          idx += 1;
          return out;
        },
      );
    },
  );

  return { xml: updated, replacedTokens: Array.from(replaced) };
}

function buildSimpleAppendParagraphs(
  worksheet: AdaptedWorksheetLevel,
  commonTitle: string,
  antiStigmaMode: boolean,
): string {
  let id = 880000;
  const p = (text: string) =>
    `  <hp:p id="${id++}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0"><hp:t>${escapeXml(text)}</hp:t></hp:run></hp:p>`;

  const lines: string[] = [];
  lines.push(p(''));
  lines.push(p(`■ ${commonTitle}`));
  lines.push(p('학년: ______   반: ______   번호: ______   이름: ______________'));
  if (worksheet.learningObjective) {
    lines.push(p(`오늘의 학습 목표: ${worksheet.learningObjective}`));
  }
  lines.push(p(''));

  if (worksheet.glossaryBox.length > 0) {
    lines.push(p('[핵심 어휘 도우미]'));
    for (const g of worksheet.glossaryBox) {
      lines.push(p(`• ${g.term}: ${g.easyMeaning}${g.example ? ` (예: ${g.example})` : ''}`));
    }
    lines.push(p(''));
  }

  lines.push(p('[함께 읽어 보기]'));
  for (const passage of worksheet.passages) {
    if (passage.heading) lines.push(p(passage.heading));
    for (const line of passage.text.split(/\n+/).filter(Boolean)) {
      lines.push(p(line.replace(/\*\*/g, '')));
    }
    if (passage.table && passage.table.headers.length > 0) {
      if (passage.table.caption) lines.push(p(`표) ${passage.table.caption}`));
      lines.push(p(passage.table.headers.join(' | ')));
      for (const r of passage.table.rows) lines.push(p(r.join(' | ')));
    }
    lines.push(p(''));
  }

  lines.push(p('[생각 다지기 활동]'));
  for (const q of worksheet.questions) {
    lines.push(p(`${q.no}. ${q.prompt.replace(/\*\*/g, '').replace(/\n+/g, ' ')}`));
    if (q.wordBank && q.wordBank.length > 0) {
      lines.push(p(`<보기> ${q.wordBank.join('   ')}`));
    }
    for (const h of q.stepHints) lines.push(p(`  • ${h}`));
    for (let i = 0; i < Math.max(1, q.answerLines); i++) {
      lines.push(p('________________________________________________'));
    }
    lines.push(p(''));
  }

  if (antiStigmaMode) {
    lines.push(p(worksheet.discreteMarker));
  }

  return lines.join('\n');
}

/**
 * Patches an existing school `.hwpx` template (logo, header, footer, margins, styles intact)
 * with EasyRead's anti-stigma adapted content for the requested level.
 */
export async function patchSchoolTemplateHwpx(
  templateBytes: ArrayBuffer | Uint8Array,
  project: EasyReadProject,
  level: WorksheetLevelNumber,
): Promise<SchoolTemplatePatchResult> {
  const sourceZip = await JSZip.loadAsync(templateBytes);
  const sectionFile = sourceZip.file('Contents/section0.xml');
  if (!sectionFile) {
    throw new Error('올바른 학교 양식 HWPX 파일이 아닙니다 (Contents/section0.xml 누락).');
  }

  const commonTitle = cleanStigmaText(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  ).text;
  const { cleanWorksheet } = auditAndSanitizeWorksheet(project.worksheets[level], commonTitle);

  const originalSectionXml = await sectionFile.async('string');
  const valueMap = buildWorksheetTextValues(
    cleanWorksheet,
    commonTitle,
    project.config.supportProfile.antiStigmaMode,
  );

  const replaceRes = replacePlaceholdersInXml(originalSectionXml, valueMap);
  let finalSectionXml = replaceRes.xml;
  let mode: 'placeholder' | 'append' = 'placeholder';

  if (replaceRes.replacedTokens.length === 0) {
    mode = 'append';
    const closeIdx = finalSectionXml.lastIndexOf('</hs:sec>');
    if (closeIdx < 0) {
      throw new Error('양식 section0.xml 구조를 인식할 수 없습니다.');
    }
    const appended = buildSimpleAppendParagraphs(
      cleanWorksheet,
      commonTitle,
      project.config.supportProfile.antiStigmaMode,
    );
    finalSectionXml = `${finalSectionXml.slice(0, closeIdx)}\n${appended}\n${finalSectionXml.slice(closeIdx)}`;
  }

  // Rebuild ZIP ensuring `mimetype` is written FIRST with STORE
  const outZip = new JSZip();
  outZip.file('mimetype', MIMETYPE_CONTENT, { compression: 'STORE' });

  for (const [entryPath, zipEntry] of Object.entries(sourceZip.files)) {
    if (zipEntry.dir || entryPath === 'mimetype') continue;
    if (entryPath === 'Contents/section0.xml') {
      outZip.file(entryPath, finalSectionXml);
    } else {
      const content = await zipEntry.async('uint8array');
      outZip.file(entryPath, content);
    }
  }

  const bytes = await outZip.generateAsync({
    type: 'uint8array',
    mimeType: MIMETYPE_CONTENT,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    bytes,
    mode,
    replacedTokens: replaceRes.replacedTokens,
  };
}
