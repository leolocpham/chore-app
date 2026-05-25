import emailjs from '@emailjs/browser';
import type { EmailConfig } from './store';

export function isEmailConfigured(config: EmailConfig) {
  return !!(config.serviceId && config.templateId && config.publicKey);
}

export async function sendChoreAssignmentEmail(
  config: EmailConfig,
  params: {
    toName: string;
    toEmail: string;
    choreTitle: string;
    choreStart: string;
    choreDescription: string;
    recurring: string;
  }
) {
  if (!isEmailConfigured(config)) return;

  await emailjs.send(
    config.serviceId,
    config.templateId,
    {
      to_name: params.toName,
      to_email: params.toEmail,
      chore_title: params.choreTitle,
      chore_start: params.choreStart,
      chore_description: params.choreDescription || 'No description provided.',
      recurring: params.recurring,
    },
    config.publicKey
  );
}
