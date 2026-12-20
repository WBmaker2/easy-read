import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import {
  buildEasyReadBundleZip,
  buildWorksheetHwpxBytes,
} from '../services/hwpx/easyReadHwpxBuilder';
import { latexToUnicodeFallback } from '../services/hwpx/mathToHwpxConverter';
import { FORBIDDEN_STIGMA_WORDS, type EasyReadProject } from '../types/easyRead';

/** Inspects the first ZIP local file header to verify mimetype is entry #0 and method STORE (0). */
function readFirstZipEntryHeader(bytes: Uint8Array): { name: string; method: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = view.getUint32(0, true);
  expect(signature).toBe(0x04034b50); // PK\x03\x04
  const method = view.getUint16(8, true);
  const nameLen = view.getUint16(26, true);
  const nameBytes = bytes.slice(30, 30 + nameLen);
  const name = new TextDecoder().decode(nameBytes);
  return { name, method };
}

describe('easyReadHwpxBuilder (Anti-Stigma & OWPML spec)', () => {
  it('stores mimetype as the very first uncompressed (STORE) entry', async () => {
    const science = DEMO_PROJECTS[0];
    const bytes = await buildWorksheetHwpxBytes(science, 3);
    const first = readFirstZipEntryHeader(bytes);

    expect(first.name).toBe('mimetype');
    expect(first.method).toBe(0); // STORE (uncompressed)

    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')!.async('string')).toBe('application/hwp+zip');
  });

  it('produces identical titles and zero stigma words across Level 1, 2, 3 .hwpx', async () => {
    const science = DEMO_PROJECTS[0];
    // Even if a stigma word accidentally enters title/passage, builder strips it
    const dirtyProject: EasyReadProject = JSON.parse(JSON.stringify(science));
    dirtyProject.worksheets[1].documentTitle = `${science.diagnosis.documentTitle} (기초반)`;
    dirtyProject.worksheets[3].passages[0].text = `[쉬운 버전] ${dirtyProject.worksheets[3].passages[0].text}`;

    const titles: string[] = [];
    for (const lvl of [1, 2, 3] as const) {
      const bytes = await buildWorksheetHwpxBytes(dirtyProject, lvl);
      const zip = await JSZip.loadAsync(bytes);
      const hpf = await zip.file('Contents/content.hpf')!.async('string');
      const sec = await zip.file('Contents/section0.xml')!.async('string');
      const prv = await zip.file('Preview/PrvText.txt')!.async('string');

      const titleMatch = hpf.match(/<opf:title>([\s\S]*?)<\/opf:title>/);
      expect(titleMatch).not.toBeNull();
      titles.push(titleMatch![1]);

      // Student info table headers must exist identically in all 3
      for (const label of ['학년', '반', '번호', '이름']) {
        expect(sec).toContain(`<hp:t>${label}</hp:t>`);
      }

      // NO forbidden stigma words anywhere in student handout
      for (const forbidden of FORBIDDEN_STIGMA_WORDS) {
        expect(sec).not.toContain(forbidden);
        expect(hpf).not.toContain(forbidden);
        expect(prv).not.toContain(forbidden);
      }
    }

    // All 3 titles MUST be 100% identical
    expect(titles[0]).toBe(titles[1]);
    expect(titles[1]).toBe(titles[2]);
  });

  it('applies exact level-specific font sizes (11pt / 13pt / 14pt), line spacing (160 / 185 / 200), and discrete markers', async () => {
    const science = DEMO_PROJECTS[0];
    const expectedSpecs: Array<{
      level: 1 | 2 | 3;
      height: number;
      lineSpacing: number;
      marker: string;
    }> = [
      { level: 1, height: 1100, lineSpacing: 160, marker: '●' },
      { level: 2, height: 1300, lineSpacing: 185, marker: '◐' },
      { level: 3, height: 1400, lineSpacing: 200, marker: '○' },
    ];

    for (const spec of expectedSpecs) {
      const bytes = await buildWorksheetHwpxBytes(science, spec.level);
      const zip = await JSZip.loadAsync(bytes);
      const header = await zip.file('Contents/header.xml')!.async('string');
      const sec = await zip.file('Contents/section0.xml')!.async('string');

      expect(header).toContain(`<hh:charPr id="0" height="${spec.height}"`);
      expect(header).toContain(`<hh:lineSpacing type="PERCENT" value="${spec.lineSpacing}"`);
      expect(sec).toContain(`<hp:run charPrIDRef="5"><hp:t>${spec.marker}</hp:t></hp:run>`);
    }
  });

  it('converts LaTeX math into OWPML <hp:equation> tags with Unicode fallback', async () => {
    const mathProject = DEMO_PROJECTS[2];
    const bytes = await buildWorksheetHwpxBytes(mathProject, 2);
    const zip = await JSZip.loadAsync(bytes);
    const sec = await zip.file('Contents/section0.xml')!.async('string');

    expect(sec).toContain('<hp:equation');
    expect(sec).toContain('<hp:script>');
    expect(latexToUnicodeFallback('2^3 \\times 3')).toBe('2³ × 3');
  });

  it('bundles 3 stigma-free student .hwpx files plus 1 teacher IEP guide .hwpx in ZIP', async () => {
    const science = DEMO_PROJECTS[0];
    const zipBlob = await buildEasyReadBundleZip(science);
    const arrayBuf = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuf);
    const names = Object.keys(zip.files).filter((n) => n.endsWith('.hwpx'));

    expect(names).toHaveLength(4);
    expect(names.some((n) => n.includes('활동지_A.hwpx'))).toBe(true);
    expect(names.some((n) => n.includes('활동지_B.hwpx'))).toBe(true);
    expect(names.some((n) => n.includes('활동지_C.hwpx'))).toBe(true);
    expect(names.some((n) => n.includes('[교사용]') && n.includes('IEP지도안'))).toBe(true);
  });
});
