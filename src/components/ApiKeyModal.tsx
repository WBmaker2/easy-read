import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { GEMINI_MODEL_OPTIONS, testGeminiApiKey } from '../services/gemini/geminiClient';

interface ApiKeyModalProps {
  isOpen: boolean;
  apiKey: string;
  sessionOnlyKey: boolean;
  model: string;
  onSaveKey: (key: string, sessionOnly: boolean) => void;
  onSaveModel: (model: string) => void;
  onClose: () => void;
}

export function ApiKeyModal({
  isOpen,
  apiKey,
  sessionOnlyKey,
  model,
  onSaveKey,
  onSaveModel,
  onClose,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftSessionOnly, setDraftSessionOnly] = useState(sessionOnlyKey);
  const [draftModel, setDraftModel] = useState(model);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(apiKey);
      setDraftSessionOnly(sessionOnlyKey);
      setDraftModel(model);
      setTestResult(null);
    }
  }, [apiKey, isOpen, model, sessionOnlyKey]);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiApiKey(draftKey, draftModel);
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
  };

  const handleSave = () => {
    onSaveKey(draftKey, draftSessionOnly);
    onSaveModel(draftModel);
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apikey-modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E2DA] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF3F2] text-[#1F5E5B]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 id="apikey-modal-title" className="text-base font-bold text-[#1F2421]">
                Google AI Studio API 키 설정
              </h2>
              <p className="text-xs text-[#565E5A]">
                입력한 키는 이 브라우저에만 저장되며 외부 중계 서버로 전송되지 않습니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#565E5A] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="gemini-api-key" className="text-sm font-semibold text-[#1F2421]">
                Gemini API 키
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5E5B] hover:underline"
              >
                무료 키 발급받기 <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="relative">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => {
                  setDraftKey(e.target.value);
                  setTestResult(null);
                }}
                placeholder="AIza..."
                className="w-full rounded-xl border border-[#D6D1C7] bg-[#FAF9F6] px-3.5 py-2.5 pr-10 text-sm text-[#1F2421] focus:border-[#1F5E5B] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#565E5A] hover:text-[#1F2421]"
                aria-label={showKey ? '키 숨기기' : '키 보기'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Session-only key toggle (shared school PC protection) */}
            <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FCD34D]/80 bg-[#FFFBEB] p-3">
              <input
                type="checkbox"
                checked={draftSessionOnly}
                onChange={(e) => setDraftSessionOnly(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#D97706]"
              />
              <div className="text-xs leading-snug text-[#92400E]">
                <div className="flex items-center gap-1 font-bold">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  이 창을 닫으면 키 자동 삭제 (학교 공용 PC 권장)
                </div>
                <p className="mt-0.5 text-[11px] opacity-90">
                  `sessionStorage`에만 임시 보관해 다음 사용자가 내 API 키를 볼 수 없습니다.
                </p>
              </div>
            </label>
          </div>

          <div>
            <div className="mb-1.5 text-sm font-semibold text-[#1F2421]">변환 모델 선택</div>
            <div className="space-y-2">
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                    draftModel === opt.id
                      ? 'border-[#1F5E5B] bg-[#EAF3F2]/70'
                      : 'border-[#E6E2DA] bg-white hover:bg-[#FAF9F6]'
                  }`}
                >
                  <input
                    type="radio"
                    name="gemini-model"
                    value={opt.id}
                    checked={draftModel === opt.id}
                    onChange={() => setDraftModel(opt.id)}
                    className="mt-1 accent-[#1F5E5B]"
                  />
                  <div>
                    <div className="text-sm font-semibold text-[#1F2421]">{opt.label}</div>
                    <div className="text-xs text-[#565E5A]">{opt.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E6E2DA] bg-[#FAF9F6] px-6 py-3.5">
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={!draftKey.trim() || testing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C7] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC] disabled:opacity-50"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            연결 테스트
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold text-[#565E5A] hover:bg-[#E6E2DA]/60"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-[#1F5E5B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#174946]"
            >
              저장하기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
