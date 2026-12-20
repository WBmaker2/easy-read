import { escapeXml } from '../hwpx/xmlEscape';

export interface DiagramStepItem {
  label: string;
  text: string;
}

function wrapText(text: string, maxCharsPerLine = 16): string[] {
  const cleaned = text.replace(/\*\*/g, '').replace(/\$/g, '').trim();
  if (cleaned.length <= maxCharsPerLine) return [cleaned];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (`${current} ${w}`.length <= maxCharsPerLine) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

/**
 * Generates a crisp, dyslexia-friendly horizontal SVG step flowchart (`1단계 → 2단계 → 3단계`)
 * used in Level 2/3 visual scaffolding previews and embedded PNG exports inside `.hwpx`.
 */
export function buildStepFlowchartSvg(
  rawSteps: string[],
  options: { width?: number; accentColor?: string; title?: string; maxSteps?: number } = {},
): string {
  const maxSteps = options.maxSteps ?? 3;
  const steps: DiagramStepItem[] = rawSteps
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, maxSteps)
    .map((raw, idx) => {
      const colonIdx = raw.indexOf(':');
      if (colonIdx > 0 && colonIdx <= 10) {
        return {
          label: raw.slice(0, colonIdx).trim(),
          text: raw.slice(colonIdx + 1).trim(),
        };
      }
      return { label: `${idx + 1}단계`, text: raw };
    });

  if (steps.length === 0) return '';

  const width = options.width ?? 680;
  const accent = options.accentColor ?? '#1F5E5B';
  const count = steps.length;
  const gap = 36;
  const padX = 16;
  const boxW = Math.floor((width - padX * 2 - gap * (count - 1)) / count);
  const headerH = options.title ? 26 : 8;
  const boxH = 88;
  const height = headerH + boxH + 14;

  const nodesSvg = steps
    .map((step, i) => {
      const x = padX + i * (boxW + gap);
      const y = headerH;
      const lines = wrapText(step.text, Math.max(12, Math.floor(boxW / 12.5)));
      const textStartY = y + 48 - (lines.length - 1) * 5;
      const tspans = lines
        .map(
          (line, li) =>
            `<text x="${x + boxW / 2}" y="${textStartY + li * 16}" text-anchor="middle" font-family="Pretendard, Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="11.5" fill="#1F2421">${escapeXml(line)}</text>`,
        )
        .join('');

      const arrow =
        i < count - 1
          ? `<path d="M ${x + boxW + 6} ${y + boxH / 2} L ${x + boxW + gap - 10} ${y + boxH / 2}" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/><path d="M ${x + boxW + gap - 16} ${y + boxH / 2 - 5} L ${x + boxW + gap - 8} ${y + boxH / 2} L ${x + boxW + gap - 16} ${y + boxH / 2 + 5}" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
          : '';

      return `<g>
  <rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="10" fill="#F2F7F6" stroke="${accent}" stroke-width="1.5"/>
  <rect x="${x + 12}" y="${y + 10}" width="${Math.min(72, boxW - 24)}" height="20" rx="10" fill="${accent}"/>
  <text x="${x + 12 + Math.min(72, boxW - 24) / 2}" y="${y + 24}" text-anchor="middle" font-family="Pretendard, Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">${escapeXml(step.label)}</text>
  ${tspans}
</g>${arrow}`;
    })
    .join('\n');

  const titleSvg = options.title
    ? `<text x="${padX}" y="18" font-family="Pretendard, Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="11.5" font-weight="700" fill="${accent}">${escapeXml(options.title)}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(options.title || '풀이 단계 순서도')}">
  <rect width="${width}" height="${height}" rx="12" fill="#FFFFFF"/>
  ${titleSvg}
  ${nodesSvg}
</svg>`;
}

/**
 * Generates a compact concept-flow SVG connecting preserved curriculum terms in order.
 */
export function buildConceptFlowSvg(terms: string[], title = '핵심 개념 흐름'): string {
  const cleanTerms = terms.map((t) => t.trim()).filter(Boolean).slice(0, 4);
  if (cleanTerms.length < 2) return '';
  return buildStepFlowchartSvg(
    cleanTerms.map((term, i) => `핵심 ${i + 1}: ${term}`),
    { width: 680, accentColor: '#1F5E5B', title, maxSteps: 4 },
  );
}

/**
 * Rasterizes an SVG string into PNG bytes inside the browser so it can be embedded
 * directly into `.hwpx` `BinData/` for universal rendering in Hancom Hangul.
 */
export async function svgMarkupToPngBytes(
  svgMarkup: string,
  targetWidth = 960,
  targetHeight = 180,
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        URL.revokeObjectURL(url);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(null);
              return;
            }
            void blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)));
          },
          'image/png',
          1,
        );
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}
