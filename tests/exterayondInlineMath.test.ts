import {describe, expect, it} from 'vitest';
import {
  evaluateMathExpression,
  getInlineMathSuggestion,
  looksLikeDate
} from '@lib/exterayondInlineMath';

describe('exterayond inline math evaluator (CHAT-17)', () => {
  it('evaluates basic arithmetic with standard operator precedence and parentheses', () => {
    expect(evaluateMathExpression('2 + 3 * 4')).toEqual({value: 14, formatted: '14', hasOperation: true});
    expect(evaluateMathExpression('(2 + 3) * 4')).toEqual({value: 20, formatted: '20', hasOperation: true});
    expect(evaluateMathExpression('2 ^ 3 ^ 2')).toEqual({value: 512, formatted: '512', hasOperation: true});
    expect(evaluateMathExpression('10 ÷ 4 × 2')).toEqual({value: 5, formatted: '5', hasOperation: true});
    expect(evaluateMathExpression('0.1 + 0.2')?.formatted).toBe('0.3');
  });

  it('supports unary operators, decimal commas, percentages, factorials, and math functions', () => {
    expect(evaluateMathExpression('-5 + 12')).toEqual({value: 7, formatted: '7', hasOperation: true});
    expect(evaluateMathExpression('1,5 + 2,5')?.formatted).toBe('4');
    expect(evaluateMathExpression('200 + 15%')?.formatted).toBe('230');
    expect(evaluateMathExpression('200 - 10%')?.formatted).toBe('180');
    expect(evaluateMathExpression('5!')?.formatted).toBe('120');
    expect(evaluateMathExpression('sqrt(16) + abs(-3)')?.formatted).toBe('7');
    expect(evaluateMathExpression('max(2, 9, 4)')?.formatted).toBe('9');
    expect(evaluateMathExpression('round(pi * 100) / 100')?.formatted).toBe('3.14');
  });

  it('rejects plain numbers without operations, division by zero, and malformed expressions', () => {
    expect(evaluateMathExpression('42')?.hasOperation).toBe(false);
    expect(evaluateMathExpression('pi')?.hasOperation).toBe(false);
    expect(evaluateMathExpression('1 / 0')).toBeNull();
    expect(evaluateMathExpression('2 + * 3')).toBeNull();
    expect(evaluateMathExpression('(2 + 3')).toBeNull();
    expect(evaluateMathExpression('unknownFn(5)')).toBeNull();
    expect(evaluateMathExpression('1+'.repeat(70))).toBeNull();
  });

  it('detects dates to avoid false positives', () => {
    expect(looksLikeDate('2026-12-12')).toBe(true);
    expect(looksLikeDate('12/05/2026')).toBe(true);
    expect(looksLikeDate('12.05.26')).toBe(true);
    expect(looksLikeDate('2026-12')).toBe(false);
  });

  it('extracts inline suggestions only when trailing = follows an expression with an operation', () => {
    expect(getInlineMathSuggestion('2+2=')).toEqual({caret: 4, insertText: ' 4', value: '4'});
    expect(getInlineMathSuggestion('Total: (12 + 8) * 3 = ')).toEqual({
      caret: 22,
      insertText: '60',
      value: '60'
    });
    expect(getInlineMathSuggestion('5=')).toBeNull();
    expect(getInlineMathSuggestion('2026-12-12=')).toBeNull();
    expect(getInlineMathSuggestion('hello world')).toBeNull();
    expect(getInlineMathSuggestion('2+2= and more', 4)).toEqual({
      caret: 4,
      insertText: ' 4',
      value: '4'
    });
  });
});
