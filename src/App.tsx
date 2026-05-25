import { useState } from 'react';
import { TeamPanel } from './components/TeamPanel';
import { CalendarView } from './components/CalendarView';
import { ChoreModal } from './components/ChoreModal';
import { EmailSettingsModal } from './components/EmailSettingsModal';
import { GoogleSettingsModal } from './components/GoogleSettingsModal';
import { useStore } from './store';
import type { Chore } from './types';

export default function App() {
  const { googleUser } = useStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [emailSettingsOpen, setEmailSettingsOpen] = useState(false);
  const [googleSettingsOpen, setGoogleSettingsOpen] = useState(false);
  const [editChore, setEditChore] = useState<Chore | null>(null);
  const [defaultStart, setDefaultStart] = useState('');
  const [defaultAllDay, setDefaultAllDay] = useState(true);

  const openAdd = (start: string, allDay: boolean) => {
    setEditChore(null);
    setDefaultStart(start);
    setDefaultAllDay(allDay);
    setModalOpen(true);
  };

  const openEdit = (chore: Chore) => {
    setEditChore(chore);
    setModalOpen(true);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      <TeamPanel onEmailSettings={() => setEmailSettingsOpen(true)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="px-4 py-3 border-b border-gray-200 flex items-center gap-3 bg-white shrink-0">
          <h2 className="text-sm font-semibold text-gray-600 tracking-wide flex-1">Chore Calendar</h2>

          {/* Google button */}
          <button
            onClick={() => setGoogleSettingsOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              googleUser
                ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'
            }`}
            title="Google Workspace settings"
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            {googleUser ? googleUser.name.split(' ')[0] : 'Google'}
          </button>

          <button
            onClick={() => openAdd(new Date().toISOString().slice(0, 10), true)}
            className="bg-blue-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-blue-600 transition-colors"
          >
            + Add Chore
          </button>
        </header>

        <div className="flex-1 overflow-hidden">
          <CalendarView onAddChore={openAdd} onEditChore={openEdit} />
        </div>
      </div>

      {modalOpen && (
        <ChoreModal
          chore={editChore}
          defaultStart={defaultStart}
          defaultAllDay={defaultAllDay}
          onClose={() => setModalOpen(false)}
        />
      )}

      {emailSettingsOpen && (
        <EmailSettingsModal onClose={() => setEmailSettingsOpen(false)} />
      )}

      {googleSettingsOpen && (
        <GoogleSettingsModal onClose={() => setGoogleSettingsOpen(false)} />
      )}
    </div>
  );
}
