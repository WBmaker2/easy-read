import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import { buildWorksheetHwpxBytes } from '../services/hwpx/easyReadHwpxBuilder';
import { extractTextFromHwpx } from '../services/parsers/hwpxTextExtractor';

describe('hwpxTextExtractor', () => {
  it('extracts paragraphs and tables cleanly from a generated HWPX (round-trip)', async () => {
    const science = DEMO_PROJECTS[0];
    const bytes = await buildWorksheetHwpxBytes(science, 2);
    const extracted = await extractTextFromHwpx(bytes);

    expect(extracted.sectionCount).toBe(1);
    expect(extracted.tableCount).toBeGreaterThanOrEqual(3); // title, name, objective, glossary, answers
    expect(extracted.paragraphCount).toBeGreaterThanOrEqual(3);
    expect(extracted.text).toContain(science.diagnosis.documentTitle);
    expect(extracted.text).toContain('광합성');
    expect(extracted.text).toContain('엽록체');
  });

  it('reconstructs merged cells using cellAddr and cellSpan without shifting columns', async () => {
    const zip = new JSZip();
    zip.file(
      'Contents/section0.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">
  <hp:p id="1"><hp:run><hp:t>단원 평가 안내문</hp:t></hp:run></hp:p>
  <hp:p id="2"><hp:run>
    <hp:tbl rowCnt="2" colCnt="3">
      <hp:tr>
        <hp:tc>
          <hp:subList><hp:p><hp:run><hp:t>구분</hp:t></hp:run></hp:p></hp:subList>
          <hp:cellAddr colAddr="0" rowAddr="0"/><hp:cellSpan colSpan="1" rowSpan="2"/>
        </hp:tc>
        <hp:tc>
          <hp:subList><hp:p><hp:run><hp:t>학습 주제</hp:t></hp:run></hp:p></hp:subList>
          <hp:cellAddr colAddr="1" rowAddr="0"/><hp:cellSpan colSpan="2" rowSpan="1"/>
        </hp:tc>
      </hp:tr>
      <hp:tr>
        <hp:tc>
          <hp:subList><hp:p><hp:run><hp:t>국어</hp:t></hp:run></hp:p></hp:subList>
          <hp:cellAddr colAddr="1" rowAddr="1"/><hp:cellSpan colSpan="1" rowSpan="1"/>
        </hp:tc>
        <hp:tc>
          <hp:subList><hp:p><hp:run><hp:t>읽기 &amp; 쓰기</hp:t></hp:run></hp:p></hp:subList>
          <hp:cellAddr colAddr="2" rowAddr="1"/><hp:cellSpan colSpan="1" rowSpan="1"/>
        </hp:tc>
      </hp:tr>
    </hp:tbl>
  </hp:run></hp:p>
</hs:sec>`,
    );

    const buf = await zip.generateAsync({ type: 'uint8array' });
    const res = await extractTextFromHwpx(buf);

    expect(res.paragraphCount).toBe(1);
    expect(res.tableCount).toBe(1);
    expect(res.text).toContain('단원 평가 안내문');
    expect(res.text).toContain('| 구분 | 학습 주제 |  |');
    expect(res.text).toContain('|  | 국어 | 읽기 & 쓰기 |');
  });

  it('throws a clear Korean error when section XML and PrvText are missing', async () => {
    const zip = new JSZip();
    zip.file('dummy.txt', 'not an hwpx');
    const buf = await zip.generateAsync({ type: 'uint8array' });
    await expect(extractTextFromHwpx(buf)).rejects.toThrow(/올바른 HWPX/);
  });
});
