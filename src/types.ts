export interface TeamMember {
  id: string;
  name: string;
  email: string;
  color: string;
}

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
export type Day = (typeof DAYS)[number];

export interface RecurrenceRule {
  freq: Frequency;
  interval: number;
  byweekday?: Day[];
  until?: string;
}

export interface Chore {
  id: string;
  title: string;
  description: string;
  assigneeId: string | null;
  start: string;
  allDay: boolean;
  recurrence: RecurrenceRule | null;
  completed: boolean;
  googleEventId?: string;
}
