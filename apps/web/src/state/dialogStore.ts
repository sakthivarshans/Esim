import { create } from 'zustand';

interface DialogState {
  resetOpen: boolean;
  openReset: () => void;
  closeReset: () => void;
}

/** Modal dialogs. Kept apart from build state so a dialog never affects a build. */
export const useDialogStore = create<DialogState>((set) => ({
  resetOpen: false,
  openReset: () => set({ resetOpen: true }),
  closeReset: () => set({ resetOpen: false }),
}));
