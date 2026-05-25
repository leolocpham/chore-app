import type { EventInput } from '@fullcalendar/core';
import type { Chore, TeamMember } from './types';

const dayMap: Record<string, string> = {
  SU: 'su', MO: 'mo', TU: 'tu', WE: 'we', TH: 'th', FR: 'fr', SA: 'sa',
};

export function choreToEvent(chore: Chore, member?: TeamMember): EventInput {
  const color = chore.completed ? '#9ca3af' : (member?.color ?? '#6b7280');
  const base: EventInput = {
    id: chore.id,
    title: chore.completed ? `✓ ${chore.title}` : chore.title,
    allDay: chore.allDay,
    backgroundColor: color,
    borderColor: color,
    textColor: '#ffffff',
    extendedProps: { choreId: chore.id },
  };

  if (chore.recurrence) {
    const r = chore.recurrence;
    base.rrule = {
      freq: r.freq.toLowerCase() as 'daily' | 'weekly' | 'monthly',
      interval: r.interval,
      dtstart: chore.start,
      until: r.until,
      byweekday: r.byweekday?.map((d) => dayMap[d]),
    };
    if (!chore.allDay) {
      base.duration = '01:00';
    }
  } else {
    base.start = chore.start;
  }

  return base;
}
