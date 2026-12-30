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

const applyDigitGrouping = (formatted: string): string => {
  if(formatted.includes('e') || formatted.includes('E')) return formatted;
  const neg = formatted.startsWith('-');
  const body = neg ? formatted.slice(1) : formatted;
  const dotIdx = body.indexOf('.');
  const intPart = dotIdx >= 0 ? body.slice(0, dotIdx) : body;
  const fracPart = dotIdx >= 0 ? body.slice(dotIdx) : '';
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${neg ? '-' : ''}${grouped}${fracPart}`;
};

/** Formats finite numeric results cleanly without floating-point representation noise. */
export function formatMathResult(value: number, digitGrouping = false): string | null {
  if(!Number.isFinite(value)) return null;
  const normalized = Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : Number(value.toPrecision(12));
  if(!Number.isFinite(normalized)) return null;
  const raw = String(normalized);
  return digitGrouping ? applyDigitGrouping(raw) : raw;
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

    // Radix literals: 0xFF, 0b1010, 0o77
    if(this.src[this.pos] === '0' && this.pos + 1 < this.src.length) {
      const prefix = this.src[this.pos + 1].toLowerCase();
      if(prefix === 'x' || prefix === 'b' || prefix === 'o') {
        const digitRe = prefix === 'x' ? /[0-9a-fA-F]/ : prefix === 'b' ? /[01]/ : /[0-7]/;
        let idx = this.pos + 2;
        while(idx < this.src.length && digitRe.test(this.src[idx])) idx++;
        if(idx > this.pos + 2) {
          const radix = prefix === 'x' ? 16 : prefix === 'b' ? 2 : 8;
          const num = Number.parseInt(this.src.slice(this.pos + 2, idx), radix);
          if(!Number.isFinite(num)) return null;
          this.pos = idx;
          return {value: num, hasOperation: true, isPercent: false};
        }
      }
    }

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
      const adjustedArgs = this.angleUnit === 'deg' && (name === 'sin' || name === 'cos' || name === 'tan') ?
        [args[0] * (Math.PI / 180)] :
        args;
      return {value: fn.apply(adjustedArgs), hasOperation: true, isPercent: false};
    }

    if(name in CONSTANTS) {
      return {value: CONSTANTS[name], hasOperation: false, isPercent: false};
    }

    return null;
  }

  public angleUnit: 'rad' | 'deg' = 'rad';
}

/**
 * Evaluates a single arithmetic expression without `eval()`. Returns `null` on
 * syntax errors, non-finite results, or inputs exceeding `MAX_EXPRESSION_LENGTH`.
 */
export function evaluateMathExpression(
  input: string,
  digitGrouping = false,
  angleUnit: 'rad' | 'deg' = 'rad'
): MathEvalResult | null {
  const trimmed = input.trim();
  if(!trimmed || trimmed.length > MAX_EXPRESSION_LENGTH) return null;

  const parser = new MathParser(trimmed);
  parser.angleUnit = angleUnit;
  const parsed = parser.parse();
  if(!parsed) return null;

  const formatted = formatMathResult(parsed.value, digitGrouping);
  if(formatted === null) return null;

  return {
    value: parsed.value,
    formatted,
    hasOperation: parsed.hasOperation
  };
}

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  '$': 'USD',
  '€': 'EUR',
  '₽': 'RUB',
  '£': 'GBP',
  '¥': 'JPY',
  '₴': 'UAH',
  '₸': 'KZT'
};

const CURRENCY_EXPR_RE = /(?:([$€₽£¥₴₸])\s*)?(\d+(?:[.,]\d+)?)\s*([$€₽£¥₴₸]|[a-zA-Z]{3,4})?\s+(?:to|in|->|→)\s+([$€₽£¥₴₸]|[a-zA-Z]{3,4})$/i;
const CURRENCY_SINGLE_RE = /^(?:([$€₽£¥₴₸])\s*)?(\d+(?:[.,]\d+)?)\s*([$€₽£¥₴₸]|[a-zA-Z]{3,4})?$/;
const KNOWN_CURRENCY_CODES = new Set([
  'USD', 'EUR', 'GBP', 'RUB', 'KZT', 'UAH', 'TRY', 'JPY', 'CNY', 'CHF',
  'BTC', 'ETH', 'GRAM', 'XAU', 'XTR', 'CAD', 'AUD', 'PLN', 'BRL', 'INR', 'KRW'
]);
const XTR_USD_RATE = 0.015; // Approximate reference value per Telegram Star (in USD)

function formatCurrencyAmount(value: number, code: string): string {
  const upper = code.toUpperCase();
  if(upper === 'BTC' || upper === 'ETH') {
    return value >= 1 ? value.toFixed(4) : value.toPrecision(4);
  }
  if(upper === 'XTR') {
    return Math.round(value).toString();
  }
  if(Math.abs(value) >= 1) {
    return value.toFixed(2);
  }
  return value.toPrecision(4);
}

const normalizeCurrencyToken = (raw: string | undefined): string => {
  if(!raw) return '';
  return CURRENCY_SYMBOL_MAP[raw] ?? raw.toUpperCase();
};

const convertWithXtr = (amount: number, fromCode: string, toCode: string): {value: number; isLive: boolean} | null => {
  if(fromCode === 'XTR') {
    const usdAmount = amount * XTR_USD_RATE;
    if(toCode === 'USD') return {value: usdAmount, isLive: false};
    const converted = convertCurrency(usdAmount, 'USD', toCode);
    return converted ? {value: converted.value, isLive: false} : null;
  }
  if(toCode === 'XTR') {
    const usd = fromCode === 'USD' ? {value: amount, isLive: false} : convertCurrency(amount, fromCode, 'USD');
    if(!usd) return null;
    return {value: usd.value / XTR_USD_RATE, isLive: false};
  }
  return convertCurrency(amount, fromCode, toCode);
};

/**
 * Inspects composer text up to `caret` and returns an inline currency conversion
 * suggestion when the text right before `=` matches `<amount> <FROM> to|in|-> <TO>=`
 * (including symbols `$`, `€`, `₽`, `£`, `¥`, `₴`, `₸` and `XTR` Stars), or
 * `<amount> <FROM>=` when `autoTargetCurrency` is provided.
 */
export function getInlineCurrencySuggestion(
  text: string,
  caret: number = text.length,
  autoTargetCurrency?: string
): InlineMathSuggestion | null {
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
  let amount: number;
  let fromCode: string;
  let toCode: string;

  const match = line.match(CURRENCY_EXPR_RE);
  if(match) {
    amount = Number(match[2].replace(',', '.'));
    fromCode = normalizeCurrencyToken(match[3] || match[1]);
    toCode = normalizeCurrencyToken(match[4]);
  } else if(autoTargetCurrency) {
    const singleMatch = line.trimStart().match(CURRENCY_SINGLE_RE);
    if(!singleMatch) return null;
    const rawFrom = singleMatch[3] || singleMatch[1];
    if(!rawFrom) return null;
    amount = Number(singleMatch[2].replace(',', '.'));
    fromCode = normalizeCurrencyToken(rawFrom);
    if(!KNOWN_CURRENCY_CODES.has(fromCode)) return null;
    toCode = normalizeCurrencyToken(autoTargetCurrency);
  } else {
    return null;
  }
  if(!fromCode || !toCode || !Number.isFinite(amount) || fromCode === toCode) return null;

  const converted = convertWithXtr(amount, fromCode, toCode);
  if(!converted) return null;

  const formatted = `${converted.isLive ? '' : '~'}${formatCurrencyAmount(converted.value, toCode)} ${toCode}`;
  const hasTrailingSpace = equalsIdx < clampedCaret - 1;
  return {
    caret: clampedCaret,
    insertText: hasTrailingSpace ? formatted : ` ${formatted}`,
    value: formatted
  };
}

type UnitCategory = 'length' | 'mass' | 'temp' | 'volume' | 'speed' | 'data';

const LINEAR_UNITS: Record<string, {cat: Exclude<UnitCategory, 'temp'>, factor: number, label: string}> = {
  mm: {cat: 'length', factor: 0.001, label: 'mm'},
  cm: {cat: 'length', factor: 0.01, label: 'cm'},
  m: {cat: 'length', factor: 1, label: 'm'},
  km: {cat: 'length', factor: 1000, label: 'km'},
  in: {cat: 'length', factor: 0.0254, label: 'in'},
  ft: {cat: 'length', factor: 0.3048, label: 'ft'},
  yd: {cat: 'length', factor: 0.9144, label: 'yd'},
  mi: {cat: 'length', factor: 1609.344, label: 'mi'},
  mg: {cat: 'mass', factor: 0.000001, label: 'mg'},
  g: {cat: 'mass', factor: 0.001, label: 'g'},
  kg: {cat: 'mass', factor: 1, label: 'kg'},
  oz: {cat: 'mass', factor: 0.028349523125, label: 'oz'},
  lb: {cat: 'mass', factor: 0.45359237, label: 'lb'},
  lbs: {cat: 'mass', factor: 0.45359237, label: 'lb'},
  ml: {cat: 'volume', factor: 0.001, label: 'ml'},
  l: {cat: 'volume', factor: 1, label: 'L'},
  gal: {cat: 'volume', factor: 3.785411784, label: 'gal'},
  ms: {cat: 'speed', factor: 1, label: 'm/s'},
  'm/s': {cat: 'speed', factor: 1, label: 'm/s'},
  kmh: {cat: 'speed', factor: 1 / 3.6, label: 'km/h'},
  'km/h': {cat: 'speed', factor: 1 / 3.6, label: 'km/h'},
  mph: {cat: 'speed', factor: 0.44704, label: 'mph'},
  b: {cat: 'data', factor: 1, label: 'B'},
  kb: {cat: 'data', factor: 1024, label: 'KB'},
  mb: {cat: 'data', factor: 1024 ** 2, label: 'MB'},
  gb: {cat: 'data', factor: 1024 ** 3, label: 'GB'},
  tb: {cat: 'data', factor: 1024 ** 4, label: 'TB'}
};

const TEMP_LABELS: Record<string, string> = {c: '°C', f: '°F', k: 'K'};

const convertTemp = (value: number, from: string, to: string): number => {
  const c = from === 'c' ? value : from === 'f' ? (value - 32) * (5 / 9) : value - 273.15;
  return to === 'c' ? c : to === 'f' ? c * (9 / 5) + 32 : c + 273.15;
};

const UNIT_EXPR_RE = /(-?\d+(?:[.,]\d+)?)\s*°?([a-zA-Z/]{1,4})\s+(?:to|in|->|→)\s+°?([a-zA-Z/]{1,4})$/i;

/**
 * Evaluates inline unit conversions like `10 km to mi=`, `100 f to c=`, `5 gb in mb=`.
 */
export function getInlineUnitSuggestion(
  text: string,
  caret: number = text.length,
  digitGrouping = false
): InlineMathSuggestion | null {
  const clampedCaret = Math.max(0, Math.min(caret, text.length));
  let equalsIdx = clampedCaret - 1;
  while(equalsIdx >= 0 && (text[equalsIdx] === ' ' || text[equalsIdx] === '\t')) {
    equalsIdx--;
  }
  if(equalsIdx < 0 || text[equalsIdx] !== '=') return null;

  const lineStart = text.lastIndexOf('\n', equalsIdx) + 1;
  const line = text.slice(lineStart, equalsIdx).trimEnd();
  const match = line.match(UNIT_EXPR_RE);
  if(!match) return null;

  const amount = Number(match[1].replace(',', '.'));
  const fromKey = match[2].toLowerCase();
  const toKey = match[3].toLowerCase();
  if(!Number.isFinite(amount) || fromKey === toKey) return null;

  let result: number | null = null;
  let label = '';
  if(fromKey in TEMP_LABELS && toKey in TEMP_LABELS) {
    result = convertTemp(amount, fromKey, toKey);
    label = TEMP_LABELS[toKey];
  } else {
    const fromDef = LINEAR_UNITS[fromKey];
    const toDef = LINEAR_UNITS[toKey];
    if(!fromDef || !toDef || fromDef.cat !== toDef.cat) return null;
    result = (amount * fromDef.factor) / toDef.factor;
    label = toDef.label;
  }

  const formattedNum = formatMathResult(result, digitGrouping);
  if(formattedNum === null) return null;
  const formatted = `${formattedNum} ${label}`;
  const hasTrailingSpace = equalsIdx < clampedCaret - 1;
  return {
    caret: clampedCaret,
    insertText: hasTrailingSpace ? formatted : ` ${formatted}`,
    value: formatted
  };
}

const TIME_ZONE_ALIASES: Record<string, string> = {
  utc: 'UTC',
  gmt: 'UTC',
  est: 'America/New_York',
  edt: 'America/New_York',
  cst: 'America/Chicago',
  mst: 'America/Denver',
  pst: 'America/Los_Angeles',
  pdt: 'America/Los_Angeles',
  cet: 'Europe/Berlin',
  cest: 'Europe/Berlin',
  msk: 'Europe/Moscow',
  ist: 'Asia/Kolkata',
  jst: 'Asia/Tokyo',
  kst: 'Asia/Seoul',
  aest: 'Australia/Sydney',
  london: 'Europe/London',
  'new york': 'America/New_York',
  nyc: 'America/New_York',
  la: 'America/Los_Angeles',
  'los angeles': 'America/Los_Angeles',
  chicago: 'America/Chicago',
  toronto: 'America/Toronto',
  berlin: 'Europe/Berlin',
  paris: 'Europe/Paris',
  madrid: 'Europe/Madrid',
  rome: 'Europe/Rome',
  warsaw: 'Europe/Warsaw',
  kyiv: 'Europe/Kyiv',
  moscow: 'Europe/Moscow',
  istanbul: 'Europe/Istanbul',
  dubai: 'Asia/Dubai',
  almaty: 'Asia/Almaty',
  astana: 'Asia/Almaty',
  tashkent: 'Asia/Tashkent',
  delhi: 'Asia/Kolkata',
  mumbai: 'Asia/Kolkata',
  bangkok: 'Asia/Bangkok',
  singapore: 'Asia/Singapore',
  beijing: 'Asia/Shanghai',
  shanghai: 'Asia/Shanghai',
  tokyo: 'Asia/Tokyo',
  seoul: 'Asia/Seoul',
  sydney: 'Australia/Sydney',
  'san francisco': 'America/Los_Angeles',
  sf: 'America/Los_Angeles',
  seattle: 'America/Los_Angeles',
  miami: 'America/New_York',
  boston: 'America/New_York',
  vancouver: 'America/Vancouver',
  'mexico city': 'America/Mexico_City',
  'sao paulo': 'America/Sao_Paulo',
  'buenos aires': 'America/Argentina/Buenos_Aires',
  amsterdam: 'Europe/Amsterdam',
  zurich: 'Europe/Zurich',
  vienna: 'Europe/Vienna',
  prague: 'Europe/Prague',
  stockholm: 'Europe/Stockholm',
  oslo: 'Europe/Oslo',
  helsinki: 'Europe/Helsinki',
  lisbon: 'Europe/Lisbon',
  athens: 'Europe/Athens',
  cairo: 'Africa/Cairo',
  lagos: 'Africa/Lagos',
  johannesburg: 'Africa/Johannesburg',
  riyadh: 'Asia/Riyadh',
  tehran: 'Asia/Tehran',
  karachi: 'Asia/Karachi',
  jakarta: 'Asia/Jakarta',
  manila: 'Asia/Manila',
  'hong kong': 'Asia/Hong_Kong',
  taipei: 'Asia/Taipei',
  melbourne: 'Australia/Melbourne',
  auckland: 'Pacific/Auckland'
};

const formatTimeInZone = (date: Date, timeZone: string): string | null => {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone
    }).format(date);
  } catch(e) {
    return null;
  }
};

const TZ_OFFSET_MINUTES_RE = /GMT([+-])(\d{1,2})(?::(\d{2}))?/;

const getZoneOffsetMinutes = (date: Date, timeZone: string): number | null => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset'
    }).formatToParts(date);
    const tzName = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    if(tzName === 'GMT' || tzName === 'UTC') return 0;
    const m = tzName.match(TZ_OFFSET_MINUTES_RE);
    if(!m) return null;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3] || 0));
  } catch(e) {
    return null;
  }
};

const TZ_QUERY_RE = /^(?:time\s+in\s+([a-zA-Z\s]+)|([a-zA-Z\s]+?)\s+time)$/i;
const TZ_CONVERT_RE = /(\d{1,2}):(\d{2})\s+([a-zA-Z]+)\s+(?:to|in|->|→)\s+([a-zA-Z]+)$/i;

/**
 * Evaluates inline time-zone queries (`time in Tokyo=`, `London time=`, `14:00 UTC to EST=`).
 */
export function getInlineTimeZoneSuggestion(text: string, caret: number = text.length): InlineMathSuggestion | null {
  const clampedCaret = Math.max(0, Math.min(caret, text.length));
  let equalsIdx = clampedCaret - 1;
  while(equalsIdx >= 0 && (text[equalsIdx] === ' ' || text[equalsIdx] === '\t')) {
    equalsIdx--;
  }
  if(equalsIdx < 0 || text[equalsIdx] !== '=') return null;

  const lineStart = text.lastIndexOf('\n', equalsIdx) + 1;
  const line = text.slice(lineStart, equalsIdx).trim();
  const hasTrailingSpace = equalsIdx < clampedCaret - 1;

  const convertMatch = line.match(TZ_CONVERT_RE);
  if(convertMatch) {
    const hours = Number(convertMatch[1]);
    const mins = Number(convertMatch[2]);
    const fromAlias = convertMatch[3].toLowerCase();
    const toAlias = convertMatch[4].toLowerCase();
    const fromZone = TIME_ZONE_ALIASES[fromAlias];
    const toZone = TIME_ZONE_ALIASES[toAlias];
    if(!fromZone || !toZone || hours > 23 || mins > 59) return null;
    const now = new Date();
    const fromOff = getZoneOffsetMinutes(now, fromZone);
    if(fromOff === null) return null;
    const utcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hours, mins) - fromOff * 60000;
    const formattedTime = formatTimeInZone(new Date(utcMs), toZone);
    if(!formattedTime) return null;
    const value = `${formattedTime} ${convertMatch[4].toUpperCase()}`;
    return {
      caret: clampedCaret,
      insertText: hasTrailingSpace ? value : ` ${value}`,
      value
    };
  }

  const queryMatch = line.match(TZ_QUERY_RE);
  if(queryMatch) {
    const key = (queryMatch[1] || queryMatch[2] || '').trim().toLowerCase();
    const zone = TIME_ZONE_ALIASES[key];
    if(!zone) return null;
    const formattedTime = formatTimeInZone(new Date(), zone);
    if(!formattedTime) return null;
    const value = `${formattedTime} (${key.toUpperCase()})`;
    return {
      caret: clampedCaret,
      insertText: hasTrailingSpace ? value : ` ${value}`,
      value
    };
  }

  return null;
}

/**
 * Inspects composer text up to `caret` and returns an inline suggestion when the
 * text right before the caret ends with `=` preceded by a valid expression.
 */
export function getInlineMathSuggestion(
  text: string,
  caret: number = text.length,
  digitGrouping = false,
  angleUnit: 'rad' | 'deg' = 'rad'
): InlineMathSuggestion | null {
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

    const evaluated = evaluateMathExpression(candidate, digitGrouping, angleUnit);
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

export interface InlineGhostPreviewOptions {
  math?: boolean;
  currency?: boolean;
  units?: boolean;
  timeZones?: boolean;
  digitGrouping?: boolean;
  angleUnit?: 'rad' | 'deg';
  autoTargetCurrency?: string;
}

/**
 * Evaluates a live ghost preview while typing `=expr` (prefix `=` before the
 * expression) without modifying the composer text until accepted.
 */
export function getInlineGhostPreviewSuggestion(
  text: string,
  caret: number = text.length,
  options: InlineGhostPreviewOptions = {}
): InlineMathSuggestion | null {
  const clampedCaret = Math.max(0, Math.min(caret, text.length));
  const lineStart = text.lastIndexOf('\n', clampedCaret - 1) + 1;
  const beforeCaret = text.slice(lineStart, clampedCaret);
  const trimmedStart = beforeCaret.trimStart();
  if(!trimmedStart.startsWith('=')) return null;
  const expr = trimmedStart.slice(1).trim();
  if(!expr || expr.length > MAX_EXPRESSION_LENGTH) return null;

  const synthetic = `${expr}=`;
  const syntheticCaret = synthetic.length;
  const suggestion = (options.currency ?
    getInlineCurrencySuggestion(synthetic, syntheticCaret, options.autoTargetCurrency) :
    null) ?? (options.units ?
    getInlineUnitSuggestion(synthetic, syntheticCaret, options.digitGrouping) :
    null) ?? (options.timeZones ?
    getInlineTimeZoneSuggestion(synthetic, syntheticCaret) :
    null) ?? (options.math ?
    getInlineMathSuggestion(synthetic, syntheticCaret, options.digitGrouping, options.angleUnit) :
    null);

  if(!suggestion) return null;
  return {
    caret: clampedCaret,
    insertText: ` = ${suggestion.value}`,
    value: `= ${suggestion.value}`
  };
}
