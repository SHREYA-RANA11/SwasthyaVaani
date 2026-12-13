
import { z } from 'zod';
import { prisma } from '../db.js';

// Reminders use the patient's timezone (India by default).
const OFFSET = process.env.TZ_OFFSET || '+05:30';

const offsetMs = (() => {
  const m = OFFSET.match(/([+-])(\d\d):(\d\d)/);
  if (!m) throw new Error(`Invalid TZ_OFFSET: ${OFFSET}`);

  return (m[1] === '-' ? -1 : 1) *
    (Number(m[2]) * 60 + Number(m[3])) * 60000;
})();

export const FREQ_TIMES = {
  'Once a day': ['08:00'],
  'Twice a day': ['08:00', '20:00'],
  'Three times a day': ['08:00', '14:00', '20:00'],
};

export const medicationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  dose: z.string().trim().min(1).max(40),
  frequency: z.enum([
    'Once a day',
    'Twice a day',
    'Three times a day',
  ]),
  times: z.array(
    z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  ).min(1).max(6),

  // Duration must be explicitly confirmed by the worker.
  days: z.number().int().min(1).max(90),
}).superRefine((medicine, ctx) => {
  const expected = FREQ_TIMES[medicine.frequency];

  if (JSON.stringify(medicine.times) !== JSON.stringify(expected)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['times'],
      message: `Reminder times must match the selected frequency: ${expected.join(', ')}`,
    });
  }
});

export const dayStr = (d = new Date()) =>
  new Date(d.getTime() + offsetMs).toISOString().slice(0, 10);

export const at = (day, time) =>
  new Date(`${day}T${time}:00${OFFSET}`);

export const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Creates one medicine plus its reminders.
// Call only after a healthcare worker checks the original prescription.
export async function createMedicationWithReminders(
  patientId,
  input,
  prescriptionId = null,
  db = prisma
) {
  const { days, times, ...rest } = input;

  const start = dayStr();
  const end = addDays(start, days - 1);

  const reminders = [];

  for (let i = 0; i < days; i++) {
    for (const time of times) {
      reminders.push({
        scheduledAt: at(addDays(start, i), time),
      });
    }
  }

  return db.medication.create({
    data: {
      ...rest,
      times,
      patientId,
      prescriptionId,
      startDate: at(start, '00:00'),
      endDate: at(end, '23:59'),
      reminders: {
        create: reminders,
      },
    },
  });
}
