import { useState } from 'react';
import { useStore } from '../store';
import { isEmailConfigured } from '../email';
import { addCalendarMember, removeCalendarMember } from '../google';

interface Props {
  onEmailSettings: () => void;
}

export function TeamPanel({ onEmailSettings }: Props) {
  const {
    members, addMember, removeMember, emailConfig,
    googleToken, googleSharedCalendarId,
  } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [removeConfirm, setRemoveConfirm] = useState<string | null>(null);

  const handleAdd = () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) return;
    addMember(trimmedName, trimmedEmail);
    setName('');
    setEmail('');
    setShowForm(false);

    // Auto-share the Office Chores calendar with the new member
    if (googleToken && googleSharedCalendarId) {
      addCalendarMember(googleToken, googleSharedCalendarId, trimmedEmail).catch(console.error);
    }
  };

  const handleRemove = (id: string) => {
    if (removeConfirm === id) {
      const member = members.find((m) => m.id === id);
      if (member && googleToken && googleSharedCalendarId) {
        removeCalendarMember(googleToken, googleSharedCalendarId, member.email).catch(console.error);
      }
      removeMember(id);
      setRemoveConfirm(null);
    } else {
      setRemoveConfirm(id);
    }
  };

  const emailReady = isEmailConfigured(emailConfig);

  return (
    <aside className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-gray-200">
        <h1 className="text-base font-bold text-gray-800">Office Chores</h1>
      </div>

      <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
        <button
          onClick={onEmailSettings}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
            emailReady
              ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
              : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
          }`}
        >
          <span>{emailReady ? '✉ Email reminders on' : '✉ Set up email reminders'}</span>
          <span className="ml-auto opacity-60">›</span>
        </button>

        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Team Members ({members.length})
          </p>

          <div className="flex flex-col gap-1 mb-3">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 bg-white border border-gray-100 rounded-lg px-2.5 py-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 truncate">{m.name}</p>
                  <p className="text-xs text-gray-400 truncate">{m.email}</p>
                </div>
                <button
                  onClick={() => handleRemove(m.id)}
                  onBlur={() => setRemoveConfirm(null)}
                  className={`shrink-0 text-xs px-1.5 py-0.5 rounded transition-colors ${
                    removeConfirm === m.id
                      ? 'bg-red-500 text-white'
                      : 'text-gray-300 hover:text-red-400 hover:bg-red-50'
                  }`}
                  title={removeConfirm === m.id ? 'Click again to confirm' : 'Remove member'}
                >
                  {removeConfirm === m.id ? 'Remove?' : '✕'}
                </button>
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-xs text-gray-400 italic px-1">No members yet</p>
            )}
          </div>

          {showForm ? (
            <div className="flex flex-col gap-1.5 bg-white border border-blue-100 rounded-lg p-3">
              <p className="text-xs font-medium text-gray-500 mb-0.5">New member</p>
              <input
                autoFocus
                className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                type="email"
                className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              />
              <div className="flex gap-1.5 mt-0.5">
                <button
                  onClick={handleAdd}
                  disabled={!name.trim() || !email.trim()}
                  className="flex-1 bg-blue-500 text-white rounded px-2 py-1.5 text-xs font-semibold hover:bg-blue-600 disabled:opacity-40 transition-colors"
                >
                  Add Member
                </button>
                <button
                  onClick={() => { setShowForm(false); setName(''); setEmail(''); }}
                  className="px-2 py-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowForm(true)}
              className="w-full flex items-center justify-center gap-1 border border-dashed border-gray-300 rounded-lg py-2 text-xs text-gray-400 hover:text-blue-500 hover:border-blue-300 transition-colors"
            >
              + Add Member
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
