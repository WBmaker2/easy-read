import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_MODEL_OPTIONS: Array<{
  id: string;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (권장·무료 티어 최적)',
    description: '1M 컨텍스트 · 고속 3단계 변환 · Code Execution 지원',
  },
  {
    id: 'gemini-3.5-flash',
    label: 'Gemini 3.5 Flash (균형 폴백)',
    description: '복잡한 교과서 PDF·표 구조 정밀 분석 대응',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite (경량 폴백)',
    description: '할당량 초과(429) 시 빠른 대체 모델',
  },
];

export type ThinkingLevelOption = 'minimal' | 'low' | 'medium' | 'high';

export type GeminiInputBlock =
  | { type: 'text'; text: string }
  | { type: 'document'; data: string; mime_type: 'application/pdf' }
  | { type: 'image'; data: string; mime_type: string };

export class RateLimitError extends Error {
  readonly status = 429;
  constructor(message = 'API 호출 한도(429)에 도달했습니다.') {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class AbortPipelineError extends Error {
  constructor(message = '사용자에 의해 변환이 중단되었습니다.') {
    super(message);
    this.name = 'AbortPipelineError';
  }
}

export function isRateLimitError(error: unknown): boolean {
  if (error instanceof RateLimitError) return true;
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { status?: number; code?: number; message?: string };
  if (errObj.status === 429 || errObj.code === 429) return true;
  const msg = String(errObj.message ?? '');
  return /429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg);
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Google AI Studio API 키가 입력되지 않았습니다.');
  }
  return new GoogleGenAI({ apiKey: trimmed });
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) return fenced[1].trim();

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function extractCodeExecutionNotes(response: unknown): string | undefined {
  if (!response || typeof response !== 'object') return undefined;
  const respRec = response as { steps?: unknown[]; outputs?: unknown[] };
  const chunks: string[] = [];

  // Newer Interactions API `steps` schema (>= 2.0.0)
  if (Array.isArray(respRec.steps)) {
    for (const step of respRec.steps) {
      if (!step || typeof step !== 'object') continue;
      const rec = step as Record<string, unknown>;
      const type = String(rec.type ?? '');
      if (type === 'code_execution_call' && rec.arguments && typeof rec.arguments === 'object') {
        const code = (rec.arguments as Record<string, unknown>).code;
        if (typeof code === 'string' && code.trim()) {
          chunks.push(`[Python 검산 코드]\n${code.trim()}`);
        }
      } else if (type === 'code_execution_result') {
        const result = rec.result ?? rec.output;
        if (typeof result === 'string' && result.trim()) {
          chunks.push(`[Python 실행 결과]\n${result.trim()}`);
        }
      }
    }
  }

  // Fallback check if an older field shape is returned
  if (chunks.length === 0 && Array.isArray(respRec.outputs)) {
    for (const out of respRec.outputs) {
      if (!out || typeof out !== 'object') continue;
      const rec = out as Record<string, unknown>;
      const type = String(rec.type ?? '');
      if (type === 'code_execution_call' && rec.arguments && typeof rec.arguments === 'object') {
        const code = (rec.arguments as Record<string, unknown>).code;
        if (typeof code === 'string' && code.trim()) {
          chunks.push(`[Python 검산 코드]\n${code.trim()}`);
        }
      } else if (type === 'code_execution_result') {
        const result = rec.result ?? rec.output;
        if (typeof result === 'string' && result.trim()) {
          chunks.push(`[Python 실행 결과]\n${result.trim()}`);
        }
      }
    }
  }

  return chunks.length > 0 ? chunks.join('\n\n') : undefined;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new AbortPipelineError();
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AbortPipelineError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface StructuredInteractionOptions<T> {
  client: GoogleGenAI;
  model?: string;
  input: string | GeminiInputBlock[];
  systemInstruction?: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
  thinkingLevel: ThinkingLevelOption;
  enableCodeExecution?: boolean;
  maxRetries?: number;
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
}

export interface StructuredInteractionMetaResult<T> {
  data: T;
  usedModel: string;
  codeExecutionNotes?: string;
}

/**
 * Invokes Gemini Interactions API (`ai.interactions.create`) with:
 * - No legacy sampling parameters (temperature / top_p / top_k omitted)
 * - Sequential 429 backoff + model fallback
 * - JSON Schema output + Zod runtime validation
 */
export async function runStructuredInteractionWithMeta<T>(
  options: StructuredInteractionOptions<T>,
): Promise<StructuredInteractionMetaResult<T>> {
  const {
    client,
    model = DEFAULT_GEMINI_MODEL,
    input,
    systemInstruction,
    jsonSchema,
    zodSchema,
    thinkingLevel,
    enableCodeExecution = false,
    maxRetries = 2,
    signal,
    onStatus,
  } = options;

  const fallbackQueue = Array.from(
    new Set([model, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash']),
  );

  let lastError: unknown;

  for (let mIdx = 0; mIdx < fallbackQueue.length; mIdx++) {
    const activeModel = fallbackQueue[mIdx];

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) {
        throw new AbortPipelineError();
      }

      try {
        const response = await client.interactions.create({
          model: activeModel,
          input,
          ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
          ...(enableCodeExecution ? { tools: [{ type: 'code_execution' }] } : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: jsonSchema,
          },
          generation_config: {
            thinking_level: thinkingLevel,
          },
          store: false,
        });

        if (signal?.aborted) {
          throw new AbortPipelineError();
        }

        const rawText = response.output_text;
        if (!rawText) {
          throw new Error('Gemini API가 빈 응답을 반환했습니다.');
        }

        const jsonStr = extractJsonText(rawText);
        const parsedJson: unknown = JSON.parse(jsonStr);
        const validated = zodSchema.parse(parsedJson);
        const codeExecutionNotes = enableCodeExecution
          ? extractCodeExecutionNotes(response)
          : undefined;

        return { data: validated, usedModel: activeModel, codeExecutionNotes };
      } catch (error) {
        if (error instanceof AbortPipelineError || signal?.aborted) {
          throw new AbortPipelineError();
        }
        lastError = error;

        if (isRateLimitError(error)) {
          if (attempt < maxRetries) {
            const delayMs = 1800 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
            onStatus?.(
              `요청 한도(429) 감지 — ${(delayMs / 1000).toFixed(1)}초 후 재시도 (${activeModel})`,
            );
            await sleepWithAbort(delayMs, signal);
            continue;
          }
          if (mIdx < fallbackQueue.length - 1) {
            onStatus?.(`모델 할당량 전환: ${activeModel} → ${fallbackQueue[mIdx + 1]}`);
            break;
          }
          throw new RateLimitError(
            '무료 티어 분당 요청 한도(429)에 도달했습니다. 잠시 후 다시 시도해 주세요.',
          );
        }

        // Single retry on transient JSON / network error before surfacing
        if (attempt < 1) {
          onStatus?.(`응답 재확인 중 (${activeModel})...`);
          await sleepWithAbort(900, signal);
          continue;
        }
        throw error;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini API 호출에 실패했습니다.');
}

export async function testGeminiApiKey(
  apiKey: string,
  model = DEFAULT_GEMINI_MODEL,
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const start = Date.now();
  try {
    const client = createGeminiClient(apiKey);
    const response = await client.interactions.create({
      model,
      input: 'Reply with OK.',
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const latencyMs = Date.now() - start;
    if (response.output_text) {
      return {
        ok: true,
        latencyMs,
        message: `${model} 연결 확인 완료 (${latencyMs}ms)`,
      };
    }
    return { ok: false, latencyMs, message: '응답이 비어 있습니다. 키 권한을 확인해 주세요.' };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : '알 수 없는 API 오류';
    return {
      ok: false,
      latencyMs,
      message: isRateLimitError(err)
        ? 'API 키는 유효하지만 현재 호출 한도(429)에 도달했습니다.'
        : `연결 실패: ${msg}`,
    };
  }
}
