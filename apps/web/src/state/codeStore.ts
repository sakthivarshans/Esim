import { create } from 'zustand';
import { DEFAULT_SKETCH } from '../code/defaultSketch';

interface CodeState {
  code: string;
  setCode: (code: string) => void;
  resetCode: () => void;
}

/** The sketch text. Single source of truth for the editor and the build. */
export const useCodeStore = create<CodeState>((set) => ({
  code: DEFAULT_SKETCH,
  setCode: (code) => set({ code }),
  resetCode: () => set({ code: DEFAULT_SKETCH }),
}));
