import { useState } from 'react';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { useStore } from '../store';
import {
  fetchGoogleUserInfo,
  GOOGLE_SCOPES,
  createSharedCalendar,
  addCalendarMember,
  removeCalendarMember,
  bulkSyncChores,
} from '../google';

interface Props {
  onClose: () => void;
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

function SettingsContent({ onClose }: Props) {
  const {
    members, chores,
    googleClientId, setGoogleClientId,
    googleCalendarSync, setGoogleCalendarSync,
    googleGmailSend, setGoogleGmailSend,
    googleSharedCalendarId, setGoogleSharedCalendarId,
    googleToken, setGoogleToken,
    googleUser, setGoogleUser,
    updateChore,
  } = useStore();

  const [clientIdDraft, setClientIdDraft] = useState(googleClientId);
  const [clientIdSaved, setClientIdSaved] = useState(!!googleClientId);
  const [connectError, setConnectError] = useState('');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [syncMsg, setSyncMsg] = useState('');

  const login = useGoogleLogin({
    scope: GOOGLE_SCOPES,
    onSuccess: async (response) => {
      try {
        const user = await fetchGoogleUserInfo(response.access_token);
        setGoogleToken(response.access_token);
        setGoogleUser(user);
        setConnectError('');
      } catch {
        setConnectError('Failed to fetch account info. Check your Client ID.');
      }
    },
    onError: () => setConnectError('Sign-in was cancelled or failed.'),
  });

  const handleSaveClientId = () => {
    const trimmed = clientIdDraft.trim();
    setGoogleClientId(trimmed);
    setClientIdSaved(!!trimmed);
    if (trimmed !== googleClientId) {
      setGoogleToken(null);
      setGoogleUser(null);
    }
  };

  const handleDisconnect = () => {
    setGoogleToken(null);
    setGoogleUser(null);
  };

  // Create shared calendar, share with all members, bulk-sync all chores
  const handleSetupSharedCalendar = async () => {
    if (!googleToken) return;
    setSyncStatus('running');
    setSyncMsg('Creating "Office Chores" calendar…');
    try {
      const calId = await createSharedCalendar(googleToken);
      setGoogleSharedCalendarId(calId);

      setSyncMsg(`Sharing with ${members.length} member(s)…`);
      await Promise.allSettled(
        members.map((m) => addCalendarMember(googleToken, calId, m.email))
      );

      setSyncMsg(`Syncing ${chores.length} chore(s)…`);
      const memberEmailMap: Record<string, string> = {};
      members.forEach((m) => { memberEmailMap[m.id] = m.email; });
      const eventIds = await bulkSyncChores(googleToken, calId, chores, memberEmailMap);

      // Persist the new googleEventIds back into each chore
      eventIds.forEach((eventId, choreId) => {
        updateChore(choreId, { googleEventId: eventId });
      });

      setSyncStatus('done');
      setSyncMsg(`Done! ${members.length} member(s) can now see all chores.`);
    } catch (e) {
      setSyncStatus('error');
      setSyncMsg(e instanceof Error ? e.message : 'Setup failed.');
    }
  };

  // Re-share with a single member (manual fix if auto-share missed them)
  const handleShareWithMember = async (email: string) => {
    if (!googleToken || !googleSharedCalendarId) return;
    try {
      await addCalendarMember(googleToken, googleSharedCalendarId, email);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRevokeFromMember = async (email: string) => {
    if (!googleToken || !googleSharedCalendarId) return;
    try {
      await removeCalendarMember(googleToken, googleSharedCalendarId, email);
    } catch (e) {
      console.error(e);
    }
  };

  const calendarUrl = googleSharedCalendarId
    ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(googleSharedCalendarId)}`
    : null;

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center gap-3">
          <GoogleIcon />
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Google Workspace</h2>
            <p className="text-xs text-gray-400">Calendar sync · Gmail · Shared calendar</p>
          </div>
        </div>

        {/* Setup guide */}
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-blue-700 mb-2">One-time setup</p>
          <ol className="text-xs text-blue-700 space-y-1 list-decimal list-inside">
            <li>Go to <a href="https://console.cloud.google.com" target="_blank" rel="noreferrer" className="underline">console.cloud.google.com</a></li>
            <li>Create a project → enable <strong>Google Calendar API</strong> + <strong>Gmail API</strong></li>
            <li>OAuth consent screen → add <code className="font-mono bg-blue-100 px-1 rounded">http://localhost:5173</code> as authorized origin</li>
            <li>Credentials → Create OAuth 2.0 Client ID (Web) → paste below</li>
          </ol>
        </div>

        {/* Client ID */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">OAuth Client ID</label>
          <div className="flex gap-2">
            <input
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="xxxxxxxxxx.apps.googleusercontent.com"
              value={clientIdDraft}
              onChange={(e) => { setClientIdDraft(e.target.value); setClientIdSaved(false); }}
            />
            <button
              onClick={handleSaveClientId}
              disabled={!clientIdDraft.trim() || clientIdSaved}
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 disabled:opacity-40 transition-colors"
            >
              {clientIdSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>

        {/* Sign in / user */}
        {clientIdSaved && (
          <div>
            {googleUser ? (
              <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-3">
                <img src={googleUser.picture} alt="" className="w-9 h-9 rounded-full" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{googleUser.name}</p>
                  <p className="text-xs text-gray-500 truncate">{googleUser.email}</p>
                </div>
                <button
                  onClick={handleDisconnect}
                  className="text-xs text-red-400 hover:text-red-600 transition-colors shrink-0"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={() => login()}
                className="w-full flex items-center justify-center gap-2 border border-gray-200 rounded-xl py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <GoogleIcon />
                Sign in with Google
              </button>
            )}
            {connectError && <p className="text-xs text-red-500 mt-1.5">{connectError}</p>}
          </div>
        )}

        {/* Features */}
        {googleUser && (
          <>
            <div className="flex flex-col gap-3 border-t pt-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Features</p>

              <label className="flex items-start justify-between cursor-pointer gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Calendar sync</p>
                  <p className="text-xs text-gray-400">Create/update events when chores are saved</p>
                </div>
                <input type="checkbox" checked={googleCalendarSync} onChange={(e) => setGoogleCalendarSync(e.target.checked)} className="w-4 h-4 accent-blue-500 mt-0.5 shrink-0" />
              </label>

              <label className="flex items-start justify-between cursor-pointer gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Gmail notifications</p>
                  <p className="text-xs text-gray-400">Send assignment emails via Gmail</p>
                </div>
                <input type="checkbox" checked={googleGmailSend} onChange={(e) => setGoogleGmailSend(e.target.checked)} className="w-4 h-4 accent-blue-500 mt-0.5 shrink-0" />
              </label>
            </div>

            {/* Shared calendar section */}
            <div className="border-t pt-4 flex flex-col gap-3">
              <div>
                <p className="text-sm font-semibold text-gray-700">Shared team calendar</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Creates an "Office Chores" Google Calendar, shares it with every team member,
                  and syncs all chores. Everyone sees all tasks automatically.
                </p>
              </div>

              {googleSharedCalendarId ? (
                <>
                  <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <span className="text-green-600 text-sm">✓</span>
                    <span className="text-xs font-medium text-green-700 flex-1">Shared calendar active</span>
                    {calendarUrl && (
                      <a href={calendarUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-500 underline shrink-0">
                        Open ↗
                      </a>
                    )}
                  </div>

                  {/* Member access list */}
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-medium text-gray-500 mb-1">Member access</p>
                    {members.map((m) => (
                      <div key={m.id} className="flex items-center gap-2 text-xs">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                        <span className="flex-1 text-gray-700 truncate">{m.name} <span className="text-gray-400">({m.email})</span></span>
                        <button
                          onClick={() => handleShareWithMember(m.email)}
                          className="text-blue-400 hover:text-blue-600 transition-colors shrink-0"
                          title="Re-share with this member"
                        >
                          Re-share
                        </button>
                        <span className="text-gray-200">|</span>
                        <button
                          onClick={() => handleRevokeFromMember(m.email)}
                          className="text-red-300 hover:text-red-500 transition-colors shrink-0"
                          title="Revoke access"
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Re-sync all button */}
                  <button
                    onClick={handleSetupSharedCalendar}
                    disabled={syncStatus === 'running'}
                    className="w-full py-2 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 disabled:opacity-40 transition-colors"
                  >
                    {syncStatus === 'running' ? syncMsg : 'Re-sync all chores'}
                  </button>
                </>
              ) : (
                <button
                  onClick={handleSetupSharedCalendar}
                  disabled={syncStatus === 'running'}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-500 text-white text-sm font-medium rounded-xl hover:bg-blue-600 disabled:opacity-50 transition-colors"
                >
                  {syncStatus === 'running' ? (
                    <span>{syncMsg}</span>
                  ) : (
                    <>
                      <GoogleIcon />
                      Create &amp; share calendar with all members
                    </>
                  )}
                </button>
              )}

              {syncStatus === 'done' && (
                <p className="text-xs text-green-600">{syncMsg}</p>
              )}
              {syncStatus === 'error' && (
                <p className="text-xs text-red-500">{syncMsg}</p>
              )}
            </div>
          </>
        )}

        <div className="flex justify-end pt-1">
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function GoogleSettingsModal({ onClose }: Props) {
  const googleClientId = useStore((s) => s.googleClientId);
  return (
    <GoogleOAuthProvider clientId={googleClientId || 'placeholder'}>
      <SettingsContent onClose={onClose} />
    </GoogleOAuthProvider>
  );
}
