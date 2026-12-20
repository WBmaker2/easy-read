import {
  BILINGUAL_LANG_OPTIONS,
  type AdaptedWorksheetLevel,
  type BilingualGlossaryLang,
  type BilingualOutputMode,
  type EasyReadProject,
  type GlossaryEntry,
} from '../../../types/easyRead';
import { buildInlineEquationRunXml, parseInlineSegments } from '../mathToHwpxConverter';
import { escapeXml } from '../xmlEscape';

const A4_WIDTH = 59528;
const A4_HEIGHT = 84188;
const MARGIN_LEFT = 5102; // 18mm
const MARGIN_RIGHT = 5102; // 18mm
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
          const padX = cell.padX ?? 240;
          const padY = cell.padY ?? 150;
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
        <hp:outMargin left="0" right="0" top="${options.outMarginTop ?? 120}" bottom="${options.outMarginBottom ?? 180}"/>
        <hp:inMargin left="0" right="0" top="0" bottom="0"/>
${rowsXml}
      </hp:tbl>
    </hp:run>
  </hp:p>`;
}

function buildSectionHeaderP(
  footerMarkerText: string,
  antiStigmaMode: boolean,
  onePageFit: boolean,
  ctx: RichParagraphCtx,
): string {
  const marginTop = onePageFit ? 3118 : 4535; // 11mm vs 16mm
  const marginBottom = onePageFit ? 2268 : 3402; // 8mm vs 12mm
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
          <hp:margin header="2268" footer="1984" gutter="0" left="${MARGIN_LEFT}" right="${MARGIN_RIGHT}" top="${marginTop}" bottom="${marginBottom}"/>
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

export function buildStudentWorksheetSectionXml(
  worksheet: AdaptedWorksheetLevel,
  options: {
    commonTitle: string;
    antiStigmaMode: boolean;
    onePageFit?: boolean;
    bilingualLang?: BilingualGlossaryLang;
    bilingualOutputMode?: BilingualOutputMode;
    conceptDiagramBinId?: string;
  },
): string {
  const fit = Boolean(options.onePageFit);
  const inlineBilingual =
    options.bilingualLang &&
    options.bilingualLang !== 'none' &&
    options.bilingualOutputMode === 'inline';

  let idCounter = 10;
  const ctx: RichParagraphCtx = {
    nextId: () => idCounter++,
    bodyHeightHwp: worksheet.fontSizePt * 100,
  };

  const parts: string[] = [];
  parts.push(buildSectionHeaderP(worksheet.discreteMarker, options.antiStigmaMode, fit, ctx));

  // Identical Anti-Stigma Title Banner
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
            heightHwp: fit ? 2100 : 2550,
            padX: 300,
            padY: fit ? 180 : 240,
          },
        ],
      ],
      ctx,
      { outMarginTop: 0, outMarginBottom: fit ? 80 : 120 },
    ),
  );

  // Identical Student Info Table
  parts.push(
    buildTableBlockXml(
      [1.1, 1.3, 0.9, 1.1, 0.9, 1.1, 1.0, 2.2],
      [
        [
          { lines: ['학년'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: ['반'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: ['번호'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: ['이름'], borderFillId: 8, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
          { lines: [''], borderFillId: 6, charPrId: 4, paraPrId: 1, heightHwp: fit ? 1200 : 1450 },
        ],
      ],
      ctx,
      { outMarginTop: 30, outMarginBottom: fit ? 110 : 180 },
    ),
  );

  // Learning objective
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
              heightHwp: fit ? 1300 : 1600,
              padX: 260,
              padY: fit ? 100 : 150,
            },
          ],
        ],
        ctx,
        { outMarginTop: 20, outMarginBottom: fit ? 140 : 240 },
      ),
    );
  }

  // Pale-Yellow Glossary Box (L2 / L3)
  if (worksheet.glossaryBox.length > 0) {
    parts.push(buildRichParagraphXml('핵심 어휘 도우미', 3, 2, 2, ctx));
    const glossaryRows: TableCellDef[][] = worksheet.glossaryBox.map((g) => {
      const termLines =
        inlineBilingual && g.translatedTerm ? [g.term, `(${g.translatedTerm})`] : [g.term];
      const meaningLines = [g.easyMeaning];
      if (inlineBilingual && g.translatedMeaning) {
        meaningLines.push(g.translatedMeaning);
      } else if (g.example && !fit) {
        meaningLines.push(`예) ${g.example}`);
      }
      return [
        {
          lines: termLines,
          borderFillId: 4,
          charPrId: 7,
          paraPrId: 1,
          heightHwp: fit ? 1300 : worksheet.level === 3 ? 1850 : 1650,
          padX: 180,
          padY: fit ? 100 : 150,
        },
        {
          lines: meaningLines,
          borderFillId: 4,
          charPrId: 0,
          boldCharPrId: 3,
          paraPrId: 0,
          heightHwp: fit ? 1300 : worksheet.level === 3 ? 1850 : 1650,
          padX: 240,
          padY: fit ? 100 : 150,
        },
      ];
    });
    parts.push(buildTableBlockXml([1.45, 4.55], glossaryRows, ctx, { outMarginBottom: fit ? 140 : 240 }));
  }

  // Passages + Preserved Tables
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

    // Structured comparison/data table preserved as OWPML <hp:tbl>
    if (passage.table && passage.table.headers.length > 0) {
      if (passage.table.caption) {
        parts.push(buildRichParagraphXml(`표) ${passage.table.caption}`, 3, 6, 3, ctx));
      }
      const colCnt = passage.table.headers.length;
      const weights = Array.from({ length: colCnt }, () => 1);
      const tableRows: TableCellDef[][] = [
        passage.table.headers.map((h) => ({
          lines: [h],
          borderFillId: 8,
          charPrId: 3,
          paraPrId: 1,
          heightHwp: fit ? 1200 : 1450,
          header: true,
        })),
        ...passage.table.rows.map((row) =>
          Array.from({ length: colCnt }, (_, ci) => ({
            lines: [row[ci] ?? ''],
            borderFillId: 2,
            charPrId: 0,
            boldCharPrId: 3,
            paraPrId: ci === 0 ? 1 : 0,
            heightHwp: fit ? 1250 : 1550,
          })),
        ),
      ];
      parts.push(buildTableBlockXml(weights, tableRows, ctx, { outMarginTop: 60, outMarginBottom: fit ? 120 : 200 }));
    }
  }

  // Visual scaffolding concept-flow diagram (`<hp:pic>` referencing BinData PNG)
  if (options.conceptDiagramBinId && !fit) {
    const imgW = 46000;
    const imgH = 8600;
    parts.push(`  <hp:p id="${ctx.nextId()}" paraPrIDRef="1" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
    <hp:run charPrIDRef="0">
      <hp:pic id="${ctx.nextId()}" zOrder="0" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${ctx.nextId()}" reverse="0">
        <hp:offset x="0" y="0"/>
        <hp:orgSz width="${imgW}" height="${imgH}"/>
        <hp:curSz width="${imgW}" height="${imgH}"/>
        <hp:flip horizontal="0" vertical="0"/>
        <hp:rotationInfo angle="0" centerX="${Math.floor(imgW / 2)}" centerY="${Math.floor(imgH / 2)}" rotateimage="1"/>
        <hp:renderingInfo>
          <hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
          <hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
          <hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>
        </hp:renderingInfo>
        <hc:img binaryItemIDRef="${escapeXml(options.conceptDiagramBinId)}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/>
        <hp:sz width="${imgW}" widthRelTo="ABSOLUTE" height="${imgH}" heightRelTo="ABSOLUTE" protect="0"/>
        <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>
        <hp:outMargin left="0" right="0" top="120" bottom="180"/>
      </hp:pic>
    </hp:run>
  </hp:p>`);
  }

  // Questions + Word Bank + Step Hints + Answer Box
  parts.push(buildRichParagraphXml('■ 생각 다지기 활동', 3, 2, 2, ctx));
  const minAnswerLineHwp = fit
    ? 1100
    : worksheet.level === 3
      ? 2000
      : worksheet.level === 2
        ? 1650
        : 1400;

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
                heightHwp: fit ? 1650 : 2100,
                padX: 240,
                padY: fit ? 110 : 160,
              },
            ],
          ],
          ctx,
          { outMarginTop: 50, outMarginBottom: fit ? 80 : 130 },
        ),
      );
    }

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
                heightHwp: Math.max(fit ? 1050 : 1250, q.stepHints.length * (fit ? 900 : 1100)),
                padX: 220,
                padY: fit ? 90 : 130,
              },
            ],
          ],
          ctx,
          { outMarginTop: 30, outMarginBottom: fit ? 70 : 110 },
        ),
      );
    }

    const boxHeight = Math.max(1, fit ? Math.min(2, q.answerLines) : q.answerLines) * minAnswerLineHwp;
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
              padX: 240,
              padY: fit ? 120 : 180,
            },
          ],
        ],
        ctx,
        { outMarginTop: 30, outMarginBottom: fit ? 140 : 280 },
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
 * Separate KSL bilingual vocabulary card handout `.hwpx` (protects main worksheet anti-stigma parity).
 */
export function buildBilingualVocabCardSectionXml(params: {
  title: string;
  lang: BilingualGlossaryLang;
  glossary: GlossaryEntry[];
}): string {
  let idCounter = 10;
  const ctx: RichParagraphCtx = { nextId: () => idCounter++, bodyHeightHwp: 1200 };
  const langLabel = BILINGUAL_LANG_OPTIONS.find((l) => l.code === params.lang)?.label ?? '다국어';

  const parts: string[] = [];
  parts.push(buildSectionHeaderP('어휘 카드', false, false, ctx));

  parts.push(
    buildTableBlockXml(
      [1],
      [
        [
          {
            lines: [params.title, `핵심 어휘 도우미 카드 (한국어 · ${langLabel})`],
            borderFillId: 3,
            charPrId: 1,
            paraPrId: 1,
            heightHwp: 2900,
          },
        ],
      ],
      ctx,
      { outMarginBottom: 240 },
    ),
  );

  const rows: TableCellDef[][] = [
    [
      { lines: ['핵심 용어'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1400, header: true },
      { lines: [`${langLabel} 번역`], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1400, header: true },
      { lines: ['쉬운 뜻 · 예문'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1400, header: true },
    ],
    ...params.glossary.map((g) => [
      { lines: [g.term], borderFillId: 4, charPrId: 7, paraPrId: 1, heightHwp: 1900 },
      {
        lines: [g.translatedTerm || '-', ...(g.translatedMeaning ? [g.translatedMeaning] : [])],
        borderFillId: 2,
        charPrId: 0,
        paraPrId: 1,
        heightHwp: 1900,
      },
      {
        lines: [g.easyMeaning, ...(g.example ? [`예) ${g.example}`] : [])],
        borderFillId: 2,
        charPrId: 0,
        boldCharPrId: 3,
        paraPrId: 0,
        heightHwp: 1900,
      },
    ]),
  ];

  parts.push(buildTableBlockXml([1.4, 2.0, 3.6], rows, ctx));

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page">
${parts.join('\n')}
</hs:sec>
`;
}

/**
 * Teacher-only IEP guide + Answer Keys + Assessment Rubric + Observation Drafts `.hwpx`.
 */
export function buildTeacherGuideSectionXml(project: EasyReadProject): string {
  let idCounter = 10;
  const ctx: RichParagraphCtx = { nextId: () => idCounter++, bodyHeightHwp: 1100 };

  const parts: string[] = [];
  parts.push(buildSectionHeaderP('교사용 지도안', false, false, ctx));

  parts.push(
    buildTableBlockXml(
      [1],
      [
        [
          {
            lines: [
              `[교사용] ${project.diagnosis.documentTitle}`,
              `개별화 지도(IEP) 팁 · 정답 · 루브릭 · 관찰 메모 · ${project.config.grade} ${project.config.subject}`,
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

  // Level marker legend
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
          { lines: ['●'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1350 },
          { lines: ['Level 1 (기본 구조화)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
          { lines: ['11pt · 줄간격 160% · 핵심어 강조'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1350 },
        ],
        [
          { lines: ['◐'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1350 },
          { lines: ['Level 2 (쉬운 읽기)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
          { lines: ['13pt · 줄간격 185% · 어휘 도우미 상자'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1350 },
        ],
        [
          { lines: ['○'], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1350 },
          { lines: ['Level 3 (기초 힌트형)'], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1350 },
          { lines: ['14pt · 줄간격 200% · 보기 카드 + 2단계 힌트'], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1350 },
        ],
      ],
      ctx,
      { outMarginBottom: 220 },
    ),
  );

  // Readability summary table (with connector density)
  const { source, levels } = project.readability;
  parts.push(buildRichParagraphXml('■ 가독성 정량 개선 지표', 3, 2, 2, ctx));
  parts.push(
    buildTableBlockXml(
      [1.2, 1.3, 1.4, 1.3, 1.4],
      [
        [
          { lines: ['구분'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['평균 어절'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['긴 문장(20+)'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['복문 접속어'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          { lines: ['핵심어 보존'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
        ],
        ...[source, levels[1], levels[2], levels[3]].map((m) => [
          { lines: [m.label], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1300 },
          { lines: [`${m.avgWordsPerSentence}어절`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1300 },
          { lines: [`${m.longSentenceCount}개 (${m.longSentenceRatioPct}%)`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1300 },
          { lines: [`${m.connectorCount}회`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1300 },
          { lines: [`${m.preservedTermRatePct}%`], borderFillId: 2, charPrId: 0, paraPrId: 1, heightHwp: 1300 },
        ]),
      ],
      ctx,
      { outMarginBottom: 220 },
    ),
  );

  // Answer Keys (Phase B)
  if (project.teacherGuide.answerKeys && project.teacherGuide.answerKeys.length > 0) {
    parts.push(buildRichParagraphXml('■ 단계별 모범 답안 (교사용)', 3, 2, 2, ctx));
    parts.push(
      buildTableBlockXml(
        [0.7, 2.1, 2.1, 2.1],
        [
          [
            { lines: ['문항'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['● Level 1'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['◐ Level 2'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['○ Level 3'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          ],
          ...project.teacherGuide.answerKeys.map((ak) => [
            { lines: [ak.no], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1600 },
            { lines: [ak.level1Answer], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
            { lines: [ak.level2Answer], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
            { lines: [ak.level3Answer], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
          ]),
        ],
        ctx,
        { outMarginBottom: 220 },
      ),
    );
  }

  // Rubric Table (Phase B)
  if (project.teacherGuide.rubricRows && project.teacherGuide.rubricRows.length > 0) {
    parts.push(buildRichParagraphXml('■ 과정중심평가 루브릭', 3, 2, 2, ctx));
    parts.push(
      buildTableBlockXml(
        [1.5, 1.8, 1.8, 1.8],
        [
          [
            { lines: ['평가 요소'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['잘함 (상)'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['보통 (중)'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
            { lines: ['노력 요함 (지원)'], borderFillId: 8, charPrId: 3, paraPrId: 1, heightHwp: 1300, header: true },
          ],
          ...project.teacherGuide.rubricRows.map((rb) => [
            { lines: [rb.criterion], borderFillId: 2, charPrId: 3, paraPrId: 1, heightHwp: 1600 },
            { lines: [rb.high], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
            { lines: [rb.mid], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
            { lines: [rb.support], borderFillId: 2, charPrId: 0, paraPrId: 0, heightHwp: 1600 },
          ]),
        ],
        ctx,
        { outMarginBottom: 220 },
      ),
    );
  }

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

  if (project.teacherGuide.observationDrafts && project.teacherGuide.observationDrafts.length > 0) {
    parts.push(buildRichParagraphXml('■ 세특 / 과정중심평가 관찰 메모 초안', 3, 2, 2, ctx));
    for (const draft of project.teacherGuide.observationDrafts) {
      parts.push(buildRichParagraphXml(`• ${draft}`, 0, 0, 3, ctx));
    }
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
              heightHwp: 1850,
              padX: 260,
              padY: 160,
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
