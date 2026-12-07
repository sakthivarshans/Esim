import type * as Monaco from 'monaco-editor';
import { CORE_FUNCTIONS, CONSTANTS } from './arduinoApi';

/**
 * A small Monarch grammar for Arduino C++.
 *
 * It exists so the editor paints exactly the colours Phase 1 used, including
 * the Arduino API names (`digitalWrite`, `Serial`, `HIGH`). Monaco's bundled
 * C++ grammar would leave those as plain identifiers.
 */

const KEYWORDS = [
  'void', 'if', 'else', 'for', 'while', 'do', 'return', 'break', 'continue',
  'switch', 'case', 'default', 'const', 'volatile', 'static', 'unsigned',
  'signed', 'extern', 'struct', 'class', 'enum', 'typedef', 'sizeof', 'true',
  'false', 'nullptr', 'new', 'delete', 'inline', 'register', 'goto',
];

const TYPE_KEYWORDS = [
  'int', 'char', 'long', 'short', 'float', 'double', 'byte', 'boolean', 'bool',
  'uint8_t', 'uint16_t', 'uint32_t', 'int8_t', 'int16_t', 'int32_t', 'size_t',
  'String', 'word',
];

const BUILTINS = [
  ...CORE_FUNCTIONS.map((entry) => entry.label),
  'setup', 'loop', 'Serial', 'Servo', 'Wire', 'SPI',
];

const CONSTANT_NAMES = [...CONSTANTS.map((entry) => entry.label), 'PI', 'DEG_TO_RAD', 'RAD_TO_DEG'];

export const ARDUINO_LANGUAGE_ID = 'arduino';

export const arduinoMonarch: Monaco.languages.IMonarchLanguage = {
  defaultToken: '',
  tokenPostfix: '.arduino',
  keywords: KEYWORDS,
  typeKeywords: TYPE_KEYWORDS,
  builtins: BUILTINS,
  constants: CONSTANT_NAMES,
  operators: [
    '=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=', '&&', '||',
    '++', '--', '+', '-', '*', '/', '&', '|', '^', '%', '<<', '>>', '+=', '-=',
    '*=', '/=', '&=', '|=', '^=', '%=', '<<=', '>>=',
  ],
  symbols: /[=><!~?:&|+\-*/^%]+/,

  tokenizer: {
    root: [
      { include: '@whitespace' },
      [
        /[a-zA-Z_]\w*/,
        {
          cases: {
            '@typeKeywords': 'type',
            '@keywords': 'keyword',
            '@builtins': 'predefined',
            '@constants': 'constant',
            '@default': 'identifier',
          },
        },
      ],
      [/[{}()[\]]/, 'bracket'],
      [/@symbols/, { cases: { '@operators': 'operator', '@default': 'delimiter' } }],
      [/\d*\.\d+([eE][-+]?\d+)?/, 'number'],
      [/0[xX][0-9a-fA-F]+/, 'number'],
      [/\d+/, 'number'],
      [/[;,.]/, 'delimiter'],
      [/"([^"\\]|\\.)*$/, 'string.invalid'],
      [/"/, { token: 'string', bracket: '@open', next: '@string' }],
      [/'[^\\']'/, 'string'],
      [/'/, 'string.invalid'],
    ],

    whitespace: [
      [/[ \t\r\n]+/, ''],
      [/\/\*/, 'comment', '@comment'],
      [/\/\/.*$/, 'comment'],
    ],

    comment: [
      [/[^/*]+/, 'comment'],
      [/\*\//, 'comment', '@pop'],
      [/[/*]/, 'comment'],
    ],

    string: [
      [/[^\\"]+/, 'string'],
      [/\\./, 'string.escape'],
      [/"/, { token: 'string', bracket: '@close', next: '@pop' }],
    ],
  },
};

export const arduinoLanguageConfig: Monaco.languages.LanguageConfiguration = {
  comments: { lineComment: '//', blockComment: ['/*', '*/'] },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')'],
  ],
  autoClosingPairs: [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
    { open: '(', close: ')' },
    { open: '"', close: '"', notIn: ['string', 'comment'] },
    { open: "'", close: "'", notIn: ['string', 'comment'] },
  ],
  surroundingPairs: [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
    { open: '(', close: ')' },
    { open: '"', close: '"' },
    { open: "'", close: "'" },
  ],
  indentationRules: {
    increaseIndentPattern: /^.*\{[^}"']*$/,
    decreaseIndentPattern: /^\s*\}/,
  },
  folding: {
    markers: { start: /^\s*#pragma\s+region/, end: /^\s*#pragma\s+endregion/ },
  },
};
