import { useEffect, useRef } from 'react';
import styles from './CodePanel.module.css';
import { setupMonaco, WORKBENCH_THEME } from './monacoSetup';
import { ARDUINO_LANGUAGE_ID } from './arduinoMonarch';
import { useCodeStore } from '../state/codeStore';
import { useBuildStore } from '../state/buildStore';
import { registerEditorReveal } from './editorBridge';
import { formatArduino } from './format';

interface Dot {
  line: number;
  severity: 'error' | 'warning';
  message: string;
}

/**
 * Monaco editor for the sketch.
 *
 * The editor owns the text and pushes every change into `codeStore`; compile
 * diagnostics come back as model markers plus a full-line tint and a dot at the
 * right edge, which is where students look first.
 */
export default function CodePanel() {
  const hostRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const api = setupMonaco();
    const host = hostRef.current;
    if (!host) return;

    const model = api.editor.createModel(useCodeStore.getState().code, ARDUINO_LANGUAGE_ID);
    const editor = api.editor.create(host, {
      model,
      theme: WORKBENCH_THEME,
      automaticLayout: true,
      minimap: { enabled: false },
      lineNumbers: 'on',
      glyphMargin: false,
      folding: false,
      wordWrap: 'on',
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "'JetBrains Mono', ui-monospace, monospace",
      tabSize: 2,
      insertSpaces: true,
      detectIndentation: false,
      scrollBeyondLastLine: false,
      renderLineHighlight: 'none',
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      padding: { top: 12, bottom: 12 },
      scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
      contextmenu: false,
      fixedOverflowWidgets: true,
    });

    const decorations = editor.createDecorationsCollection();
    const cleared = new Set<number>();
    let dots: Dot[] = [];

    const renderDots = () => {
      const layer = dotRef.current;
      if (!layer) return;
      layer.replaceChildren();

      const scrollTop = editor.getScrollTop();
      const height = editor.getLayoutInfo().height;

      for (const dot of dots) {
        const top = editor.getTopForLineNumber(dot.line) - scrollTop;
        if (top < -12 || top > height) continue;

        const element = document.createElement('span');
        element.className = `${styles.dot} ${
          dot.severity === 'warning' ? styles.dotWarning : styles.dotError
        }`;
        element.style.top = `${top + 6}px`;
        element.title = `Line ${dot.line}: ${dot.message}`;
        layer.appendChild(element);
      }
    };

    const applyDiagnostics = () => {
      const state = useBuildStore.getState();
      const errors = state.errors.filter((diag) => diag.file === 'sketch.ino');
      const warnings = state.warnings.filter((diag) => diag.file === 'sketch.ino');

      const visible = [...errors, ...warnings].filter((diag) => !cleared.has(diag.line));

      api.editor.setModelMarkers(
        model,
        'workbench-build',
        visible.map((diag) => ({
          severity:
            diag.severity === 'error'
              ? api.MarkerSeverity.Error
              : api.MarkerSeverity.Warning,
          message: diag.hint ? `${diag.message}\n\n${diag.hint}` : diag.message,
          startLineNumber: diag.line,
          startColumn: diag.col,
          endLineNumber: diag.line,
          endColumn: diag.col + 1,
          source: 'arduino-cli',
        }))
      );

      const tinted = errors.filter((diag) => !cleared.has(diag.line));
      decorations.set(
        tinted.map((diag) => ({
          range: new api.Range(diag.line, 1, diag.line, 1),
          options: { isWholeLine: true, className: styles.errorLine },
        }))
      );

      dots = tinted.map((diag) => ({
        line: diag.line,
        severity: diag.severity,
        message: diag.message,
      }));
      renderDots();
    };

    const unsubscribeBuild = useBuildStore.subscribe((state, previous) => {
      if (state.status === 'compiling' && previous.status !== 'compiling') cleared.clear();
      applyDiagnostics();
    });

    const unsubscribeCode = useCodeStore.subscribe((state, previous) => {
      if (state.code === previous.code) return;
      if (editor.getValue() !== state.code) editor.setValue(state.code);
    });

    const contentSub = model.onDidChangeContent((event) => {
      for (const change of event.changes) {
        const from = Math.min(change.range.startLineNumber, change.range.endLineNumber);
        const to = Math.max(change.range.startLineNumber, change.range.endLineNumber);
        for (let line = from; line <= to; line += 1) cleared.add(line);
      }
      useCodeStore.getState().setCode(editor.getValue());
      applyDiagnostics();
    });

    const scrollSub = editor.onDidScrollChange(renderDots);
    const layoutSub = editor.onDidLayoutChange(renderDots);

    const disposeReveal = registerEditorReveal((line, column = 1) => {
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column });
      editor.focus();
    });

    editor.addAction({
      id: 'workbench.format',
      label: 'Format Document',
      keybindings: [api.KeyMod.Shift | api.KeyMod.Alt | api.KeyCode.KeyF],
      run: () => {
        const formatted = formatArduino(editor.getValue());
        if (formatted !== editor.getValue()) {
          const position = editor.getPosition();
          editor.setValue(formatted);
          if (position) editor.setPosition(position);
        }
      },
    });

    applyDiagnostics();

    if (import.meta.env.DEV) {
      window.__wbSetSketch = (text: string) => {
        editor.setValue(text);
      };
      window.__wbMarkers = () =>
        api.editor.getModelMarkers({ owner: 'workbench-build' }).map((marker) => ({
          line: marker.startLineNumber,
          severity: marker.severity,
          message: marker.message,
        }));
    }

    return () => {
      disposeReveal();
      scrollSub.dispose();
      layoutSub.dispose();
      contentSub.dispose();
      unsubscribeCode();
      unsubscribeBuild();
      decorations.clear();
      editor.dispose();
      model.dispose();
      if (import.meta.env.DEV) {
        delete window.__wbSetSketch;
        delete window.__wbMarkers;
      }
    };
  }, []);

  return (
    <div className={styles.codePanel} aria-label="Arduino sketch editor">
      <div className={styles.editorHost} ref={hostRef} data-testid="code-editor" />
      <div className={styles.dotLayer} ref={dotRef} aria-hidden="true" />
    </div>
  );
}
