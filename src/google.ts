import type { Chore, RecurrenceRule } from './types';

const CALENDAR = 'https://www.googleapis.com/calendar/v3';
const GMAIL = 'https://www.googleapis.com/gmail/v1';

// ── Scopes ────────────────────────────────────────────────────────────────────

// Full calendar scope needed for ACL management (sharing)
export const GOOGLE_SCOPES = [
  'openid',
  'profile',
  'email',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/gmail.send',
].join(' ');

// ── Calendar events ───────────────────────────────────────────────────────────

function rruleString(r: RecurrenceRule): string {
  let rule = `RRULE:FREQ=${r.freq};INTERVAL=${r.interval}`;
  if (r.freq === 'WEEKLY' && r.byweekday?.length) {
    rule += `;BYDAY=${r.byweekday.join(',')}`;
  }
  if (r.until) {
    rule += `;UNTIL=${r.until.replace(/-/g, '')}`;
  }
  return rule;
}

function choreToGoogleEvent(chore: Chore, assigneeEmail?: string) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const event: Record<string, unknown> = {
    summary: chore.title,
    ...(chore.description && { description: chore.description }),
  };

  if (chore.allDay) {
    const date = chore.start.slice(0, 10);
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    event.start = { date };
    event.end = { date: next.toISOString().slice(0, 10) };
  } else {
    const endDt = new Date(new Date(chore.start).getTime() + 60 * 60 * 1000).toISOString();
    event.start = { dateTime: chore.start, timeZone: tz };
    event.end = { dateTime: endDt, timeZone: tz };
  }

  if (chore.recurrence) {
    event.recurrence = [rruleString(chore.recurrence)];
  }

  if (assigneeEmail) {
    event.attendees = [{ email: assigneeEmail }];
    event.guestsCanSeeOtherGuests = false;
  }

  return event;
}

export async function createCalendarEvent(
  token: string,
  chore: Chore,
  assigneeEmail?: string,
  calendarId = 'primary'
): Promise<string> {
  const res = await fetch(
    `${CALENDAR}/calendars/${encodeURIComponent(calendarId)}/events?sendUpdates=all`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(choreToGoogleEvent(chore, assigneeEmail)),
    }
  );
  if (!res.ok) throw new Error(`Calendar error ${res.status}`);
  const data = await res.json();
  return data.id as string;
}

export async function updateCalendarEvent(
  token: string,
  eventId: string,
  chore: Chore,
  assigneeEmail?: string,
  calendarId = 'primary'
): Promise<void> {
  const res = await fetch(
    `${CALENDAR}/calendars/${encodeURIComponent(calendarId)}/events/${eventId}?sendUpdates=all`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(choreToGoogleEvent(chore, assigneeEmail)),
    }
  );
  if (!res.ok) throw new Error(`Calendar error ${res.status}`);
}

export async function deleteCalendarEvent(
  token: string,
  eventId: string,
  calendarId = 'primary'
): Promise<void> {
  const res = await fetch(
    `${CALENDAR}/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    throw new Error(`Calendar error ${res.status}`);
  }
}

// ── Shared calendar management ────────────────────────────────────────────────

export async function createSharedCalendar(token: string): Promise<string> {
  const res = await fetch(`${CALENDAR}/calendars`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: 'Office Chores',
      description: 'Shared office chore calendar — managed by the Office Chores app',
    }),
  });
  if (!res.ok) throw new Error(`Calendar error ${res.status}`);
  const data = await res.json();
  return data.id as string;
}

export async function addCalendarMember(
  token: string,
  calendarId: string,
  email: string
): Promise<void> {
  const res = await fetch(
    `${CALENDAR}/calendars/${encodeURIComponent(calendarId)}/acl`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', scope: { type: 'user', value: email } }),
    }
  );
  // 409 = rule already exists — not an error
  if (!res.ok && res.status !== 409) throw new Error(`ACL error ${res.status}`);
}

export async function removeCalendarMember(
  token: string,
  calendarId: string,
  email: string
): Promise<void> {
  const ruleId = `user:${email}`;
  const res = await fetch(
    `${CALENDAR}/calendars/${encodeURIComponent(calendarId)}/acl/${encodeURIComponent(ruleId)}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok && res.status !== 404) throw new Error(`ACL error ${res.status}`);
}

// Bulk-sync all existing chores into a calendar (used after initial setup)
export async function bulkSyncChores(
  token: string,
  calendarId: string,
  chores: Chore[],
  memberEmailMap: Record<string, string>
): Promise<Map<string, string>> {
  const eventIds = new Map<string, string>(); // choreId → googleEventId
  for (const chore of chores) {
    try {
      const assigneeEmail = chore.assigneeId ? memberEmailMap[chore.assigneeId] : undefined;
      if (chore.googleEventId) {
        await updateCalendarEvent(token, chore.googleEventId, chore, assigneeEmail, calendarId);
        eventIds.set(chore.id, chore.googleEventId);
      } else {
        const eventId = await createCalendarEvent(token, chore, assigneeEmail, calendarId);
        eventIds.set(chore.id, eventId);
      }
    } catch (e) {
      console.error(`Failed to sync chore "${chore.title}":`, e);
    }
  }
  return eventIds;
}

// ── Gmail ─────────────────────────────────────────────────────────────────────

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailEmail(
  token: string,
  params: {
    toName: string;
    toEmail: string;
    choreTitle: string;
    choreStart: string;
    choreDescription: string;
    recurring: string;
  }
): Promise<void> {
  const html = `<div style="font-family:sans-serif;max-width:520px">
    <h2 style="color:#3b82f6;margin-bottom:4px">Chore assigned: ${params.choreTitle}</h2>
    <p>Hi ${params.toName},</p>
    <table style="border-collapse:collapse;width:100%;margin:16px 0">
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280;white-space:nowrap">Task</td><td style="padding:6px 0;font-weight:600">${params.choreTitle}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280">Date</td><td style="padding:6px 0">${params.choreStart}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280">Schedule</td><td style="padding:6px 0">${params.recurring}</td></tr>
      ${params.choreDescription ? `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top">Notes</td><td style="padding:6px 0">${params.choreDescription}</td></tr>` : ''}
    </table>
    <p style="color:#9ca3af;font-size:12px;margin-top:24px">Sent by Office Chores</p>
  </div>`;

  const mime = [
    `To: "${params.toName}" <${params.toEmail}>`,
    `Subject: Chore assigned: ${params.choreTitle}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    '',
    html,
  ].join('\r\n');

  const res = await fetch(`${GMAIL}/users/me/messages/send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: toBase64Url(mime) }),
  });
  if (!res.ok) throw new Error(`Gmail error ${res.status}`);
}

// ── User info ─────────────────────────────────────────────────────────────────

export async function fetchGoogleUserInfo(token: string) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to fetch Google user info');
  return res.json() as Promise<{ email: string; name: string; picture: string }>;
}
