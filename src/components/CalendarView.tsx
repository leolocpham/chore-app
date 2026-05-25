import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin, { type DateClickArg } from '@fullcalendar/interaction';
import rrulePlugin from '@fullcalendar/rrule';
import type { EventClickArg } from '@fullcalendar/core';
import { useStore } from '../store';
import { choreToEvent } from '../utils';
import type { Chore } from '../types';

interface Props {
  onAddChore: (start: string, allDay: boolean) => void;
  onEditChore: (chore: Chore) => void;
}

export function CalendarView({ onAddChore, onEditChore }: Props) {
  const { chores, members } = useStore();

  const events = chores.map((chore) => {
    const member = members.find((m) => m.id === chore.assigneeId);
    return choreToEvent(chore, member);
  });

  const handleDateClick = (arg: DateClickArg) => {
    onAddChore(arg.dateStr, arg.allDay);
  };

  const handleEventClick = (arg: EventClickArg) => {
    const choreId = arg.event.extendedProps.choreId as string;
    const chore = chores.find((c) => c.id === choreId);
    if (chore) onEditChore(chore);
  };

  return (
    <div className="h-full p-4 overflow-hidden">
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, rrulePlugin]}
        initialView="dayGridMonth"
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
        }}
        events={events}
        dateClick={handleDateClick}
        eventClick={handleEventClick}
        height="100%"
      />
    </div>
  );
}
