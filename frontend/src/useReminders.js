
import { useEffect, useRef } from 'react';
import { speak } from './speech';

// Tracks reminders already delivered during this dashboard session.
export function useReminders({ doses, speakAloud, language }) {
  const done = useRef(new Set());

  useEffect(() => {
    if (!Array.isArray(doses)) return;

    for (const dose of doses) {
      if (dose.status !== 'due' && dose.status !== 'missed') {
        continue;
      }

      const id = [
        dose.scheduled_date,
        dose.medication_id,
        dose.scheduled_time,
        dose.status,
      ].join('|');

      if (done.current.has(id)) continue;

      const canNotify =
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted';

      const canSpeak =
        dose.status === 'due' && speakAloud;

      // Do not mark it handled if no reminder channel is available.
      if (!canNotify && !canSpeak) continue;

      if (canNotify) {
        const isMissed = dose.status === 'missed';

        new Notification(
          isMissed
            ? 'Missed medicine dose'
            : 'Time to take your medicine',
          {
            body: [
              dose.medication_name,
              dose.dose,
              dose.instructions,
            ].filter(Boolean).join(' — '),
            tag: id,
          }
        );
      }

      if (canSpeak) {
        speak(
          `${dose.medication_name}. ${dose.instructions || ''}`,
          language
        );
      }

      done.current.add(id);
    }
  }, [doses, speakAloud, language]);
}
