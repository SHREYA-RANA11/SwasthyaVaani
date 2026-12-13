
import { Router } from 'express';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  medicationSchema,
  createMedicationWithReminders,
  dayStr,
  at,
  addDays,
} from '../../lib/schedule.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT'));

// Patient manually adds a medicine and confirms the entered instructions.
// This is a patient-entered reminder, not an independently verified prescription.
router.post('/', async (req, res) => {
  const parsed = medicationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.flatten(),
    });
  }

  const medication = await createMedicationWithReminders(
    req.user.id,
    parsed.data
  );

  res.status(201).json(medication);
});

// View active medications.
router.get('/', async (req, res) => {
  const meds = await prisma.medication.findMany({
    where: {
      patientId: req.user.id,
      OR: [
        { endDate: null },
        { endDate: { gte: new Date() } },
      ],
    },
    orderBy: { startDate: 'desc' },
  });

  res.json(meds);
});

// View today's reminders.
router.get('/today', async (req, res) => {
  const day = dayStr();

  const doses = await prisma.reminder.findMany({
    where: {
      medication: { patientId: req.user.id },
      scheduledAt: {
        gte: at(day, '00:00'),
        lt: at(addDays(day, 1), '00:00'),
      },
    },
    include: {
      medication: {
        select: { name: true, dose: true },
      },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  res.json(doses);
});

// Mark a due reminder as taken.
router.patch('/reminders/:id/taken', async (req, res) => {
  const result = await prisma.reminder.updateMany({
    where: {
      id: req.params.id,
      status: 'SCHEDULED',
      scheduledAt: { lte: new Date() },
      medication: { patientId: req.user.id },
    },
    data: { status: 'TAKEN' },
  });

  if (!result.count) {
    return res.status(404).json({
      error: 'Reminder not found, already updated, or not yet due.',
    });
  }

  res.json({ message: 'Marked as taken' });
});

// Remove one of the patient's own medicines.
router.delete('/:id', async (req, res) => {
  const result = await prisma.medication.deleteMany({
    where: {
      id: req.params.id,
      patientId: req.user.id,
    },
  });

  if (!result.count) {
    return res.status(404).json({
      error: 'Medicine not found',
    });
  }

  res.json({ message: 'Removed' });
});

export default router;
