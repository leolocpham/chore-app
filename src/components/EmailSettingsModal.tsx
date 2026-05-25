import { useState } from 'react';
import emailjs from '@emailjs/browser';
import { useStore } from '../store';

interface Props {
  onClose: () => void;
}

export function EmailSettingsModal({ onClose }: Props) {
  const { emailConfig, setEmailConfig } = useStore();

  const [serviceId, setServiceId] = useState(emailConfig.serviceId);
  const [templateId, setTemplateId] = useState(emailConfig.templateId);
  const [publicKey, setPublicKey] = useState(emailConfig.publicKey);
  const [testEmail, setTestEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const isValid = serviceId.trim() && templateId.trim() && publicKey.trim();

  const handleSave = () => {
    setEmailConfig({
      serviceId: serviceId.trim(),
      templateId: templateId.trim(),
      publicKey: publicKey.trim(),
    });
    onClose();
  };

  const handleTest = async () => {
    if (!isValid || !testEmail.trim()) return;
    setStatus('sending');
    setErrorMsg('');
    try {
      await emailjs.send(
        serviceId.trim(),
        templateId.trim(),
        {
          to_name: 'Test User',
          to_email: testEmail.trim(),
          chore_title: 'Test Chore',
          chore_start: new Date().toLocaleDateString(),
          chore_description: 'This is a test email from Office Chores.',
          recurring: 'One-time',
        },
        publicKey.trim()
      );
      setStatus('success');
    } catch (e: unknown) {
      setStatus('error');
      setErrorMsg(e instanceof Error ? e.message : 'Unknown error');
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 flex flex-col gap-5">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Email Settings</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Uses{' '}
            <a href="https://www.emailjs.com" target="_blank" rel="noreferrer" className="underline text-blue-500">
              EmailJS
            </a>{' '}
            — free up to 200 emails/month. No backend needed.
          </p>
        </div>

        {/* Setup steps */}
        <ol className="text-xs text-gray-500 space-y-1 bg-gray-50 rounded-lg p-3 list-decimal list-inside">
          <li>Create a free account at emailjs.com</li>
          <li>Add an Email Service (Gmail, Outlook, etc.)</li>
          <li>
            Create a Template with variables:{' '}
            <code className="font-mono text-gray-700">
              {'{{to_name}}'}, {'{{to_email}}'}, {'{{chore_title}}'}, {'{{chore_start}}'},{' '}
              {'{{chore_description}}'}, {'{{recurring}}'}
            </code>
          </li>
          <li>Paste your IDs below and save</li>
        </ol>

        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Service ID</label>
            <input
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="service_xxxxxxx"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Template ID</label>
            <input
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="template_xxxxxxx"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Public Key</label>
            <input
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="xxxxxxxxxxxxxxxxxxxxxx"
              value={publicKey}
              onChange={(e) => setPublicKey(e.target.value)}
            />
          </div>
        </div>

        {/* Test section */}
        <div className="border-t pt-4">
          <p className="text-xs font-medium text-gray-500 mb-2">Send a test email</p>
          <div className="flex gap-2">
            <input
              type="email"
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="your@email.com"
              value={testEmail}
              onChange={(e) => { setTestEmail(e.target.value); setStatus('idle'); }}
            />
            <button
              onClick={handleTest}
              disabled={!isValid || !testEmail.trim() || status === 'sending'}
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 disabled:opacity-40 transition-colors"
            >
              {status === 'sending' ? 'Sending…' : 'Test'}
            </button>
          </div>
          {status === 'success' && (
            <p className="text-xs text-green-600 mt-1.5">Test email sent successfully!</p>
          )}
          {status === 'error' && (
            <p className="text-xs text-red-500 mt-1.5">Error: {errorMsg || 'Check your credentials.'}</p>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={!isValid}
            className="flex-1 bg-blue-500 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-40 transition-colors"
          >
            Save
          </button>
          {emailConfig.serviceId && (
            <button
              onClick={() => { setEmailConfig({ serviceId: '', templateId: '', publicKey: '' }); onClose(); }}
              className="px-3 bg-red-50 text-red-500 border border-red-100 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
            >
              Disable
            </button>
          )}
          <button
            onClick={onClose}
            className="px-3 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
