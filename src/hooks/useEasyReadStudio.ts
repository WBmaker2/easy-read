import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_PROJECTS } from '../data/demoWorksheets';
import {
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
  SourceInputPayload,
  SupportProfile,
  WorksheetLevelNumber,
} from '../types/easyRead';

export type StudioStep = 'input' | 'studio';

export function useEasyReadStudio() {
  const [step, setStep] = useState<StudioStep>('input');
  const [apiKey, setApiKeyState] = useState<string>(() => loadSavedApiKey());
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
  const [activeLevel, setActiveLevel] = useState<WorksheetLevelNumber>(2);
  const [library, setLibrary] = useState<EasyReadProject[]>([]);

  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      // IndexedDB may be unavailable in restricted contexts
    }
  }, []);

  useEffect(() => {
    void refreshLibrary();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      abortRef.current?.abort();
    };
  }, [refreshLibrary]);

  const setApiKey = useCallback(
    (nextKey: string) => {
      const trimmed = nextKey.trim();
      setApiKeyState(trimmed);
      saveApiKey(trimmed);
      if (trimmed) showToast('API 키가 브라우저에 안전하게 저장되었습니다.');
    },
    [showToast],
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
      const target =
        DEMO_PROJECTS.find((p) => p.id === demoId) ?? DEMO_PROJECTS[0];
      // Deep clone so inline editing never mutates the template constant
      const cloned: EasyReadProject = JSON.parse(JSON.stringify(target)) as EasyReadProject;
      setActiveProject(cloned);
      setConfig(cloned.config);
      setActiveLevel(2);
      setErrorMessage(null);
      setStep('studio');
      showToast(`샘플 불러오기 완료: ${cloned.diagnosis.documentTitle}`);
    },
    [showToast],
  );

  const runTransform = useCallback(async () => {
    setErrorMessage(null);

    if (!apiKey.trim()) {
      setErrorMessage('NEEDS_API_KEY');
      return;
    }

    const hasInput =
      (source.kind === 'pdf' && Boolean(source.base64Data)) ||
      (source.kind === 'image' && Boolean(source.base64Data)) ||
      source.rawText.trim().length >= 20;

    if (!hasInput) {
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
        signal: controller.signal,
        onProgress: setProgress,
      });

      setActiveProject(project);
      setActiveLevel(2);
      setStep('studio');
      try {
        await saveProjectToLibrary(project);
        await refreshLibrary();
      } catch {
        // Non-fatal if IndexedDB fails
      }
      showToast('3단계 맞춤형 활동지가 생성되어 보관함에 저장되었습니다.');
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
  }, [apiKey, config, model, refreshLibrary, showToast, source]);

  const cancelTransform = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  /** Recomputes metrics deterministically whenever the teacher edits text inline. */
  const mutateActiveProject = useCallback(
    (updater: (prev: EasyReadProject) => EasyReadProject) => {
      setActiveProject((prev) => {
        if (!prev) return prev;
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

  /** Anti-stigma enforced: editing title updates ALL 3 levels identically. */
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
      setConfig(cloned.config);
      setActiveLevel(2);
      setStep('studio');
      showToast(`불러오기 완료: ${cloned.diagnosis.documentTitle}`);
    },
    [showToast],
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
    library,
    isRunning,
    progress,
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
    toggleProjectAntiStigma,
    saveCurrentToLibrary,
    loadFromLibrary,
    removeFromLibrary,
  };
}
