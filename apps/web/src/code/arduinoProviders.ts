import type * as Monaco from 'monaco-editor';
import {
  ALL_ENTRIES,
  CONSTANTS,
  CORE_FUNCTIONS,
  SERIAL_METHODS,
  SERVO_METHODS,
  SPI_METHODS,
  WIRE_METHODS,
  findEntry,
  type ApiEntry,
} from './arduinoApi';
import { ARDUINO_LANGUAGE_ID } from './arduinoMonarch';

const RECEIVERS: Record<string, ApiEntry[]> = {
  Serial: SERIAL_METHODS,
  servo: SERVO_METHODS,
  Servo: SERVO_METHODS,
  Wire: WIRE_METHODS,
  SPI: SPI_METHODS,
};

interface Snippet {
  label: string;
  detail: string;
  insertText: string;
}

export const SNIPPETS: Snippet[] = [
  {
    label: 'setup/loop',
    detail: 'Sketch skeleton with setup() and loop()',
    insertText: 'void setup() {\n  ${1:// runs once}\n}\n\nvoid loop() {\n  ${2:// runs forever}\n}',
  },
  {
    label: 'for',
    detail: 'for loop',
    insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:count}; ${1:i}++) {\n  ${3}\n}',
  },
  {
    label: 'if',
    detail: 'if statement',
    insertText: 'if (${1:condition}) {\n  ${2}\n}',
  },
  {
    label: 'while',
    detail: 'while loop',
    insertText: 'while (${1:condition}) {\n  ${2}\n}',
  },
  {
    label: 'serialprint',
    detail: 'Serial.begin plus a println',
    insertText: 'Serial.begin(${1:9600});\nSerial.println(${2:value});',
  },
  {
    label: 'servo',
    detail: 'Servo object, attach and write',
    insertText:
      '#include <Servo.h>\n\nServo ${1:myServo};\n\nvoid setup() {\n  ${1:myServo}.attach(${2:9});\n}\n\nvoid loop() {\n  ${1:myServo}.write(${3:90});\n  delay(${4:1000});\n}',
  },
  {
    label: 'isr',
    detail: 'Interrupt service routine and attachInterrupt',
    insertText:
      'volatile int ${1:count} = 0;\n\nvoid ${2:onPulse}() {\n  ${1:count}++;\n}\n\nvoid setup() {\n  attachInterrupt(digitalPinToInterrupt(${3:2}), ${2:onPulse}, ${4:CHANGE});\n}',
  },
];

function toCompletion(
  monaco: typeof Monaco,
  entry: ApiEntry,
  range: Monaco.IRange,
  stripReceiver: boolean
): Monaco.languages.CompletionItem {
  const insert = stripReceiver ? entry.label.slice(entry.label.indexOf('.') + 1) : entry.label;
  const kind =
    entry.kind === 'constant'
      ? monaco.languages.CompletionItemKind.Constant
      : entry.kind === 'method'
        ? monaco.languages.CompletionItemKind.Method
        : monaco.languages.CompletionItemKind.Function;

  return {
    label: { label: stripReceiver ? insert : entry.label, description: entry.signature },
    kind,
    insertText: insert,
    detail: entry.signature,
    documentation: { value: entry.description },
    range,
    sortText: `0_${entry.label}`,
  };
}

/** Register completion, hover and signature help for the Arduino language. */
export function registerArduinoProviders(monaco: typeof Monaco): void {
  monaco.languages.registerCompletionItemProvider(ARDUINO_LANGUAGE_ID, {
    triggerCharacters: ['.', '>', ':'],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: Monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
      const receiverMatch = /(\b[A-Za-z_]\w*)\s*\.\s*\w*$/.exec(linePrefix);
      const receiver = receiverMatch?.[1];

      if (receiver && RECEIVERS[receiver]) {
        return {
          suggestions: RECEIVERS[receiver].map((entry) =>
            toCompletion(monaco, entry, range, true)
          ),
        };
      }

      const suggestions: Monaco.languages.CompletionItem[] = [
        ...CORE_FUNCTIONS.map((entry) => toCompletion(monaco, entry, range, false)),
        ...CONSTANTS.map((entry) => toCompletion(monaco, entry, range, false)),
        ...Object.values(RECEIVERS)
          .flat()
          .filter((entry) => entry.label.startsWith('Serial.'))
          .map((entry) => toCompletion(monaco, entry, range, false)),
        ...SNIPPETS.map<Monaco.languages.CompletionItem>((snippet) => ({
          label: snippet.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snippet.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: snippet.detail,
          documentation: { value: snippet.detail },
          range,
          sortText: `1_${snippet.label}`,
        })),
      ];

      return { suggestions };
    },
  });

  monaco.languages.registerHoverProvider(ARDUINO_LANGUAGE_ID, {
    provideHover(model, position) {
      const line = model.getLineContent(position.lineNumber);
      const before = line.slice(0, position.column - 1);
      const after = line.slice(position.column - 1);
      const left = /([A-Za-z_][\w.]*)$/.exec(before)?.[1] ?? '';
      const right = /^([\w.]*)/.exec(after)?.[1] ?? '';
      const token = `${left}${right}`;
      if (!token) return null;

      const entry =
        findEntry(token) ??
        findEntry(token.replace(/^.*\./, '')) ??
        ALL_ENTRIES.find((candidate) => candidate.label.endsWith(`.${token}`));
      if (!entry) return null;

      return {
        range: new monaco.Range(
          position.lineNumber,
          position.column - left.length,
          position.lineNumber,
          position.column + right.length
        ),
        contents: [
          { value: `\`\`\`cpp\n${entry.signature}\n\`\`\`` },
          { value: entry.description },
        ],
      };
    },
  });

  monaco.languages.registerSignatureHelpProvider(ARDUINO_LANGUAGE_ID, {
    signatureHelpTriggerCharacters: ['(', ','],
    provideSignatureHelp(model, position) {
      const text = model.getValue();
      const offset = model.getOffsetAt(position);
      const call = findEnclosingCall(text, offset);
      if (!call) return null;

      const entry = findEntry(call.name) ?? findEntry(call.name.replace(/^.*\./, ''));
      if (!entry) return null;

      const params = parseParameters(entry.signature);
      return {
        value: {
          signatures: [
            {
              label: entry.signature,
              documentation: { value: entry.description },
              parameters: params.map((label) => ({ label })),
              activeParameter: Math.min(call.argIndex, Math.max(0, params.length - 1)),
            },
          ],
          activeSignature: 0,
          activeParameter: Math.min(call.argIndex, Math.max(0, params.length - 1)),
        },
        dispose: () => undefined,
      };
    },
  });
}

function parseParameters(signature: string): string[] {
  const open = signature.indexOf('(');
  const close = signature.lastIndexOf(')');
  if (open === -1 || close <= open) return [];
  const inner = signature.slice(open + 1, close).trim();
  if (inner === '' || inner === 'void') return [];
  return inner.split(',').map((part) => part.trim());
}

/** Walk backwards from the caret to find the call that encloses it. */
export function findEnclosingCall(
  text: string,
  offset: number
): { name: string; argIndex: number } | null {
  let depth = 0;
  for (let i = offset - 1; i >= 0; i -= 1) {
    const ch = text[i];
    if (ch === ')') {
      depth += 1;
      continue;
    }
    if (ch !== '(') continue;

    if (depth > 0) {
      depth -= 1;
      continue;
    }

    let j = i - 1;
    while (j >= 0 && /[\w.:>]/.test(text[j])) j -= 1;
    const name = text.slice(j + 1, i);
    if (!name || /^\d/.test(name)) return null;

    let argIndex = 0;
    let nested = 0;
    for (let k = i + 1; k < offset; k += 1) {
      const c = text[k];
      if (c === '(' || c === '[' || c === '{') nested += 1;
      else if (c === ')' || c === ']' || c === '}') nested -= 1;
      else if (c === ',' && nested === 0) argIndex += 1;
    }
    return { name, argIndex };
  }
  return null;
}
