import {
  Archive,
  ChevronDown,
  Download,
  FileDown,
  FilePlus2,
  Languages,
  Loader2,
  Printer,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  downloadBilingualVocabCardHwpx,
  downloadEasyReadBundleZip,
  downloadWorksheetHwpx,
  triggerBlobDownload,
} from '../services/hwpx/easyReadHwpxBuilder';
import { patchSchoolTemplateHwpx } from '../services/hwpx/schoolTemplatePatcher';
import { sanitizeFileName } from '../services/hwpx/xmlEscape';
import { MIMETYPE_CONTENT } from '../services/hwpx/templates/containerXml';
import {
  BILINGUAL_LANG_OPTIONS,
  type EasyReadProject,
  type WorksheetLevelNumber,
} from '../types/easyRead';

interface ExportWorksheetMenuProps {
  project: EasyReadProject;
  activeLevel: WorksheetLevelNumber;
  onePageFit: boolean;
  onPrintActive: () => void;
  onPrintAllThree: () => void;
  onNotify: (msg: string) => void;
}

export function ExportWorksheetMenu({
  project,
  activeLevel,
  onePageFit,
  onPrintActive,
  onPrintAllThree,
  onNotify,
}: ExportWorksheetMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);

  const bilingualLang = project.config.supportProfile.bilingualGlossaryLang;
  const hasSeparateVocabCard =
    bilingualLang !== 'none' &&
    project.config.supportProfile.bilingualOutputMode === 'separate_card';
  const langLabel = BILINGUAL_LANG_OPTIONS.find((l) => l.code === bilingualLang)?.label;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleDownloadLevel = async (lvl: WorksheetLevelNumber) => {
    setBusy(`l${lvl}`);
    try {
      await downloadWorksheetHwpx(project, lvl, { onePageFit });
      onNotify(
        `활동지 Level ${lvl} (.hwpx${onePageFit ? ' · 1장 맞춤' : ''}) 다운로드를 시작했습니다.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'HWPX 생성에 실패했습니다.');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  };

  const handleDownloadVocabCard = async () => {
    setBusy('vocab');
    try {
      await downloadBilingualVocabCardHwpx(project);
      onNotify(`다국어 어휘 카드 (${langLabel}) .hwpx 다운로드를 시작했습니다.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '어휘 카드 생성에 실패했습니다.');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  };

  const handleDownloadZip = async () => {
    setBusy('zip');
    try {
      await downloadEasyReadBundleZip(project, { onePageFit });
      onNotify(
        hasSeparateVocabCard
          ? '3단계 활동지 + 교사 지도안(정답·루브릭) + 다국어 어휘 카드 ZIP을 내려받았습니다.'
          : '3단계 활동지 + 교사 지도안(정답·루브릭) 일괄 ZIP을 내려받았습니다.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ZIP 생성에 실패했습니다.');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  };

  const handleTemplatePatch = async (file: File) => {
    setBusy('template');
    try {
      const buf = await file.arrayBuffer();
      const result = await patchSchoolTemplateHwpx(buf, project, activeLevel);
      const baseName = sanitizeFileName(
        project.worksheets[1].documentTitle || project.diagnosis.documentTitle,
      );
      const suffix = activeLevel === 1 ? 'A' : activeLevel === 2 ? 'B' : 'C';
      triggerBlobDownload(
        new Blob([result.bytes.slice()], { type: MIMETYPE_CONTENT }),
        `${baseName}_학교양식_${suffix}.hwpx`,
      );
      onNotify(
        result.mode === 'placeholder'
          ? `학교 양식 치환 완료 (${result.replacedTokens.join(', ')})`
          : '기존 학교 양식 하단에 활동지를 안전하게 덧붙여 저장했습니다.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '학교 양식 패칭에 실패했습니다.');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  };

  return (
    <div ref={menuRef} className="no-print relative flex items-center gap-1.5">
      <input
        ref={templateInputRef}
        type="file"
        accept=".hwpx"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleTemplatePatch(file);
            e.target.value = '';
          }
        }}
      />
      <button
        type="button"
        onClick={() => void handleDownloadZip()}
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F5E5B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#174946] disabled:opacity-60"
      >
        {busy === 'zip' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Archive className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">3단계 + 지도안</span> ZIP
      </button>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Download className="h-3.5 w-3.5" />
        개별·인쇄
        <ChevronDown className="h-3 w-3" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1.5 w-72 overflow-hidden rounded-xl border border-[#E6E2DA] bg-white py-1.5 shadow-xl"
        >
          <div className="px-3 py-1 text-[10px] font-bold tracking-wide text-[#858B87]">
            낙인 방지 개별 HWPX {onePageFit ? '(1장 맞춤 ON)' : '(외관 통일)'}
          </div>
          {([1, 2, 3] as WorksheetLevelNumber[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="menuitem"
              onClick={() => void handleDownloadLevel(lvl)}
              disabled={busy !== null}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#1F2421] hover:bg-[#FAF9F6]"
            >
              <span className="flex items-center gap-2">
                {busy === `l${lvl}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1F5E5B]" />
                ) : (
                  <FileDown className="h-3.5 w-3.5 text-[#1F5E5B]" />
                )}
                <span>
                  활동지 {lvl === 1 ? 'A (● 기본)' : lvl === 2 ? 'B (◐ 쉬운읽기)' : 'C (○ 기초힌트)'}
                </span>
              </span>
              <span className="text-[10px] text-[#858B87]">.hwpx</span>
            </button>
          ))}

          {hasSeparateVocabCard && (
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleDownloadVocabCard()}
              disabled={busy !== null}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#92400E] hover:bg-[#FFFBEB]"
            >
              <span className="flex items-center gap-2">
                {busy === 'vocab' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>다국어 어휘 카드 ({langLabel})</span>
              </span>
              <span className="text-[10px]">.hwpx</span>
            </button>
          )}

          <div className="my-1.5 border-t border-[#E6E2DA]" />
          <div className="px-3 py-1 text-[10px] font-bold tracking-wide text-[#858B87]">
            기존 학교 양식 패칭
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={busy !== null}
            onClick={() => templateInputRef.current?.click()}
            className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-[#1F2421] hover:bg-[#FAF9F6]"
          >
            {busy === 'template' ? (
              <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#1F5E5B]" />
            ) : (
              <FilePlus2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F5E5B]" />
            )}
            <div>
              <div className="font-semibold">학교 양식(.hwpx)에 적용 (L{activeLevel})</div>
              <div className="text-[10px] text-[#858B87]">
                {'{{제목}} {{본문}} {{문항}} 또는 자동 덧붙이기'}
              </div>
            </div>
          </button>

          <div className="my-1.5 border-t border-[#E6E2DA]" />
          <div className="px-3 py-1 text-[10px] font-bold tracking-wide text-[#858B87]">
            A4 인쇄 / PDF 저장
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onPrintActive();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1F2421] hover:bg-[#FAF9F6]"
          >
            <Printer className="h-3.5 w-3.5 text-[#565E5A]" />
            현재 선택(Level {activeLevel})만 인쇄
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onPrintAllThree();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-[#1F5E5B] hover:bg-[#EAF3F2]/60"
          >
            <Printer className="h-3.5 w-3.5" />
            3단계(●/◐/○) 한 번에 인쇄 (3장)
          </button>
        </div>
      )}
    </div>
  );
}
