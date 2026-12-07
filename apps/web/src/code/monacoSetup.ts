import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { REPL_DARK_THEME } from './repl-dark';
import { ARDUINO_LANGUAGE_ID, arduinoLanguageConfig, arduinoMonarch } from './arduinoMonarch';
import { registerArduinoProviders } from './arduinoProviders';

export const WORKBENCH_THEME = 'workbench-dark';

let installed = false;

/** Monaco needs a worker for basic editing; everything else stays on the main thread. */
export function installMonacoEnvironment(): void {
  (self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
    getWorker: () => new editorWorker(),
  };
}

/**
 * Register the Arduino language, its providers and the Phase 1 colour scheme.
 * Safe to call more than once; only the first call does any work.
 */
export function setupMonaco(): typeof monaco {
  installMonacoEnvironment();
  if (installed) return monaco;
  installed = true;

  monaco.languages.register({ id: ARDUINO_LANGUAGE_ID });
  monaco.languages.setMonarchTokensProvider(ARDUINO_LANGUAGE_ID, arduinoMonarch);
  monaco.languages.setLanguageConfiguration(ARDUINO_LANGUAGE_ID, arduinoLanguageConfig);
  registerArduinoProviders(monaco);

  monaco.editor.defineTheme(WORKBENCH_THEME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: REPL_DARK_THEME.default.slice(1) },
      { token: 'keyword', foreground: REPL_DARK_THEME.keyword.slice(1) },
      { token: 'predefined', foreground: REPL_DARK_THEME.keyword.slice(1) },
      { token: 'constant', foreground: REPL_DARK_THEME.keyword.slice(1) },
      { token: 'type', foreground: REPL_DARK_THEME.type.slice(1) },
      { token: 'number', foreground: REPL_DARK_THEME.number.slice(1) },
      { token: 'comment', foreground: REPL_DARK_THEME.comment.slice(1) },
      { token: 'string', foreground: REPL_DARK_THEME.string.slice(1) },
      { token: 'string.escape', foreground: REPL_DARK_THEME.string.slice(1) },
      { token: 'string.invalid', foreground: 'E5484D' },
      { token: 'identifier', foreground: REPL_DARK_THEME.default.slice(1) },
      { token: 'delimiter', foreground: REPL_DARK_THEME.punct.slice(1) },
      { token: 'operator', foreground: REPL_DARK_THEME.punct.slice(1) },
      { token: 'bracket', foreground: REPL_DARK_THEME.punct.slice(1) },
    ],
    colors: {
      'editor.background': REPL_DARK_THEME.background,
      'editor.foreground': REPL_DARK_THEME.default,
      'editorLineNumber.foreground': '#8A95A2',
      'editorLineNumber.activeForeground': '#C7CDD6',
      'editorCursor.foreground': '#2F6BFF',
      'editor.selectionBackground': '#2F6BFF33',
      'editor.inactiveSelectionBackground': '#2F6BFF1A',
      'editor.lineHighlightBackground': '#00000000',
      'editor.lineHighlightBorder': '#00000000',
      'editorWidget.background': '#232830',
      'editorWidget.border': '#333A44',
      'editorSuggestWidget.background': '#232830',
      'editorSuggestWidget.border': '#333A44',
      'editorSuggestWidget.selectedBackground': '#2F6BFF33',
      'editorHoverWidget.background': '#232830',
      'editorHoverWidget.border': '#333A44',
      'editorError.foreground': '#E5484D',
      'editorWarning.foreground': '#E3B341',
      'editorIndentGuide.background1': '#FFFFFF0F',
      'editorBracketMatch.background': '#2F6BFF22',
      'editorBracketMatch.border': '#2F6BFF66',
      'scrollbarSlider.background': '#FFFFFF1F',
      'scrollbarSlider.hoverBackground': '#FFFFFF33',
      'scrollbarSlider.activeBackground': '#FFFFFF40',
    },
  });

  return monaco;
}

export { monaco };
