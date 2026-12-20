import JSZip from 'jszip';

export interface HwpxExtractionResult {
  text: string;
  paragraphCount: number;
  tableCount: number;
  sectionCount: number;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

function extractTextRuns(xmlFragment: string): string {
  const matches = xmlFragment.matchAll(
    /<(?:[a-zA-Z0-9_-]+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/g,
  );
  const parts: string[] = [];
  for (const m of matches) {
    const cleaned = decodeXmlEntities(m[1]).replace(/\r?\n/g, ' ');
    if (cleaned.length > 0) {
      parts.push(cleaned);
    }
  }
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function extractTopLevelBlocks(
  sectionXml: string,
): Array<{ type: 'table' | 'paragraph'; xml: string }> {
  const tableRanges: Array<{ start: number; end: number; xml: string }> = [];
  const tblTokenRe = /<(\/?)(?:[a-zA-Z0-9_-]+:)?tbl(?:\s[^>]*)?(\/?)>/g;

  let depth = 0;
  let startIdx = -1;
  for (const match of sectionXml.matchAll(tblTokenRe)) {
    const isClosing = match[1] === '/';
    const isSelfClosing = match[2] === '/';
    if (isSelfClosing) continue;
    if (!isClosing) {
      if (depth === 0) startIdx = match.index ?? 0;
      depth += 1;
    } else {
      depth = Math.max(0, depth - 1);
      if (depth === 0 && startIdx >= 0) {
        const endIdx = (match.index ?? 0) + match[0].length;
        tableRanges.push({
          start: startIdx,
          end: endIdx,
          xml: sectionXml.slice(startIdx, endIdx),
        });
        startIdx = -1;
      }
    }
  }

  const pTokenRe = /<(\/?)(?:[a-zA-Z0-9_-]+:)?p(?:\s[^>]*)?(\/?)>/g;
  const pRanges: Array<{ start: number; end: number; xml: string }> = [];
  let pDepth = 0;
  let pStart = -1;
  for (const match of sectionXml.matchAll(pTokenRe)) {
    const idx = match.index ?? 0;
    const insideTable = tableRanges.some((tr) => idx >= tr.start && idx < tr.end);
    if (insideTable) continue;

    const isClosing = match[1] === '/';
    const isSelfClosing = match[2] === '/';
    if (isSelfClosing) continue;
    if (!isClosing) {
      if (pDepth === 0) pStart = idx;
      pDepth += 1;
    } else {
      pDepth = Math.max(0, pDepth - 1);
      if (pDepth === 0 && pStart >= 0) {
        const pEnd = idx + match[0].length;
        const containsTable = tableRanges.some((tr) => tr.start >= pStart && tr.end <= pEnd);
        if (!containsTable) {
          pRanges.push({
            start: pStart,
            end: pEnd,
            xml: sectionXml.slice(pStart, pEnd),
          });
        }
        pStart = -1;
      }
    }
  }

  return [
    ...tableRanges.map((r) => ({ start: r.start, type: 'table' as const, xml: r.xml })),
    ...pRanges.map((r) => ({ start: r.start, type: 'paragraph' as const, xml: r.xml })),
  ]
    .sort((a, b) => a.start - b.start)
    .map(({ type, xml }) => ({ type, xml }));
}

function tableXmlToText(tableXml: string): string {
  const rowMatches = [
    ...tableXml.matchAll(/<(?:[a-zA-Z0-9_-]+:)?tr(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?tr>/g),
  ];
  if (rowMatches.length === 0) return '';

  interface ParsedCell {
    row: number;
    col: number;
    rowSpan: number;
    colSpan: number;
    text: string;
  }

  const parsedCells: ParsedCell[] = [];
  let maxRow = 0;
  let maxCol = 0;

  rowMatches.forEach((rm, rIdx) => {
    const tcMatches = [
      ...rm[1].matchAll(/<(?:[a-zA-Z0-9_-]+:)?tc(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?tc>/g),
    ];
    let fallbackCol = 0;

    tcMatches.forEach((tm) => {
      const tcXml = tm[1];
      const addrMatch = tcXml.match(
        /<(?:[a-zA-Z0-9_-]+:)?cellAddr\s+[^>]*colAddr="(\d+)"[^>]*rowAddr="(\d+)"/,
      );
      const addrMatchRev = tcXml.match(
        /<(?:[a-zA-Z0-9_-]+:)?cellAddr\s+[^>]*rowAddr="(\d+)"[^>]*colAddr="(\d+)"/,
      );
      const spanMatch = tcXml.match(
        /<(?:[a-zA-Z0-9_-]+:)?cellSpan\s+[^>]*colSpan="(\d+)"[^>]*rowSpan="(\d+)"/,
      );
      const col = addrMatch
        ? parseInt(addrMatch[1], 10)
        : addrMatchRev
          ? parseInt(addrMatchRev[2], 10)
          : fallbackCol;
      const row = addrMatch
        ? parseInt(addrMatch[2], 10)
        : addrMatchRev
          ? parseInt(addrMatchRev[1], 10)
          : rIdx;
      const colSpan = spanMatch ? Math.max(1, parseInt(spanMatch[1], 10)) : 1;
      const rowSpan = spanMatch ? Math.max(1, parseInt(spanMatch[2], 10)) : 1;

      const pMatches = [
        ...tcXml.matchAll(/<(?:[a-zA-Z0-9_-]+:)?p(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?p>/g),
      ];
      const lines = pMatches.map((pm) => extractTextRuns(pm[1])).filter(Boolean);
      const cellText = lines.length > 0 ? lines.join(' ') : extractTextRuns(tcXml);

      parsedCells.push({ row, col, rowSpan, colSpan, text: cellText });
      maxRow = Math.max(maxRow, row + rowSpan);
      maxCol = Math.max(maxCol, col + colSpan);
      fallbackCol = col + colSpan;
    });
  });

  if (maxRow === 0 || maxCol === 0) return '';

  const grid: string[][] = Array.from({ length: maxRow }, () =>
    Array.from({ length: maxCol }, () => ''),
  );
  for (const cell of parsedCells) {
    if (cell.row < maxRow && cell.col < maxCol) {
      grid[cell.row][cell.col] = cell.text.replace(/\|/g, '\\|');
    }
  }

  const mdRows: string[] = [];
  for (let r = 0; r < maxRow; r++) {
    const rowValues = grid[r];
    if (rowValues.every((v) => !v)) continue;
    mdRows.push(`| ${rowValues.join(' | ')} |`);
    if (mdRows.length === 1) {
      mdRows.push(`| ${rowValues.map(() => '---').join(' | ')} |`);
    }
  }
  return mdRows.join('\n');
}

/**
 * Extracts structured paragraphs and tables from an OWPML `.hwpx` ArrayBuffer/Uint8Array/Blob.
 */
export async function extractTextFromHwpx(
  input: ArrayBuffer | Uint8Array | Blob,
): Promise<HwpxExtractionResult> {
  const zip = await JSZip.loadAsync(input);

  const sectionNames = Object.keys(zip.files)
    .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] ?? '0', 10);
      const nb = parseInt(b.match(/\d+/)?.[0] ?? '0', 10);
      return na - nb;
    });

  if (sectionNames.length === 0) {
    // Fallback to Preview/PrvText.txt if section XML is absent
    const prvTextFile = zip.file('Preview/PrvText.txt');
    if (prvTextFile) {
      const prvText = (await prvTextFile.async('string')).trim();
      const lines = prvText.split(/\r?\n/).filter(Boolean);
      return {
        text: lines.join('\n\n'),
        paragraphCount: lines.length,
        tableCount: 0,
        sectionCount: 0,
      };
    }
    throw new Error('올바른 HWPX 문서가 아닙니다 (Contents/section*.xml을 찾을 수 없습니다).');
  }

  const outputBlocks: string[] = [];
  let paragraphCount = 0;
  let tableCount = 0;

  for (const name of sectionNames) {
    const xml = await zip.file(name)!.async('string');
    const blocks = extractTopLevelBlocks(xml);

    for (const block of blocks) {
      if (block.type === 'table') {
        const tableMd = tableXmlToText(block.xml);
        if (tableMd) {
          outputBlocks.push(tableMd);
          tableCount += 1;
        }
      } else {
        const pText = extractTextRuns(block.xml);
        if (pText) {
          outputBlocks.push(pText);
          paragraphCount += 1;
        }
      }
    }
  }

  return {
    text: outputBlocks.join('\n\n'),
    paragraphCount,
    tableCount,
    sectionCount: sectionNames.length,
  };
}
