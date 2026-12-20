import { Download, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import { useRef } from 'react';
import { exportProjectAsJsonFile } from '../services/storage/worksheetLibraryDb';
import type { EasyReadProject } from '../types/easyRead';

interface LibraryDrawerProps {
  isOpen: boolean;
  items: EasyReadProject[];
  onClose: () => void;
  onSelect: (project: EasyReadProject) => void;
  onImportFile: (file: File) => void;
  onDelete: (id: string) => void;
}

export function LibraryDrawer({
  isOpen,
  items,
  onClose,
  onSelect,
  onImportFile,
  onDelete,
}: LibraryDrawerProps) {
  const importRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  return (
    <div className="no-print fixed inset-0 z-40 flex justify-end bg-[#1F2421]/30 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E2DA] bg-[#FAF9F6] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E2DA] bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-[#1F5E5B]" />
            <div>
              <h2 className="text-sm font-bold text-[#1F2421]">변환 학습지 보관함</h2>
              <p className="text-xs text-[#565E5A]">IndexedDB 자동 저장 · {items.length}개</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#565E5A] hover:bg-[#F3F1EC]"
            aria-label="보관함 닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share / Backup toolbar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E6E2DA] bg-[#F4F2EC] px-4 py-2.5">
          <span className="text-[11px] font-medium text-[#565E5A]">
            동료 교사 공유용 `.easyread.json`
          </span>
          <input
            ref={importRef}
            type="file"
            accept=".json,.easyread.json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportFile(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1F2421] hover:bg-[#EAF3F2]"
          >
            <Upload className="h-3.5 w-3.5 text-[#1F5E5B]" />
            JSON 가져오기
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6D1C7] bg-white px-5 py-12 text-center">
              <p className="text-sm font-semibold text-[#1F2421]">저장된 학습지가 아직 없습니다</p>
              <p className="mt-1 text-xs text-[#565E5A]">
                원본 자료를 변환하거나 편집본 저장 버튼을 누르면 차시별로 이곳에 보관됩니다.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="group rounded-2xl border border-[#E6E2DA] bg-white p-4 transition hover:border-[#1F5E5B]/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#1F5E5B]">
                      <span>{item.config.grade}</span>
                      <span>·</span>
                      <span>{item.config.subject}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#1F2421] group-hover:text-[#1F5E5B]">
                      {item.diagnosis.documentTitle}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#565E5A]">
                      <span className="rounded-md bg-[#F3F1EC] px-2 py-0.5 tabular-nums">
                        {item.readability.source.avgWordsPerSentence} →{' '}
                        {item.readability.levels[2].avgWordsPerSentence}어절
                      </span>
                      <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 font-medium text-[#065F46] tabular-nums">
                        핵심어 {item.readability.levels[2].preservedTermRatePct}% 보존
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-[#858B87]">
                      {new Date(item.updatedAt).toLocaleString('ko-KR')}
                    </p>
                  </button>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => exportProjectAsJsonFile(item)}
                      className="rounded-lg p-1.5 text-[#565E5A] hover:bg-[#EAF3F2] hover:text-[#1F5E5B]"
                      title=".easyread.json 백업/공유"
                      aria-label={`${item.diagnosis.documentTitle} JSON 내보내기`}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="rounded-lg p-1.5 text-[#858B87] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      aria-label={`${item.diagnosis.documentTitle} 삭제`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
