import { create } from 'zustand';

// Whether the app tutorial is on screen. It opens by itself the first time an
// account reaches the tracker, and again from Help & Support.
interface TutorialStore {
  open: boolean;
  show: () => void;
  hide: () => void;
}

export const useTutorialStore = create<TutorialStore>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
