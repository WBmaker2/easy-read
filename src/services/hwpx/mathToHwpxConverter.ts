import { escapeXml } from './xmlEscape';

const LATEX_SYMBOL_MAP: Array<[RegExp, string]> = [
  [/\\gcd\b/g, 'gcd'],
  [/\\lcm\b/g, 'lcm'],
  [/\\times\b/g, '×'],
  [/\\div\b/g, '÷'],
  [/\\cdot\b/g, '·'],
  [/\\pm\b/g, '±'],
  [/\\leq\b|\\le\b/g, '≤'],
  [/\\geq\b|\\ge\b/g, '≥'],
  [/\\neq\b|\\ne\b/g, '≠'],
  [/\\approx\b/g, '≈'],
  [/\\infty\b/g, '∞'],
  [/\\rightarrow\b|\\to\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\Rightarrow\b/g, '⇒'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\pi\b/g, 'π'],
  [/\\degree\b/g, '°'],
];

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  n: 'ⁿ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

/**
 * Converts simple LaTeX math (e.g. `2^3 \times 3`, `\frac{1}{2}`, `\gcd(24, 18)`)
 * into clean Unicode text suitable for readable HWPX fallback rendering.
 */
export function latexToUnicodeFallback(latex: string): string {
  let out = latex.trim();

  // Convert \frac{a}{b} -> (a)/(b)
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2');
  out = out.replace(/\\sqrt\{([^}]+)\}/g, '√($1)');

  for (const [pattern, replacement] of LATEX_SYMBOL_MAP) {
    out = out.replace(pattern, replacement);
  }

  // Convert superscripts ^{...} or ^x
  out = out.replace(/\^\{([^}]+)\}/g, (_, exp: string) =>
    exp
      .split('')
      .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
      .join(''),
  );
  out = out.replace(/\^([0-9n+-])/g, (_, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);

  // Convert subscripts _{...} or _x
  out = out.replace(/_\{([^}]+)\}/g, (_, sub: string) =>
    sub
      .split('')
      .map((ch) => SUBSCRIPT_MAP[ch] ?? ch)
      .join(''),
  );
  out = out.replace(/_([0-9])/g, (_, ch: string) => SUBSCRIPT_MAP[ch] ?? `_${ch}`);

  // Strip leftover braces / backslashes
  out = out.replace(/\\left|\\right/g, '').replace(/[{}]/g, '').replace(/\\/g, '');
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Converts LaTeX math into Hancom EQ script syntax (`<hp:equation>` compatible).
 */
export function latexToHwpEquationScript(latex: string): string {
  let out = latex.trim();
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '{$1} over {$2}');
  out = out.replace(/\\sqrt\{([^}]+)\}/g, 'sqrt {$1}');
  out = out.replace(/\\gcd\b/g, 'rm gcd');
  out = out.replace(/\\lcm\b/g, 'rm lcm');
  out = out.replace(/\\times\b/g, 'times');
  out = out.replace(/\\div\b/g, 'div');
  out = out.replace(/\\cdot\b/g, 'cdot');
  out = out.replace(/\\leq\b|\\le\b/g, 'le');
  out = out.replace(/\\geq\b|\\ge\b/g, 'ge');
  out = out.replace(/\\neq\b|\\ne\b/g, '!= ');
  return out.trim();
}

export interface InlineRunSegment {
  type: 'text' | 'bold' | 'math';
  value: string;
}

/**
 * Splits a string containing `**bold**` and `$math$` inline markers into typed runs
 * for OWPML `<hp:run>` and `<hp:equation>` generation.
 */
export function parseInlineSegments(input: string): InlineRunSegment[] {
  const segments: InlineRunSegment[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|\$[^$]+\$)/g;
  let lastIndex = 0;

  for (const match of input.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ type: 'text', value: input.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ type: 'bold', value: token.slice(2, -2) });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'math', value: token.slice(1, -1) });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }
  if (segments.length === 0) {
    segments.push({ type: 'text', value: '' });
  }
  return segments;
}

/**
 * Emits inline `<hp:equation>` XML (Hancom OWPML) with Unicode fallback text for safety.
 */
export function buildInlineEquationRunXml(
  latex: string,
  options: { id: number; charPrId: number; heightHwp?: number },
): string {
  const hwpScript = latexToHwpEquationScript(latex);
  const unicodeLabel = latexToUnicodeFallback(latex);
  const height = options.heightHwp ?? 1200;
  const estWidth = Math.max(900, unicodeLabel.length * 620);

  return `<hp:run charPrIDRef="${options.charPrId}"><hp:equation id="${options.id}" zOrder="0" numberingType="EQUATION" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" version="Equation Version 60" baseLine="85" textColor="#1E293B" baseUnit="${height}" lineMode="CHAR" font="HYhwpEQ"><hp:sz width="${estWidth}" widthRelTo="ABSOLUTE" height="${Math.round(height * 1.15)}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="80" right="80" top="0" bottom="0"/><hp:shapeComment>${escapeXml(unicodeLabel)}</hp:shapeComment><hp:script>${escapeXml(hwpScript)}</hp:script></hp:equation></hp:run>`;
}
