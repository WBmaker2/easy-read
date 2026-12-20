import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import {
  regenerateSingleQuestion,
  runEasyReadPipeline,
  stripStigmaLabels,
  type PipelineProgress,
} from '../services/gemini/easyReadPipeline';
import { AbortPipelineError, DEFAULT_GEMINI_MODEL } from '../services/gemini/geminiClient';
import { compareReadability } from '../services/metrics/readabilityMetrics';
import {
  deleteLibraryProject,
  listLibraryProjects,
  loadSavedApiKey,
  loadSavedModel,
  loadSavedSupportProfile,
  loadSessionOnlyKeyMode,
  parseImportedProjectJson,
  saveApiKey,
  saveModel,
  saveProjectToLibrary,
  saveSupportProfile,
} from '../services/storage/worksheetLibraryDb';
import type {
  AdaptedPassage,
  AdaptedQuestion,
  EasyReadProject,
  GlossaryEntry,
  PipelineConfig,
  SourceDiagnosis,
  SourceInputPayload,
  SupportProfile,
  WorksheetLevelNumber,
} from '../types/easyRead';

export type StudioStep = 'input' | 'studio';

const MAX_UNDO_HISTORY = 25;

export function useEasyReadStudio() {
  const [step, setStep] = useState<StudioStep>('input');
  const [apiKey, setApiKeyState] = useState<string>(() => loadSavedApiKey());
  const [sessionOnlyKey, setSessionOnlyKeyState] = useState<boolean>(() =>
    loadSessionOnlyKeyMode(),
  );
  const [model, setModelState] = useState<string>(() => loadSavedModel() || DEFAULT_GEMINI_MODEL);
  const [config, setConfig] = useState<PipelineConfig>(() => ({
    grade: '초등 5~6학년',
    subject: '과학',
    teacherNote: '',
    supportProfile: loadSavedSupportProfile(),
  }));

  const [source, setSource] = useState<SourceInputPayload>({
    kind: 'text',
    rawText: '',
  });

  const [activeProject, setActiveProject] = useState<EasyReadProject | null>(null);
  const [pastStack, setPastStack] = useState<EasyReadProject[]>([]);
  const [futureStack, setFutureStack] = useState<EasyReadProject[]>([]);
  const [activeLevel, setActiveLevel] = useState<WorksheetLevelNumber>(2);
  const [onePageFit, setOnePageFit] = useState<boolean>(false);
  const [library, setLibrary] = useState<EasyReadProject[]>([]);

  const [isRunning, setIsRunning] = useState(false);
  const [regeneratingQuestionId, setRegeneratingQuestionId] = useState<string | null>(null);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [cachedDiagnosis, setCachedDiagnosis] = useState<SourceDiagnosis | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2800);
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const items = await listLibraryProjects();
      setLibrary(items);
    } catch {
      // IndexedDB may be unavailable
    }
  }, []);

  useEffect(() => {
    void refreshLibrary();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      abortRef.current?.abort();
    };
  }, [refreshLibrary]);

  // Debounced auto-save for non-demo projects
  useEffect(() => {
    if (!activeProject || activeProject.isDemo) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      void saveProjectToLibrary(activeProject).then(() => refreshLibrary()).catch(() => {});
    }, 1500);
  }, [activeProject, refreshLibrary]);

  const setApiKey = useCallback(
    (nextKey: string, nextSessionOnly = sessionOnlyKey) => {
      const trimmed = nextKey.trim();
      setApiKeyState(trimmed);
      setSessionOnlyKeyState(nextSessionOnly);
      saveApiKey(trimmed, nextSessionOnly);
      if (trimmed) {
        showToast(
          nextSessionOnly
            ? 'API 키가 세션 전용(창 닫힘 시 삭제)으로 저장되었습니다.'
            : 'API 키가 브라우저에 안전하게 저장되었습니다.',
        );
      }
    },
    [sessionOnlyKey, showToast],
  );

  const setModel = useCallback((nextModel: string) => {
    setModelState(nextModel);
    saveModel(nextModel);
  }, []);

  const updateSupportProfile = useCallback((patch: Partial<SupportProfile>) => {
    setConfig((prev) => {
      const nextProfile = { ...prev.supportProfile, ...patch };
      saveSupportProfile(nextProfile);
      return { ...prev, supportProfile: nextProfile };
    });
  }, []);

  const openDemoProject = useCallback(
    (demoId?: string) => {
      const target = DEMO_PROJECTS.find((p) => p.id === demoId) ?? DEMO_PROJECTS[0];
      const cloned: EasyReadProject = JSON.parse(JSON.stringify(target)) as EasyReadProject;
      setActiveProject(cloned);
      setPastStack([]);
      setFutureStack([]);
      setConfig(cloned.config);
      setActiveLevel(2);
      setOnePageFit(false);
      setErrorMessage(null);
      setStep('studio');
      showToast(`샘플 불러오기 완료: ${cloned.diagnosis.documentTitle}`);
    },
    [showToast],
  );

  const runTransform = useCallback(
    async (options?: { resumeFromCheckpoint?: boolean }) => {
      setErrorMessage(null);

      if (!apiKey.trim()) {
        setErrorMessage('NEEDS_API_KEY');
        return;
      }

      const hasImages = Boolean(source.images && source.images.length > 0) || Boolean(source.base64Data);
      const hasInput =
        (source.kind === 'pdf' && Boolean(source.base64Data)) ||
        (source.kind === 'image' && hasImages) ||
        source.rawText.trim().length >= 20;

      if (!hasInput && !options?.resumeFromCheckpoint) {
        setErrorMessage('변환할 원본 자료를 업로드하거나 지문 텍스트를 20자 이상 입력해 주세요.');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setProgress({
        stage: 'stage1',
        percent: 8,
        label: '변환 준비 중...',
      });

      try {
        const project = await runEasyReadPipeline({
          apiKey,
          model,
          source,
          config,
          cachedDiagnosis: options?.resumeFromCheckpoint ? cachedDiagnosis ?? undefined : undefined,
          onDiagnosisComplete: (diag) => setCachedDiagnosis(diag),
          signal: controller.signal,
          onProgress: setProgress,
        });

        setCachedDiagnosis(null);
        setActiveProject(project);
        setPastStack([]);
        setFutureStack([]);
        setActiveLevel(2);
        setOnePageFit(false);
        setStep('studio');
        try {
          await saveProjectToLibrary(project);
          await refreshLibrary();
        } catch {
          // non-fatal
        }
        showToast('3단계 맞춤형 활동지 + 정답·루브릭이 생성되어 저장되었습니다.');
      } catch (err) {
        if (err instanceof AbortPipelineError) {
          showToast('변환이 중단되었습니다.');
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : '변환 중 예상치 못한 오류가 발생했습니다.',
          );
        }
      } finally {
        setIsRunning(false);
        abortRef.current = null;
      }
    },
    [apiKey, cachedDiagnosis, config, model, refreshLibrary, showToast, source],
  );

  const cancelTransform = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  /** Mutates activeProject while pushing snapshot onto Undo stack & recomputing metrics. */
  const mutateActiveProject = useCallback(
    (updater: (prev: EasyReadProject) => EasyReadProject) => {
      setActiveProject((prev) => {
        if (!prev) return prev;
        setPastStack((stack) => [...stack.slice(-MAX_UNDO_HISTORY + 1), prev]);
        setFutureStack([]);
        const draft = updater(prev);
        const readability = compareReadability(
          draft.diagnosis,
          draft.sourceRawText,
          draft.worksheets,
        );
        return {
          ...draft,
          updatedAt: new Date().toISOString(),
          readability,
        };
      });
    },
    [],
  );

  const undo = useCallback(() => {
    setPastStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setActiveProject((curr) => {
        if (curr) setFutureStack((f) => [curr, ...f].slice(0, MAX_UNDO_HISTORY));
        return previous;
      });
      showToast('편집 내용을 되돌렸습니다.');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  const redo = useCallback(() => {
    setFutureStack((stack) => {
      if (stack.length === 0) return stack;
      const next = stack[0];
      setActiveProject((curr) => {
        if (curr) setPastStack((p) => [...p.slice(-MAX_UNDO_HISTORY + 1), curr]);
        return next;
      });
      showToast('되돌린 내용을 다시 적용했습니다.');
      return stack.slice(1);
    });
  }, [showToast]);

  // Global Cmd/Ctrl+Z & Shift+Z keyboard shortcut when in Studio
  useEffect(() => {
    if (step !== 'studio') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, step, undo]);

  const updateCommonTitle = useCallback(
    (newTitle: string) => {
      const safe = stripStigmaLabels(newTitle);
      mutateActiveProject((prev) => ({
        ...prev,
        diagnosis: { ...prev.diagnosis, documentTitle: safe },
        worksheets: {
          1: { ...prev.worksheets[1], documentTitle: safe },
          2: { ...prev.worksheets[2], documentTitle: safe },
          3: { ...prev.worksheets[3], documentTitle: safe },
        },
      }));
    },
    [mutateActiveProject],
  );

  const updateCommonObjective = useCallback(
    (newObj: string) => {
      mutateActiveProject((prev) => ({
        ...prev,
        diagnosis: { ...prev.diagnosis, learningObjective: newObj },
        worksheets: {
          1: { ...prev.worksheets[1], learningObjective: newObj },
          2: { ...prev.worksheets[2], learningObjective: newObj },
          3: { ...prev.worksheets[3], learningObjective: newObj },
        },
      }));
    },
    [mutateActiveProject],
  );

  const updatePassage = useCallback(
    (level: WorksheetLevelNumber, index: number, patch: Partial<AdaptedPassage>) => {
      mutateActiveProject((prev) => {
        const ws = prev.worksheets[level];
        const nextPassages = ws.passages.map((p, idx) =>
          idx === index ? { ...p, ...patch } : p,
        );
        return {
          ...prev,
          worksheets: {
            ...prev.worksheets,
            [level]: { ...ws, passages: nextPassages },
          },
        };
      });
    },
    [mutateActiveProject],
  );

  const updateGlossary = useCallback(
    (level: WorksheetLevelNumber, index: number, patch: Partial<GlossaryEntry>) => {
      mutateActiveProject((prev) => {
        const ws = prev.worksheets[level];
        const nextGlossary = ws.glossaryBox.map((g, idx) =>
          idx === index ? { ...g, ...patch } : g,
        );
        return {
          ...prev,
          worksheets: {
            ...prev.worksheets,
            [level]: { ...ws, glossaryBox: nextGlossary },
          },
        };
      });
    },
    [mutateActiveProject],
  );

  const addGlossaryEntry = useCallback(
    (level: WorksheetLevelNumber) => {
      mutateActiveProject((prev) => {
        const ws = prev.worksheets[level];
        return {
          ...prev,
          worksheets: {
            ...prev.worksheets,
            [level]: {
              ...ws,
              glossaryBox: [
                ...ws.glossaryBox,
                { term: '새 용어', easyMeaning: '쉬운 말 풀이', example: '' },
              ],
            },
          },
        };
      });
    },
    [mutateActiveProject],
  );

  const removeGlossaryEntry = useCallback(
    (level: WorksheetLevelNumber, index: number) => {
      mutateActiveProject((prev) => {
        const ws = prev.worksheets[level];
        return {
          ...prev,
          worksheets: {
            ...prev.worksheets,
            [level]: {
              ...ws,
              glossaryBox: ws.glossaryBox.filter((_, idx) => idx !== index),
            },
          },
        };
      });
    },
    [mutateActiveProject],
  );

  const updateQuestion = useCallback(
    (level: WorksheetLevelNumber, index: number, patch: Partial<AdaptedQuestion>) => {
      mutateActiveProject((prev) => {
        const ws = prev.worksheets[level];
        const nextQuestions = ws.questions.map((q, idx) =>
          idx === index ? { ...q, ...patch } : q,
        );
        return {
          ...prev,
          worksheets: {
            ...prev.worksheets,
            [level]: { ...ws, questions: nextQuestions },
          },
        };
      });
    },
    [mutateActiveProject],
  );

  const regenerateQuestionAction = useCallback(
    async (
      level: WorksheetLevelNumber,
      index: number,
      mode: 'easier' | 'add_wordbank',
    ) => {
      if (!activeProject) return;
      if (!apiKey.trim()) {
        showToast('개별 문항 AI 재생성에는 API 키가 필요합니다.');
        return;
      }
      const q = activeProject.worksheets[level].questions[index];
      if (!q) return;

      setRegeneratingQuestionId(q.id);
      try {
        const updated = await regenerateSingleQuestion({
          apiKey,
          model,
          level,
          question: q,
          mode,
          preservedTerms: activeProject.diagnosis.preservedTerms,
          passageContext: activeProject.worksheets[level].passages.map((p) => p.text).join('\n'),
          grade: activeProject.config.grade,
          subject: activeProject.config.subject,
        });
        updateQuestion(level, index, updated);
        showToast(
          mode === 'add_wordbank'
            ? `문항 ${q.no}에 보기 카드 비계를 추가했습니다.`
            : `문항 ${q.no}을(를) 더 쉽게 다듬었습니다.`,
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '문항 재생성에 실패했습니다.');
      } finally {
        setRegeneratingQuestionId(null);
      }
    },
    [activeProject, apiKey, model, showToast, updateQuestion],
  );

  const toggleProjectAntiStigma = useCallback(
    (enabled: boolean) => {
      updateSupportProfile({ antiStigmaMode: enabled });
      mutateActiveProject((prev) => ({
        ...prev,
        config: {
          ...prev.config,
          supportProfile: { ...prev.config.supportProfile, antiStigmaMode: enabled },
        },
      }));
    },
    [mutateActiveProject, updateSupportProfile],
  );

  const saveCurrentToLibrary = useCallback(async () => {
    if (!activeProject) return;
    const toSave: EasyReadProject = {
      ...activeProject,
      isDemo: false,
      id: activeProject.isDemo ? `er-${Date.now()}` : activeProject.id,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectToLibrary(toSave);
    setActiveProject(toSave);
    await refreshLibrary();
    showToast('보관함에 현재 편집본을 저장했습니다.');
  }, [activeProject, refreshLibrary, showToast]);

  const loadFromLibrary = useCallback(
    (project: EasyReadProject) => {
      const cloned: EasyReadProject = JSON.parse(JSON.stringify(project)) as EasyReadProject;
      setActiveProject(cloned);
      setPastStack([]);
      setFutureStack([]);
      setConfig(cloned.config);
      setActiveLevel(2);
      setStep('studio');
      showToast(`불러오기 완료: ${cloned.diagnosis.documentTitle}`);
    },
    [showToast],
  );

  const importProjectFile = useCallback(
    async (file: File) => {
      try {
        const project = await parseImportedProjectJson(file);
        await saveProjectToLibrary(project);
        await refreshLibrary();
        loadFromLibrary(project);
        showToast('외부 .easyread.json 학습지를 불러왔습니다.');
      } catch (err) {
        showToast(
          err instanceof Error
            ? `파일 가져오기 실패: ${err.message}`
            : '유효한 .easyread.json 파일이 아닙니다.',
        );
      }
    },
    [loadFromLibrary, refreshLibrary, showToast],
  );

  const removeFromLibrary = useCallback(
    async (id: string) => {
      await deleteLibraryProject(id);
      await refreshLibrary();
      showToast('보관함에서 삭제했습니다.');
    },
    [refreshLibrary, showToast],
  );

  return {
    step,
    setStep,
    apiKey,
    sessionOnlyKey,
    setApiKey,
    model,
    setModel,
    config,
    setConfig,
    updateSupportProfile,
    source,
    setSource,
    activeProject,
    activeLevel,
    setActiveLevel,
    onePageFit,
    setOnePageFit,
    canUndo: pastStack.length > 0,
    canRedo: futureStack.length > 0,
    undo,
    redo,
    library,
    isRunning,
    regeneratingQuestionId,
    progress,
    hasCheckpoint: cachedDiagnosis !== null,
    errorMessage,
    setErrorMessage,
    toastMessage,
    showToast,
    openDemoProject,
    runTransform,
    cancelTransform,
    updateCommonTitle,
    updateCommonObjective,
    updatePassage,
    updateGlossary,
    addGlossaryEntry,
    removeGlossaryEntry,
    updateQuestion,
    regenerateQuestionAction,
    toggleProjectAntiStigma,
    saveCurrentToLibrary,
    loadFromLibrary,
    importProjectFile,
    removeFromLibrary,
  };
}
