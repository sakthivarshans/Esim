import { useMemo } from 'react';
import styles from './CodePanel.module.css';
import { DEFAULT_SKETCH } from './defaultSketch';
import { tokenize, REPL_DARK_THEME, type TokenType } from './repl-dark';

const COLOR: Record<TokenType, string> = {
  text: REPL_DARK_THEME.default,
  keyword: REPL_DARK_THEME.keyword,
  type: REPL_DARK_THEME.type,
  number: REPL_DARK_THEME.number,
  comment: REPL_DARK_THEME.comment,
  string: REPL_DARK_THEME.string,
  function: REPL_DARK_THEME.function,
  punct: REPL_DARK_THEME.punct,
};

export default function CodePanel() {
  const lines = useMemo(
    () => DEFAULT_SKETCH.replace(/\t/g, '  ').replace(/\n$/, '').split('\n').map((line) => tokenize(line)),
    []
  );

  return (
    <div className={styles.codePanel} aria-label="Arduino sketch editor">
      <pre className={styles.code} spellCheck={false}>
        {lines.map((tokens, i) => (
          <div className={styles.line} key={i}>
            <span className={styles.gutter} aria-hidden="true">
              {i + 1}
            </span>
            <span className={styles.text}>
              {tokens.map((token, idx) => (
                <span key={idx} style={{ color: COLOR[token.type] }}>
                  {token.value}
                </span>
              ))}
            </span>
          </div>
        ))}
      </pre>
    </div>
  );
}
