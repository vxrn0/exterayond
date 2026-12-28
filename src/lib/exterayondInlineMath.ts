import {convertCurrency} from '@lib/exterayondPillProviders';

/**
 * Pure inline arithmetic & currency evaluator and suggestion matcher ported from Android's
 * `app.exteraless.math.MathExpression` (`CHAT-17` / `CHAT-18`).
 * Never uses `eval()` or `Function()`.
 */

export interface MathEvalResult {
  value: number;
  formatted: string;
  hasOperation: boolean;
}

export interface InlineMathSuggestion {
  caret: number;
  insertText: string;
  value: string;
}

type ExprNodeResult = {
  value: number;
  hasOperation: boolean;
  isPercent: boolean;
};

const MAX_EXPRESSION_LENGTH = 128;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2
};

const factorial = (n: number): number => {
  if(!Number.isInteger(n) || n < 0 || n > 170) return Number.NaN;
  let result = 1;
  for(let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
};

const FUNCTIONS: Record<string, {min: number; max: number; apply: (args: number[]) => number}> = {
  sqrt: {min: 1, max: 1, apply: (a) => Math.sqrt(a[0])},
  cbrt: {min: 1, max: 1, apply: (a) => Math.cbrt(a[0])},
  abs: {min: 1, max: 1, apply: (a) => Math.abs(a[0])},
  sign: {min: 1, max: 1, apply: (a) => Math.sign(a[0])},
  round: {min: 1, max: 1, apply: (a) => Math.round(a[0])},
  floor: {min: 1, max: 1, apply: (a) => Math.floor(a[0])},
  ceil: {min: 1, max: 1, apply: (a) => Math.ceil(a[0])},
  fact: {min: 1, max: 1, apply: (a) => factorial(a[0])},
  min: {min: 1, max: 64, apply: (a) => Math.min(...a)},
  max: {min: 1, max: 64, apply: (a) => Math.max(...a)},
  log: {min: 1, max: 1, apply: (a) => Math.log10(a[0])},
  lg: {min: 1, max: 1, apply: (a) => Math.log10(a[0])},
  ln: {min: 1, max: 1, apply: (a) => Math.log(a[0])},
  exp: {min: 1, max: 1, apply: (a) => Math.exp(a[0])},
  sin: {min: 1, max: 1, apply: (a) => Math.sin(a[0])},
  cos: {min: 1, max: 1, apply: (a) => Math.cos(a[0])},
  tan: {min: 1, max: 1, apply: (a) => Math.tan(a[0])}
};

/** Formats finite numeric results cleanly without floating-point representation noise. */
export function formatMathResult(value: number): string | null {
  if(!Number.isFinite(value)) return null;
  const normalized = Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : Number(value.toPrecision(12));
  if(!Number.isFinite(normalized)) return null;
  return String(normalized);
}

/** Rejects common calendar date patterns like `2026-12-12`, `12/05/26`, `12.05.2026`. */
export function looksLikeDate(text: string): boolean {
  const trimmed = text.trim();
  if(trimmed.length < 6) return false;
  let digits = 0;
  let groups = 0;
  let separator = '';
  const groupLengths: number[] = [];

  for(let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if(ch >= '0' && ch <= '9') {
      digits++;
      continue;
    }
    if(ch !== '/' && ch !== '.' && ch !== '-') return false;
    if(separator && separator !== ch) return false;
    if(digits === 0 || groups === 2) return false;
    separator = ch;
    groupLengths[groups++] = digits;
    digits = 0;
  }

  if(digits === 0 || groups !== 2) return false;
  groupLengths[2] = digits;

  if(separator === '-') {
    return groupLengths[0] === 4 && groupLengths[1] <= 2 && groupLengths[2] <= 2;
  }
  return groupLengths[0] <= 2 && groupLengths[1] <= 2 && (groupLengths[2] === 2 || groupLengths[2] === 4);
}

class MathParser {
  private pos = 0;
  private fnArgDepth = 0;

  constructor(private readonly src: string) {}

  private skipSpaces() {
    while(this.pos < this.src.length && /\s/.test(this.src[this.pos])) {
      this.pos++;
    }
  }

  private peek(): string {
    this.skipSpaces();
    return this.src[this.pos] ?? '';
  }

  public parse(): ExprNodeResult | null {
    const res = this.parseAddSub();
    if(!res) return null;
    this.skipSpaces();
    if(this.pos !== this.src.length) return null;
    return res;
  }

  private parseAddSub(): ExprNodeResult | null {
    let left = this.parseMulDiv();
    if(!left) return null;

    while(true) {
      const op = this.peek();
      if(op !== '+' && op !== '-' && op !== '−') break;
      this.pos++;
      const right = this.parseMulDiv();
      if(!right) return null;

      const value = op === '+' ?
        (right.isPercent ? left.value + right.value * left.value : left.value + right.value) :
        (right.isPercent ? left.value - right.value * left.value : left.value - right.value);
      left = {value, hasOperation: true, isPercent: false};
    }

    return left;
  }

  private parseMulDiv(): ExprNodeResult | null {
    let left = this.parseUnary();
    if(!left) return null;

    while(true) {
      const op = this.peek();
      if(op !== '*' && op !== '×' && op !== '/' && op !== '÷') break;
      this.pos++;
      const right = this.parseUnary();
      if(!right) return null;

      const value = (op === '*' || op === '×') ? left.value * right.value : left.value / right.value;
      left = {value, hasOperation: true, isPercent: false};
    }

    return left;
  }

  private parseUnary(): ExprNodeResult | null {
    const op = this.peek();
    if(op === '+' || op === '-' || op === '−' || op === '√') {
      this.pos++;
      const operand = this.parseUnary();
      if(!operand) return null;
      if(op === '√') {
        return {value: Math.sqrt(operand.value), hasOperation: true, isPercent: false};
      }
      return {
        value: op === '+' ? operand.value : -operand.value,
        hasOperation: operand.hasOperation,
        isPercent: false
      };
    }
    return this.parsePower();
  }

  private parsePower(): ExprNodeResult | null {
    const base = this.parsePostfix();
    if(!base) return null;

    if(this.peek() === '^') {
      this.pos++;
      const exponent = this.parseUnary();
      if(!exponent) return null;
      return {
        value: Math.pow(base.value, exponent.value),
        hasOperation: true,
        isPercent: false
      };
    }

    return base;
  }

  private parsePostfix(): ExprNodeResult | null {
    let current = this.parsePrimary();
    if(!current) return null;

    while(true) {
      const op = this.peek();
      if(op === '%') {
        this.pos++;
        current = {value: current.value / 100, hasOperation: true, isPercent: true};
      } else if(op === '!') {
        this.pos++;
        current = {value: factorial(current.value), hasOperation: true, isPercent: false};
      } else {
        break;
      }
    }

    return current;
  }

  private parsePrimary(): ExprNodeResult | null {
    const ch = this.peek();
    if(!ch) return null;

    if(ch === '(') {
      this.pos++;
      const inner = this.parseAddSub();
      if(!inner || this.peek() !== ')') return null;
      this.pos++;
      return {value: inner.value, hasOperation: inner.hasOperation, isPercent: false};
    }

    if(ch === 'π') {
      this.pos++;
      return {value: Math.PI, hasOperation: false, isPercent: false};
    }

    if((ch >= '0' && ch <= '9') || ch === '.' || ch === ',') {
      return this.parseNumber();
    }

    if((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      return this.parseIdentifier();
    }

    return null;
  }

  private parseNumber(): ExprNodeResult | null {
    const start = this.pos;
    let hasDigit = false;
    let hasDecimal = false;

    while(this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if(ch >= '0' && ch <= '9') {
        hasDigit = true;
        this.pos++;
      } else if(
        !hasDecimal &&
        (ch === '.' || (
          ch === ',' &&
          this.fnArgDepth === 0 &&
          this.pos + 1 < this.src.length &&
          this.src[this.pos + 1] >= '0' &&
          this.src[this.pos + 1] <= '9'
        ))
      ) {
        hasDecimal = true;
        this.pos++;
      } else {
        break;
      }
    }

    if(!hasDigit) return null;
    const raw = this.src.slice(start, this.pos).replace(',', '.');
    const num = Number(raw);
    if(!Number.isFinite(num)) return null;
    return {value: num, hasOperation: false, isPercent: false};
  }

  private parseIdentifier(): ExprNodeResult | null {
    const start = this.pos;
    while(this.pos < this.src.length && /[a-zA-Z]/.test(this.src[this.pos])) {
      this.pos++;
    }
    const name = this.src.slice(start, this.pos).toLowerCase();

    if(this.peek() === '(') {
      const fn = FUNCTIONS[name];
      if(!fn) return null;
      this.pos++;
      const args: number[] = [];
      this.fnArgDepth++;
      try {
        while(true) {
          const arg = this.parseAddSub();
          if(!arg) return null;
          args.push(arg.value);
          const sep = this.peek();
          if(sep === ',' || sep === ';') {
            this.pos++;
            continue;
          }
          if(sep === ')') {
            this.pos++;
            break;
          }
          return null;
        }
      } finally {
        this.fnArgDepth--;
      }
      if(args.length < fn.min || args.length > fn.max) return null;
      return {value: fn.apply(args), hasOperation: true, isPercent: false};
    }

    if(name in CONSTANTS) {
      return {value: CONSTANTS[name], hasOperation: false, isPercent: false};
    }

    return null;
  }
}

/**
 * Evaluates a single arithmetic expression without `eval()`. Returns `null` on
 * syntax errors, non-finite results, or inputs exceeding `MAX_EXPRESSION_LENGTH`.
 */
export function evaluateMathExpression(input: string): MathEvalResult | null {
  const trimmed = input.trim();
  if(!trimmed || trimmed.length > MAX_EXPRESSION_LENGTH) return null;

  const parsed = new MathParser(trimmed).parse();
  if(!parsed) return null;

  const formatted = formatMathResult(parsed.value);
  if(formatted === null) return null;

  return {
    value: parsed.value,
    formatted,
    hasOperation: parsed.hasOperation
  };
}

const CURRENCY_EXPR_RE = /(\d+(?:[.,]\d+)?)\s*([a-zA-Z]{3,4})\s+(?:to|in|->|→)\s+([a-zA-Z]{3,4})$/i;

function formatCurrencyAmount(value: number, code: string): string {
  const upper = code.toUpperCase();
  if(upper === 'BTC' || upper === 'ETH') {
    return value >= 1 ? value.toFixed(4) : value.toPrecision(4);
  }
  if(Math.abs(value) >= 100) {
    return value.toFixed(2);
  }
  if(Math.abs(value) >= 1) {
    return value.toFixed(2);
  }
  return value.toPrecision(4);
}

/**
 * Inspects composer text up to `caret` and returns an inline currency conversion
 * suggestion when the text right before `=` matches `<amount> <FROM> to|in|-> <TO>=`.
 */
export function getInlineCurrencySuggestion(text: string, caret: number = text.length): InlineMathSuggestion | null {
  const clampedCaret = Math.max(0, Math.min(caret, text.length));
  let equalsIdx = clampedCaret - 1;
  while(equalsIdx >= 0 && (text[equalsIdx] === ' ' || text[equalsIdx] === '\t')) {
    equalsIdx--;
  }
  if(equalsIdx < 0 || text[equalsIdx] !== '=') {
    return null;
  }

  const lineStart = text.lastIndexOf('\n', equalsIdx) + 1;
  const line = text.slice(lineStart, equalsIdx).trimEnd();
  const match = line.match(CURRENCY_EXPR_RE);
  if(!match) return null;

  const amount = Number(match[1].replace(',', '.'));
  const fromCode = match[2].toUpperCase();
  const toCode = match[3].toUpperCase();
  if(!Number.isFinite(amount) || fromCode === toCode) return null;

  const converted = convertCurrency(amount, fromCode, toCode);
  if(!converted) return null;

  const formatted = `${converted.isLive ? '' : '~'}${formatCurrencyAmount(converted.value, toCode)} ${toCode}`;
  const hasTrailingSpace = equalsIdx < clampedCaret - 1;
  return {
    caret: clampedCaret,
    insertText: hasTrailingSpace ? formatted : ` ${formatted}`,
    value: formatted
  };
}

/**
 * Inspects composer text up to `caret` and returns an inline suggestion when the
 * text right before the caret ends with `=` preceded by a valid expression.
 */
export function getInlineMathSuggestion(text: string, caret: number = text.length): InlineMathSuggestion | null {
  const clampedCaret = Math.max(0, Math.min(caret, text.length));
  let equalsIdx = clampedCaret - 1;
  while(equalsIdx >= 0 && (text[equalsIdx] === ' ' || text[equalsIdx] === '\t')) {
    equalsIdx--;
  }
  if(equalsIdx < 0 || text[equalsIdx] !== '=') {
    return null;
  }

  const lineStart = text.lastIndexOf('\n', equalsIdx) + 1;
  const line = text.slice(lineStart, equalsIdx);
  const minStart = Math.max(0, line.length - MAX_EXPRESSION_LENGTH);

  for(let offset = minStart; offset < line.length; offset++) {
    if(offset > 0 && !/[\s:;,]/.test(line[offset - 1])) {
      continue;
    }
    const candidate = line.slice(offset).trim();
    if(!candidate || looksLikeDate(candidate)) continue;

    const evaluated = evaluateMathExpression(candidate);
    if(evaluated?.hasOperation) {
      const hasTrailingSpace = equalsIdx < clampedCaret - 1;
      return {
        caret: clampedCaret,
        insertText: hasTrailingSpace ? evaluated.formatted : ` ${evaluated.formatted}`,
        value: evaluated.formatted
      };
    }
  }

  return null;
}
