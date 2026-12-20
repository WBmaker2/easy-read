import JSZip from 'jszip';
import type {
  AdaptedWorksheetLevel,
  EasyReadProject,
  WorksheetLevelNumber,
} from '../../types/easyRead';
import { auditAndSanitizeWorksheet, cleanStigmaText } from '../quality/antiStigmaGuard';
import {
  CONTAINER_XML,
  MANIFEST_XML,
  MIMETYPE_CONTENT,
  SETTINGS_XML,
  VERSION_XML,
} from './templates/containerXml';
import { buildContentHpfXml, type ContentHpfBinItem } from './templates/contentHpf';
import { buildWorksheetHeaderXml } from './templates/headerXml';
import {
  buildBilingualVocabCardSectionXml,
  buildStudentWorksheetSectionXml,
  buildTeacherGuideSectionXml,
} from './templates/worksheetSectionXml';
import { buildConceptFlowSvg, svgMarkupToPngBytes } from '../visual/scaffoldingDiagramRenderer';
import { sanitizeFileName } from './xmlEscape';

export interface HwpxExportOptions {
  onePageFit?: boolean;
}

function buildPreviewPlainText(worksheet: AdaptedWorksheetLevel, title: string): string {
  const lines = [title, '학년: ___  반: ___  번호: ___  이름: _________', ''];
  if (worksheet.learningObjective) {
    lines.push(`오늘의 학습 목표: ${worksheet.learningObjective}`, '');
  }
  if (worksheet.glossaryBox.length > 0) {
    lines.push('[핵심 어휘 도우미]');
    for (const g of worksheet.glossaryBox) {
      lines.push(`- ${g.term}: ${g.easyMeaning}`);
    }
    lines.push('');
  }
  for (const p of worksheet.passages) {
    if (p.heading) lines.push(p.heading);
    lines.push(p.text.replace(/\*\*/g, ''), '');
    if (p.table) {
      lines.push(`| ${p.table.headers.join(' | ')} |`);
      for (const r of p.table.rows) lines.push(`| ${r.join(' | ')} |`);
      lines.push('');
    }
  }
  for (const q of worksheet.questions) {
    lines.push(`${q.no}. ${q.prompt.replace(/\*\*/g, '')}`);
    if (q.wordBank && q.wordBank.length > 0) {
      lines.push(`<보기> ${q.wordBank.join(', ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function populateBaseHwpxPackage(
  zip: JSZip,
  params: {
    title: string;
    subject: string;
    headerXml: string;
    sectionXml: string;
    previewText: string;
    binAssets?: Array<{ item: ContentHpfBinItem; bytes: Uint8Array }>;
  },
): void {
  const binItems = (params.binAssets ?? []).map((a) => a.item);
  // OWPML requirement: mimetype MUST be written first with STORE (no compression)
  zip.file('mimetype', MIMETYPE_CONTENT, { compression: 'STORE' });
  zip.file('version.xml', VERSION_XML);
  zip.file('settings.xml', SETTINGS_XML);
  zip.file('META-INF/container.xml', CONTAINER_XML);
  zip.file('META-INF/manifest.xml', MANIFEST_XML);
  zip.file('Contents/content.hpf', buildContentHpfXml(params.title, params.subject, 'EasyRead', binItems));
  zip.file('Contents/header.xml', params.headerXml);
  zip.file('Contents/section0.xml', params.sectionXml);
  for (const asset of params.binAssets ?? []) {
    zip.file(asset.item.href, asset.bytes);
  }
  zip.file('Preview/PrvText.txt', params.previewText);
}

/**
 * Generates a single student worksheet `.hwpx` as a `Uint8Array`.
 * Audits and sanitizes EVERY student-facing field via `antiStigmaGuard`.
 */
export async function buildWorksheetHwpxBytes(
  project: EasyReadProject,
  level: WorksheetLevelNumber,
  options: HwpxExportOptions = {},
): Promise<Uint8Array> {
  const ws = project.worksheets[level];
  const commonTitle = cleanStigmaText(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  ).text;

  const { cleanWorksheet } = auditAndSanitizeWorksheet(ws, commonTitle);

  const fontSizePt: 11 | 13 | 14 =
    level === 1 ? 11 : level === 2 ? 13 : project.config.supportProfile.largeFont14pt ? 14 : 13;
  const lineSpacingPct: 160 | 185 | 200 = level === 1 ? 160 : level === 2 ? 185 : 200;

  const headerXml = buildWorksheetHeaderXml({
    fontSizePt,
    lineSpacingPct,
    level,
  });

  // Embed visual concept-flow PNG diagram on Level 2/3 when enabled and Canvas is available
  const binAssets: Array<{ item: ContentHpfBinItem; bytes: Uint8Array }> = [];
  let conceptDiagramBinId: string | undefined;
  const wantDiagram =
    (level === 2 || level === 3) &&
    project.config.supportProfile.showVisualScaffolding !== false &&
    !options.onePageFit &&
    project.diagnosis.preservedTerms.length >= 2;
  if (wantDiagram) {
    const svg = buildConceptFlowSvg(project.diagnosis.preservedTerms);
    const pngBytes = svg ? await svgMarkupToPngBytes(svg, 960, 180) : null;
    if (pngBytes) {
      conceptDiagramBinId = 'conceptFlowImg';
      binAssets.push({
        item: {
          id: conceptDiagramBinId,
          href: 'BinData/concept_flow.png',
          mediaType: 'image/png',
        },
        bytes: pngBytes,
      });
    }
  }

  const sectionXml = buildStudentWorksheetSectionXml(cleanWorksheet, {
    commonTitle,
    antiStigmaMode: project.config.supportProfile.antiStigmaMode,
    onePageFit: options.onePageFit,
    bilingualLang: project.config.supportProfile.bilingualGlossaryLang,
    bilingualOutputMode: project.config.supportProfile.bilingualOutputMode,
    conceptDiagramBinId,
  });

  const zip = new JSZip();
  populateBaseHwpxPackage(zip, {
    title: commonTitle,
    subject: `${project.config.grade} ${project.config.subject} 학습 활동지`,
    headerXml,
    sectionXml,
    previewText: buildPreviewPlainText(cleanWorksheet, commonTitle),
    binAssets,
  });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: MIMETYPE_CONTENT,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function buildBilingualVocabCardHwpxBytes(
  project: EasyReadProject,
): Promise<Uint8Array> {
  const commonTitle = cleanStigmaText(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  ).text;
  const glossary =
    project.worksheets[2].glossaryBox.length > 0
      ? project.worksheets[2].glossaryBox
      : project.worksheets[3].glossaryBox;

  const headerXml = buildWorksheetHeaderXml({
    fontSizePt: 13,
    lineSpacingPct: 185,
    level: 2,
  });

  const sectionXml = buildBilingualVocabCardSectionXml({
    title: commonTitle,
    lang: project.config.supportProfile.bilingualGlossaryLang,
    glossary,
  });

  const zip = new JSZip();
  populateBaseHwpxPackage(zip, {
    title: `${commonTitle} 어휘 카드`,
    subject: '핵심 어휘 도우미 카드',
    headerXml,
    sectionXml,
    previewText: glossary.map((g) => `${g.term} (${g.translatedTerm ?? ''}): ${g.easyMeaning}`).join('\n'),
  });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: MIMETYPE_CONTENT,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function buildTeacherGuideHwpxBytes(project: EasyReadProject): Promise<Uint8Array> {
  const title = `[교사용] ${project.diagnosis.documentTitle} 개별화 지도안`;
  const headerXml = buildWorksheetHeaderXml({
    fontSizePt: 11,
    lineSpacingPct: 160,
    level: 'teacher',
  });
  const sectionXml = buildTeacherGuideSectionXml(project);

  const zip = new JSZip();
  populateBaseHwpxPackage(zip, {
    title,
    subject: '통합학급 교사용 개별화 지도(IEP) 팁 및 정답·루브릭',
    headerXml,
    sectionXml,
    previewText: `${title}\n\n${project.teacherGuide.verificationSummary}`,
  });

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: MIMETYPE_CONTENT,
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function buildEasyReadBundleZip(
  project: EasyReadProject,
  options: HwpxExportOptions = {},
): Promise<Blob> {
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );

  const [l1, l2, l3, guide] = await Promise.all([
    buildWorksheetHwpxBytes(project, 1, options),
    buildWorksheetHwpxBytes(project, 2, options),
    buildWorksheetHwpxBytes(project, 3, options),
    buildTeacherGuideHwpxBytes(project),
  ]);

  const bundle = new JSZip();
  bundle.file(`${baseName}_활동지_A.hwpx`, l1);
  bundle.file(`${baseName}_활동지_B.hwpx`, l2);
  bundle.file(`${baseName}_활동지_C.hwpx`, l3);
  bundle.file(`[교사용]_${baseName}_IEP지도안_기호안내.hwpx`, guide);

  // Include separate bilingual KSL vocabulary card when enabled
  const hasSeparateVocabCard =
    project.config.supportProfile.bilingualGlossaryLang !== 'none' &&
    project.config.supportProfile.bilingualOutputMode === 'separate_card';

  if (hasSeparateVocabCard) {
    const card = await buildBilingualVocabCardHwpxBytes(project);
    bundle.file(`${baseName}_다국어_어휘카드_${project.config.supportProfile.bilingualGlossaryLang}.hwpx`, card);
  }

  return bundle.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadWorksheetHwpx(
  project: EasyReadProject,
  level: WorksheetLevelNumber,
  options: HwpxExportOptions = {},
): Promise<void> {
  const bytes = await buildWorksheetHwpxBytes(project, level, options);
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );
  const suffixMap: Record<WorksheetLevelNumber, string> = {
    1: '활동지_A',
    2: '활동지_B',
    3: '활동지_C',
  };
  const blob = new Blob([bytes.slice()], { type: MIMETYPE_CONTENT });
  triggerBlobDownload(blob, `${baseName}_${suffixMap[level]}.hwpx`);
}

export async function downloadBilingualVocabCardHwpx(project: EasyReadProject): Promise<void> {
  const bytes = await buildBilingualVocabCardHwpxBytes(project);
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );
  const blob = new Blob([bytes.slice()], { type: MIMETYPE_CONTENT });
  triggerBlobDownload(
    blob,
    `${baseName}_다국어_어휘카드_${project.config.supportProfile.bilingualGlossaryLang}.hwpx`,
  );
}

export async function downloadEasyReadBundleZip(
  project: EasyReadProject,
  options: HwpxExportOptions = {},
): Promise<void> {
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );
  const zipBlob = await buildEasyReadBundleZip(project, options);
  triggerBlobDownload(zipBlob, `${baseName}_EasyRead_3단계_세트.zip`);
}
