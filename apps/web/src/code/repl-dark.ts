export type TokenType =
  | 'text'
  | 'keyword'
  | 'type'
  | 'number'
  | 'comment'
  | 'string'
  | 'function'
  | 'punct';

export interface Token {
  type: TokenType;
  value: string;
}

const KEYWORDS = new Set([
  'const', 'volatile', 'void', 'if', 'else', 'for', 'while', 'return', 'break',
  'continue', 'switch', 'case', 'default', 'static', 'unsigned', 'signed',
  'true', 'false', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'CHANGE',
  'RISING', 'FALLING', 'interrupts', 'delay', 'pinMode', 'digitalWrite',
  'digitalRead', 'analogWrite', 'analogRead', 'attachInterrupt',
  'digitalPinToInterrupt',
]);

const TYPES = new Set(['int', 'char', 'long', 'float', 'double', 'byte', 'boolean', 'uint8_t', 'uint16_t', 'uint32_t', 'String', 'bool']);

const FUNCTIONS = new Set(['setup', 'loop', 'wheelIsr']);

/** Deterministic tokenizer for C++/Arduino sketches. */
export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = source.length;

  const push = (type: TokenType, value: string) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.type === type) last.value += value;
    else tokens.push({ type, value });
  };

  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      let j = i;
      while (j < n && source[j] !== '\n') j++;
      push('comment', source.slice(i, j));
      i = j;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      let j = i + 2;
      while (j < n && !(source[j] === '*' && source[j + 1] === '/')) j++;
      j = Math.min(n, j + 2);
      push('comment', source.slice(i, j));
      i = j;
      continue;
    }
    // String
    if (ch === '"') {
      let j = i + 1;
      while (j < n && source[j] !== '"') {
        if (source[j] === '\\') j++;
        j++;
      }
      j = Math.min(n, j + 1);
      push('string', source.slice(i, j));
      i = j;
      continue;
    }
    // Char literal
    if (ch === "'") {
      let j = i + 1;
      while (j < n && source[j] !== "'") {
        if (source[j] === '\\') j++;
        j++;
      }
      j = Math.min(n, j + 1);
      push('string', source.slice(i, j));
      i = j;
      continue;
    }
    // Number
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < n && /[0-9.]/.test(source[j])) j++;
      push('number', source.slice(i, j));
      i = j;
      continue;
    }
    // Identifier
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(source[j])) j++;
      const word = source.slice(i, j);
      let type: TokenType = 'text';
      if (KEYWORDS.has(word)) type = 'keyword';
      else if (TYPES.has(word)) type = 'type';
      else if (FUNCTIONS.has(word)) type = 'function';
      push(type, word);
      i = j;
      continue;
    }
    // Punctuation / whitespace
    push('punct', ch);
    i++;
  }
  return tokens;
}

export const REPL_DARK_THEME = {
  background: '#1F2327',
  default: '#D6DAE0',
  keyword: '#8CC4FF',
  type: '#9AD6C3',
  number: '#E6B673',
  comment: '#8892A0',
  string: '#A5D18B',
  function: '#D6DAE0',
  punct: '#8A929C',
};
