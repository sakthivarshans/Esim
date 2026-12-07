/// <reference types="vite/client" />

declare module '*?worker' {
  const workerConstructor: new () => Worker;
  export default workerConstructor;
}

interface Window {
  /**
   * Development-only test hook. Playwright uses it to replace the whole sketch
   * deterministically; `import.meta.env.DEV` makes it disappear from a
   * production build.
   */
  __wbSetSketch?: (text: string) => void;
  /** Development-only: the markers currently attached to the editor model. */
  __wbMarkers?: () => { line: number; severity: number; message: string }[];
}
