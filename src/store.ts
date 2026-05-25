import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type { TeamMember, Chore } from './types';

const COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
];

export interface EmailConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export interface GoogleUser {
  email: string;
  name: string;
  picture: string;
}

interface AppState {
  // data
  members: TeamMember[];
  chores: Chore[];
  // emailjs config (persisted)
  emailConfig: EmailConfig;
  // google config (clientId persisted; token/user in-memory only)
  googleClientId: string;
  googleCalendarSync: boolean;
  googleGmailSend: boolean;
  googleSharedCalendarId: string;
  googleToken: string | null;
  googleUser: GoogleUser | null;
  // actions
  addMember: (name: string, email: string) => void;
  removeMember: (id: string) => void;
  addChore: (data: Omit<Chore, 'id'>) => void;
  updateChore: (id: string, data: Partial<Omit<Chore, 'id'>>) => void;
  removeChore: (id: string) => void;
  setEmailConfig: (config: EmailConfig) => void;
  setGoogleClientId: (id: string) => void;
  setGoogleCalendarSync: (v: boolean) => void;
  setGoogleGmailSend: (v: boolean) => void;
  setGoogleSharedCalendarId: (id: string) => void;
  setGoogleToken: (token: string | null) => void;
  setGoogleUser: (user: GoogleUser | null) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      members: [],
      chores: [],
      emailConfig: { serviceId: '', templateId: '', publicKey: '' },
      googleClientId: '',
      googleCalendarSync: true,
      googleGmailSend: true,
      googleSharedCalendarId: '',
      googleToken: null,
      googleUser: null,
      addMember: (name, email) => {
        const used = get().members.length;
        set((s) => ({
          members: [...s.members, { id: uuidv4(), name, email, color: COLORS[used % COLORS.length] }],
        }));
      },
      removeMember: (id) =>
        set((s) => ({ members: s.members.filter((m) => m.id !== id) })),
      addChore: (data) =>
        set((s) => ({ chores: [...s.chores, { ...data, id: uuidv4() }] })),
      updateChore: (id, data) =>
        set((s) => ({
          chores: s.chores.map((c) => (c.id === id ? { ...c, ...data } : c)),
        })),
      removeChore: (id) =>
        set((s) => ({ chores: s.chores.filter((c) => c.id !== id) })),
      setEmailConfig: (config) => set({ emailConfig: config }),
      setGoogleClientId: (id) => set({ googleClientId: id }),
      setGoogleCalendarSync: (v) => set({ googleCalendarSync: v }),
      setGoogleGmailSend: (v) => set({ googleGmailSend: v }),
      setGoogleSharedCalendarId: (id) => set({ googleSharedCalendarId: id }),
      setGoogleToken: (token) => set({ googleToken: token }),
      setGoogleUser: (user) => set({ googleUser: user }),
    }),
    {
      name: 'chore-app',
      // only persist data and config — not the in-memory OAuth token/user
      partialize: (s) => ({
        members: s.members,
        chores: s.chores,
        emailConfig: s.emailConfig,
        googleClientId: s.googleClientId,
        googleCalendarSync: s.googleCalendarSync,
        googleGmailSend: s.googleGmailSend,
        googleSharedCalendarId: s.googleSharedCalendarId,
      }),
    }
  )
);
