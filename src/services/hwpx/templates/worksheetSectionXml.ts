import type { AdaptedWorksheetLevel, EasyReadProject } from '../../../types/easyRead';
import { buildInlineEquationRunXml, parseInlineSegments } from '../mathToHwpxConverter';
import { escapeXml } from '../xmlEscape';

// A4 standard dimensions in HWPUNIT (1mm ≈ 283.465 hwpunit)
const A4_WIDTH = 59528;
const A4_HEIGHT = 84188;
const MARGIN_LEFT = 5102; // 18mm
const MARGIN_RIGHT = 5102; // 18mm
const MARGIN_TOP = 4535; // 16mm
const MARGIN_BOTTOM = 3402; // 12mm
const PRINTABLE_WIDTH = A4_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 49324

function normalizeColumnWidths(weights: number[], totalWidth = PRINTABLE_WIDTH): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.floor((w / sum) * totalWidth));
  widths[widths.length - 1] += totalWidth - widths.reduce((a, b) => a + b, 0);
  return widths;
}

interface RichParagraphCtx {
  nextId: () => number;
  bodyHeightHwp: number;
}

function buildRichRunsXml(
  text: string,
  baseCharPrId: number,
  boldCharPrId: number,
  ctx: RichParagraphCtx,
): string {
  const segments = parseInlineSegments(text);
  return segments
    .map((seg) => {
      if (seg.type === 'bold') {
        return `<hp:run charPrIDRef="${boldCharPrId}"><hp:t>${escapeXml(seg.value)}</hp:t></hp:run>`;
      }
      if (seg.type === 'math') {
        return buildInlineEquationRunXml(seg.value, {
          id: ctx.nextId(),
          charPrId: baseCharPrId,
          heightHwp: ctx.bodyHeightHwp,
        });
      }
      return `<hp:run charPrIDRef="${baseCharPrId}"><hp:t>${escapeXml(seg.value)}</hp:t></hp:run>`;
    })
    .join('');
}

function buildRichParagraphXml(
  text: string,
  paraPrId: number,
  baseCharPrId: number,
  boldCharPrId: number,
  ctx: RichParagraphCtx,
): string {
  return `  <hp:p id="${ctx.nextId()}" paraPrIDRef="${paraPrId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    ${buildRichRunsXml(text, baseCharPrId, boldCharPrId, ctx)}
  </hp:p>`;
}

interface TableCellDef {
  lines: string[];
  borderFillId: number;
  charPrId: number;
  boldCharPrId?: number;
  paraPrId: number;
  heightHwp: number;
  colSpan?: number;
  rowSpan?: number;
  header?: boolean;
  vertAlign?: 'TOP' | 'CENTER' | 'BOTTOM';
  padX?: number;
  padY?: number;
}

function buildTableBlockXml(
  colWeights: number[],
  rows: TableCellDef[][],
  ctx: RichParagraphCtx,
  options: { outMarginTop?: number; outMarginBottom?: number } = {},
): string {
  const colWidths = normalizeColumnWidths(colWeights, PRINTABLE_WIDTH);
  const tableId = ctx.nextId();
  const totalHeight = rows.reduce((sum, row) => sum + (row[0]?.heightHwp ?? 1400), 0);

  const rowsXml = rows
    .map((cells, rowIdx) => {
      let colCursor = 0;
      const cellsXml = cells
        .map((cell) => {
          const colSpan = cell.colSpan ?? 1;
          const rowSpan = cell.rowSpan ?? 1;
          const colAddr = colCursor;
          colCursor += colSpan;

          let cellWidth = 0;
          for (let k = 0; k < colSpan; k++) {
            cellWidth += colWidths[colAddr + k] ?? 0;
          }
          const padX = cell.padX ?? 260;
          const padY = cell.padY ?? 180;
          const lines = cell.lines.length > 0 ? cell.lines : [''];

          const parasXml = lines
            .map(
              (line) => `            <hp:p id="${ctx.nextId()}" paraPrIDRef="${cell.paraPrId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
              ${buildRichRunsXml(line, cell.charPrId, cell.boldCharPrId ?? cell.charPrId, ctx)}
            </hp:p>`,
            )
            .join('\n');

          return `        <hp:tc name="" header="${cell.header ? 1 : 0}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${cell.borderFillId}">
          <hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${cell.vertAlign ?? 'CENTER'}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
${parasXml}
          </hp:subList>
          <hp:cellAddr colAddr="${colAddr}" rowAddr="${rowIdx}"/>
          <hp:cellSpan colSpan="${colSpan}" rowSpan="${rowSpan}"/>
          <hp:cellSz width="${cellWidth}" height="${cell.heightHwp}"/>
          <hp:cellMargin left="${padX}" right="${padX}" top="${padY}" bottom="${padY}"/>
        </hp:tc>`;
        })
        .join('\n');

      return `      <hp:tr>\n${cellsXml}\n      </hp:tr>`;
    })
    .join('\n');

  return `  <hp:p id="${ctx.nextId()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:tbl id="${tableId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="${rows.length}" colCnt="${colWidths.length}" cellSpacing="0" borderFillIDRef="1" noAdjust="0">
        <hp:sz width="${PRINTABLE_WIDTH}" widthRelTo="ABSOLUTE" height="${totalHeight}" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="${options.outMarginTop ?? 140}" bottom="${options.outMarginBottom ?? 220}"/>
        <hp:inMargin left="0" right="0" top="0" bottom="0"/>
${rowsXml}
      </hp:tbl>
    </hp:run>
  </hp:p>`;
}

function buildSectionHeaderP(
  footerMarkerText: string,
  antiStigmaMode: boolean,
  ctx: RichParagraphCtx,
): string {
  const footerContent = antiStigmaMode
    ? `<hp:run charPrIDRef="6"><hp:t>- </hp:t><hp:ctrl><hp:autoNum num="1" numType="PAGE"><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar="" supscript="0"/></hp:autoNum></hp:ctrl><hp:t> -   </hp:t></hp:run><hp:run charPrIDRef="5"><hp:t>${escapeXml(footerMarkerText)}</hp:t></hp:run>`
    : `<hp:run charPrIDRef="6"><hp:t>- </hp:t><hp:ctrl><hp:autoNum num="1" numType="PAGE"><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar="" supscript="0"/></hp:autoNum></hp:ctrl><hp:t> -</hp:t></hp:run>`;

  return `  <hp:p id="${ctx.nextId()}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0">
        <hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>
        <hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>
        <hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>
        <hp:pagePr landscape="WIDELY" width="${A4_WIDTH}" height="${A4_HEIGHT}" gutterType="LEFT_ONLY">
          <hp:margin header="2835" footer="2268" gutter="0" left="${MARGIN_LEFT}" right="${MARGIN_RIGHT}" top="${MARGIN_TOP}" bottom="${MARGIN_BOTTOM}"/>
        </hp:pagePr>
      </hp:secPr>
      <hp:ctrl>
        <hp:footer id="1" applyPageType="BOTH">
          <hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="TOP" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
            <hp:p id="${ctx.nextId()}" paraPrIDRef="2" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
              ${footerContent}
            </hp:p>
          </hp:subList>
        </hp:footer>
      </hp:ctrl>
      <hp:t></hp:t>
    </hp:run>
  </hp:p>`;
}

/**
 * Builds the student handout `Contents/section0.xml`.
 *
 * ANTI-STIGMA RULE:
 * The title banner and the student identification table (`학년 / 반 / 번호 / 이름`)
 * are 100% identical across Level 1, 2, and 3. Only the tiny 8pt light-gray symbol
 * (`●`, `◐`, `○`) in the footer distinguishes levels for the teacher.
 */
export function buildStudentWorksheetSectionXml(
  worksheet: AdaptedWorksheetLevel,
  options: {
    commonTitle: string;
    antiStigmaMode: boolean;
  },
): string {
  let idCounter = 10;
  const ctx: RichParagraphCtx = {
    nextId: () => idCounter++,
    bodyHeightHwp: worksheet.fontSizePt * 100,
  };

  const parts: string[] = [];

  // 1. Section properties + subtle footer marker (8pt light gray)
  parts.push(buildSectionHeaderP(worksheet.discreteMarker, options.antiStigmaMode, ctx));

  // 2. Identical Anti-Stigma Title Banner (same styling & exact same text across L1/L2/L3)
  parts.push(
    buildTableBlockXml(
      [1],
      [
        [
          {
            lines: [options.commonTitle],
            borderFillId: 3,
            charPrId: 1,
            paraPrId: 1,
            heightHwp: 2600,
            padX: 340,
            padY: 260,
          },
        ],
      ],
      ctx,
      { outMarginTop: 0, outMarginBottom: 120 },
    ),
  );

  // 3. Identical Student Info Table (학년 / 반 / 번호 / 이름)
  parts.push(
    buildTableBlockXml(
      [1.1, 1.3, 0.9, 1.1, 0.9, 1.1, 1.0, 2.2],
      [
        [
          { lines: ['학년'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: ['반'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: ['번호'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: ['이름'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: 1450 },
        ],
      ],
      ctx,
      { outMarginTop: 40, outMarginBottom: 180 },
    ),
  );

  // 4. Learning objective line (identical content)
  if (worksheet.learningObjective.trim()) {
    parts.push(
      buildTableBlockXml(
        [1],
        [
          [
            {
              lines: [`**오늘의 학습 목표**  ${worksheet.learningObjective}`],
              borderFillId: 7,
              charPrId: 6,
              boldCharPrId: 3,
              paraPrId: 0,
              heightHwp: 1650,
              padX: 300,
              padY: 160,
            },
          ],
        ],
        ctx,
        { outMarginTop: 40, outMarginBottom: 260 },
      ),
    );
  }

  // 5. Optional Pale-Yellow Glossary Box (Level 2 & Level 3)
  if (worksheet.glossaryBox.length > 0) {
    parts.push(buildRichParagraphXml('핵심 어휘 도우미', 3, 2, 2, ctx));
    const glossaryRows: TableCellDef[][] = worksheet.glossaryBox.map((g) => [
      {
        lines: [g.term],
        borderFillId: 4,
        charPrId: 7,
        paraPrId: 1,
        heightHwp: worksheet.level === 3 ? 1900 : 1700,
        padX: 200,
        padY: 160,
      },
      {
        lines: g.example ? [`${g.easyMeaning}`, `예) ${g.example}`] : [g.easyMeaning],
        borderFillId: 4,
        charPrId: 0,
        boldCharPrId: 3,
        paraPrId: 0,
        heightHwp: worksheet.level === 3 ? 1900 : 1700,
        padX: 280,
        padY: 160,
      },
    ]);
    parts.push(buildTableBlockXml([1.4, 4.6], glossaryRows, ctx, { outMarginBottom: 260 }));
  }

  // 6. Passages
  parts.push(buildRichParagraphXml('■ 함께 읽어 보기', 3, 2, 2, ctx));
  for (const passage of worksheet.passages) {
    if (passage.heading) {
      parts.push(buildRichParagraphXml(passage.heading, 3, 3, 3, ctx));
    }
    const paragraphs = passage.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const para of paragraphs) {
      parts.push(buildRichParagraphXml(para, 0, 0, 3, ctx));
    }
  }

  // 7. Questions with optional Word Bank Cards & expanded handwriting answer boxes
  parts.push(buildRichParagraphXml('■ 생각 다지기 활동', 3, 2, 2, ctx));
  const minAnswerLineHwp = worksheet.level === 3 ? 2100 : worksheet.level === 2 ? 1700 : 1450;

  for (const q of worksheet.questions) {
    const promptLines = q.prompt
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (promptLines.length > 0) {
      parts.push(buildRichParagraphXml(`${q.no}. ${promptLines[0]}`, 4, 3, 3, ctx));
      for (let i = 1; i < promptLines.length; i++) {
        parts.push(buildRichParagraphXml(promptLines[i], 0, 0, 3, ctx));
      }
    }

    // Word bank card box (Level 3 scaffolding)
    if (q.wordBank && q.wordBank.length > 0) {
      const chipText = q.wordBank.map((w) => `[  ${w}  ]`).join('    ');
      parts.push(
        buildTableBlockXml(
          [1],
          [
            [
              {
                lines: ['< 보 기 >', chipText],
                borderFillId: 5,
                charPrId: 8,
                paraPrId: 1,
                heightHwp: 2200,
                padX: 280,
                padY: 180,
              },
            ],
          ],
          ctx,
          { outMarginTop: 80, outMarginBottom: 140 },
        ),
      );
    }

    // Step hints
    if (q.stepHints.length > 0) {
      parts.push(
        buildTableBlockXml(
          [1],
          [
            [
              {
                lines: q.stepHints.map((h) => `• ${h}`),
                borderFillId: 7,
                charPrId: 6,
                paraPrId: 0,
                heightHwp: Math.max(1300, q.stepHints.length * 1150),
                padX: 240,
                padY: 140,
              },
            ],
          ],
          ctx,
          { outMarginTop: 40, outMarginBottom: 120 },
        ),
      );
    }

    // Generous handwriting answer box
    const boxHeight = Math.max(1, q.answerLines) * minAnswerLineHwp;
    parts.push(
      buildTableBlockXml(
        [1],
        [
          [
            {
              lines: [''],
              borderFillId: 6,
              charPrId: 0,
              paraPrId: 0,
              heightHwp: boxHeight,
              vertAlign: 'TOP',
              padX: 260,
              padY: 200,
            },
          ],
        ],
        ctx,
        { outMarginTop: 40, outMarginBottom: 320 },
      ),
    );
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page">
${parts.join('\n')}
</hs:sec>
`;
}

/**
 * Builds the teacher-only IEP guide `Contents/section0.xml` (bundled inside the ZIP).
 */
export function buildTeacherGuideSectionXml(project: EasyReadProject): string {
  let idCounter = 10;
  const ctx: RichParagraphCtx = { nextId: () => idCounter++, bodyHeightHwp: 1100 };

  const parts: string[] = [];
  parts.push(buildSectionHeaderP('교사용 지도안', false, ctx));

  parts.push(
    buildTableBlockXml(
      [1],
      [
        [
          {
            lines: [
              `[교사용] ${project.diagnosis.documentTitle}`,
              `통합학급 개별화 지도(IEP) 팁 및 가독성 검증 리포트 · ${project.config.grade} ${project.config.subject}`,
            ],
            borderFillId: 3,
            charPrId: 1,
            paraPrId: 1,
            heightHwp: 3100,
          },
        ],
      ],
      ctx,
      { outMarginTop: 0, outMarginBottom: 200 },
    ),
  );

  // Level marker legend for teacher
  parts.push(buildRichParagraphXml('■ 낙인 방지 배부 기호 안내 (우측 하단 꼬리말)', 3, 2, 2, ctx));
  parts.push(
    buildTableBlockXml(
      [1.2, 2.2, 3.0],
      [
        [
          { lines: ['기호'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['활동지 단계'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['타이포그래피 · 비계 구성'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
        ],
        [
          { lines: ['●'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1400 },
          { lines: ['Level 1 (기본 구조화)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1400 },
          { lines: ['11pt · 줄간격 160% · 핵심어 강조'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1400 },
        ],
        [
          { lines: ['◐'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1400 },
          { lines: ['Level 2 (쉬운 읽기)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1400 },
          { lines: ['13pt · 줄간격 185% · 어휘 도우미 상자'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1400 },
        ],
        [
          { lines: ['○'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1400 },
          { lines: ['Level 3 (기초 힌트형)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1400 },
          { lines: ['14pt · 줄간격 200% · 보기 카드 + 2단계 힌트'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1400 },
        ],
      ],
      ctx,
      { outMarginBottom: 240 },
    ),
  );

  // Readability summary table
  const { source, levels } = project.readability;
  parts.push(buildRichParagraphXml('■ 가독성 정량 개선 지표', 3, 2, 2, ctx));
  parts.push(
    buildTableBlockXml(
      [1.4, 1.5, 1.5, 1.6],
      [
        [
          { lines: ['구분'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['평균 어절/문장'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['긴 문장(20어절+)'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['핵심 용어 보존율'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
        ],
        ...[source, levels[1], levels[2], levels[3]].map((m) => [
          { lines: [m.label], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1350 },
          { lines: [`${m.avgWordsPerSentence}어절`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
          { lines: [`${m.longSentenceCount}개 (${m.longSentenceRatioPct}%)`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
          { lines: [`${m.preservedTermRatePct}% (${m.preservedTermsFound}/${m.preservedTermsTotal})`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
        ]),
      ],
      ctx,
      { outMarginBottom: 240 },
    ),
  );

  // Teacher tips
  parts.push(buildRichParagraphXml('■ 수업 전 1분 준비 팁', 3, 2, 2, ctx));
  for (const tip of project.teacherGuide.oneMinutePrepTips) {
    parts.push(buildRichParagraphXml(`• ${tip}`, 0, 0, 3, ctx));
  }

  parts.push(buildRichParagraphXml('■ 구두 비계(Scaffolding) 발문 카드', 3, 2, 2, ctx));
  for (const prompt of project.teacherGuide.oralScaffoldingPrompts) {
    parts.push(buildRichParagraphXml(`• ${prompt}`, 0, 0, 3, ctx));
  }

  parts.push(buildRichParagraphXml('■ 성취기준 도달 확인 포인트', 3, 2, 2, ctx));
  for (const cp of project.teacherGuide.checkPoints) {
    parts.push(buildRichParagraphXml(`• ${cp}`, 0, 0, 3, ctx));
  }

  if (project.teacherGuide.verificationSummary) {
    parts.push(buildRichParagraphXml('■ 가독성 검산 요약', 3, 2, 2, ctx));
    parts.push(
      buildTableBlockXml(
        [1],
        [
          [
            {
              lines: [project.teacherGuide.verificationSummary],
              borderFillId: 7,
              charPrId: 6,
              paraPrId: 0,
              heightHwp: 2000,
              padX: 280,
              padY: 180,
            },
          ],
        ],
        ctx,
      ),
    );
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page">
${parts.join('\n')}
</hs:sec>
`;
}
