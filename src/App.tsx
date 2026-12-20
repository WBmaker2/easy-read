import {
  BookOpen,
  FolderOpen,
  GraduationCap,
  KeyRound,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ExportWorksheetMenu } from './components/ExportWorksheetMenu';
import { LibraryDrawer } from './components/LibraryDrawer';
import { ReadabilityKpiBar } from './components/ReadabilityKpiBar';
import { SourceInputPanel } from './components/SourceInputPanel';
import { SplitCompareEditor, WorksheetA4Sheet } from './components/SplitCompareEditor';
import { TeacherIepDrawer } from './components/TeacherIepDrawer';
import { useEasyReadStudio } from './hooks/useEasyReadStudio';
import type { WorksheetLevelNumber } from './types/easyRead';

export function App() {
  const studio = useEasyReadStudio();
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [iepDrawerOpen, setIepDrawerOpen] = useState(true);
  const [printMode, setPrintMode] = useState<'active' | 'all'>('active');

  const triggerPrint = (mode: 'active' | 'all') => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const levelsToPrint: WorksheetLevelNumber[] =
    printMode === 'all' ? [1, 2, 3] : [studio.activeLevel];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1F2421]">
      {/* Slim Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#E6E2DA] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => studio.setStep('input')}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1F5E5B] text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-[#1F2421]">EasyRead</div>
              <div className="hidden text-[10px] font-medium text-[#565E5A] sm:block">
                3단계 맞춤형 학습지 변환기
              </div>
            </div>
          </button>

          <nav
            className="flex items-center gap-1 rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-1"
            aria-label="작업 단계"
          >
            <button
              type="button"
              onClick={() => studio.setStep('input')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                studio.step === 'input'
                  ? 'bg-white text-[#1F2421] shadow-xs'
                  : 'text-[#565E5A] hover:text-[#1F2421]'
              }`}
            >
              1. 원본 입력
            </button>
            <button
              type="button"
              disabled={!studio.activeProject}
              onClick={() => studio.setStep('studio')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${
                studio.step === 'studio'
                  ? 'bg-white text-[#1F2421] shadow-xs'
                  : 'text-[#565E5A] hover:text-[#1F2421]'
              }`}
            >
              2. 비교 편집 스튜디오
            </button>
          </nav>

          <div className="flex items-center gap-1.5">
            {studio.step === 'studio' && studio.activeProject && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    studio.toggleProjectAntiStigma(
                      !studio.activeProject!.config.supportProfile.antiStigmaMode,
                    )
                  }
                  className={`hidden items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition md:inline-flex ${
                    studio.activeProject.config.supportProfile.antiStigmaMode
                      ? 'border-[#1F5E5B]/40 bg-[#EAF3F2] text-[#1F5E5B]'
                      : 'border-[#E6E2DA] bg-white text-[#565E5A]'
                  }`}
                  title="제목·이름표를 100% 통일하고 미세 기호만 표시"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  낙인 방지
                </button>
                <button
                  type="button"
                  onClick={() => void studio.saveCurrentToLibrary()}
                  className="hidden items-center gap-1 rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC] sm:inline-flex"
                  title="IndexedDB 보관함에 저장"
                >
                  <Save className="h-3.5 w-3.5" />
                  저장
                </button>
                <button
                  type="button"
                  onClick={() => setIepDrawerOpen((o) => !o)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    iepDrawerOpen
                      ? 'border-[#1F5E5B] bg-[#EAF3F2] text-[#1F5E5B]'
                      : 'border-[#D6D1C7] bg-white text-[#1F2421] hover:bg-[#F3F1EC]'
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">IEP·루브릭</span>
                </button>
                <ExportWorksheetMenu
                  project={studio.activeProject}
                  activeLevel={studio.activeLevel}
                  onePageFit={studio.onePageFit}
                  onPrintActive={() => triggerPrint('active')}
                  onPrintAllThree={() => triggerPrint('all')}
                  onNotify={studio.showToast}
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
              title="저장된 학습지 보관함"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">보관함</span>
              {studio.library.length > 0 && (
                <span className="rounded-full bg-[#EAF3F2] px-1.5 text-[10px] font-bold text-[#1F5E5B] tabular-nums">
                  {studio.library.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setApiModalOpen(true)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                studio.apiKey
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#D6D1C7] bg-white text-[#1F2421] hover:bg-[#F3F1EC]'
              }`}
              title="Google AI Studio API 키 설정"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {studio.apiKey ? (studio.sessionOnlyKey ? '세션 키' : '키 연결됨') : 'API 키'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {studio.step === 'input' || !studio.activeProject ? (
        <main className="no-print flex-1">
          <SourceInputPanel
            config={studio.config}
            source={studio.source}
            hasApiKey={Boolean(studio.apiKey)}
            isRunning={studio.isRunning}
            hasCheckpoint={studio.hasCheckpoint}
            progress={studio.progress}
            errorMessage={studio.errorMessage}
            onChangeConfig={studio.setConfig}
            onToggleProfile={studio.updateSupportProfile}
            onChangeSource={studio.setSource}
            onRunTransform={(opts) => void studio.runTransform(opts)}
            onCancelTransform={studio.cancelTransform}
            onOpenApiKeyModal={() => setApiModalOpen(true)}
            onOpenDemo={studio.openDemoProject}
          />
        </main>
      ) : (
        <main className="no-print flex min-h-0 flex-1 flex-col lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
          <ReadabilityKpiBar
            project={studio.activeProject}
            activeLevel={studio.activeLevel}
          />
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
            <SplitCompareEditor
              project={studio.activeProject}
              activeLevel={studio.activeLevel}
              onePageFit={studio.onePageFit}
              canUndo={studio.canUndo}
              canRedo={studio.canRedo}
              regeneratingQuestionId={studio.regeneratingQuestionId}
              onUndo={studio.undo}
              onRedo={studio.redo}
              onToggleOnePageFit={() => studio.setOnePageFit((v) => !v)}
              onSelectLevel={studio.setActiveLevel}
              onUpdateCommonTitle={studio.updateCommonTitle}
              onUpdateCommonObjective={studio.updateCommonObjective}
              onUpdatePassage={studio.updatePassage}
              onUpdateGlossary={studio.updateGlossary}
              onAddGlossary={studio.addGlossaryEntry}
              onRemoveGlossary={studio.removeGlossaryEntry}
              onUpdateQuestion={studio.updateQuestion}
              onRegenerateQuestion={(lvl, idx, mode) =>
                void studio.regenerateQuestionAction(lvl, idx, mode)
              }
            />
            <TeacherIepDrawer
              isOpen={iepDrawerOpen}
              project={studio.activeProject}
              onClose={() => setIepDrawerOpen(false)}
            />
          </div>
        </main>
      )}

      {/* Print-Only A4 Sheets */}
      {studio.activeProject && (
        <div className="hidden print:block">
          {levelsToPrint.map((lvl, idx) => (
            <div
              key={lvl}
              className={idx < levelsToPrint.length - 1 ? 'print-page-break' : ''}
            >
              <WorksheetA4Sheet
                worksheet={studio.activeProject!.worksheets[lvl]}
                commonTitle={
                  studio.activeProject!.worksheets[1].documentTitle ||
                  studio.activeProject!.diagnosis.documentTitle
                }
                antiStigmaMode={studio.activeProject!.config.supportProfile.antiStigmaMode}
                onePageFit={studio.onePageFit}
                showInlineBilingual={
                  studio.activeProject!.config.supportProfile.bilingualGlossaryLang !== 'none' &&
                  studio.activeProject!.config.supportProfile.bilingualOutputMode === 'inline'
                }
                showVisualScaffolding={
                  studio.activeProject!.config.supportProfile.showVisualScaffolding !== false
                }
                preservedTerms={studio.activeProject!.diagnosis.preservedTerms}
                className="print-only-sheet"
              />
            </div>
          ))}
        </div>
      )}

      <ApiKeyModal
        isOpen={apiModalOpen}
        apiKey={studio.apiKey}
        sessionOnlyKey={studio.sessionOnlyKey}
        model={studio.model}
        onSaveKey={studio.setApiKey}
        onSaveModel={studio.setModel}
        onClose={() => setApiModalOpen(false)}
      />

      <LibraryDrawer
        isOpen={libraryOpen}
        items={studio.library}
        onClose={() => setLibraryOpen(false)}
        onSelect={studio.loadFromLibrary}
        onImportFile={(file) => void studio.importProjectFile(file)}
        onDelete={(id) => void studio.removeFromLibrary(id)}
      />

      {studio.toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1F2421] px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {studio.toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
