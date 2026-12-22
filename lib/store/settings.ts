import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { appStorage } from './storage';

export type Appearance = 'clair' | 'sombre' | 'systeme';
export type TextSize = 'petit' | 'normal' | 'grand' | 'tres_grand';

export const TEXT_SCALES: Record<TextSize, number> = {
  petit: 0.9,
  normal: 1,
  grand: 1.15,
  tres_grand: 1.3,
};

interface SettingsState {
  appearance: Appearance;
  textSize: TextSize;
  setAppearance: (a: Appearance) => void;
  setTextSize: (t: TextSize) => void;
  /** Shown on validated corrections and their PDF. */
  teacherName: string;
  setTeacherName: (n: string) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      appearance: 'systeme',
      textSize: 'normal',
      setAppearance: (appearance) => set({ appearance }),
      setTextSize: (textSize) => set({ textSize }),
      teacherName: '',
      setTeacherName: (teacherName) => set({ teacherName: teacherName.trim().slice(0, 60) }),
    }),
    { name: 'sn-settings', storage: appStorage },
  ),
);
