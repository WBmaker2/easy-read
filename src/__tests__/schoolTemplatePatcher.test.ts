import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import { patchSchoolTemplateHwpx } from '../services/hwpx/schoolTemplatePatcher';
import { FORBIDDEN_STIGMA_WORDS } from '../types/easyRead';

describe('schoolTemplatePatcher', () => {
  it('replaces both direct and fragmented Hancom placeholders while preserving school assets and mimetype STORE', async () => {
    const zip = new JSZip();
    zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    zip.file('BinData/school_logo.png', new Uint8Array([137, 80, 78, 71]));
    zip.file(
      'Contents/section0.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">
  <hp:p id="1"><hp:run><hp:t>한빛초등학교 공식 활동지</hp:t></hp:run></hp:p>
  <hp:p id="2"><hp:run><hp:t>{{</hp:t></hp:run><hp:run><hp:t>제목</hp:t></hp:run><hp:run><hp:t>}}</hp:t></hp:run></hp:p>
  <hp:p id="3"><hp:run><hp:t>{{학습목표}}</hp:t></hp:run></hp:p>
  <hp:p id="4"><hp:run><hp:t>{{본문}}</hp:t></hp:run></hp:p>
  <hp:p id="5"><hp:run><hp:t>{{문항}}</hp:t></hp:run></hp:p>
  <hp:p id="6"><hp:run><hp:t>{{기호}}</hp:t></hp:run></hp:p>
</hs:sec>`,
    );

    const templateBytes = await zip.generateAsync({ type: 'uint8array' });
    const science = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    science.worksheets[3].documentTitle = `${science.diagnosis.documentTitle} (기초반)`;

    const result = await patchSchoolTemplateHwpx(templateBytes, science, 3);
    expect(result.mode).toBe('placeholder');
    expect(result.replacedTokens).toContain('{{제목}}');
    expect(result.replacedTokens).toContain('{{본문}}');
    expect(result.replacedTokens).toContain('{{문항}}');
    expect(result.replacedTokens).toContain('{{기호}}');

    // Verify mimetype entry #0 STORE
    const view = new DataView(result.bytes.buffer, result.bytes.byteOffset, result.bytes.byteLength);
    expect(view.getUint16(8, true)).toBe(0);

    const outZip = await JSZip.loadAsync(result.bytes);
    expect(outZip.file('BinData/school_logo.png')).not.toBeNull();
    const sec = await outZip.file('Contents/section0.xml')!.async('string');
    expect(sec).toContain('한빛초등학교 공식 활동지');
    expect(sec).toContain('광합성');
    expect(sec).toContain('○');
    for (const forbidden of FORBIDDEN_STIGMA_WORDS) {
      expect(sec).not.toContain(forbidden);
    }
  });

  it('appends worksheet cleanly when template has no placeholders', async () => {
    const zip = new JSZip();
    zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    zip.file(
      'Contents/section0.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">
  <hp:p id="1"><hp:run><hp:t>학교 머리글 양식</hp:t></hp:run></hp:p>
</hs:sec>`,
    );

    const templateBytes = await zip.generateAsync({ type: 'uint8array' });
    const result = await patchSchoolTemplateHwpx(templateBytes, DEMO_PROJECTS[1], 2);
    expect(result.mode).toBe('append');

    const outZip = await JSZip.loadAsync(result.bytes);
    const sec = await outZip.file('Contents/section0.xml')!.async('string');
    expect(sec).toContain('학교 머리글 양식');
    expect(sec).toContain('우리나라의 삼권분립과 민주 정치');
    expect(sec).toContain('입법부');
  });
});
