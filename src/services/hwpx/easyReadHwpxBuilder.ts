import JSZip from 'jszip';
import {
  FORBIDDEN_STIGMA_WORDS,
  type AdaptedWorksheetLevel,
  type EasyReadProject,
  type WorksheetLevelNumber,
} from '../../types/easyRead';
import {
  CONTAINER_XML,
  MANIFEST_XML,
  MIMETYPE_CONTENT,
  SETTINGS_XML,
  VERSION_XML,
} from './templates/containerXml';
import { buildContentHpfXml } from './templates/contentHpf';
import { buildWorksheetHeaderXml } from './templates/headerXml';
import {
  buildStudentWorksheetSectionXml,
  buildTeacherGuideSectionXml,
} from './templates/worksheetSectionXml';
import { sanitizeFileName } from './xmlEscape';

function sanitizeStigmaFreeText(text: string): string {
  let out = text;
  for (const word of FORBIDDEN_STIGMA_WORDS) {
    out = out.split(word).join('');
  }
  return out.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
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
  },
): void {
  // OWPML requirement: mimetype MUST be written first with STORE (no compression)
  zip.file('mimetype', MIMETYPE_CONTENT, { compression: 'STORE' });
  zip.file('version.xml', VERSION_XML);
  zip.file('settings.xml', SETTINGS_XML);
  zip.file('META-INF/container.xml', CONTAINER_XML);
  zip.file('META-INF/manifest.xml', MANIFEST_XML);
  zip.file('Contents/content.hpf', buildContentHpfXml(params.title, params.subject));
  zip.file('Contents/header.xml', params.headerXml);
  zip.file('Contents/section0.xml', params.sectionXml);
  zip.file('Preview/PrvText.txt', params.previewText);
}

/**
 * Generates a single student worksheet `.hwpx` as a `Uint8Array`.
 * Applies identical title & student info header across all 3 levels (Anti-Stigma).
 */
export async function buildWorksheetHwpxBytes(
  project: EasyReadProject,
  level: WorksheetLevelNumber,
): Promise<Uint8Array> {
  const ws = project.worksheets[level];
  const commonTitle = sanitizeStigmaFreeText(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );
  const safeWorksheet: AdaptedWorksheetLevel = {
    ...ws,
    documentTitle: commonTitle,
    passages: ws.passages.map((p) => ({
      ...p,
      heading: p.heading ? sanitizeStigmaFreeText(p.heading) : undefined,
      text: sanitizeStigmaFreeText(p.text),
    })),
    questions: ws.questions.map((q) => ({
      ...q,
      prompt: sanitizeStigmaFreeText(q.prompt),
    })),
  };

  const fontSizePt: 11 | 13 | 14 =
    level === 1 ? 11 : level === 2 ? 13 : project.config.supportProfile.largeFont14pt ? 14 : 13;
  const lineSpacingPct: 160 | 185 | 200 = level === 1 ? 160 : level === 2 ? 185 : 200;

  const headerXml = buildWorksheetHeaderXml({
    fontSizePt,
    lineSpacingPct,
    level,
  });

  const sectionXml = buildStudentWorksheetSectionXml(safeWorksheet, {
    commonTitle,
    antiStigmaMode: project.config.supportProfile.antiStigmaMode,
  });

  const zip = new JSZip();
  populateBaseHwpxPackage(zip, {
    title: commonTitle,
    subject: `${project.config.grade} ${project.config.subject} 학습 활동지`,
    headerXml,
    sectionXml,
    previewText: buildPreviewPlainText(safeWorksheet, commonTitle),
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
    subject: '통합학급 교사용 개별화 지도(IEP) 팁',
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

/**
 * Generates a bundle ZIP containing all 3 anti-stigma student `.hwpx` files
 * (named with discrete symbols only so even shared classroom folders remain stigma-free)
 * plus the teacher-only IEP guide `.hwpx`.
 */
export async function buildEasyReadBundleZip(project: EasyReadProject): Promise<Blob> {
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );

  const [l1, l2, l3, guide] = await Promise.all([
    buildWorksheetHwpxBytes(project, 1),
    buildWorksheetHwpxBytes(project, 2),
    buildWorksheetHwpxBytes(project, 3),
    buildTeacherGuideHwpxBytes(project),
  ]);

  const bundle = new JSZip();
  bundle.file(`${baseName}_활동지_A.hwpx`, l1);
  bundle.file(`${baseName}_활동지_B.hwpx`, l2);
  bundle.file(`${baseName}_활동지_C.hwpx`, l3);
  bundle.file(`[교사용]_${baseName}_IEP지도안_기호안내.hwpx`, guide);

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
): Promise<void> {
  const bytes = await buildWorksheetHwpxBytes(project, level);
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

export async function downloadEasyReadBundleZip(project: EasyReadProject): Promise<void> {
  const baseName = sanitizeFileName(
    project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
  );
  const zipBlob = await buildEasyReadBundleZip(project);
  triggerBlobDownload(zipBlob, `${baseName}_EasyRead_3단계_세트.zip`);
}
