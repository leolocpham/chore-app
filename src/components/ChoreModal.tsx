import { useEffect, useState } from 'react';
import type { Chore, Day, Frequency } from '../types';
import { DAYS } from '../types';
import { useStore } from '../store';
import { sendChoreAssignmentEmail, isEmailConfigured } from '../email';
import {
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  sendGmailEmail,
} from '../google';

interface Props {
  chore?: Chore | null;
  defaultStart?: string;
  defaultAllDay?: boolean;
  onClose: () => void;
}

export function ChoreModal({ chore, defaultStart, defaultAllDay, onClose }: Props) {
  const {
    members, addChore, updateChore, removeChore,
    emailConfig,
    googleToken, googleCalendarSync, googleGmailSend, googleSharedCalendarId,
  } = useStore();

  const [title, setTitle] = useState(chore?.title ?? '');
  const [description, setDescription] = useState(chore?.description ?? '');
  const [assigneeId, setAssigneeId] = useState<string | null>(chore?.assigneeId ?? null);
  const [start, setStart] = useState(
    chore?.start ?? defaultStart ?? new Date().toISOString().slice(0, 10)
  );
  const [allDay, setAllDay] = useState(chore?.allDay ?? defaultAllDay ?? true);
  const [hasRecurrence, setHasRecurrence] = useState(!!chore?.recurrence);
  const [freq, setFreq] = useState<Frequency>(chore?.recurrence?.freq ?? 'WEEKLY');
  const [interval, setIntervalVal] = useState(chore?.recurrence?.interval ?? 1);
  const [byweekday, setByweekday] = useState<Day[]>(chore?.recurrence?.byweekday ?? []);
  const [until, setUntil] = useState(chore?.recurrence?.until ?? '');

  const isEdit = !!chore;

  useEffect(() => {
    if (allDay) {
      setStart((s) => s.slice(0, 10));
    } else if (start.length === 10) {
      setStart((s) => s + 'T09:00');
    }
  }, [allDay]);

  const handleSave = async () => {
    if (!title.trim()) return;

    const recurrence = hasRecurrence
      ? {
          freq,
          interval,
          byweekday: freq === 'WEEKLY' && byweekday.length > 0 ? byweekday : undefined,
          until: until || undefined,
        }
      : null;

    const data: Omit<Chore, 'id'> = {
      title: title.trim(),
      description: description.trim(),
      assigneeId,
      start,
      allDay,
      recurrence,
      completed: chore?.completed ?? false,
      googleEventId: chore?.googleEventId,
    };

    const assignee = assigneeId ? members.find((m) => m.id === assigneeId) : undefined;
    const assigneeChanged = !isEdit || chore.assigneeId !== assigneeId;
    const recurringText = hasRecurrence
      ? `Repeats every ${interval} ${freq.toLowerCase()}${interval > 1 ? 's' : ''}`
      : 'One-time';

    // Google Calendar sync
    const calId = googleSharedCalendarId || 'primary';
    if (googleToken && googleCalendarSync) {
      try {
        if (isEdit && chore.googleEventId) {
          await updateCalendarEvent(googleToken, chore.googleEventId, data as Chore, assignee?.email, calId);
        } else {
          const eventId = await createCalendarEvent(googleToken, data as Chore, assignee?.email, calId);
          data.googleEventId = eventId;
        }
      } catch (e) {
        console.error('Google Calendar sync failed:', e);
      }
    }

    if (isEdit) {
      updateChore(chore.id, data);
    } else {
      addChore(data);
    }

    // Notifications — Gmail takes priority over EmailJS
    if (assignee?.email && assigneeChanged) {
      const emailParams = {
        toName: assignee.name,
        toEmail: assignee.email,
        choreTitle: title.trim(),
        choreStart: start,
        choreDescription: description.trim(),
        recurring: recurringText,
      };
      if (googleToken && googleGmailSend) {
        sendGmailEmail(googleToken, emailParams).catch(console.error);
      } else if (isEmailConfigured(emailConfig)) {
        sendChoreAssignmentEmail(emailConfig, emailParams).catch(console.error);
      }
    }

    onClose();
  };

  const handleDelete = async () => {
    if (googleToken && googleCalendarSync && chore?.googleEventId) {
      const calId = googleSharedCalendarId || 'primary';
      deleteCalendarEvent(googleToken, chore.googleEventId, calId).catch(console.error);
    }
    removeChore(chore!.id);
    onClose();
  };

  const toggleDay = (day: Day) => {
    setByweekday((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 flex flex-col gap-4 p-6">
        <h2 className="text-lg font-semibold text-gray-800">{isEdit ? 'Edit Chore' : 'Add Chore'}</h2>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Title *</label>
          <input
            autoFocus
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Clean the kitchen"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Description</label>
          <textarea
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Optional details..."
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Assign to</label>
          <select
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            value={assigneeId ?? ''}
            onChange={(e) => setAssigneeId(e.target.value || null)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="w-4 h-4 accent-blue-500"
          />
          <span className="text-sm text-gray-600">All day</span>
        </label>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Start</label>
          <input
            type={allDay ? 'date' : 'datetime-local'}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            value={allDay ? start.slice(0, 10) : start.slice(0, 16)}
            onChange={(e) => setStart(e.target.value)}
          />
        </div>

        <div>
          <label className="flex items-center gap-2 cursor-pointer select-none mb-2">
            <input
              type="checkbox"
              checked={hasRecurrence}
              onChange={(e) => setHasRecurrence(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
            <span className="text-sm text-gray-600">Recurring</span>
          </label>

          {hasRecurrence && (
            <div className="pl-4 border-l-2 border-blue-100 flex flex-col gap-3">
              <div className="flex gap-2 items-center">
                <span className="text-sm text-gray-600">Every</span>
                <input
                  type="number"
                  min={1}
                  className="w-14 border border-gray-200 rounded px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-blue-400"
                  value={interval}
                  onChange={(e) => setIntervalVal(Math.max(1, Number(e.target.value)))}
                />
                <select
                  className="border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                  value={freq}
                  onChange={(e) => setFreq(e.target.value as Frequency)}
                >
                  <option value="DAILY">day(s)</option>
                  <option value="WEEKLY">week(s)</option>
                  <option value="MONTHLY">month(s)</option>
                </select>
              </div>

              {freq === 'WEEKLY' && (
                <div className="flex gap-1">
                  {DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={`w-8 h-8 rounded-full text-xs font-medium border transition-colors ${
                        byweekday.includes(d)
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {d[0]}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs text-gray-400 mb-1">End date (optional)</label>
                <input
                  type="date"
                  className="border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <button
            onClick={handleSave}
            disabled={!title.trim()}
            className="flex-1 bg-blue-500 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isEdit ? 'Save changes' : 'Add chore'}
          </button>
          {isEdit && (
            <button
              onClick={handleDelete}
              className="px-3 bg-red-50 text-red-500 border border-red-100 rounded-lg py-2 text-sm font-medium hover:bg-red-100 transition-colors"
            >
              Delete
            </button>
          )}
          <button
            onClick={onClose}
            className="px-3 bg-gray-100 text-gray-600 rounded-lg py-2 text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
